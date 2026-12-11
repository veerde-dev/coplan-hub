/**
 * TELA DE ENTRADA (#/entrar)
 * ------------------------------------------------------------------
 * - Produção/homologação: botão "Fazer login com o Google".
 * - Modo demonstração: a pessoa digita um e-mail e escolhe um perfil,
 *   simulando o login com o Google. A mesma regra do sistema real vale:
 *   com CONFIG.somenteInstitucional, só entram e-mails @tjma.jus.br.
 */

import { html, desenhar } from '../nucleo/html.js';
import { CONFIG } from '../../config.js';
import { chamar } from '../nucleo/api.js';
import { guardarSessao, encerrarSessao } from '../nucleo/sessao.js';
import { desenharBotaoGoogle } from '../nucleo/login-google.js';
import { recuperarFila } from '../nucleo/fila-envio.js';
import { irPara } from '../nucleo/roteador.js';

const MENSAGENS_DE_ERRO = {
  NAO_CADASTRADO: 'O seu acesso ainda não foi liberado. O pedido foi enviado aos administradores do COPLAN HUB.',
  DOMINIO_NAO_PERMITIDO: 'Use a sua conta institucional @' + CONFIG.dominioInstitucional + '. Contas de fora do tribunal não entram no COPLAN HUB.',
};

function textoDaRegra() {
  return CONFIG.somenteInstitucional
    ? html`Entre com a sua conta <strong>@${CONFIG.dominioInstitucional}</strong>. Só contas do tribunal têm acesso.`
    : html`Use a sua conta <strong>@${CONFIG.dominioInstitucional}</strong>. Contas externas só entram depois de aprovadas por um administrador do HUB.`;
}

function formularioDemonstracao() {
  return html`
    <div class="faixa faixa--info">Modo demonstração: dados fictícios, nada é gravado nas planilhas. O e-mail abaixo simula a conta escolhida no login do Google.</div>
    <form id="form-demo" style="display:flex;flex-direction:column;gap:12px">
      <label class="campo">E-mail da conta Google
        <input name="email" type="email" required autocomplete="off" placeholder="nome.sobrenome@${CONFIG.dominioInstitucional}">
      </label>
      <label class="campo">Perfil para a demonstração
        <select name="perfil">
          <option value="gestao">Gestão COPLAN (administrador)</option>
          <option value="servidor">Servidor(a) de secretaria</option>
        </select>
      </label>
      <button class="botao botao--largo" type="submit">Entrar (simulação do login com o Google)</button>
    </form>`;
}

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
          ${CONFIG.modoDemo ? formularioDemonstracao() : html`<div class="entrada__botao-google" id="botao-google"></div>`}
          <p class="pagina__subtitulo" style="text-align:center;font-size:13px">${textoDaRegra()}</p>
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
      desenhar(mensagem, html`<div class="faixa faixa--erro">${MENSAGENS_DE_ERRO[erro.codigo] || 'Não foi possível entrar: ' + erro.message}</div>`);
    }
  }

  if (CONFIG.modoDemo) {
    raiz.querySelector('#form-demo').addEventListener('submit', (e) => {
      e.preventDefault();
      const { email, perfil } = Object.fromEntries(new FormData(e.target).entries());
      entrarComToken('demo:' + perfil + ':' + email.trim().toLowerCase());
    });
  } else {
    try {
      await desenharBotaoGoogle(raiz.querySelector('#botao-google'), entrarComToken);
    } catch (erro) {
      desenhar(mensagem, html`<div class="faixa faixa--erro">${erro.message}</div>`);
    }
  }
}
