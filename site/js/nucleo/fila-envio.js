/**
 * FILA DE ENVIO DAS ALTERAÇÕES
 * ------------------------------------------------------------------
 * É o que garante que nenhuma alteração se perde sem aviso:
 *
 * 1. Toda alteração entra primeiro nesta fila, que fica guardada no
 *    navegador (localStorage). Mesmo que a aba feche, ela continua lá.
 * 2. Cada alteração tem um "idEnvio" único. Se a resposta do servidor se
 *    perder e o envio for repetido, o servidor reconhece o idEnvio e não
 *    grava duas vezes.
 * 3. Se o servidor não responder ou estiver ocupado, a fila tenta de novo
 *    com espera crescente (1 s, 2 s, 4 s, … – veja config.js).
 * 4. Se outra pessoa alterou o mesmo processo antes (versão diferente),
 *    o servidor devolve CONFLITO e a fila avisa a tela, sem sobrescrever.
 *
 * As telas acompanham a fila com aoMudarFila(funcao).
 */

import { CONFIG } from '../../config.js';
import { chamar, erroTemporario } from './api.js';
import { sessao } from './sessao.js';

const itens = [];             // { idEnvio, projeto, id, versao, campos, situacao, tentativas, atual?, motivo? }
const ouvintes = new Set();
let enviando = false;
let temporizador = null;

function chaveArmazenamento() {
  const email = (sessao() && sessao().pessoa && sessao().pessoa.email) || 'anonimo';
  return 'coplan-hub:fila:' + CONFIG.ambiente + ':' + email;
}

function salvarNoNavegador() {
  try {
    const pendentes = itens.filter((i) => i.situacao !== 'ENVIADO');
    localStorage.setItem(chaveArmazenamento(), JSON.stringify(pendentes));
  } catch { /* sem armazenamento: a fila continua só na memória */ }
}

function avisarOuvintes() {
  const resumo = resumoDaFila();
  ouvintes.forEach((funcao) => funcao(resumo, itens));
}

export function resumoDaFila() {
  return {
    pendentes: itens.filter((i) => i.situacao === 'PENDENTE' || i.situacao === 'ENVIANDO').length,
    conflitos: itens.filter((i) => i.situacao === 'CONFLITO').length,
    recusados: itens.filter((i) => i.situacao === 'RECUSADO').length,
  };
}

export function aoMudarFila(funcao) {
  ouvintes.add(funcao);
  funcao(resumoDaFila(), itens);
  return () => ouvintes.delete(funcao);
}

/** Recupera o que ficou pendente de uma visita anterior (chamado ao entrar). */
export function recuperarFila() {
  try {
    const guardados = JSON.parse(localStorage.getItem(chaveArmazenamento()) || '[]');
    guardados.forEach((g) => { if (!itens.some((i) => i.idEnvio === g.idEnvio)) itens.push({ ...g, situacao: g.situacao === 'ENVIANDO' ? 'PENDENTE' : g.situacao }); });
  } catch { /* ignora */ }
  avisarOuvintes();
  processar();
}

function novoIdEnvio() {
  return (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2));
}

/**
 * Coloca uma alteração na fila.
 * @param {string} projeto  código do projeto (ex.: META5)
 * @param {string} id       ID do processo na planilha do projeto
 * @param {number} versao   versão que a pessoa estava vendo
 * @param {object} campos   { 'FASE-PROCESSO': 'BAIXA DEFINITIVA', ... }
 */
export function adicionarAlteracao(projeto, id, versao, campos) {
  // Se já existe uma alteração pendente do mesmo processo, junta as duas.
  const existente = itens.find((i) => i.projeto === projeto && i.id === id && i.situacao === 'PENDENTE');
  if (existente) {
    Object.assign(existente.campos, campos);
  } else {
    itens.push({ idEnvio: novoIdEnvio(), projeto, id, versao, campos: { ...campos }, situacao: 'PENDENTE', tentativas: 0 });
  }
  salvarNoNavegador();
  avisarOuvintes();
  processar();
}

/** Resolve um conflito: 'minha' grava por cima da versão atual; 'dela' descarta a minha. */
export function resolverConflito(idEnvio, escolha) {
  const item = itens.find((i) => i.idEnvio === idEnvio);
  if (!item) return;
  if (escolha === 'minha') {
    item.versao = item.atual.VERSAO;
    item.idEnvio = novoIdEnvio();
    item.situacao = 'PENDENTE';
    item.tentativas = 0;
  } else {
    item.situacao = 'ENVIADO';
  }
  salvarNoNavegador();
  avisarOuvintes();
  processar();
}

export function descartar(idEnvio) {
  const i = itens.findIndex((x) => x.idEnvio === idEnvio);
  if (i >= 0) itens.splice(i, 1);
  salvarNoNavegador();
  avisarOuvintes();
}

function agendarNovaTentativa(tentativas) {
  const esperas = CONFIG.esperasDeNovaTentativa;
  const segundos = esperas[Math.min(tentativas - 1, esperas.length - 1)];
  clearTimeout(temporizador);
  temporizador = setTimeout(processar, segundos * 1000);
}

/** Envia, de uma vez, tudo o que está pendente (agrupado por projeto). */
export async function processar() {
  if (enviando) return;
  const lote = itens.filter((i) => i.situacao === 'PENDENTE');
  if (!lote.length) return;

  enviando = true;
  lote.forEach((i) => { i.situacao = 'ENVIANDO'; i.tentativas += 1; });
  avisarOuvintes();

  const projetos = [...new Set(lote.map((i) => i.projeto))];
  let precisaNovaTentativa = false;

  for (const projeto of projetos) {
    const doProjeto = lote.filter((i) => i.projeto === projeto);
    try {
      const resposta = await chamar('projeto.salvar', {
        projeto,
        alteracoes: doProjeto.map(({ idEnvio, id, versao, campos }) => ({ idEnvio, id, versao, campos })),
      });
      resposta.resultados.forEach((r) => {
        const item = doProjeto.find((i) => i.idEnvio === r.idEnvio);
        if (!item) return;
        item.situacao = r.situacao === 'OK' ? 'ENVIADO' : r.situacao; // OK, CONFLITO ou RECUSADO
        item.novaVersao = r.versao;
        item.atual = r.atual;
        item.motivo = r.motivo;
      });
    } catch (erro) {
      doProjeto.forEach((i) => { i.situacao = erroTemporario(erro) || erro.codigo === 'MANUTENCAO' ? 'PENDENTE' : 'RECUSADO'; i.motivo = erro.message; });
      if (doProjeto.some((i) => i.situacao === 'PENDENTE')) precisaNovaTentativa = true;
    }
  }

  enviando = false;
  salvarNoNavegador();
  avisarOuvintes();
  if (precisaNovaTentativa) agendarNovaTentativa(Math.max(...lote.map((i) => i.tentativas)));
  if (itens.some((i) => i.situacao === 'PENDENTE') && !precisaNovaTentativa) processar();
}

/** Lista para a tela: alterações que ainda pedem atenção. */
export function itensAbertos(projeto) {
  return itens.filter((i) => i.projeto === projeto && i.situacao !== 'ENVIADO');
}

/** Última resposta conhecida de cada processo (para atualizar a tabela após o envio). */
export function itensEnviados(projeto) {
  return itens.filter((i) => i.projeto === projeto && i.situacao === 'ENVIADO');
}

// Quando a internet volta, tenta de novo na hora.
window.addEventListener('online', processar);
