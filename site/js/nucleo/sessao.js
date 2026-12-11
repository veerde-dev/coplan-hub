/**
 * SESSÃO DA PESSOA
 * ------------------------------------------------------------------
 * Guarda quem entrou e o token do Google, só enquanto a aba estiver aberta
 * (sessionStorage). Ao fechar a aba, é preciso entrar de novo.
 */

import { CONFIG } from '../../config.js';

const CHAVE = 'coplan-hub:sessao:' + CONFIG.ambiente;

let atual = carregar();

function carregar() {
  try { return JSON.parse(sessionStorage.getItem(CHAVE)) || null; } catch { return null; }
}

export function sessao() {
  return atual;
}

export function estaLogado() {
  return Boolean(atual && atual.pessoa);
}

export function guardarSessao(dados) {
  atual = { ...atual, ...dados };
  try { sessionStorage.setItem(CHAVE, JSON.stringify(atual)); } catch { /* navegador sem armazenamento */ }
}

export function encerrarSessao() {
  atual = null;
  try { sessionStorage.removeItem(CHAVE); } catch { /* ignora */ }
}
