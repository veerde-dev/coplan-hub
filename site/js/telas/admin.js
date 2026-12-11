/**
 * ADMINISTRAÇÃO (#/admin) – só para administradores do HUB
 * ------------------------------------------------------------------
 * - Manutenção sob demanda de cada projeto (Ativo / Somente leitura / Bloqueado)
 * - Aprovação de acessos externos (contas fora do @tjma.jus.br)
 * - Lista dos projetos conectados
 * Tudo o que é feito aqui fica registrado no log do HUB (no backend).
 */

import { html, desenhar, numero, linkSeguro } from '../nucleo/html.js';
import { chamar } from '../nucleo/api.js';
import { avisar } from '../nucleo/avisos.js';
import { cabecalho } from '../componentes/cabecalho.js';
import { CONFIG } from '../../config.js';

const OPCOES_MANUTENCAO = [
  { valor: 'ATIVO', rotulo: 'Ativo' },
  { valor: 'SOMENTE_LEITURA', rotulo: 'Somente leitura' },
  { valor: 'BLOQUEADO', rotulo: 'Bloqueado' },
];

export async function telaAdmin(raiz) {
  desenhar(raiz, html`${cabecalho('/admin')}<main class="pagina"><p class="carregando">Carregando…</p></main>`);
  let painel = await chamar('admin.painel');

  function desenharTudo() {
    desenhar(raiz, html`
      ${cabecalho('/admin')}
      <main class="pagina">
        <div>
          <h1>Administração</h1>
          <p class="pagina__subtitulo">Manutenção dos projetos, acessos externos e projetos conectados. Tudo o que acontece aqui fica no log do HUB.</p>
        </div>

        <div class="colunas">
          <section class="caixa colunas__principal">
            <h2 class="titulo-secao">Manutenção sob demanda</h2>
            <p class="pagina__subtitulo" style="font-size:13px">
              <strong>Somente leitura:</strong> a equipe consulta, mas não grava (as alterações ficam guardadas no navegador e são enviadas depois).
              <strong>Bloqueado:</strong> o projeto fica fora do ar. Administradores continuam com acesso.
            </p>
            ${painel.projetos.map((p) => html`
              <div class="par-valor" style="flex-wrap:wrap;align-items:center">
                <div style="flex:1 1 220px"><strong>${p.nome}</strong><br><small class="pagina__subtitulo">${numero(p.pessoas)} pessoas · ${p.mensagem || 'sem mensagem'}</small></div>
                <div class="alternador" role="group" aria-label="Situação de ${p.nome}">
                  ${OPCOES_MANUTENCAO.map((o) => html`
                    <button type="button" data-projeto="${p.codigo}" data-valor="${o.valor}" aria-pressed="${p.situacao === o.valor}">${o.rotulo}</button>`)}
                </div>
              </div>`)}
            <label class="campo">Mensagem para a equipe (aparece na tela do projeto ao mudar a situação)
              <input id="mensagem-manutencao" placeholder="Ex.: Atualização da lista de processos. Retorno previsto: 15h.">
            </label>
          </section>

          <section class="caixa colunas__lateral">
            <h2 class="titulo-secao">Pedidos de acesso</h2>
            <p class="pagina__subtitulo" style="font-size:13px">${CONFIG.somenteInstitucional
              ? 'Pessoas @' + CONFIG.dominioInstitucional + ' que entraram pela primeira vez. Só entram depois de aprovadas aqui.'
              : 'Pessoas que entraram pela primeira vez (do tribunal ou externas). Só entram depois de aprovadas aqui.'}</p>
            ${painel.pendentes.length ? painel.pendentes.map((x) => html`
              <div class="caixa" style="padding:12px;gap:8px">
                <div><strong>${x.nome || x.email}</strong><br><small class="pagina__subtitulo">${x.email} · ${x.motivo || ''}</small></div>
                <div class="filtros">
                  <button class="botao botao--pequeno" type="button" data-decidir="sim" data-email="${x.email}">Aprovar</button>
                  <button class="botao botao--secundario botao--pequeno" type="button" data-decidir="nao" data-email="${x.email}">Recusar</button>
                </div>
              </div>`) : html`<p class="pagina__subtitulo">Nenhum pedido aguardando.</p>`}
            <div class="par-valor"><span>Pessoas cadastradas</span><strong>${numero(painel.totais.pessoas)}</strong></div>
            ${CONFIG.somenteInstitucional ? '' : html`<div class="par-valor"><span>Externos ativos</span><strong>${numero(painel.totais.externos)}</strong></div>`}
          </section>
        </div>

        <section class="caixa">
          <h2 class="titulo-secao">Projetos conectados</h2>
          <div class="tabela-rolagem">
            <table class="tabela">
              <thead><tr><th scope="col">Projeto</th><th scope="col">Responsável</th><th scope="col">Planilha</th><th scope="col">Situação</th><th scope="col">Pessoas</th></tr></thead>
              <tbody>
                ${painel.projetos.map((p) => html`<tr>
                  <td><strong>${p.nome}</strong><br><small class="pagina__subtitulo">${p.codigo}</small></td>
                  <td>${p.responsavel || '—'}</td>
                  <td>${p.linkPlanilha ? html`<a href="${linkSeguro(p.linkPlanilha)}" target="_blank" rel="noopener">abrir planilha</a>` : '—'}</td>
                  <td>${(OPCOES_MANUTENCAO.find((o) => o.valor === p.situacao) || { rotulo: 'Em preparação' }).rotulo}</td>
                  <td>${numero(p.pessoas)}</td>
                </tr>`)}
              </tbody>
            </table>
          </div>
          <p class="pagina__subtitulo" style="font-size:12px">Para conectar um projeto: copiar a planilha-modelo, preencher as abas de configuração e registrar a planilha na aba PROJETOS do HUB (veja docs/CONECTAR_PROJETO.md).</p>
        </section>
      </main>`);
  }

  raiz.addEventListener('click', async (e) => {
    const botao = e.target.closest('button');
    if (!botao || !raiz.contains(botao)) return;
    try {
      if (botao.dataset.projeto) {
        const mensagem = raiz.querySelector('#mensagem-manutencao').value;
        await chamar('admin.manutencao', { projeto: botao.dataset.projeto, situacao: botao.dataset.valor, mensagem });
        avisar('Situação do projeto atualizada.', 'sucesso');
      } else if (botao.dataset.decidir) {
        await chamar('admin.decidirAcesso', { email: botao.dataset.email, aprovar: botao.dataset.decidir === 'sim' });
        avisar(botao.dataset.decidir === 'sim' ? 'Acesso aprovado.' : 'Pedido recusado.', 'sucesso');
      } else {
        return;
      }
      painel = await chamar('admin.painel');
      desenharTudo();
    } catch (erro) {
      avisar('Não foi possível concluir: ' + erro.message, 'erro');
    }
  });

  desenharTudo();
}
