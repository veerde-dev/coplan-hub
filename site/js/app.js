/**
 * COPLAN HUB – ponto de entrada do site
 * ------------------------------------------------------------------
 * Mapa do código (pasta js/):
 *   app.js ................ este arquivo: liga as rotas às telas
 *   nucleo/ ............... peças de infraestrutura (não desenham telas)
 *     api.js .............. conversa com o backend (Apps Script)
 *     fila-envio.js ....... garante que nenhuma alteração se perde
 *     sessao.js ........... quem está logado
 *     roteador.js ......... troca de tela pelo endereço (#/...)
 *     html.js ............. monta HTML escapando os dados
 *     avisos.js ........... mensagens flutuantes
 *   componentes/ .......... pedaços de tela reaproveitados (cabeçalho)
 *   telas/ ................ uma tela por arquivo
 *   demo/ ................. backend fictício do modo demonstração
 */

import { rota, iniciarRoteador, irPara } from './nucleo/roteador.js';
import { estaLogado, sessao, encerrarSessao } from './nucleo/sessao.js';
import { recuperarFila } from './nucleo/fila-envio.js';
import { CONFIG } from '../config.js';
import { avisar } from './nucleo/avisos.js';

import { telaEntrada } from './telas/entrada.js';
import { telaInicio } from './telas/inicio.js';
import { telaDocumentos } from './telas/documentos.js';
import { telaProjeto } from './telas/projeto.js';
import { telaAdmin } from './telas/admin.js';

rota('/entrar', telaEntrada);
rota('/inicio', telaInicio);
rota('/documentos', telaDocumentos);
rota('/projeto/:codigo', telaProjeto);
rota('/admin', telaAdmin);

/** Regras de acesso a cada tela. Devolve o caminho para onde desviar, ou nada. */
function antesDeCadaTela(caminho) {
  if (!estaLogado() && caminho !== '/entrar') return '/entrar';
  if (estaLogado() && caminho === '/entrar') return '/inicio';
  if (caminho === '/admin' && !sessao().pessoa.admin) return '/inicio';
  return null;
}

// Botão "Sair" do cabeçalho (só existe no modo demonstração: dentro do Google,
// a pessoa sai pela própria conta Google).
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-acao="sair"]')) {
    encerrarSessao();
    irPara('/entrar');
  }
});

// Erros não tratados viram um aviso em vez de uma tela branca.
window.addEventListener('unhandledrejection', (e) => {
  console.error(e.reason);
  avisar((e.reason && e.reason.message) || 'Ocorreu um erro inesperado.', 'erro', 8);
});

// Dentro do Google, a identidade é conferida de novo a cada abertura da página.
if (CONFIG.modo === 'google') encerrarSessao();
if (estaLogado()) recuperarFila();
iniciarRoteador(document.getElementById('app'), { antesDeCadaTela });
