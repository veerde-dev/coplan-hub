/**
 * GRAVAÇÃO DAS ALTERAÇÕES – o coração da segurança contra perdas
 * ------------------------------------------------------------------
 * Garantias (detalhes em docs/ARQUITETURA.md, seção "Concorrência"):
 *
 *  1. TRAVA: só uma gravação por vez (LockService). Quem chega enquanto
 *     outra grava espera na fila até ESPERA_TRAVA_MS; se passar disso,
 *     responde OCUPADO e o site tenta de novo sozinho.
 *  2. POR ID: a linha do processo é achada pelo ID dentro da trava, nunca
 *     pelo número da linha.
 *  3. VERSÃO: se a versão na planilha não é a que a pessoa viu, ninguém é
 *     sobrescrito: a resposta é CONFLITO, com os dados atuais.
 *  4. IDEMPOTÊNCIA: cada envio tem um idEnvio; se o mesmo envio chegar duas
 *     vezes (a resposta se perdeu e o site reenviou), não grava de novo.
 *  5. LOG: cada campo alterado vira uma linha no log, com antes/depois,
 *     quem, quando e o resultado (inclusive conflitos e recusas).
 *  6. FLUSH: a trava só é solta depois que a planilha confirmou a escrita.
 */

var MAXIMO_ALTERACOES_POR_ENVIO = 200;
var CABECALHO_LOG = ['DATA_HORA', 'ID_ENVIO', 'EMAIL', 'NOME', 'PAPEL', 'ID', 'PROCESSO', 'CAMPO', 'VALOR_ANTERIOR', 'VALOR_NOVO', 'VERSAO', 'RESULTADO', 'DETALHE'];

function acaoProjetoSalvar_(pessoa, dados, cfg) {
  var ctx = contextoDoProjeto_(pessoa, dados.projeto, cfg);
  if (ctx.projeto.situacao !== 'ATIVO' && !pessoa.admin) {
    throw erroApi_('MANUTENCAO', 'Projeto em manutenção: a alteração fica guardada no seu navegador e será enviada depois.');
  }
  var alteracoes = dados.alteracoes || [];
  if (!alteracoes.length) return { resultados: [] };
  if (alteracoes.length > MAXIMO_ALTERACOES_POR_ENVIO) throw erroApi_('DADOS_INVALIDOS', 'Envio grande demais.');

  var permitidos = {};
  camposQueOPapelEdita_(ctx.configuracao, ctx.papel).forEach(function (c) { permitidos[c.coluna] = c; });

  // Validação que não depende da planilha (feita fora da trava, para a fila andar rápido).
  var resultados = {};
  var registrosDeLog = [];
  var validas = alteracoes.filter(function (alt) {
    var motivo = validarAlteracao_(alt, permitidos);
    if (motivo) {
      resultados[alt.idEnvio] = { idEnvio: alt.idEnvio, situacao: 'RECUSADO', motivo: motivo };
      registrosDeLog.push([new Date(), alt && alt.idEnvio, pessoa.email, pessoa.nome, ctx.papel, alt && alt.id, '', '', '', JSON.stringify(alt && alt.campos), '', 'RECUSADO', motivo]);
    }
    return !motivo;
  });

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(Number(cfg.ESPERA_TRAVA_MS))) {
    throw erroApi_('OCUPADO', 'Muitas gravações ao mesmo tempo. A alteração será reenviada.');
  }
  try {
    var planilha = abrirPlanilha_(ctx.projeto.idPlanilha);
    var aba = planilha.getSheetByName('PROCESSOS');
    var cabecalho = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(function (c) { return String(c).trim(); });
    var indice = {};
    cabecalho.forEach(function (c, i) { indice[c] = i; });
    var cache = CacheService.getScriptCache();
    var papelConfig = ctx.configuracao.papeis[ctx.papel];

    validas.forEach(function (alt) {
      resultados[alt.idEnvio] = gravarUmaAlteracao_(alt, {
        aba: aba, cabecalho: cabecalho, indice: indice, cache: cache, pessoa: pessoa, papel: ctx.papel,
        papelConfig: papelConfig, projeto: ctx.projeto, configuracao: ctx.configuracao, log: registrosDeLog,
      });
    });

    gravarLog_(ctx, registrosDeLog, cfg);
    SpreadsheetApp.flush();
  } finally {
    trava.releaseLock();
  }

  return { resultados: alteracoes.map(function (alt) { return resultados[alt.idEnvio]; }) };
}

/** Devolve o motivo da recusa, ou '' se a alteração está bem formada. */
function validarAlteracao_(alt, permitidos) {
  if (!alt || !alt.idEnvio || !alt.id || !alt.campos) return 'Alteração mal formada.';
  var colunas = Object.keys(alt.campos);
  if (!colunas.length) return 'Nenhum campo alterado.';
  for (var i = 0; i < colunas.length; i++) {
    var campo = permitidos[colunas[i]];
    var valor = String(alt.campos[colunas[i]] === null || alt.campos[colunas[i]] === undefined ? '' : alt.campos[colunas[i]]);
    if (!campo) return 'O seu papel não pode alterar ' + colunas[i] + '.';
    if (campo.tipo === 'lista' && valor && campo.opcoes.indexOf(valor) < 0) return 'Valor fora da lista em ' + colunas[i] + ': ' + valor;
    if (campo.tipo === 'data' && valor && !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return 'Data inválida em ' + colunas[i] + '.';
    if (valor.length > 5000) return 'Texto longo demais em ' + colunas[i] + '.';
  }
  return '';
}

function gravarUmaAlteracao_(alt, x) {
  var chaveEnvio = 'envio:' + x.projeto.codigo + ':' + alt.idEnvio;
  var jaGravado = x.cache.get(chaveEnvio);
  if (jaGravado) return { idEnvio: alt.idEnvio, situacao: 'OK', versao: Number(jaGravado) };

  var numeroLinha = acharLinhaPorId_(x.aba, x.indice.ID, alt.id);
  if (!numeroLinha) return recusar_(alt, x, 'Processo não encontrado (pode ter saído da lista).');

  var faixa = x.aba.getRange(numeroLinha, 1, 1, x.cabecalho.length);
  var valores = faixa.getValues()[0];
  var atual = {};
  x.cabecalho.forEach(function (c, i) { atual[c] = valores[i]; });

  if (!pertenceACarteira_(atual, x.pessoa, x.papelConfig)) return recusar_(alt, x, 'Este processo não está mais na sua carteira.');

  var versaoAtual = Number(atual.VERSAO) || 0;
  var colunaProcesso = x.configuracao.colunasTabela[0];
  if (versaoAtual !== Number(alt.versao)) {
    x.log.push([new Date(), alt.idEnvio, x.pessoa.email, x.pessoa.nome, x.papel, alt.id, atual[colunaProcesso], '', '', '', versaoAtual, 'CONFLITO', 'versão vista: ' + alt.versao]);
    return { idEnvio: alt.idEnvio, situacao: 'CONFLITO', atual: retratoParaOSite_(atual, x) };
  }

  var novaVersao = versaoAtual + 1;
  var agora = new Date();
  Object.keys(alt.campos).forEach(function (coluna) {
    var i = x.indice[coluna];
    if (i === undefined) return;
    var novo = alt.campos[coluna] === null || alt.campos[coluna] === undefined ? '' : alt.campos[coluna];
    x.log.push([agora, alt.idEnvio, x.pessoa.email, x.pessoa.nome, x.papel, alt.id, atual[colunaProcesso], coluna, paraTexto_(valores[i]), novo, novaVersao, 'OK', '']);
    valores[i] = novo;
  });
  valores[x.indice.VERSAO] = novaVersao;
  if (x.indice.ATUALIZADO_EM !== undefined) valores[x.indice.ATUALIZADO_EM] = agora;
  if (x.indice.ATUALIZADO_POR !== undefined) valores[x.indice.ATUALIZADO_POR] = x.pessoa.email;
  faixa.setValues([valores]);

  x.cache.put(chaveEnvio, String(novaVersao), 21600);   // 6 horas
  return { idEnvio: alt.idEnvio, situacao: 'OK', versao: novaVersao };
}

function recusar_(alt, x, motivo) {
  x.log.push([new Date(), alt.idEnvio, x.pessoa.email, x.pessoa.nome, x.papel, alt.id, '', '', '', '', '', 'RECUSADO', motivo]);
  return { idEnvio: alt.idEnvio, situacao: 'RECUSADO', motivo: motivo };
}

function acharLinhaPorId_(aba, indiceColunaId, id) {
  var ultima = aba.getLastRow();
  if (ultima < 2 || indiceColunaId === undefined) return 0;
  var achado = aba.getRange(2, indiceColunaId + 1, ultima - 1, 1)
    .createTextFinder(String(id)).matchEntireCell(true).findNext();
  return achado ? achado.getRow() : 0;
}

/** O que o site precisa para mostrar o conflito: valores atuais, quem e quando. */
function retratoParaOSite_(atual, x) {
  var r = { ID: String(atual.ID), VERSAO: Number(atual.VERSAO) || 0, ATUALIZADO_POR: atual.ATUALIZADO_POR || 'outra pessoa' };
  r.ATUALIZADO_EM_HORA = atual.ATUALIZADO_EM instanceof Date
    ? Utilities.formatDate(atual.ATUALIZADO_EM, Session.getScriptTimeZone(), 'dd/MM HH:mm') : '';
  x.configuracao.colunasTabela.concat(x.configuracao.campos.map(function (c) { return c.coluna; }))
    .forEach(function (c) { r[c] = paraTexto_(atual[c]); });
  return r;
}

// ---------------------------------------------------------------- LOG

/**
 * O log nunca é apagado. Ele fica em abas mensais (LOG_2026_12); quando uma
 * aba passa de LINHAS_POR_ABA_DE_LOG, abre-se LOG_2026_12_2, e assim por diante.
 * Se ID_PLANILHA_LOG estiver preenchido na aba PROJETO, o log vai para essa
 * outra planilha (recomendado quando a do projeto ficar grande).
 */
function gravarLog_(ctx, registros, cfg) {
  if (!registros.length) return;
  var planilhaLog = abrirPlanilha_(ctx.configuracao.idPlanilhaLog || ctx.projeto.idPlanilha);
  var aba = abaDeLogAtual_(planilhaLog, registros.length, Number(cfg.LINHAS_POR_ABA_DE_LOG));
  gravarBlocoNoFim_(aba, registros);
}

function abaDeLogAtual_(planilha, linhasNovas, limite) {
  var base = 'LOG_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy_MM');
  var nome = base;
  for (var n = 2; ; n++) {
    var aba = planilha.getSheetByName(nome);
    if (!aba) break;
    if (aba.getLastRow() + linhasNovas <= limite) return aba;
    nome = base + '_' + n;
  }
  var nova = garantirAba_(planilha, nome, CABECALHO_LOG);
  var registro = garantirAba_(planilha, 'ARQUIVOS_LOG', ['ABA', 'CRIADA_EM', 'PLANILHA']);
  registro.appendRow([nome, new Date(), planilha.getId()]);
  return nova;
}
