/**
 * CABEÇALHO (faixa verde com o símbolo da Corregedoria e o menu)
 * Usado por todas as telas, exceto a de entrada.
 */

import { html } from '../nucleo/html.js';
import { CONFIG } from '../../config.js';
import { sessao } from '../nucleo/sessao.js';

const ITENS_MENU = [
  { caminho: '/inicio', rotulo: 'Início' },
  { caminho: '/documentos', rotulo: 'Documentos' },
  { caminho: '/admin', rotulo: 'Administração', soAdmin: true },
];

/**
 * @param {string} ativo       caminho da tela atual (marca o item do menu)
 * @param {object} [extra]     { subtitulo, direita } – direita é HTML extra no canto (ex.: situação do envio)
 */
export function cabecalho(ativo, extra = {}) {
  const pessoa = (sessao() && sessao().pessoa) || {};
  const iniciais = (pessoa.nome || pessoa.email || '?').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const seloAmbiente = CONFIG.ambiente !== 'producao'
    ? html`<span class="selo-ambiente">${CONFIG.nome.toUpperCase()}</span>`
    : '';

  return html`
    <header class="cabecalho ${CONFIG.incorporado ? 'cabecalho--incorporado' : ''}">
      <div class="cabecalho__conteudo">
        <a class="cabecalho__marca" href="#/inicio">
          <img src="assets/img/simbolo-cgj.png" alt="">
          <div>
            <div class="cabecalho__nome">COPLAN HUB</div>
            <div class="cabecalho__orgao">${extra.subtitulo || 'CGJ-MA · Coordenadoria de Planejamento e Inovação'}</div>
          </div>
        </a>
        <nav class="cabecalho__menu" aria-label="Menu principal">
          ${ITENS_MENU.filter((i) => !i.soAdmin || pessoa.admin).map((i) => html`
            <a href="#${i.caminho}" ${ativo === i.caminho ? html`aria-current="page"` : ''}>${i.rotulo}</a>`)}
        </nav>
        ${extra.direita || ''}
        <div class="cabecalho__pessoa">
          ${seloAmbiente}
          <span class="cabecalho__iniciais" aria-hidden="true">${iniciais}</span>
          <div class="cabecalho__identificacao">${pessoa.nome || ''}<small>${pessoa.email || ''}</small></div>
          ${CONFIG.modoDemo ? html`<button class="cabecalho__sair" type="button" data-acao="sair">Sair</button>` : ''}
        </div>
      </div>
      <div class="cabecalho__faixa"></div>
    </header>`;
}
