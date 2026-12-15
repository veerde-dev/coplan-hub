/**
 * CONFIGURAÇÃO DO BACKEND
 * ------------------------------------------------------------------
 * Os valores ficam nas "Propriedades do script" (Apps Script > Configurações
 * do projeto > Propriedades do script), e NÃO no código. Assim o mesmo
 * código serve para homologação e produção: cada implantação tem as suas
 * propriedades.
 *
 * Propriedades (criadas sozinhas na instalação pelo navegador):
 *   ID_PLANILHA_HUB ...... ID da planilha do HUB
 *   AMBIENTE ............. opcional: HOMOLOGACAO ou PRODUCAO (o Publicador já informa)
 *
 * Propriedades opcionais:
 *   DOMINIO_INSTITUCIONAL  padrão: tjma.jus.br
 *   URL_DA_API ........... só para o teste de carga: o endereço /exec da implantação de homologação
 */

var CONFIG_PADRAO = {
  DOMINIO_INSTITUCIONAL: 'tjma.jus.br',
  ESPERA_TRAVA_MS: 25000,          // quanto uma gravação espera na fila antes de responder OCUPADO
  LINHAS_POR_ABA_DE_LOG: 300000,   // ao passar disso, o log abre uma aba nova no mesmo mês
  CACHE_CONFIG_SEG: 300,           // por quanto tempo a configuração de um projeto fica em cache
};

/**
 * HOMOLOGACAO ou PRODUCAO. Vem da propriedade AMBIENTE, se existir; senão,
 * do arquivo 00_Ambiente que o Publicador acrescenta ao enviar o pacote.
 */
function ambienteAtual_() {
  var propriedade = PropertiesService.getScriptProperties().getProperty('AMBIENTE');
  if (propriedade) return propriedade;
  return typeof AMBIENTE_DO_PACOTE !== 'undefined' ? AMBIENTE_DO_PACOTE : 'HOMOLOGACAO';
}

function config_() {
  var props = PropertiesService.getScriptProperties().getProperties();
  var cfg = {};
  Object.keys(CONFIG_PADRAO).forEach(function (k) { cfg[k] = CONFIG_PADRAO[k]; });
  Object.keys(props).forEach(function (k) { cfg[k] = props[k]; });
  cfg.AMBIENTE = ambienteAtual_();
  if (!cfg.ID_PLANILHA_HUB) {
    throw erroApi_('NAO_INSTALADO', 'O COPLAN HUB ainda não foi instalado neste ambiente.');
  }
  return cfg;
}

/** Erro "conhecido": vira { ok:false, erro:{codigo, mensagem} } na resposta. */
function erroApi_(codigo, mensagem) {
  var e = new Error(mensagem);
  e.codigoApi = codigo;
  return e;
}
