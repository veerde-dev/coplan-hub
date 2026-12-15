/**
 * TELA DE ENTRADA (#/entrar)
 * ------------------------------------------------------------------
 * - Dentro do Google: não há login. A pessoa já está na conta do tribunal;
 *   a tela só confere o acesso no backend (sessao.iniciar) e segue.
 * - Modo demonstração: a pessoa digita um e-mail e escolhe um perfil, para
 *   simular a conta Google. Só e-mails @tjma.jus.br entram, como no real.
 */

import { html, desenhar } from '../nucleo/html.js';
import { CONFIG } from '../../config.js';
import { chamar } from '../nucleo/api.js';
import { guardarSessao, encerrarSessao } from '../nucleo/sessao.js';
import { recuperarFila } from '../nucleo/fila-envio.js';
import { irPara } from '../nucleo/roteador.js';

const MENSAGENS_DE_ERRO = {
  NAO_CADASTRADO: 'O seu acesso ainda não foi liberado. O pedido foi enviado aos administradores do COPLAN HUB.',
  DOMINIO_NAO_PERMITIDO: 'Use a sua conta institucional @' + CONFIG.dominioInstitucional + '. Contas de fora do tribunal não entram no COPLAN HUB.',
  NAO_INSTALADO: 'O COPLAN HUB ainda não foi instalado neste ambiente. Só a conta dona do sistema pode instalar.',
  NAO_IDENTIFICADO: 'Não foi possível identificar a sua conta. Abra o COPLAN HUB logado na conta @' + CONFIG.dominioInstitucional + '.',
};

function formularioDemonstracao() {
  return html`
    <div class="faixa faixa--info">Modo demonstração: dados fictícios, nada é gravado nas planilhas. No Google Sites não há esta tela: a pessoa já entra com a conta do tribunal.</div>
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
      <button class="botao botao--largo" type="submit">Entrar (simulação)</button>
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
          ${CONFIG.modoDemo ? formularioDemonstracao() : ''}
          <div id="mensagem-entrada"></div>
        </div>
      </main>
    </div>`);

  const mensagem = raiz.querySelector('#mensagem-entrada');

  async function conferirAcesso(token) {
    desenhar(mensagem, html`<p class="pagina__subtitulo" style="text-align:center">Conferindo o seu acesso…</p>`);
    if (token) guardarSessao({ token });
    try {
      const dados = await chamar('sessao.iniciar');
      guardarSessao({ pessoa: dados.pessoa });
      recuperarFila();
      irPara(CONFIG.telaInicial ? '/' + CONFIG.telaInicial : '/inicio');
    } catch (erro) {
      encerrarSessao();
      desenhar(mensagem, html`
        <div class="faixa faixa--erro">${MENSAGENS_DE_ERRO[erro.codigo] || 'Não foi possível entrar: ' + erro.message}</div>
        ${erro.codigo === 'NAO_INSTALADO' ? html`<button class="botao botao--largo" type="button" id="instalar">Instalar o COPLAN HUB neste ambiente</button>` : ''}`);
      const botao = mensagem.querySelector('#instalar');
      if (botao) botao.addEventListener('click', instalar);
    }
  }

  /** Primeira abertura de um ambiente novo: cria a planilha do HUB (só a conta dona consegue). */
  async function instalar() {
    desenhar(mensagem, html`<p class="pagina__subtitulo" style="text-align:center">Instalando: criando a planilha do HUB e cadastrando você como administrador(a)…</p>`);
    try {
      await chamar('instalacao.instalar');
      conferirAcesso(null);
    } catch (erro) {
      desenhar(mensagem, html`<div class="faixa faixa--erro">Não foi possível instalar: ${erro.message}</div>`);
    }
  }

  if (CONFIG.modoDemo) {
    raiz.querySelector('#form-demo').addEventListener('submit', (e) => {
      e.preventDefault();
      const { email, perfil } = Object.fromEntries(new FormData(e.target).entries());
      conferirAcesso('demo:' + perfil + ':' + email.trim().toLowerCase());
    });
  } else {
    conferirAcesso(null);
  }
}
