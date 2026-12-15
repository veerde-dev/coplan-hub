/**
 * COMUNICAÇÃO COM O BACKEND (Apps Script)
 * ------------------------------------------------------------------
 * Toda conversa com as planilhas passa por chamar(acao, dados).
 * A lista completa de ações está em docs/API.md.
 *
 * Dentro do Google, a chamada usa google.script.run.api(texto), que executa
 * a função api() do backend já sabendo quem é a pessoa (a conta Google
 * dela). Nenhuma senha ou token passa pelo site.
 *
 * Formato enviado:   { acao: 'projeto.abrir', dados: {...} }
 * Formato recebido:  { ok: true, dados: {...} }  ou  { ok: false, erro: { codigo, mensagem } }
 *
 * No MODO DEMONSTRAÇÃO, as respostas vêm de js/demo/servidor-demo.js.
 */

import { CONFIG } from '../../config.js';
import { sessao } from './sessao.js';

export class ErroApi extends Error {
  constructor(codigo, mensagem) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/** Erros em que vale a pena tentar de novo mais tarde (a alteração não foi perdida). */
export function erroTemporario(erro) {
  return ['SEM_CONEXAO', 'OCUPADO', 'LIMITE_EXECUCOES', 'ERRO_SERVIDOR'].includes(erro && erro.codigo);
}

/** Chama a função api() do backend pelo google.script.run. */
function chamarAppsScript(corpo) {
  return new Promise((resolve) => {
    window.google.script.run
      .withSuccessHandler((texto) => {
        try { resolve(JSON.parse(texto)); } catch { resolve({ ok: false, erro: { codigo: 'ERRO_SERVIDOR', mensagem: 'Resposta em formato inesperado.' } }); }
      })
      .withFailureHandler((erro) => {
        // Falha de rede ou do próprio Google (ex.: limite de execuções): é temporária.
        const texto = String((erro && erro.message) || erro || '');
        const codigo = /too many|simultaneous|simultâneas/i.test(texto) ? 'LIMITE_EXECUCOES' : 'SEM_CONEXAO';
        resolve({ ok: false, erro: { codigo, mensagem: texto || 'Sem resposta do servidor.' } });
      })
      .api(JSON.stringify(corpo));
  });
}

async function enviar(acao, dados) {
  const corpo = { acao, dados: dados || {} };
  if (CONFIG.modoDemo) {
    const { responderDemo } = await import('../demo/servidor-demo.js');
    return responderDemo({ ...corpo, token: sessao() && sessao().token });
  }
  return chamarAppsScript(corpo);
}

export async function chamar(acao, dados) {
  const resposta = await enviar(acao, dados);
  if (!resposta.ok) {
    const erro = resposta.erro || {};
    throw new ErroApi(erro.codigo || 'ERRO', erro.mensagem || 'Erro desconhecido.');
  }
  return resposta.dados;
}
