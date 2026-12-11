/**
 * COMUNICAÇÃO COM O BACKEND (Apps Script)
 * ------------------------------------------------------------------
 * Toda conversa com as planilhas passa por chamar(acao, dados).
 * A lista completa de ações está em docs/API.md.
 *
 * Formato enviado:   { acao: 'projeto.abrir', token: '<token do Google>', dados: {...} }
 * Formato recebido:  { ok: true, dados: {...} }  ou  { ok: false, erro: { codigo, mensagem } }
 *
 * No MODO DEMONSTRAÇÃO (API_URL vazio em config.js) as respostas vêm de
 * js/demo/servidor-demo.js, com dados fictícios, sem tocar em planilha nenhuma.
 */

import { CONFIG } from '../../config.js';
import { sessao, guardarSessao } from './sessao.js';
import { pedirNovoToken } from './login-google.js';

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

async function enviar(acao, dados) {
  const corpo = { acao, token: sessao() && sessao().token, dados: dados || {} };

  if (CONFIG.modoDemo) {
    const { responderDemo } = await import('../demo/servidor-demo.js');
    return responderDemo(corpo);
  }

  let resposta;
  try {
    // "text/plain" evita a checagem prévia de CORS, que o Apps Script não atende.
    resposta = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi('SEM_CONEXAO', 'Sem resposta do servidor.');
  }
  if (!resposta.ok) throw new ErroApi('ERRO_SERVIDOR', 'O servidor respondeu com erro ' + resposta.status + '.');

  try {
    return await resposta.json();
  } catch {
    throw new ErroApi('ERRO_SERVIDOR', 'Resposta do servidor em formato inesperado.');
  }
}

export async function chamar(acao, dados) {
  let resposta = await enviar(acao, dados);

  // Token vencido: pede outro ao Google e tenta uma vez mais.
  if (!resposta.ok && resposta.erro && resposta.erro.codigo === 'SESSAO_EXPIRADA' && !CONFIG.modoDemo) {
    const novo = await pedirNovoToken();
    if (novo) {
      guardarSessao({ token: novo });
      resposta = await enviar(acao, dados);
    }
  }

  if (!resposta.ok) {
    const erro = resposta.erro || {};
    throw new ErroApi(erro.codigo || 'ERRO', erro.mensagem || 'Erro desconhecido.');
  }
  return resposta.dados;
}
