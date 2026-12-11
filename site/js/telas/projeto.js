/**
 * PROJETO – MINHA CARTEIRA (#/projeto/CODIGO)
 * ------------------------------------------------------------------
 * A tela onde a equipe trabalha: lista dos processos da pessoa, filtros,
 * painel de edição e situação dos envios.
 *
 * Os campos editáveis, as etiquetas e as colunas da tabela NÃO estão no
 * código: vêm da configuração do projeto (abas CAMPOS e ETIQUETAS da
 * planilha do projeto). Assim cada projeto tem os seus sem programar.
 *
 * A tela é dividida em partes que se redesenham sozinhas:
 *   desenharTabela()   desenharPainel()   desenharSituacao()
 */

import { html, desenhar, numero } from '../nucleo/html.js';
import { CONFIG } from '../../config.js';
import { chamar } from '../nucleo/api.js';
import { avisar } from '../nucleo/avisos.js';
import { cabecalho } from '../componentes/cabecalho.js';
import { adicionarAlteracao, aoMudarFila, itensAbertos, resolverConflito, descartar } from '../nucleo/fila-envio.js';

const LIMITE_LINHAS = 200;   // a tabela mostra no máximo isto; a busca refina o resto

const FILTROS = [
  { valor: 'TODOS', rotulo: 'Todos' },
  { valor: 'SEM', rotulo: 'Sem etiqueta' },
  { valor: 'ANDAMENTO', rotulo: 'Em andamento' },
  { valor: 'RESOLVIDO', rotulo: 'Resolvidos' },
];

export async function telaProjeto(raiz, { codigo }) {
  desenhar(raiz, html`${cabecalho('/projeto')}<main class="pagina"><p class="carregando">Abrindo o projeto…</p></main>`);

  let dados;
  try {
    dados = await chamar('projeto.abrir', { projeto: codigo });
  } catch (erro) {
    desenhar(raiz, html`${cabecalho('/projeto')}<main class="pagina"><div class="faixa faixa--erro">${erro.message}</div><a href="#/inicio">Voltar ao início</a></main>`);
    return;
  }

  const estado = {
    filtro: 'TODOS',
    busca: '',
    selecionado: null,           // ID do processo aberto no painel
  };
  const categoriaDaEtiqueta = Object.fromEntries(dados.etiquetas.map((e) => [e.valor, e.categoria]));
  const colunaFase = dados.colunaFase;

  function categoria(processo) {
    const fase = processo[colunaFase];
    if (!fase) return 'SEM';
    return categoriaDaEtiqueta[fase] || 'ANDAMENTO';   // VERDE, ROXA, ANDAMENTO
  }

  // ---------- Estrutura fixa da tela ----------
  desenhar(raiz, html`
    ${cabecalho('/projeto', { subtitulo: dados.projeto.nome, direita: html`<span id="situacao-envio"></span>` })}
    <main class="pagina">
      <div class="pagina__topo">
        <div>
          <div class="trilha"><a href="#/inicio">Projetos</a> › ${dados.projeto.nome}</div>
          <h1>Minha carteira</h1>
        </div>
        <span class="etiqueta etiqueta--papel">Você atua como: ${dados.papelRotulo}</span>
      </div>
      ${dados.projeto.situacao !== 'ATIVO' ? html`
        <div class="faixa faixa--atencao"><strong>Projeto em manutenção (somente leitura).</strong> ${dados.projeto.mensagem || ''}
        Você pode consultar; as alterações ficam guardadas e são enviadas quando o projeto voltar.</div>` : ''}
      <div class="grade-numeros" id="indicadores"></div>
      <div class="colunas">
        <section class="caixa colunas__principal">
          <div class="filtros">
            <label style="flex:1 1 240px"><span class="visualmente-oculto">Buscar processo</span>
              <input class="entrada-busca" id="busca" type="search" placeholder="Buscar pelo número do processo, unidade ou classe">
            </label>
            ${FILTROS.map((f) => html`<button class="pilula" type="button" data-filtro="${f.valor}" aria-pressed="${f.valor === 'TODOS'}">${f.rotulo}</button>`)}
          </div>
          <div id="tabela"></div>
        </section>
        <aside class="colunas__lateral" style="display:flex;flex-direction:column;gap:16px">
          <section class="caixa" id="painel"></section>
          <section id="pendencias"></section>
        </aside>
      </div>
    </main>`);

  // ---------- Indicadores ----------
  function desenharIndicadores() {
    const contagem = { SEM: 0, ANDAMENTO: 0, VERDE: 0, ROXA: 0 };
    dados.processos.forEach((p) => { contagem[categoria(p)] = (contagem[categoria(p)] || 0) + 1; });
    desenhar(raiz.querySelector('#indicadores'), html`
      <div class="indicador"><strong>${numero(dados.processos.length)}</strong><span>processos na sua carteira</span></div>
      <div class="indicador indicador--escuro"><strong>${numero(contagem.VERDE)}</strong><span>resolvidos pelo projeto</span></div>
      <div class="indicador indicador--azul"><strong>${numero(contagem.ANDAMENTO + contagem.ROXA)}</strong><span>triados (em andamento ou pela unidade)</span></div>
      <div class="indicador indicador--marrom"><strong>${numero(contagem.SEM)}</strong><span>sem etiqueta</span></div>`);
  }

  // ---------- Tabela ----------
  function processosFiltrados() {
    const termo = estado.busca.trim().toLowerCase();
    return dados.processos.filter((p) => {
      const cat = categoria(p);
      const passaFiltro = estado.filtro === 'TODOS'
        || (estado.filtro === 'SEM' && cat === 'SEM')
        || (estado.filtro === 'ANDAMENTO' && (cat === 'ANDAMENTO' || cat === 'ROXA'))
        || (estado.filtro === 'RESOLVIDO' && cat === 'VERDE');
      if (!passaFiltro) return false;
      if (!termo) return true;
      return dados.colunasTabela.some((c) => String(p[c] || '').toLowerCase().includes(termo));
    });
  }

  function etiquetaDaFase(processo) {
    const fase = processo[colunaFase];
    const classes = { SEM: '', VERDE: 'etiqueta--verde', ROXA: 'etiqueta--roxa', ANDAMENTO: 'etiqueta--andamento' };
    return html`<span class="etiqueta ${classes[categoria(processo)]}">${fase || 'SEM ETIQUETA'}</span>`;
  }

  function desenharTabela() {
    const lista = processosFiltrados();
    const pendentes = new Set(itensAbertos(codigo).map((i) => i.id));
    desenhar(raiz.querySelector('#tabela'), html`
      <div class="tabela-rolagem">
        <table class="tabela">
          <thead><tr>${dados.colunasTabela.map((c) => html`<th scope="col">${c}</th>`)}<th scope="col">Versão</th></tr></thead>
          <tbody>
            ${lista.length ? lista.slice(0, LIMITE_LINHAS).map((p) => html`
              <tr class="${p.ID === estado.selecionado ? 'selecionada' : ''}">
                ${dados.colunasTabela.map((c, i) => html`<td>${
                  i === 0 ? html`<button class="link-botao" type="button" data-abrir="${p.ID}">${p[c]}</button>`
                  : c === colunaFase ? etiquetaDaFase(p) : p[c]}</td>`)}
                <td>v${p.VERSAO}${pendentes.has(p.ID) ? html` <span class="etiqueta etiqueta--andamento" title="Alteração aguardando envio">enviando</span>` : ''}</td>
              </tr>`)
            : html`<tr><td class="vazio" colspan="${dados.colunasTabela.length + 1}">Nenhum processo com esses filtros.</td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="pagina__subtitulo" style="font-size:12px">
        Mostrando ${numero(Math.min(lista.length, LIMITE_LINHAS))} de ${numero(lista.length)}.
        ${lista.length > LIMITE_LINHAS ? 'Use a busca para encontrar os demais.' : ''} Clique no número do processo para editar.
      </p>`);
  }

  // ---------- Painel de edição ----------
  function campoDoFormulario(campo, valor) {
    const atributos = html`name="${campo.coluna}" ${dados.podeEditar ? '' : html`disabled`}`;
    let controle;
    if (campo.tipo === 'lista') {
      controle = html`<select ${atributos}>
        <option value="">${campo.coluna === colunaFase ? '(sem etiqueta)' : '(nenhum)'}</option>
        ${campo.opcoes.map((o) => html`<option value="${o}" ${o === valor ? html`selected` : ''}>${o}</option>`)}
      </select>`;
    } else if (campo.tipo === 'data') {
      controle = html`<input type="date" value="${valor || ''}" ${atributos}>`;
    } else if (campo.tipo === 'textoLongo') {
      controle = html`<textarea rows="3" ${atributos}>${valor || ''}</textarea>`;
    } else {
      controle = html`<input type="text" value="${valor || ''}" ${atributos}>`;
    }
    return html`<label class="campo">${campo.rotulo}${controle}${campo.ajuda ? html`<small>${campo.ajuda}</small>` : ''}</label>`;
  }

  function desenharPainel() {
    const painel = raiz.querySelector('#painel');
    const processo = dados.processos.find((p) => p.ID === estado.selecionado);
    if (!processo) {
      desenhar(painel, html`<h2 class="titulo-secao">Edição</h2><p class="pagina__subtitulo">Escolha um processo na lista para registrar o andamento.</p>`);
      return;
    }
    const conflito = itensAbertos(codigo).find((i) => i.id === processo.ID && i.situacao === 'CONFLITO');
    desenhar(painel, html`
      <div>
        <div class="trilha">EDITANDO · versão ${processo.VERSAO}</div>
        <h2 style="font-size:17px;color:var(--texto)">${processo[dados.colunasTabela[0]]}</h2>
        <div class="pagina__subtitulo" style="font-size:12px">${dados.colunasTabela.slice(1).filter((c) => c !== colunaFase).map((c) => processo[c]).filter(Boolean).join(' · ')}</div>
      </div>
      ${conflito ? html`
        <div class="faixa faixa--erro">
          <strong>Este processo foi alterado por outra pessoa.</strong>
          ${conflito.atual.ATUALIZADO_POR} gravou às ${conflito.atual.ATUALIZADO_EM_HORA}: ${colunaFase} = <strong>${conflito.atual[colunaFase] || '(sem etiqueta)'}</strong>.
          Nada foi sobrescrito.
          <div class="filtros" style="margin-top:10px">
            <button class="botao botao--secundario botao--pequeno" type="button" data-conflito="dela" data-envio="${conflito.idEnvio}">Ficar com a versão atual</button>
            <button class="botao botao--pequeno" type="button" data-conflito="minha" data-envio="${conflito.idEnvio}">Gravar a minha por cima</button>
          </div>
        </div>` : ''}
      <form id="form-processo" style="display:flex;flex-direction:column;gap:12px">
        ${dados.campos.map((c) => campoDoFormulario(c, processo[c.coluna]))}
        <button class="botao" type="submit" ${dados.podeEditar ? '' : html`disabled`}>Salvar</button>
      </form>
      <p class="pagina__subtitulo" style="font-size:12px">Só aparecem os campos que o seu papel pode alterar.</p>
      ${CONFIG.modoDemo ? html`
        <div style="border-top:1px dashed var(--borda-campo);padding-top:10px;display:flex;flex-direction:column;gap:8px">
          <strong style="font-size:12px;color:var(--ouro-escuro)">DEMONSTRAÇÃO DAS GARANTIAS</strong>
          <div class="filtros">
            <button class="botao botao--secundario botao--pequeno" type="button" data-simular="conflito">Simular conflito no próximo envio</button>
            <button class="botao botao--secundario botao--pequeno" type="button" data-simular="falha">Simular falha de rede</button>
          </div>
        </div>` : ''}`);
  }

  // ---------- Pendências e situação do envio ----------
  function desenharSituacao(resumo) {
    const alvo = raiz.querySelector('#situacao-envio');
    if (!alvo) return;
    const classe = resumo.conflitos ? 'situacao-envio--conflito' : resumo.pendentes ? 'situacao-envio--pendente' : '';
    const texto = resumo.conflitos ? resumo.conflitos + ' conflito(s) para resolver'
      : resumo.pendentes ? resumo.pendentes + ' alteração(ões) sendo enviada(s)…'
      : 'Todas as alterações salvas ✓';
    desenhar(alvo, html`<span class="situacao-envio ${classe}">${texto}</span>`);

    const abertos = itensAbertos(codigo);
    desenhar(raiz.querySelector('#pendencias'), abertos.length ? html`
      <div class="caixa">
        <h2 class="titulo-secao" style="font-size:16px">Envios em aberto</h2>
        ${abertos.map((i) => {
          const processo = dados.processos.find((p) => p.ID === i.id) || {};
          const rotulo = { PENDENTE: 'aguardando nova tentativa', ENVIANDO: 'enviando…', CONFLITO: 'conflito', RECUSADO: 'recusado' }[i.situacao];
          return html`<div class="par-valor">
            <span><button class="link-botao" type="button" data-abrir="${i.id}">${processo[dados.colunasTabela[0]] || i.id}</button><br>
              <small class="pagina__subtitulo">${rotulo}${i.motivo ? ' – ' + i.motivo : ''}</small></span>
            ${i.situacao === 'RECUSADO' ? html`<button class="botao botao--secundario botao--pequeno" type="button" data-descartar="${i.idEnvio}">Descartar</button>` : ''}
          </div>`;
        })}
      </div>` : '');
  }

  // ---------- Quando a fila muda: atualiza a tabela com o que foi gravado ----------
  const vistos = new Set();
  const pararDeOuvir = aoMudarFila((resumo, itens) => {
    if (!document.body.contains(raiz.querySelector('#tabela'))) { pararDeOuvir(); return; }   // saiu da tela
    itens.filter((i) => i.projeto === codigo).forEach((i) => {
      if (i.situacao === 'ENVIADO' && !vistos.has(i.idEnvio)) {
        vistos.add(i.idEnvio);
        const p = dados.processos.find((x) => x.ID === i.id);
        if (p && i.novaVersao) { Object.assign(p, i.campos); p.VERSAO = i.novaVersao; }
      }
      if (i.situacao === 'CONFLITO' && i.atual && !vistos.has('c' + i.idEnvio)) {
        vistos.add('c' + i.idEnvio);
        avisar('Conflito: outra pessoa alterou um processo que você editou. Veja o painel.', 'erro', 8);
      }
    });
    desenharSituacao(resumo);
    desenharTabela();
    desenharIndicadores();
    if (estado.selecionado) desenharPainel();
  });

  // ---------- Ações da tela (um único ouvinte para todos os cliques) ----------
  raiz.querySelector('main').addEventListener('click', async (e) => {
    const alvo = e.target.closest('button');
    if (!alvo) return;
    if (alvo.dataset.filtro) {
      estado.filtro = alvo.dataset.filtro;
      raiz.querySelectorAll('[data-filtro]').forEach((b) => b.setAttribute('aria-pressed', String(b === alvo)));
      desenharTabela();
    } else if (alvo.dataset.abrir) {
      estado.selecionado = alvo.dataset.abrir;
      desenharTabela();
      desenharPainel();
    } else if (alvo.dataset.conflito) {
      const item = itensAbertos(codigo).find((i) => i.idEnvio === alvo.dataset.envio);
      if (alvo.dataset.conflito === 'dela' && item) {
        const p = dados.processos.find((x) => x.ID === item.id);
        Object.assign(p, item.atual);
      }
      resolverConflito(alvo.dataset.envio, alvo.dataset.conflito);
    } else if (alvo.dataset.descartar) {
      descartar(alvo.dataset.descartar);
    } else if (alvo.dataset.simular) {
      const demo = await import('../demo/servidor-demo.js');
      demo.simular(alvo.dataset.simular);
      avisar(alvo.dataset.simular === 'conflito'
        ? 'O próximo envio vai encontrar o processo já alterado por outra pessoa.'
        : 'Os próximos envios vão falhar por alguns segundos, como se a rede caísse.');
    }
  });

  raiz.querySelector('#painel').addEventListener('submit', (e) => {
    e.preventDefault();
    const processo = dados.processos.find((p) => p.ID === estado.selecionado);
    const valores = Object.fromEntries(new FormData(e.target).entries());
    const alterados = {};
    dados.campos.forEach((c) => {
      if ((valores[c.coluna] || '') !== (processo[c.coluna] || '')) alterados[c.coluna] = valores[c.coluna] || '';
    });
    if (!Object.keys(alterados).length) { avisar('Nada foi alterado.'); return; }
    adicionarAlteracao(codigo, processo.ID, processo.VERSAO, alterados);
    Object.assign(processo, alterados);   // mostra na hora; a versão só muda quando o servidor confirmar
    desenharTabela();
    desenharIndicadores();
  });

  let espera;
  raiz.querySelector('#busca').addEventListener('input', (e) => {
    clearTimeout(espera);
    espera = setTimeout(() => { estado.busca = e.target.value; desenharTabela(); }, 200);
  });

  desenharIndicadores();
  desenharTabela();
  desenharPainel();
}
