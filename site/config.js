/**
 * CONFIGURAÇÃO
 * ------------------------------------------------------------------
 * O COPLAN HUB roda de dois jeitos, e descobre sozinho qual:
 *
 * 1. DENTRO DO GOOGLE (o normal): a página é servida pelo Apps Script
 *    (backend/src/Pagina.html, montada a partir desta pasta) e incorporada
 *    no Google Sites. A pessoa já está logada na conta do tribunal: não há
 *    tela de login. O servidor injeta window.COPLAN com o ambiente
 *    (HOMOLOGACAO ou PRODUCAO) e a tela inicial.
 *
 * 2. DEMONSTRAÇÃO: abrindo a pasta site/ direto no computador
 *    (ABRIR_SITE_LOCAL.bat), as respostas vêm de js/demo/servidor-demo.js,
 *    com dados fictícios. Serve para ver e testar as telas.
 */

const injetado = (typeof window !== 'undefined' && window.COPLAN) || null;
const dentroDoGoogle = Boolean(injetado && window.google && window.google.script);

const NOMES_DOS_AMBIENTES = { PRODUCAO: 'Produção', HOMOLOGACAO: 'Homologação' };

export const CONFIG = Object.freeze({
  modo: dentroDoGoogle ? 'google' : 'demo',
  modoDemo: !dentroDoGoogle,
  ambiente: dentroDoGoogle ? String(injetado.ambiente || 'PRODUCAO').toLowerCase() : 'demonstracao',
  nome: dentroDoGoogle ? (NOMES_DOS_AMBIENTES[injetado.ambiente] || injetado.ambiente) : 'Demonstração',
  // Tela de abertura pedida no endereço (ex.: .../exec?tela=documentos).
  telaInicial: (injetado && injetado.tela) || '',
  // true = incorporado no Google Sites: o cabeçalho fica mais enxuto (o Site já mostra a marca).
  incorporado: Boolean(injetado && injetado.incorporado),
  dominioInstitucional: 'tjma.jus.br',
  // Quanto tempo esperar entre as novas tentativas de envio (em segundos).
  esperasDeNovaTentativa: [1, 2, 4, 8, 15, 30],
});
