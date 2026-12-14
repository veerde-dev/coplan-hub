/**
 * ROTEADOR
 * ------------------------------------------------------------------
 * Cada tela tem um endereço depois do "#", por exemplo:
 *   #/inicio   #/documentos   #/projeto/META5   #/admin
 * Usar o "#" permite hospedar em qualquer serviço de site estático (Cloudflare Pages) sem configuração de servidor.
 *
 * Uso (em app.js):
 *   rota('/projeto/:codigo', telaProjeto)
 *   iniciarRoteador(raiz, { antesDeCadaTela })
 */

const rotas = [];

export function rota(padrao, tela) {
  // '/projeto/:codigo' vira a expressão ^/projeto/([^/]+)$
  const nomes = [];
  const regex = new RegExp('^' + padrao.replace(/:(\w+)/g, (_, nome) => { nomes.push(nome); return '([^/]+)'; }) + '$');
  rotas.push({ padrao, regex, nomes, tela });
}

export function irPara(caminho) {
  if (window.location.hash === '#' + caminho) mostrarTelaAtual();
  else window.location.hash = caminho;
}

export function caminhoAtual() {
  return window.location.hash.replace(/^#/, '') || '/inicio';
}

let raizApp = null;
let opcoes = {};

async function mostrarTelaAtual() {
  const caminho = caminhoAtual();
  const encontrada = rotas.find((r) => r.regex.test(caminho));
  if (!encontrada) return irPara('/inicio');

  const valores = caminho.match(encontrada.regex).slice(1).map(decodeURIComponent);
  const parametros = Object.fromEntries(encontrada.nomes.map((nome, i) => [nome, valores[i]]));

  if (opcoes.antesDeCadaTela) {
    const desvio = await opcoes.antesDeCadaTela(caminho);
    if (desvio && desvio !== caminho) return irPara(desvio);
  }
  window.scrollTo(0, 0);
  // Cada tela recebe uma área nova: assim os ouvintes de clique da tela
  // anterior são descartados junto com ela.
  const area = document.createElement('div');
  raizApp.replaceChildren(area);
  await encontrada.tela(area, parametros);
}

export function iniciarRoteador(raiz, opcoesRoteador = {}) {
  raizApp = raiz;
  opcoes = opcoesRoteador;
  window.addEventListener('hashchange', mostrarTelaAtual);
  return mostrarTelaAtual();
}
