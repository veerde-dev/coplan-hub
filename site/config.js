/**
 * CONFIGURAÇÃO DOS AMBIENTES
 * ------------------------------------------------------------------
 * Este é o ÚNICO arquivo que muda entre homologação e produção.
 *
 * O site é publicado no Cloudflare Workers, direto do GitHub (wrangler.jsonc):
 * - branch main    -> produção    (https://coplan-hub.<subdominio>.workers.dev ou o domínio próprio)
 * - branch homolog -> homologação (https://homolog-coplan-hub.<subdominio>.workers.dev)
 * O ambiente é escolhido automaticamente pelo endereço. Qualquer outra
 * prévia do Cloudflare (<algo>-coplan-hub.…workers.dev) também conta como homologação.
 *
 * API_URL ............ endereço da implantação do Apps Script (termina em /exec).
 *                      Vazio = MODO DEMONSTRAÇÃO (dados fictícios, nada é gravado).
 * GOOGLE_CLIENT_ID ... ID do cliente OAuth "Aplicativo da Web" criado no Google Cloud
 *                      (veja docs/PUBLICACAO.md). Não é segredo: pode ficar no código.
 */

const NOME_DO_SITE = 'coplan-hub';   // o "name" do wrangler.jsonc

const AMBIENTES = {
  producao: {
    nome: 'Produção',
    API_URL: '',
    GOOGLE_CLIENT_ID: '',
  },
  homologacao: {
    nome: 'Homologação',
    API_URL: '',
    GOOGLE_CLIENT_ID: '',
  },
  desenvolvimento: {
    nome: 'Desenvolvimento (computador local)',
    API_URL: '',            // deixe vazio para testar com dados fictícios
    GOOGLE_CLIENT_ID: '',
  },
};

function descobrirAmbiente() {
  const { hostname, pathname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'desenvolvimento';
  if (hostname.startsWith('homolog-') || hostname.startsWith('homolog.')) return 'homologacao';
  // prévias do Cloudflare: <branch ou código>-coplan-hub.<subdominio>.workers.dev
  if (hostname.endsWith('.workers.dev') && !hostname.startsWith(NOME_DO_SITE + '.')) return 'homologacao';
  if (pathname.includes('/homolog/')) return 'homologacao';
  return 'producao';
}

const ambiente = descobrirAmbiente();

export const CONFIG = Object.freeze({
  ...AMBIENTES[ambiente],
  ambiente,
  modoDemo: !AMBIENTES[ambiente].API_URL,
  dominioInstitucional: 'tjma.jus.br',
  // true = só entram contas @tjma.jus.br (o backend confere de novo; isto só ajusta as telas).
  somenteInstitucional: true,
  // Quanto tempo esperar entre as novas tentativas de envio (em segundos).
  esperasDeNovaTentativa: [1, 2, 4, 8, 15, 30],
});
