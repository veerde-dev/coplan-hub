/**
 * INSTALAÇÃO (rode estas funções pelo editor do Apps Script, uma vez)
 * ------------------------------------------------------------------
 * 1. instalarHub() ............. cria a planilha do HUB com todas as abas e
 *                                cadastra você como administrador.
 * 2. criarPlanilhaDeProjeto() .. cria a planilha de um projeto novo, já com
 *                                as abas de configuração, e registra no HUB
 *                                como EM_PREPARACAO. Edite os parâmetros em
 *                                exemploCriarProjeto() e rode-a.
 * 3. instalarGatilhos() ........ agenda atualizarResumos() a cada 15 minutos.
 *
 * Depois de criar, MOVA as planilhas para o Drive compartilhado da COPLAN
 * (arquivo do "Meu Drive" pertence à pessoa e some se a conta for desativada).
 */

var ABAS_DO_HUB = {
  PROJETOS: ['CODIGO', 'NOME', 'PUBLICO', 'ID_PLANILHA', 'RESPONSAVEL', 'SITUACAO', 'MENSAGEM', 'ORDEM'],
  PESSOAS: ['EMAIL', 'NOME', 'NOME_NAS_PLANILHAS', 'MATRICULA', 'SETOR', 'EXTERNO', 'ADMIN', 'SITUACAO', 'SOLICITADO_EM', 'APROVADO_POR', 'APROVADO_EM', 'OBSERVACAO'],
  DOCUMENTOS: ['ID', 'TITULO', 'SETOR', 'TIPO', 'DATA', 'LINK', 'VISIBILIDADE', 'ALVO', 'VERSAO', 'VIGENTE', 'PALAVRAS_CHAVE', 'CADASTRADO_POR', 'CADASTRADO_EM'],
  SETORES: ['NOME'],
  TIPOS_DOCUMENTO: ['NOME'],
  LOG_HUB: ['DATA_HORA', 'EMAIL', 'ACAO', 'ALVO', 'DETALHE'],
};

function instalarHub() {
  var props = PropertiesService.getScriptProperties();
  var ambiente = props.getProperty('AMBIENTE') || 'HOMOLOGACAO';
  var id = props.getProperty('ID_PLANILHA_HUB');
  var planilha = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('COPLAN HUB – ' + ambiente);
  var primeira = planilha.getSheets()[0];

  Object.keys(ABAS_DO_HUB).forEach(function (nome) { garantirAba_(planilha, nome, ABAS_DO_HUB[nome]); });
  if (primeira && !ABAS_DO_HUB[primeira.getName()] && primeira.getLastRow() === 0) planilha.deleteSheet(primeira);

  var eu = Session.getEffectiveUser().getEmail().toLowerCase();
  var pessoas = planilha.getSheetByName('PESSOAS');
  if (pessoas.getLastRow() < 2) {
    pessoas.appendRow(objetoParaLinha_(ABAS_DO_HUB.PESSOAS, {
      EMAIL: eu, NOME: 'Administrador(a) inicial', NOME_NAS_PLANILHAS: '', SETOR: 'COPLAN', EXTERNO: 'NÃO', ADMIN: 'SIM',
      SITUACAO: 'ATIVO', SOLICITADO_EM: new Date(), APROVADO_POR: 'instalação', APROVADO_EM: new Date(), OBSERVACAO: 'Criado por instalarHub()',
    }));
  }
  var setores = planilha.getSheetByName('SETORES');
  if (setores.getLastRow() < 2) ['COPLAN', 'Gabinete da CGJ', 'NAUJ', 'Secretaria Extraordinária'].forEach(function (s) { setores.appendRow([s]); });
  var tipos = planilha.getSheetByName('TIPOS_DOCUMENTO');
  if (tipos.getLastRow() < 2) ['Portaria', 'Nota técnica', 'Manual', 'Relatório', 'Ata', 'Modelo', 'Ofício'].forEach(function (t) { tipos.appendRow([t]); });

  props.setProperty('ID_PLANILHA_HUB', planilha.getId());
  props.setProperty('AMBIENTE', ambiente);
  console.log('HUB pronto: ' + planilha.getUrl());
  return planilha.getUrl();
}

/** Edite e rode esta função para criar um projeto novo. */
function exemploCriarProjeto() {
  criarPlanilhaDeProjeto('META5', 'Força-tarefa Meta 5', 'Servidores de secretaria · baixa definitiva', 'Coordenação Meta 5');
}

function criarPlanilhaDeProjeto(codigo, nome, publico, responsavel) {
  var cfg = config_();
  if (listarProjetosDoHub_(cfg).some(function (p) { return p.codigo === codigo; })) throw new Error('Já existe um projeto com o código ' + codigo);

  var planilha = SpreadsheetApp.create('COPLAN HUB – ' + codigo + ' – ' + cfg.AMBIENTE);
  var primeira = planilha.getSheets()[0];

  function aba(nomeAba, cabecalho, linhas) {
    var a = garantirAba_(planilha, nomeAba, cabecalho);
    if (linhas && linhas.length) a.getRange(2, 1, linhas.length, cabecalho.length).setValues(linhas);
    return a;
  }

  aba('PROJETO', ['CHAVE', 'VALOR'], [
    ['COLUNAS_TABELA', 'PROCESSO, UNIDADE, CLASSE, FASE-PROCESSO'],
    ['COLUNA_FASE', 'FASE-PROCESSO'],
    ['ID_PLANILHA_LOG', ''],
  ]);
  aba('PAPEIS', ['PAPEL', 'ROTULO', 'COLUNAS_DA_PESSOA', 'VE_TODOS'], [
    ['SERVIDOR', 'Servidor(a) de secretaria', 'SERVIDOR DE SECRETARIA, SERVIDOR DE SECRETARIA VOLANTE', 'NÃO'],
    ['COORDENADOR', 'Coordenação', '', 'SIM'],
  ]);
  aba('VINCULOS', ['EMAIL', 'PAPEL', 'OBSERVACAO'], []);
  aba('CAMPOS', ['COLUNA', 'ROTULO', 'TIPO', 'LISTA', 'PAPEIS_QUE_EDITAM', 'AJUDA', 'ORDEM'], [
    ['FASE-PROCESSO', 'Fase do processo', 'lista', 'ETIQUETAS', 'TODOS', '', 1],
    ['COMPLEMENTO', 'Complemento', 'lista', 'COMPLEMENTO', 'TODOS', '', 2],
    ['DATA PARA REANÁLISE', 'Data para reanálise', 'data', '', 'TODOS', '', 3],
    ['OBSERVAÇÃO', 'Observação', 'textoLongo', '', 'TODOS', 'Opcional.', 4],
  ]);
  aba('ETIQUETAS', ['ETIQUETA', 'CATEGORIA', 'ATIVA'], [
    ['BAIXA DEFINITIVA', 'VERDE', 'SIM'], ['ARQUIVO PROVISÓRIO', 'VERDE', 'SIM'], ['SUSPENSO', 'VERDE', 'SIM'],
    ['EVOLUÇÃO DE CLASSE', 'VERDE', 'SIM'], ['REMESSA PARA O 2º GRAU', 'VERDE', 'SIM'],
    ['BAIXA PELA UNIDADE DE ORIGEM', 'ROXA', 'SIM'],
    ['EM CUMPRIMENTO PELA SECRETARIA', 'ANDAMENTO', 'SIM'], ['CONCLUSO', 'ANDAMENTO', 'SIM'], ['PRONTO PARA RESOLUÇÃO', 'ANDAMENTO', 'SIM'],
  ]);
  aba('LISTAS', ['LISTA', 'VALOR'], [
    ['COMPLEMENTO', 'AGUARDANDO PRAZO'], ['COMPLEMENTO', 'AGUARDANDO DEVOLUÇÃO DE AR'], ['COMPLEMENTO', 'EXPEDIR GUIA DE EXECUÇÃO'],
  ]);
  var colunasProcessos = ['ID', 'VERSAO', 'ATUALIZADO_EM', 'ATUALIZADO_POR', 'PROCESSO', 'UNIDADE', 'CLASSE',
    'SERVIDOR DE SECRETARIA', 'SERVIDOR DE SECRETARIA VOLANTE', 'FASE-PROCESSO', 'COMPLEMENTO', 'DATA PARA REANÁLISE', 'OBSERVAÇÃO'];
  aba('PROCESSOS', colunasProcessos, []);
  aba('RESOLVIDOS', colunasProcessos.concat(['DATA DA RETIRADA']), []);
  aba('RESUMO', ['CHAVE', 'VALOR'], [['TOTAL', 0], ['SEM_ETIQUETA', 0]]);
  if (primeira && primeira.getLastRow() === 0) planilha.deleteSheet(primeira);

  var hub = abaDoHub_(cfg, 'PROJETOS');
  hub.appendRow(objetoParaLinha_(ABAS_DO_HUB.PROJETOS, {
    CODIGO: codigo, NOME: nome, PUBLICO: publico, ID_PLANILHA: planilha.getId(), RESPONSAVEL: responsavel,
    SITUACAO: 'EM_PREPARACAO', MENSAGEM: 'Projeto em preparação.', ORDEM: hub.getLastRow(),
  }));
  console.log('Projeto ' + codigo + ' criado: ' + planilha.getUrl());
  return planilha.getUrl();
}

function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'atualizarResumos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizarResumos').timeBased().everyMinutes(15).create();
  console.log('Gatilho de resumo instalado (a cada 15 minutos).');
}
