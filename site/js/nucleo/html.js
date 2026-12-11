/**
 * MONTAGEM DE HTML COM SEGURANÇA
 * ------------------------------------------------------------------
 * Todas as telas escrevem o HTML com a função html`...`.
 * Ela ESCAPA automaticamente tudo o que vem de fora (nomes, números de
 * processo, observações digitadas), para que um texto como "<script>"
 * apareça como texto e nunca seja executado.
 *
 *   html`<p>${pessoa.nome}</p>`             -> nome escapado
 *   html`<ul>${itens.map(i => html`<li>${i}</li>`)}</ul>`  -> listas
 *   html`<div>${cru(textoJaSeguro)}</div>`  -> só para HTML que nós mesmos geramos
 */

class HtmlSeguro {
  constructor(texto) { this.texto = texto; }
  toString() { return this.texto; }
}

const SUBSTITUICOES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapar(valor) {
  return String(valor).replace(/[&<>"']/g, (c) => SUBSTITUICOES[c]);
}

function converter(valor) {
  if (valor === null || valor === undefined || valor === false) return '';
  if (valor instanceof HtmlSeguro) return valor.texto;
  if (Array.isArray(valor)) return valor.map(converter).join('');
  return escapar(valor);
}

export function html(partes, ...valores) {
  let saida = partes[0];
  valores.forEach((valor, i) => { saida += converter(valor) + partes[i + 1]; });
  return new HtmlSeguro(saida);
}

/** Marca um texto como HTML já seguro (use só com conteúdo gerado pelo próprio código). */
export function cru(texto) {
  return new HtmlSeguro(texto);
}

/** Substitui o conteúdo de um elemento pelo HTML montado. */
export function desenhar(elemento, conteudo) {
  elemento.innerHTML = converter(conteudo);
}

/** Só deixa passar links https:// (impede links do tipo "javascript:"). */
export function linkSeguro(url) {
  return /^https:\/\//i.test(String(url || '')) ? String(url) : '#';
}

/** Formata números no padrão brasileiro (1.234). */
export function numero(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}

/** Formata data ISO (2026-12-11) ou Date como 11/12/2026. */
export function data(valor) {
  if (!valor) return '';
  const d = valor instanceof Date ? valor : new Date(String(valor).length === 10 ? valor + 'T12:00:00' : valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString('pt-BR');
}
