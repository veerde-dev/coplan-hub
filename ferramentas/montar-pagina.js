/**
 * MONTA A PÁGINA ÚNICA PARA O APPS SCRIPT
 * ------------------------------------------------------------------
 * O Apps Script serve um único arquivo HTML. Este script junta tudo o que
 * está na pasta site/ (HTML, CSS, os módulos JavaScript e as imagens) em
 * backend/src/Pagina.html, que é o arquivo enviado ao Apps Script.
 *
 *   node ferramentas/montar-pagina.js
 *
 * Você continua editando os arquivos da pasta site/ normalmente; nunca edite
 * Pagina.html à mão (ele é refeito a cada publicação e não vai para o Git).
 *
 * O que ele faz:
 *   1. junta os módulos de site/js/ num só script (esbuild);
 *   2. coloca o CSS dentro do HTML;
 *   3. troca os caminhos das imagens (assets/img/...) pelo conteúdo da imagem;
 *   4. acrescenta o ponto em que o servidor injeta window.COPLAN (ambiente e tela).
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const raiz = path.join(__dirname, '..');
const pastaSite = path.join(raiz, 'site');
const destino = path.join(raiz, 'backend', 'src', 'Pagina.html');
const temporario = path.join(raiz, 'ferramentas', '.pacote.js');

function ler(caminho) { return fs.readFileSync(path.join(pastaSite, caminho), 'utf8'); }

// 1. Junta os módulos JavaScript (esbuild converte os "import" num script só).
execSync(`npx --yes esbuild@0.24.0 "${path.join(pastaSite, 'js', 'app.js')}" --bundle --format=iife --target=es2020 --log-level=warning --outfile="${temporario}"`,
  { cwd: raiz, stdio: 'inherit' });
let script = fs.readFileSync(temporario, 'utf8');
fs.unlinkSync(temporario);

// 2. CSS
const css = ['css/base.css', 'css/componentes.css'].map(ler).join('\n');

// 3. Imagens viram "data:" (o Apps Script não serve arquivos soltos).
function trocarImagens(texto) {
  return texto.replace(/assets\/img\/([\w.-]+\.png)/g, (_, nome) => {
    const bytes = fs.readFileSync(path.join(pastaSite, 'assets', 'img', nome));
    return 'data:image/png;base64,' + bytes.toString('base64');
  });
}
script = trocarImagens(script);

// Cuidados com o HTML do Apps Script:
//  - "</script" dentro do script fecharia a tag antes da hora;
//  - "<?" é a marca dos trechos de servidor (scriptlets) do Apps Script.
script = script.replace(/<\/script/gi, '<\\/script');
if (script.includes('<?') || css.includes('<?')) {
  throw new Error('O código tem "<?", que o Apps Script entende como trecho de servidor. Troque por "<" + "?".');
}

// 4. Monta o HTML a partir de site/index.html
let pagina = ler('index.html')
  .replace(/<link rel="icon"[^>]*>\s*/i, '')
  .replace(/\s*<link rel="stylesheet" href="css\/[^"]+">/g, '')
  .replace('</head>', `  <style>\n${css}\n  </style>\n</head>`)
  .replace(/<script type="module" src="js\/app\.js"><\/script>/,
    '<script>window.COPLAN = <?!= dadosIniciais ?>;</script>\n  <script>\n' + script + '\n  </script>');
pagina = trocarImagens(pagina);

const aviso = '<!-- ARQUIVO GERADO por ferramentas/montar-pagina.js a partir da pasta site/. Não edite à mão. -->\n';
fs.writeFileSync(destino, aviso + pagina);
console.log('Página montada: ' + path.relative(raiz, destino) + ' (' + Math.round(fs.statSync(destino).size / 1024) + ' KB)');
