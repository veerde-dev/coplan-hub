/**
 * LOGIN COM GOOGLE (Google Identity Services)
 * ------------------------------------------------------------------
 * O Google devolve um "token de identidade" (ID token) assinado, que diz
 * quem é a pessoa (e-mail, nome). O site envia esse token em toda chamada
 * à API, e o backend confere a assinatura com o Google antes de responder.
 * Nenhuma senha passa pelo portal.
 *
 * O token vale cerca de 1 hora. Quando vence, pedirNovoToken() pede outro
 * ao Google sem a pessoa precisar clicar de novo (se ela continua logada).
 */

import { CONFIG } from '../../config.js';

let aoReceberToken = null;
let iniciado = false;

function esperarBibliotecaDoGoogle() {
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    (function verificar() {
      if (window.google && window.google.accounts && window.google.accounts.id) return resolve(window.google.accounts.id);
      if (Date.now() - inicio > 10000) return reject(new Error('Não foi possível carregar o login do Google.'));
      setTimeout(verificar, 100);
    })();
  });
}

async function iniciar() {
  const gsi = await esperarBibliotecaDoGoogle();
  if (!iniciado) {
    gsi.initialize({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      callback: (resposta) => aoReceberToken && aoReceberToken(resposta.credential),
      auto_select: true,
      // Sugere ao Google mostrar só contas do domínio. Quem garante a regra é o backend.
      ...(CONFIG.somenteInstitucional ? { hd: CONFIG.dominioInstitucional } : {}),
      use_fedcm_for_prompt: true,
    });
    iniciado = true;
  }
  return gsi;
}

/** Desenha o botão "Fazer login com o Google" dentro do elemento. */
export async function desenharBotaoGoogle(elemento, quandoEntrar) {
  aoReceberToken = quandoEntrar;
  const gsi = await iniciar();
  gsi.renderButton(elemento, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'pt-BR', width: 300 });
}

/** Pede um token novo em silêncio. Resolve com o token ou com null. */
export async function pedirNovoToken() {
  const gsi = await iniciar();
  return new Promise((resolve) => {
    const tempo = setTimeout(() => resolve(null), 15000);
    aoReceberToken = (token) => { clearTimeout(tempo); resolve(token); };
    gsi.prompt((aviso) => {
      if (aviso.isNotDisplayed && aviso.isNotDisplayed()) { clearTimeout(tempo); resolve(null); }
    });
  });
}

export async function sairDoGoogle() {
  try { (await iniciar()).disableAutoSelect(); } catch { /* sem login do Google (modo demonstração) */ }
}
