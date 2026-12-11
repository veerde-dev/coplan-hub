/**
 * CONFIGURAÇÃO DO BACKEND
 * ------------------------------------------------------------------
 * Os valores ficam nas "Propriedades do script" (Apps Script > Configurações
 * do projeto > Propriedades do script), e NÃO no código. Assim o mesmo
 * código serve para homologação e produção: cada implantação tem as suas
 * propriedades.
 *
 * Propriedades obrigatórias:
 *   AMBIENTE ............. HOMOLOGACAO ou PRODUCAO
 *   ID_PLANILHA_HUB ...... ID da planilha do HUB (rode instalarHub() para criar)
 *   GOOGLE_CLIENT_ID ..... o mesmo ID de cliente OAuth do site (config.js)
 *
 * Propriedades opcionais:
 *   DOMINIO_INSTITUCIONAL  padrão: tjma.jus.br
 *   SOMENTE_INSTITUCIONAL  padrão: SIM – só entram contas Google do domínio institucional.
 *                          NÃO – contas externas também podem pedir acesso (aprovação do admin).
 *   TOKEN_DE_TESTE ....... só em HOMOLOGACAO: libera o teste de carga (texto longo e secreto)
 *   URL_DA_API ........... só para o teste de carga: o endereço /exec da implantação de homologação
 */

var CONFIG_PADRAO = {
  DOMINIO_INSTITUCIONAL: 'tjma.jus.br',
  SOMENTE_INSTITUCIONAL: 'SIM',
  ESPERA_TRAVA_MS: 25000,          // quanto uma gravação espera na fila antes de responder OCUPADO
  LINHAS_POR_ABA_DE_LOG: 300000,   // ao passar disso, o log abre uma aba nova no mesmo mês
  CACHE_TOKEN_SEG: 600,            // por quanto tempo um token já conferido fica em cache
  CACHE_CONFIG_SEG: 300,           // por quanto tempo a configuração de um projeto fica em cache
};

function config_() {
  var props = PropertiesService.getScriptProperties().getProperties();
  var cfg = {};
  Object.keys(CONFIG_PADRAO).forEach(function (k) { cfg[k] = CONFIG_PADRAO[k]; });
  Object.keys(props).forEach(function (k) { cfg[k] = props[k]; });
  ['AMBIENTE', 'ID_PLANILHA_HUB', 'GOOGLE_CLIENT_ID'].forEach(function (k) {
    if (!cfg[k]) throw erroApi_('CONFIGURACAO', 'Falta a propriedade do script ' + k + '. Veja docs/PUBLICACAO.md.');
  });
  return cfg;
}

/** Erro "conhecido": vira { ok:false, erro:{codigo, mensagem} } na resposta. */
function erroApi_(codigo, mensagem) {
  var e = new Error(mensagem);
  e.codigoApi = codigo;
  return e;
}
