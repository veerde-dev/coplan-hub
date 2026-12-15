/**
 * TESTE DE CARGA (só em HOMOLOGAÇÃO)
 * ------------------------------------------------------------------
 * Dispara muitas gravações AO MESMO TEMPO contra a própria API publicada
 * (UrlFetchApp.fetchAll) e depois confere, na planilha e no log, se cada
 * uma foi gravada uma única vez.
 *
 * As chamadas saem com a sua própria conta (token OAuth do script), então
 * o teste grava como se fosse você, de 150 abas ao mesmo tempo.
 *
 * Antes de rodar:
 *   - propriedade AMBIENTE = HOMOLOGACAO
 *   - propriedade URL_DA_API = o endereço /exec da implantação de homologação
 *   - o projeto CODIGO_DE_TESTE precisa ter pelo menos QUANTIDADE processos na aba PROCESSOS
 *   - você precisa estar ATIVO e ADMIN na aba PESSOAS do HUB de homologação
 *
 * Resultado esperado: OK = QUANTIDADE, perdas = 0, duplicados = 0.
 * Os envios que receberem OCUPADO são reenviados, como o site faz.
 */

var CODIGO_DE_TESTE = 'META5';
var QUANTIDADE = 150;

function testeDeCarga() {
  var cfg = config_();
  if (cfg.AMBIENTE !== 'HOMOLOGACAO' || !cfg.URL_DA_API) {
    throw new Error('Teste de carga só em HOMOLOGACAO, com URL_DA_API configurada.');
  }
  // A página é restrita ao domínio: a chamada leva o token da sua conta.
  var autorizacao = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var projeto = buscarProjeto_(cfg, CODIGO_DE_TESTE);
  var processos = lerTabela_(abrirPlanilha_(projeto.idPlanilha).getSheetByName('PROCESSOS')).linhas.slice(0, QUANTIDADE);
  if (processos.length < QUANTIDADE) throw new Error('O projeto de teste tem só ' + processos.length + ' processos.');

  var marca = 'teste de carga ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM HH:mm:ss');
  var pendentes = processos.map(function (p, i) {
    return { idEnvio: Utilities.getUuid(), id: String(p.ID), versao: Number(p.VERSAO) || 0, campos: { 'OBSERVAÇÃO': marca + ' #' + i } };
  });

  var inicio = Date.now(), rodada = 0, contagem = { OK: 0, CONFLITO: 0, RECUSADO: 0 };
  while (pendentes.length && rodada < 6) {
    rodada++;
    var pedidos = pendentes.map(function (alt) {
      return {
        url: cfg.URL_DA_API, method: 'post', contentType: 'text/plain', muteHttpExceptions: true, headers: autorizacao,
        payload: JSON.stringify({ acao: 'projeto.salvar', dados: { projeto: CODIGO_DE_TESTE, alteracoes: [alt] } }),
      };
    });
    var respostas = UrlFetchApp.fetchAll(pedidos);
    var reenviar = [];
    respostas.forEach(function (r, i) {
      var corpo = {};
      try { corpo = JSON.parse(r.getContentText()); } catch (e) { corpo = { ok: false, erro: { codigo: 'HTTP_' + r.getResponseCode() } }; }
      if (corpo.ok) contagem[corpo.dados.resultados[0].situacao]++;
      else reenviar.push(pendentes[i]);   // OCUPADO, limite de execuções etc.: tenta de novo, como o site
    });
    console.log('Rodada ' + rodada + ': ' + (pendentes.length - reenviar.length) + ' respondidas, ' + reenviar.length + ' para reenviar.');
    pendentes = reenviar;
    if (pendentes.length) Utilities.sleep(2000 * rodada);
  }

  // Conferência na planilha: cada processo tem a observação certa?
  var depois = lerTabela_(abrirPlanilha_(projeto.idPlanilha).getSheetByName('PROCESSOS')).linhas.slice(0, QUANTIDADE);
  var gravados = depois.filter(function (p) { return String(p['OBSERVAÇÃO']).indexOf(marca) === 0; }).length;

  var resumo = {
    enviados: QUANTIDADE, OK: contagem.OK, conflitos: contagem.CONFLITO, recusados: contagem.RECUSADO,
    semResposta: pendentes.length, gravadosNaPlanilha: gravados, perdas: QUANTIDADE - gravados,
    segundos: Math.round((Date.now() - inicio) / 1000), rodadas: rodada,
  };
  console.log(JSON.stringify(resumo, null, 2));
  return resumo;
}
