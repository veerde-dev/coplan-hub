/**
 * PORTA DE ENTRADA DA API
 * ------------------------------------------------------------------
 * O site (Cloudflare Pages) envia um POST com:
 *   { acao: 'projeto.salvar', token: '<token do Google>', dados: {...} }
 * e recebe:
 *   { ok: true, dados: {...} }   ou   { ok: false, erro: { codigo, mensagem } }
 *
 * Para criar uma ação nova:
 *   1. escreva a função (ex.: em 06_Projetos.js), recebendo (pessoa, dados);
 *   2. registre-a em acoes_(), logo abaixo;
 *   3. documente-a em docs/API.md.
 *
 * (A lista fica dentro de uma função porque o Apps Script carrega os
 * arquivos em ordem: as funções dos arquivos seguintes ainda não existem
 * quando este arquivo é lido.)
 */

function acoes_() {
  return {
    'sessao.iniciar': acaoSessaoIniciar_,
    'hub.painel': acaoHubPainel_,
    'documentos.listar': acaoDocumentosListar_,
    'documentos.salvar': acaoDocumentosSalvar_,
    'projeto.abrir': acaoProjetoAbrir_,
    'projeto.salvar': acaoProjetoSalvar_,
    'admin.painel': acaoAdminPainel_,
    'admin.manutencao': acaoAdminManutencao_,
    'admin.decidirAcesso': acaoAdminDecidirAcesso_,
  };
}

function doPost(e) {
  var resposta;
  try {
    var pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var funcao = acoes_()[pedido.acao];
    if (!funcao) throw erroApi_('ACAO_DESCONHECIDA', 'Ação desconhecida: ' + pedido.acao);
    var cfg = config_();
    var pessoa = identificarPessoa_(pedido.token, cfg);
    resposta = { ok: true, dados: funcao(pessoa, pedido.dados || {}, cfg) };
  } catch (erro) {
    resposta = { ok: false, erro: traduzirErro_(erro) };
  }
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}

/** Abrir o endereço da API no navegador mostra se ela está no ar. */
function doGet() {
  var cfg = PropertiesService.getScriptProperties().getProperties();
  return ContentService.createTextOutput(JSON.stringify({
    ok: true, servico: 'COPLAN HUB – API', ambiente: cfg.AMBIENTE || '(não configurado)',
  })).setMimeType(ContentService.MimeType.JSON);
}

/** Transforma qualquer erro em { codigo, mensagem } que o site entende. */
function traduzirErro_(erro) {
  if (erro && erro.codigoApi) return { codigo: erro.codigoApi, mensagem: erro.message };
  var texto = String((erro && erro.message) || erro);
  if (/too many|simultaneous|simultâneas|Service invoked too many/i.test(texto)) {
    return { codigo: 'LIMITE_EXECUCOES', mensagem: 'Muitas gravações ao mesmo tempo. A alteração será reenviada.' };
  }
  if (/Lock|trava|timed out/i.test(texto)) {
    return { codigo: 'OCUPADO', mensagem: 'Servidor ocupado. A alteração será reenviada.' };
  }
  console.error(erro && erro.stack ? erro.stack : texto);
  return { codigo: 'ERRO_SERVIDOR', mensagem: 'Erro no servidor: ' + texto };
}
