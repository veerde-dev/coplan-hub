/**
 * PORTA DE ENTRADA
 * ------------------------------------------------------------------
 * doGet(e) .... abre o COPLAN HUB: devolve a página (Pagina.html, montada a
 *               partir da pasta site/ por ferramentas/montar-pagina.js).
 *               É este endereço (/exec) que vai incorporado no Google Sites.
 *               Parâmetros opcionais no endereço:
 *                 ?tela=documentos     abre direto numa tela (inicio, documentos, admin, projeto/META5)
 *                 ?incorporado=1       cabeçalho enxuto, para dentro do Google Sites
 *                 ?status=1            só mostra se o serviço está no ar (texto JSON)
 *
 * api(texto) .. chamada pela página com google.script.run.api(...).
 *               Recebe { acao, dados } e devolve { ok, dados } ou { ok:false, erro }.
 *               Quem está chamando vem da conta Google (02_Autenticacao.js).
 *
 * doPost(e) ... a mesma API por HTTP. Só é usada pelo teste de carga
 *               (10_TesteDeCarga.js), que precisa de chamadas simultâneas de verdade.
 *
 * Para criar uma ação nova:
 *   1. escreva a função (ex.: em 06_Projetos.js), recebendo (pessoa, dados, cfg);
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
    'admin.criarProjeto': acaoAdminCriarProjeto_,
  };
}

/** Executa uma ação e devolve o objeto de resposta (nunca lança erro). */
function executarPedido_(pedido) {
  try {
    // A instalação roda antes de existir a planilha do HUB (veja 09_Instalacao.js).
    if (pedido && pedido.acao === 'instalacao.instalar') return { ok: true, dados: acaoInstalar_() };
    var funcao = acoes_()[pedido && pedido.acao];
    if (!funcao) throw erroApi_('ACAO_DESCONHECIDA', 'Ação desconhecida: ' + (pedido && pedido.acao));
    var cfg = config_();
    var pessoa = identificarPessoa_(cfg);
    return { ok: true, dados: funcao(pessoa, pedido.dados || {}, cfg) };
  } catch (erro) {
    return { ok: false, erro: traduzirErro_(erro) };
  }
}

/** Chamada pela página (google.script.run.api). Texto JSON entra, texto JSON sai. */
function api(texto) {
  var pedido;
  try { pedido = JSON.parse(texto || '{}'); } catch (e) { pedido = {}; }
  return JSON.stringify(executarPedido_(pedido));
}

function doPost(e) {
  var pedido;
  try { pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (erro) { pedido = {}; }
  return ContentService.createTextOutput(JSON.stringify(executarPedido_(pedido))).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var parametros = (e && e.parameter) || {};
  var ambiente = ambienteAtual_();

  if (parametros.status) {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, servico: 'COPLAN HUB', ambiente: ambiente }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  var tela = String(parametros.tela || '').replace(/[^A-Za-z0-9/_-]/g, '');
  var pagina = HtmlService.createTemplateFromFile('Pagina');
  pagina.dadosIniciais = JSON.stringify({
    ambiente: ambiente,
    tela: tela,
    incorporado: parametros.incorporado === '1',
  });
  return pagina.evaluate()
    .setTitle('COPLAN HUB – Corregedoria Geral da Justiça do Maranhão')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    // Permite incorporar a página no Google Sites (ou em outra página do tribunal).
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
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
