/**
 * PUBLICADOR DO COPLAN HUB
 * ------------------------------------------------------------------
 * Um projeto Apps Script pequeno, separado, com um painel web de UM botão
 * por ambiente. Ao clicar em "Publicar":
 *   1. baixa o pacote pronto do GitHub (branch publicado-homologacao ou
 *      publicado-producao, que o GitHub Actions monta e testa a cada push);
 *   2. substitui o código do projeto Apps Script do ambiente
 *      (Apps Script API: projects.updateContent);
 *   3. cria uma versão e atualiza a implantação do App da Web, mantendo o
 *      mesmo endereço /exec que está no Google Sites.
 *
 * Tudo roda no Google, com a sua conta: dá para publicar do celular.
 * Instalação (uma vez, pelo navegador): veja publicador/LEIA-ME.md.
 *
 * Propriedades guardadas sozinhas pelo painel (por ambiente):
 *   SCRIPT_ID_<AMBIENTE> ...... ID do projeto Apps Script do ambiente
 *   DEPLOYMENT_ID_<AMBIENTE> .. implantação do App da Web (criada na 1ª publicação)
 *   URL_<AMBIENTE> ............ endereço /exec
 *   PUBLICADO_<AMBIENTE> ...... o que está no ar (commit, versão, data, quem)
 *   HISTORICO ................. últimas publicações
 */

var REPOSITORIO = 'veerde-dev/coplan-hub';

var AMBIENTES = {
  HOMOLOGACAO: { rotulo: 'Homologação', branch: 'publicado-homologacao', origem: 'homolog' },
  PRODUCAO: { rotulo: 'Produção', branch: 'publicado-producao', origem: 'main' },
};

// ------------------------------------------------------------ painel web

function doGet() {
  return HtmlService.createHtmlOutput(PAINEL_HTML)
    .setTitle('COPLAN HUB – Publicador')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Situação dos dois ambientes, para o painel. */
function situacao() {
  var props = PropertiesService.getScriptProperties();
  return {
    conta: Session.getActiveUser().getEmail(),
    ambientes: Object.keys(AMBIENTES).map(function (amb) {
      var disponivel = null, erroPacote = '';
      try {
        var p = baixarPacote_(amb);
        disponivel = { commit: p.commit, mensagem: p.mensagem, montadoEm: p.montadoEm, arquivos: p.arquivos.length };
      } catch (e) {
        erroPacote = e.message;
      }
      return {
        ambiente: amb,
        rotulo: AMBIENTES[amb].rotulo,
        origem: AMBIENTES[amb].origem,
        scriptId: props.getProperty('SCRIPT_ID_' + amb) || '',
        url: props.getProperty('URL_' + amb) || '',
        publicado: JSON.parse(props.getProperty('PUBLICADO_' + amb) || 'null'),
        disponivel: disponivel,
        erroPacote: erroPacote,
      };
    }),
    historico: JSON.parse(props.getProperty('HISTORICO') || '[]'),
  };
}

/** Guarda o ID do projeto Apps Script de um ambiente. */
function salvarScriptId(ambiente, scriptId) {
  if (!AMBIENTES[ambiente]) throw new Error('Ambiente inválido.');
  scriptId = String(scriptId || '').trim();
  if (!/^[\w-]{20,}$/.test(scriptId)) throw new Error('ID do script inválido. Copie em Configurações do projeto › IDs › ID do script.');
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('SCRIPT_ID_' + ambiente) !== scriptId) {
    props.setProperty('SCRIPT_ID_' + ambiente, scriptId);
    props.deleteProperty('DEPLOYMENT_ID_' + ambiente);   // projeto novo: implantação nova
    props.deleteProperty('URL_' + ambiente);
    props.deleteProperty('PUBLICADO_' + ambiente);
  }
  return situacao();
}

// ------------------------------------------------------------ publicação

function publicar(ambiente) {
  if (!AMBIENTES[ambiente]) throw new Error('Ambiente inválido.');
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) throw new Error('Já há uma publicação em andamento. Aguarde e tente de novo.');
  try {
    var props = PropertiesService.getScriptProperties();
    var scriptId = props.getProperty('SCRIPT_ID_' + ambiente);
    if (!scriptId) throw new Error('Informe antes o ID do script de ' + AMBIENTES[ambiente].rotulo + '.');

    var pacote = baixarPacote_(ambiente);
    var curto = String(pacote.commit).slice(0, 7);
    var descricao = (AMBIENTES[ambiente].rotulo + ' ' + curto + ' – ' + (pacote.mensagem || '')).slice(0, 100);

    // 1. Código
    var arquivos = pacote.arquivos.map(converterArquivo_);
    arquivos.push({ name: '00_Ambiente', type: 'SERVER_JS', source: "var AMBIENTE_DO_PACOTE = '" + ambiente + "';\n" });
    chamarApi_('put', '/projects/' + scriptId + '/content', { files: arquivos });

    // 2. Versão
    var versao = chamarApi_('post', '/projects/' + scriptId + '/versions', { description: descricao }).versionNumber;

    // 3. Implantação (a mesma, para o endereço /exec não mudar)
    var idImplantacao = props.getProperty('DEPLOYMENT_ID_' + ambiente);
    var implantacao;
    if (idImplantacao) {
      implantacao = chamarApi_('put', '/projects/' + scriptId + '/deployments/' + idImplantacao, {
        deploymentConfig: { scriptId: scriptId, versionNumber: versao, manifestFileName: 'appsscript', description: descricao },
      });
    } else {
      implantacao = chamarApi_('post', '/projects/' + scriptId + '/deployments', {
        versionNumber: versao, manifestFileName: 'appsscript', description: descricao,
      });
      props.setProperty('DEPLOYMENT_ID_' + ambiente, implantacao.deploymentId);
    }
    var url = (implantacao.entryPoints || [])
      .filter(function (e) { return e.entryPointType === 'WEB_APP' && e.webApp; })
      .map(function (e) { return e.webApp.url; })[0] || props.getProperty('URL_' + ambiente) || '';
    if (url) props.setProperty('URL_' + ambiente, url);

    var registro = {
      ambiente: ambiente, commit: pacote.commit, mensagem: pacote.mensagem, versao: versao,
      em: new Date().toISOString(), por: Session.getActiveUser().getEmail(),
    };
    props.setProperty('PUBLICADO_' + ambiente, JSON.stringify(registro));
    var historico = JSON.parse(props.getProperty('HISTORICO') || '[]');
    historico.unshift(registro);
    props.setProperty('HISTORICO', JSON.stringify(historico.slice(0, 30)));
    return situacao();
  } finally {
    trava.releaseLock();
  }
}

// ------------------------------------------------------------ ajudantes

/** Baixa o pacote.json da branch do ambiente (sem cache, para pegar o mais novo). */
function baixarPacote_(ambiente) {
  var url = 'https://raw.githubusercontent.com/' + REPOSITORIO + '/' + AMBIENTES[ambiente].branch + '/pacote.json?sem-cache=' + Date.now();
  var resposta = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (resposta.getResponseCode() === 404) {
    throw new Error('Ainda não há pacote de ' + AMBIENTES[ambiente].rotulo + ': faça um push na branch ' + AMBIENTES[ambiente].origem + ' e aguarde o GitHub Actions.');
  }
  if (resposta.getResponseCode() !== 200) throw new Error('Não consegui baixar o pacote do GitHub (HTTP ' + resposta.getResponseCode() + ').');
  return JSON.parse(resposta.getContentText());
}

/** Arquivo do pacote -> formato da Apps Script API. */
function converterArquivo_(a) {
  if (a.nome === 'appsscript.json') return { name: 'appsscript', type: 'JSON', source: a.codigo };
  if (/\.html$/.test(a.nome)) return { name: a.nome.replace(/\.html$/, ''), type: 'HTML', source: a.codigo };
  return { name: a.nome.replace(/\.js$/, ''), type: 'SERVER_JS', source: a.codigo };
}

function chamarApi_(metodo, caminho, corpo) {
  var resposta = UrlFetchApp.fetch('https://script.googleapis.com/v1' + caminho, {
    method: metodo,
    contentType: 'application/json',
    payload: JSON.stringify(corpo),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  var texto = resposta.getContentText();
  if (resposta.getResponseCode() >= 300) {
    var mensagem = texto;
    try { mensagem = JSON.parse(texto).error.message; } catch (e) { /* mantém o texto */ }
    if (/has not enabled|not been used|disabled/i.test(mensagem)) {
      mensagem = 'Ative a "API do Google Apps Script" em https://script.google.com/home/usersettings e tente de novo. (' + mensagem + ')';
    }
    throw new Error('Apps Script API: ' + mensagem);
  }
  return texto ? JSON.parse(texto) : {};
}

// ------------------------------------------------------------ página do painel

var PAINEL_HTML = [
  '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">',
  '<link href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&family=Raleway:wght@700&display=swap" rel="stylesheet">',
  '<style>',
  'body{margin:0;background:#f3f6f4;color:#1d2b22;font:15px/1.45 "Open Sans",sans-serif}',
  'header{background:#006e32;color:#fff;padding:14px 20px;border-bottom:4px solid #cca100}',
  'header b{font-family:Raleway,sans-serif;font-size:19px}header small{display:block;color:#dcebe1}',
  'main{max-width:900px;margin:0 auto;padding:20px;display:flex;flex-direction:column;gap:16px}',
  '.caixa{background:#fff;border:1px solid #dfe7e2;border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:10px}',
  'h2{margin:0;font-family:Raleway,sans-serif;color:#125428;font-size:19px;border-left:5px solid #cca100;padding-left:10px}',
  '.linha{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:14px;border-bottom:1px solid #dfe7e2;padding:6px 0}',
  'button{font:inherit;font-weight:700;border-radius:8px;padding:12px 16px;min-height:44px;border:1px solid #006e32;background:#006e32;color:#fff;cursor:pointer}',
  'button.sec{background:#fff;color:#006e32}button:disabled{opacity:.5;cursor:wait}',
  'input{font:inherit;font-size:16px;padding:10px;border:1px solid #c9d6ce;border-radius:8px;flex:1;min-width:0}',
  '.faixa{border-radius:10px;padding:10px 14px;font-size:14px}.ok{background:#eaf3ed;color:#0f4d24}.atencao{background:#fcf3d4;color:#4d3b00}.erro{background:#fdecea;color:#7a1a10}',
  'a{color:#006e32}code{font-size:13px}',
  '</style></head><body>',
  '<header><b>COPLAN HUB – Publicador</b><small id="conta">Carregando…</small></header>',
  '<main id="principal"><p>Carregando a situação dos ambientes…</p></main>',
  '<script>',
  'var principal=document.getElementById("principal");',
  'function esc(t){return String(t==null?"":t).replace(/[&<>"\']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c];});}',
  'function data(t){return t?new Date(t).toLocaleString("pt-BR"):"";}',
  'function curto(c){return String(c||"").slice(0,7);}',
  'function chamar(funcao,args,depois){document.querySelectorAll("button").forEach(function(b){b.disabled=true;});',
  ' var r=google.script.run.withSuccessHandler(function(s){desenhar(s,depois);}).withFailureHandler(function(e){desenhar(window.ultima,"<div class=\'faixa erro\'>"+esc(e.message||e)+"</div>");});',
  ' r[funcao].apply(r,args||[]);}',
  'function desenhar(s,aviso){window.ultima=s;if(!s){return;}document.getElementById("conta").textContent="Conta: "+s.conta;',
  ' var h=aviso?String(aviso):"";',
  ' s.ambientes.forEach(function(a){',
  '  var novo=a.disponivel&&(!a.publicado||a.publicado.commit!==a.disponivel.commit);',
  '  h+="<section class=caixa><h2>"+esc(a.rotulo)+"</h2>";',
  '  h+="<div class=linha><span>No GitHub (branch "+esc(a.origem)+")</span><span>"+(a.disponivel?"<b>"+curto(a.disponivel.commit)+"</b> "+esc(a.disponivel.mensagem)+" · "+data(a.disponivel.montadoEm):"<span style=color:#7a1a10>"+esc(a.erroPacote)+"</span>")+"</span></div>";',
  '  h+="<div class=linha><span>No ar</span><span>"+(a.publicado?"<b>"+curto(a.publicado.commit)+"</b> versão "+a.publicado.versao+" · "+data(a.publicado.em):"nada publicado ainda")+"</span></div>";',
  '  if(a.url)h+="<div class=linha><span>Endereço</span><a href=\'"+esc(a.url)+"\' target=_blank rel=noopener>abrir o COPLAN HUB</a></div>";',
  '  h+="<div style=\'display:flex;gap:8px;flex-wrap:wrap\'><input id=\'id-"+a.ambiente+"\' placeholder=\'ID do script de "+esc(a.rotulo)+"\' value=\'"+esc(a.scriptId)+"\'><button class=sec onclick=\'salvar(\\""+a.ambiente+"\\")\'>Salvar ID</button></div>";',
  '  if(a.scriptId&&a.disponivel){h+=novo?"<div class=\'faixa atencao\'>Há uma versão nova no GitHub para publicar.</div>":"<div class=\'faixa ok\'>O que está no ar é o mais recente.</div>";',
  '   h+="<button onclick=\'publicar(\\""+a.ambiente+"\\")\'>Publicar "+esc(a.rotulo.toLowerCase())+(novo?"":" de novo")+"</button>";}',
  '  h+="</section>";});',
  ' if(s.historico.length){h+="<section class=caixa><h2>Histórico</h2>";s.historico.forEach(function(r){h+="<div class=linha><span>"+esc(r.ambiente)+" · <b>"+curto(r.commit)+"</b> "+esc(r.mensagem)+"</span><span>versão "+r.versao+" · "+data(r.em)+"</span></div>";});h+="</section>";}',
  ' principal.innerHTML=h;}',
  'function salvar(amb){chamar("salvarScriptId",[amb,document.getElementById("id-"+amb).value],"<div class=\'faixa ok\'>ID salvo.</div>");}',
  'function publicar(amb){if(amb==="PRODUCAO"&&!window.confirmouProducao){window.confirmouProducao=true;desenhar(window.ultima,"<div class=\'faixa atencao\'>Isto publica em <b>PRODUÇÃO</b>, para toda a equipe. Clique de novo em Publicar produção para confirmar.</div>");return;}',
  ' window.confirmouProducao=false;principal.insertAdjacentHTML("afterbegin","<div class=\'faixa atencao\'>Publicando… (leva alguns segundos)</div>");',
  ' chamar("publicar",[amb],"<div class=\'faixa ok\'>Publicado com sucesso.</div>");}',
  'google.script.run.withSuccessHandler(function(s){desenhar(s);}).withFailureHandler(function(e){principal.innerHTML="<div class=\'faixa erro\'>"+esc(e.message||e)+"</div>";}).situacao();',
  '</script></body></html>',
].join('\n');
