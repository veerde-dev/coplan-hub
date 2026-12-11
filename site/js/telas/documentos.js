/**
 * DOCUMENTOS DOS SETORES (#/documentos)
 * ------------------------------------------------------------------
 * Os arquivos continuam no Drive compartilhado. O HUB guarda só o
 * catálogo (título, setor, tipo, data, link, visibilidade, versão vigente).
 * O backend já devolve só os documentos que a pessoa pode ver.
 */

import { html, desenhar, data as formatarData, linkSeguro } from '../nucleo/html.js';
import { chamar } from '../nucleo/api.js';
import { sessao } from '../nucleo/sessao.js';
import { avisar } from '../nucleo/avisos.js';
import { cabecalho } from '../componentes/cabecalho.js';

const VISIBILIDADES = {
  INTERNO: { rotulo: 'Interno', classe: 'etiqueta--verde' },
  SETOR: { rotulo: 'Setor', classe: 'etiqueta--andamento' },
  PROJETO: { rotulo: 'Projeto', classe: 'etiqueta--azul' },
};

export async function telaDocumentos(raiz) {
  const admin = Boolean(sessao().pessoa.admin);
  const estado = { busca: '', setores: new Set(), tipos: new Set(), soVigentes: true, documentos: [], formularioAberto: false };

  desenhar(raiz, html`${cabecalho('/documentos')}<main class="pagina"><p class="carregando">Carregando o catálogo…</p></main>`);
  const resposta = await chamar('documentos.listar');
  estado.documentos = resposta.documentos;

  desenhar(raiz, html`
    ${cabecalho('/documentos')}
    <main class="pagina">
      <div class="pagina__topo">
        <div>
          <h1>Documentos dos setores</h1>
          <p class="pagina__subtitulo">Os arquivos ficam no Drive compartilhado. Aqui está o catálogo, com a versão vigente de cada documento.</p>
        </div>
        ${admin ? html`<button class="botao" type="button" id="abrir-formulario">+ Cadastrar documento</button>` : ''}
      </div>
      <div id="formulario"></div>
      <div class="colunas">
        <aside class="caixa" style="flex:1 1 240px">
          <label class="campo">Buscar
            <input class="entrada-busca" id="busca" type="search" placeholder="Título ou palavra-chave">
          </label>
          <fieldset style="border:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px">
            <legend class="campo" style="margin-bottom:6px;color:var(--verde-escuro)">Setor</legend>
            ${resposta.setores.map((s) => html`<label class="marcar"><input type="checkbox" data-filtro="setores" value="${s}"> ${s}</label>`)}
          </fieldset>
          <fieldset style="border:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px">
            <legend class="campo" style="margin-bottom:6px;color:var(--verde-escuro)">Tipo</legend>
            ${resposta.tipos.map((t) => html`<label class="marcar"><input type="checkbox" data-filtro="tipos" value="${t}"> ${t}</label>`)}
          </fieldset>
          <label class="marcar"><input type="checkbox" id="so-vigentes" checked> Só versões vigentes</label>
        </aside>
        <section class="caixa colunas__principal" id="lista"></section>
      </div>
    </main>`);

  const lista = raiz.querySelector('#lista');

  function filtrados() {
    const termo = estado.busca.trim().toLowerCase();
    return estado.documentos.filter((d) =>
      (!estado.soVigentes || d.vigente) &&
      (!estado.setores.size || estado.setores.has(d.setor)) &&
      (!estado.tipos.size || estado.tipos.has(d.tipo)) &&
      (!termo || (d.titulo + ' ' + (d.palavrasChave || '')).toLowerCase().includes(termo)));
  }

  function desenharLista() {
    const docs = filtrados();
    desenhar(lista, html`
      <div class="tabela-rolagem">
        <table class="tabela">
          <thead><tr><th scope="col">Título</th><th scope="col">Setor</th><th scope="col">Tipo</th><th scope="col">Data</th><th scope="col">Quem vê</th><th scope="col">Versão</th></tr></thead>
          <tbody>
            ${docs.length ? docs.map((d) => {
              const vis = VISIBILIDADES[d.visibilidade] || VISIBILIDADES.INTERNO;
              return html`<tr>
                <td><a href="${linkSeguro(d.link)}" target="_blank" rel="noopener"><strong>${d.titulo}</strong></a></td>
                <td>${d.setor}</td><td>${d.tipo}</td><td>${formatarData(d.data)}</td>
                <td><span class="etiqueta ${vis.classe}">${vis.rotulo}${d.alvo ? ' · ' + d.alvo : ''}</span></td>
                <td>${d.versao || ''}${d.vigente ? ' · vigente' : ' · substituída'}</td>
              </tr>`;
            }) : html`<tr><td class="vazio" colspan="6">Nenhum documento com esses filtros.</td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="pagina__subtitulo" style="font-size:12px">${docs.length} documento(s). A lista mostra só o que você pode abrir.</p>`);
  }

  raiz.querySelector('#busca').addEventListener('input', (e) => { estado.busca = e.target.value; desenharLista(); });
  raiz.querySelector('#so-vigentes').addEventListener('change', (e) => { estado.soVigentes = e.target.checked; desenharLista(); });
  raiz.querySelectorAll('[data-filtro]').forEach((caixa) => caixa.addEventListener('change', () => {
    const conjunto = estado[caixa.dataset.filtro];
    if (caixa.checked) conjunto.add(caixa.value); else conjunto.delete(caixa.value);
    desenharLista();
  }));

  if (admin) ligarFormulario(raiz, resposta, estado, desenharLista);
  desenharLista();
}

/** Formulário de cadastro de documento (só administradores). */
function ligarFormulario(raiz, resposta, estado, aoSalvar) {
  const area = raiz.querySelector('#formulario');
  raiz.querySelector('#abrir-formulario').addEventListener('click', () => {
    desenhar(area, html`
      <form class="caixa" id="form-documento">
        <h2 class="titulo-secao">Cadastrar documento</h2>
        <div class="grade-cartoes" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
          <label class="campo">Título<input name="titulo" required></label>
          <label class="campo">Setor<select name="setor">${resposta.setores.map((s) => html`<option>${s}</option>`)}</select></label>
          <label class="campo">Tipo<select name="tipo">${resposta.tipos.map((t) => html`<option>${t}</option>`)}</select></label>
          <label class="campo">Data<input name="data" type="date" required></label>
          <label class="campo">Link do arquivo no Drive<input name="link" type="url" required placeholder="https://drive.google.com/..."></label>
          <label class="campo">Quem vê
            <select name="visibilidade">
              <option value="INTERNO">Interno (toda a CGJ)</option>
              <option value="SETOR">Só o setor</option>
              <option value="PROJETO">Só quem está no projeto</option>
            </select>
          </label>
          <label class="campo">Versão<input name="versao" placeholder="v1"></label>
          <label class="campo">Palavras-chave<input name="palavrasChave"></label>
        </div>
        <div class="filtros">
          <button class="botao" type="submit">Salvar no catálogo</button>
          <button class="botao botao--secundario" type="button" id="cancelar">Cancelar</button>
        </div>
      </form>`);
    area.querySelector('#cancelar').addEventListener('click', () => desenhar(area, ''));
    area.querySelector('#form-documento').addEventListener('submit', async (e) => {
      e.preventDefault();
      const documento = Object.fromEntries(new FormData(e.target).entries());
      try {
        const salvo = await chamar('documentos.salvar', { documento });
        estado.documentos.unshift(salvo.documento);
        desenhar(area, '');
        aoSalvar();
        avisar('Documento cadastrado no catálogo.', 'sucesso');
      } catch (erro) {
        avisar('Não foi possível salvar: ' + erro.message, 'erro');
      }
    });
  });
}
