/**
 * TELA DE ENTRADA (#/entrar)
 * ------------------------------------------------------------------
 * - Produção/homologação: botão "Fazer login com o Google".
 *   Contas @tjma.jus.br e contas externas aprovadas usam o mesmo botão.
 * - Modo demonstração: dois botões para entrar com perfis fictícios.
 */

import { html, desenhar } from '../nucleo/html.js';
import { CONFIG } from '../../config.js';
import { chamar } from '../nucleo/api.js';
import { guardarSessao, encerrarSessao } from '../nucleo/sessao.js';
import { desenharBotaoGoogle } from '../nucleo/login-google.js';
import { recuperarFila } from '../nucleo/fila-envio.js';
import { irPara } from '../nucleo/roteador.js';

export async function telaEntrada(raiz) {
  desenhar(raiz, html`
    <div class="entrada">
      <div class="entrada__faixa"></div>
      <main class="entrada__centro">
        <div class="entrada__cartao">
          <img class="entrada__logo" src="assets/img/logo-cgj.png" alt="Corregedoria Geral da Justiça – Maranhão">
          <div style="text-align:center">
            <h1>COPLAN HUB</h1>
            <p class="pagina__subtitulo">Coordenadoria de Planejamento e Inovação. Documentos dos setores e projetos da Corregedoria num só lugar.</p>
          </div>
          ${CONFIG.modoDemo ? html`
            <div class="faixa faixa--info">Modo demonstração: dados fictícios, nada é gravado nas planilhas.</div>
            <button class="botao botao--largo" type="button" data-perfil="gestao">Entrar como Gestão COPLAN</button>
            <button class="botao botao--secundario botao--largo" type="button" data-perfil="servidor">Entrar como Servidor(a) de secretaria</button>
          ` : html`
            <div class="entrada__botao-google" id="botao-google"></div>
            <p class="pagina__subtitulo" style="text-align:center;font-size:13px">
              Use a sua conta <strong>@${CONFIG.dominioInstitucional}</strong>. Contas externas só entram depois de aprovadas por um administrador do HUB.
            </p>
          `}
          <div id="mensagem-entrada"></div>
        </div>
      </main>
    </div>`);

  const mensagem = raiz.querySelector('#mensagem-entrada');

  async function entrarComToken(token) {
    desenhar(mensagem, html`<p class="pagina__subtitulo">Conferindo o seu acesso…</p>`);
    guardarSessao({ token });
    try {
      const dados = await chamar('sessao.iniciar');
      guardarSessao({ pessoa: dados.pessoa });
      recuperarFila();
      irPara('/inicio');
    } catch (erro) {
      encerrarSessao();
      const texto = erro.codigo === 'NAO_CADASTRADO'
        ? 'O seu acesso ainda não foi liberado. Peça a um administrador do COPLAN HUB para cadastrar o seu e-mail.'
        : 'Não foi possível entrar: ' + erro.message;
      desenhar(mensagem, html`<div class="faixa faixa--erro">${texto}</div>`);
    }
  }

  if (CONFIG.modoDemo) {
    raiz.querySelectorAll('[data-perfil]').forEach((botao) => {
      botao.addEventListener('click', () => entrarComToken('demo:' + botao.dataset.perfil));
    });
  } else {
    try {
      await desenharBotaoGoogle(raiz.querySelector('#botao-google'), entrarComToken);
    } catch (erro) {
      desenhar(mensagem, html`<div class="faixa faixa--erro">${erro.message}</div>`);
    }
  }
}
