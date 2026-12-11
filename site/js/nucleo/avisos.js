/**
 * AVISOS FLUTUANTES (canto inferior direito)
 *   avisar('Salvo!', 'sucesso')   avisar('Falhou', 'erro')
 */

export function avisar(mensagem, tipo = 'info', segundos = 5) {
  const area = document.getElementById('avisos');
  if (!area) return;
  const aviso = document.createElement('div');
  aviso.className = 'aviso' + (tipo !== 'info' ? ' aviso--' + tipo : '');
  aviso.textContent = mensagem;
  area.appendChild(aviso);
  setTimeout(() => aviso.remove(), segundos * 1000);
}
