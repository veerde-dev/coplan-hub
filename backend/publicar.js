/**
 * PUBLICA O BACKEND NO APPS SCRIPT (homologação ou produção)
 * ------------------------------------------------------------------
 * Uso:   node publicar.js homologacao
 *        node publicar.js producao
 * (ou dê dois cliques em PUBLICAR_HOMOLOGACAO.bat / PUBLICAR_PRODUCAO.bat)
 *
 * O que faz:
 *   1. monta a página (ferramentas/montar-pagina.js) a partir da pasta site/;
 *   2. roda os testes (testes/testar-backend.js); se falharem, para;
 *   3. escolhe o projeto do Apps Script do ambiente (ambientes.json);
 *   4. envia o código e a página (clasp push) e atualiza a implantação
 *      existente (clasp deploy -i), mantendo o MESMO endereço /exec que está
 *      incorporado no Google Sites.
 *
 * Primeira vez: veja docs/PUBLICACAO.md (instalar o clasp e fazer login).
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ambiente = process.argv[2];
const pasta = __dirname;
const arquivoAmbientes = path.join(pasta, 'ambientes.json');

function sair(mensagem) {
  console.error('\n' + mensagem + '\n');
  process.exit(1);
}

if (!['homologacao', 'producao'].includes(ambiente)) sair('Informe o ambiente: node publicar.js homologacao | producao');
if (!fs.existsSync(arquivoAmbientes)) sair('Falta o arquivo ambientes.json. Copie ambientes.exemplo.json e preencha os IDs.');

const dados = JSON.parse(fs.readFileSync(arquivoAmbientes, 'utf8'))[ambiente];
if (!dados || !dados.scriptId || dados.scriptId.startsWith('COLE')) sair('Preencha scriptId de "' + ambiente + '" em ambientes.json.');

function rodar(comando) {
  console.log('> ' + comando);
  execSync(comando, { cwd: pasta, stdio: 'inherit' });
}

console.log('1/4 Montando a página a partir da pasta site/');
rodar('node ../ferramentas/montar-pagina.js');

console.log('\n2/4 Testes');
rodar('node testes/testar-backend.js');

console.log('\n3/4 Enviando o código para o Apps Script de ' + ambiente);
fs.writeFileSync(path.join(pasta, '.clasp.json'), JSON.stringify({ scriptId: dados.scriptId, rootDir: 'src' }, null, 2));
rodar('npx --yes @google/clasp push --force');

console.log('\n4/4 Atualizando a implantação');
const descricao = ambiente + ' ' + new Date().toISOString().slice(0, 16).replace('T', ' ');
if (dados.deploymentId && !dados.deploymentId.startsWith('COLE')) {
  rodar('npx --yes @google/clasp deploy -i ' + dados.deploymentId + ' -d "' + descricao + '"');
} else {
  rodar('npx --yes @google/clasp deploy -d "' + descricao + '"');
  console.log('\nPrimeira implantação criada. Copie o "deploymentId" mostrado acima para ambientes.json,');
  console.log('O endereço da página é https://script.google.com/a/macros/tjma.jus.br/s/<deploymentId>/exec : é ele que vai no Google Sites.');
}
console.log('\nPronto: backend de ' + ambiente + ' publicado.');
