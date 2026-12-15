/**
 * MONTA O PACOTE DE PUBLICAÇÃO (usado pelo GitHub Actions)
 * ------------------------------------------------------------------
 * Junta os arquivos de backend/src/ (com a Pagina.html já montada) num único
 * pacote.json, que o Publicador (pasta publicador/) baixa e envia ao
 * projeto Apps Script do ambiente.
 *
 *   node ferramentas/montar-pacote.js <pasta-de-saida>
 *
 * Informações do commit vêm das variáveis do GitHub Actions
 * (GITHUB_SHA, GITHUB_REF_NAME, GITHUB_REPOSITORY) e de PACOTE_MENSAGEM.
 */

const fs = require('fs');
const path = require('path');

const saida = process.argv[2];
if (!saida) throw new Error('Informe a pasta de saída.');
const pastaSrc = path.join(__dirname, '..', 'backend', 'src');

const arquivos = fs.readdirSync(pastaSrc)
  .filter((nome) => /\.(js|html)$/.test(nome) || nome === 'appsscript.json')
  .sort()
  .map((nome) => ({ nome, codigo: fs.readFileSync(path.join(pastaSrc, nome), 'utf8') }));

if (!arquivos.some((a) => a.nome === 'Pagina.html')) throw new Error('Falta Pagina.html: rode antes ferramentas/montar-pagina.js.');

const pacote = {
  repositorio: process.env.GITHUB_REPOSITORY || '',
  branch: process.env.GITHUB_REF_NAME || '',
  commit: process.env.GITHUB_SHA || 'local',
  mensagem: (process.env.PACOTE_MENSAGEM || '').split('\n')[0],
  montadoEm: new Date().toISOString(),
  arquivos,
};

fs.mkdirSync(saida, { recursive: true });
fs.writeFileSync(path.join(saida, 'pacote.json'), JSON.stringify(pacote));
fs.writeFileSync(path.join(saida, 'README.md'),
  '# Pacote de publicação do COPLAN HUB\n\nBranch gerada automaticamente pelo GitHub Actions a partir de `' + pacote.branch +
  '` (commit ' + pacote.commit.slice(0, 7) + '). Não edite: o Publicador lê o `pacote.json` daqui.\n');
console.log('Pacote com ' + arquivos.length + ' arquivos em ' + saida);
