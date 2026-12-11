/**
 * ADMINISTRAÇÃO DO HUB
 * ------------------------------------------------------------------
 * - painel: projetos (com situação), pedidos de acesso, totais
 * - manutenção sob demanda: ATIVO, SOMENTE_LEITURA, BLOQUEADO
 * - aprovação ou recusa de pedidos de acesso (aba PESSOAS)
 * - atualizarResumos(): roda por gatilho e preenche a aba RESUMO de cada
 *   projeto com os números dos cartões da tela inicial.
 */

var SITUACOES_VALIDAS = ['ATIVO', 'SOMENTE_LEITURA', 'BLOQUEADO', 'EM_PREPARACAO'];

function acaoAdminPainel_(pessoa, dados, cfg) {
  exigirAdmin_(pessoa);
  var projetos = listarProjetosDoHub_(cfg).map(function (p) {
    var pessoas = 0;
    try { pessoas = Object.keys(lerConfigProjeto_(p, cfg).vinculos).length; } catch (e) { /* planilha ainda não pronta */ }
    return {
      codigo: p.codigo, nome: p.nome, situacao: p.situacao, mensagem: p.mensagem, responsavel: p.responsavel,
      pessoas: pessoas, linkPlanilha: 'https://docs.google.com/spreadsheets/d/' + p.idPlanilha,
    };
  });
  var cadastro = lerTabela_(abaDoHub_(cfg, 'PESSOAS')).linhas;
  return {
    projetos: projetos,
    pendentes: cadastro
      .filter(function (l) { return String(l.SITUACAO).toUpperCase() === 'AGUARDANDO'; })
      .map(function (l) { return { email: normalizarEmail_(l.EMAIL), nome: l.NOME, motivo: simNao_(l.EXTERNO) ? 'conta externa' : 'conta institucional' }; }),
    totais: {
      pessoas: cadastro.filter(function (l) { return String(l.SITUACAO).toUpperCase() === 'ATIVO'; }).length,
      externos: cadastro.filter(function (l) { return String(l.SITUACAO).toUpperCase() === 'ATIVO' && simNao_(l.EXTERNO); }).length,
    },
  };
}

function acaoAdminManutencao_(pessoa, dados, cfg) {
  exigirAdmin_(pessoa);
  if (SITUACOES_VALIDAS.indexOf(dados.situacao) < 0) throw erroApi_('DADOS_INVALIDOS', 'Situação inválida.');
  var projeto = buscarProjeto_(cfg, dados.projeto);
  var aba = abaDoHub_(cfg, 'PROJETOS');
  var cabecalho = lerTabela_(aba).cabecalho;
  aba.getRange(projeto._linha, cabecalho.indexOf('SITUACAO') + 1).setValue(dados.situacao);
  if (dados.mensagem !== undefined && dados.mensagem !== '') {
    aba.getRange(projeto._linha, cabecalho.indexOf('MENSAGEM') + 1).setValue(dados.mensagem);
  }
  registrarLogHub_(cfg, pessoa.email, 'MANUTENCAO', projeto.codigo, dados.situacao + ' – ' + (dados.mensagem || ''));
  return {};
}

function acaoAdminDecidirAcesso_(pessoa, dados, cfg) {
  exigirAdmin_(pessoa);
  var aba = abaDoHub_(cfg, 'PESSOAS');
  var tabela = lerTabela_(aba);
  var linha = tabela.linhas.filter(function (l) { return normalizarEmail_(l.EMAIL) === normalizarEmail_(dados.email); })[0];
  if (!linha) throw erroApi_('DADOS_INVALIDOS', 'Pedido não encontrado.');
  function gravar(coluna, valor) { aba.getRange(linha._linha, tabela.cabecalho.indexOf(coluna) + 1).setValue(valor); }
  gravar('SITUACAO', dados.aprovar ? 'ATIVO' : 'RECUSADO');
  gravar('APROVADO_POR', pessoa.email);
  gravar('APROVADO_EM', new Date());
  registrarLogHub_(cfg, pessoa.email, dados.aprovar ? 'ACESSO_APROVADO' : 'ACESSO_RECUSADO', dados.email, '');
  return {};
}

/**
 * Atualiza a aba RESUMO de cada projeto (TOTAL, SEM_ETIQUETA, VERDE, ROXA, ANDAMENTO).
 * Instale o gatilho uma vez com instalarGatilhos() (09_Instalacao.js).
 */
function atualizarResumos() {
  var cfg = config_();
  listarProjetosDoHub_(cfg).forEach(function (projeto) {
    try {
      var c = montarConfigProjeto_(projeto);
      var categorias = {};
      c.etiquetas.forEach(function (e) { categorias[e.valor] = e.categoria; });
      var planilha = abrirPlanilha_(projeto.idPlanilha);
      var linhas = lerTabela_(planilha.getSheetByName('PROCESSOS')).linhas.filter(function (l) { return l.ID; });
      var conta = { TOTAL: linhas.length, SEM_ETIQUETA: 0, VERDE: 0, ROXA: 0, ANDAMENTO: 0 };
      linhas.forEach(function (l) {
        var fase = String(l[c.colunaFase] || '').trim();
        if (!fase) conta.SEM_ETIQUETA++;
        else conta[categorias[fase] || 'ANDAMENTO']++;
      });
      var resumo = garantirAba_(planilha, 'RESUMO', ['CHAVE', 'VALOR']);
      var valores = Object.keys(conta).map(function (k) { return [k, conta[k]]; });
      valores.push(['ATUALIZADO_EM', new Date()]);
      resumo.getRange(2, 1, valores.length, 2).setValues(valores);
    } catch (e) {
      console.error('Resumo de ' + projeto.codigo + ': ' + e);
    }
  });
}
