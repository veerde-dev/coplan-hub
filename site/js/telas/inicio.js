/**
 * INÍCIO DO HUB (#/inicio)
 * Cartões dos projetos da pessoa, avisos de manutenção e documentos recentes.
 */

import { html, desenhar, numero, linkSeguro } from '../nucleo/html.js';
import { chamar } from '../nucleo/api.js';
import { sessao } from '../nucleo/sessao.js';
import { cabecalho } from '../componentes/cabecalho.js';
import { resumoDaFila } from '../nucleo/fila-envio.js';

const SITUACOES = {
  ATIVO: { rotulo: 'Ativo', classe: 'etiqueta--verde' },
  SOMENTE_LEITURA: { rotulo: 'Manutenção (só leitura)', classe: 'etiqueta--andamento' },
  BLOQUEADO: { rotulo: 'Em manutenção', classe: 'etiqueta--andamento' },
  EM_PREPARACAO: { rotulo: 'Em preparação', classe: '' },
};

function cartaoProjeto(p) {
  const situacao = SITUACOES[p.situacao] || SITUACOES.ATIVO;
  const podeAbrir = p.situacao !== 'EM_PREPARACAO' && p.situacao !== 'BLOQUEADO';
  return html`
    <article class="caixa cartao-projeto">
      <div class="cartao-projeto__topo">
        <h3 class="cartao-projeto__nome">${p.nome}</h3>
        <span class="etiqueta etiqueta--redonda ${situacao.classe}">${situacao.rotulo}</span>
      </div>
      <div class="cartao-projeto__publico">${p.publico}</div>
      <div class="mini-numeros">
        ${(p.numeros || []).map((n) => html`<div><strong>${typeof n.valor === 'number' ? numero(n.valor) : n.valor}</strong><span>${n.rotulo}</span></div>`)}
      </div>
      <div class="cartao-projeto__rodape">
        <span class="etiqueta etiqueta--papel">${p.papel}</span>
        ${podeAbrir
          ? html`<a class="botao botao--pequeno" href="#/projeto/${encodeURIComponent(p.codigo)}">Abrir</a>`
          : html`<span class="pagina__subtitulo" style="font-size:12px">Indisponível no momento</span>`}
      </div>
    </article>`;
}

export async function telaInicio(raiz) {
  const pessoa = sessao().pessoa;
  desenhar(raiz, html`${cabecalho('/inicio')}<main class="pagina"><p class="carregando">Carregando os seus projetos…</p></main>`);

  const painel = await chamar('hub.painel');
  const fila = resumoDaFila();
  const emManutencao = painel.projetos.filter((p) => p.situacao === 'SOMENTE_LEITURA' || p.situacao === 'BLOQUEADO');
  const primeiroNome = (pessoa.nome || '').split(' ')[0];

  desenhar(raiz, html`
    ${cabecalho('/inicio')}
    <main class="pagina">
      <div class="pagina__topo">
        <div>
          <h1>Olá${primeiroNome ? ', ' + primeiroNome : ''}</h1>
          <p class="pagina__subtitulo">Escolha onde trabalhar hoje. Você vê os projetos em que está cadastrado e os documentos do seu setor.</p>
        </div>
        <span class="situacao-envio ${fila.pendentes ? 'situacao-envio--pendente' : ''}">
          ${fila.pendentes ? fila.pendentes + ' alteração(ões) aguardando envio' : 'Todas as suas alterações estão salvas'}
        </span>
      </div>

      ${emManutencao.map((p) => html`
        <div class="faixa faixa--atencao"><strong>${p.nome}: em manutenção.</strong> ${p.mensagem || ''}</div>`)}

      <section style="display:flex;flex-direction:column;gap:14px">
        <h2 class="titulo-secao">Meus projetos</h2>
        ${painel.projetos.length
          ? html`<div class="grade-cartoes">${painel.projetos.map(cartaoProjeto)}</div>`
          : html`<div class="faixa faixa--info">Você ainda não está cadastrado em nenhum projeto.</div>`}
      </section>

      <div class="colunas">
        <section class="caixa colunas__principal">
          <div class="pagina__topo">
            <h2 class="titulo-secao">Documentos recentes</h2>
            <a href="#/documentos">Ver todos</a>
          </div>
          ${painel.documentosRecentes.length ? '' : html`<p class="pagina__subtitulo">Nenhum documento cadastrado ainda.</p>`}
          ${painel.documentosRecentes.map((d) => html`
            <div class="linha-lista">
              <div class="linha-lista__icone">${d.tipoArquivo || 'DOC'}</div>
              <div class="linha-lista__texto">
                <a href="${linkSeguro(d.link)}" target="_blank" rel="noopener">${d.titulo}</a>
                <small>${d.setor} · ${d.tipo} · ${d.data}</small>
              </div>
            </div>`)}
        </section>
        ${pessoa.admin ? html`
          <section class="caixa colunas__lateral">
            <h2 class="titulo-secao">Administração</h2>
            <div class="par-valor"><span>Pedidos de acesso aguardando</span><a href="#/admin"><strong>${painel.pendenciasAdmin || 0}</strong></a></div>
            <div class="par-valor"><span>Projetos em manutenção</span><strong>${emManutencao.length}</strong></div>
          </section>` : ''}
      </div>
    </main>`);
}
