/**
 * QUEM ESTÁ CHAMANDO A API
 * ------------------------------------------------------------------
 * 1. O site manda o "token de identidade" que o Google deu à pessoa.
 * 2. Aqui conferimos esse token com o próprio Google: se foi emitido para o
 *    nosso site (GOOGLE_CLIENT_ID), se não venceu e se o e-mail é verificado.
 * 3. Depois procuramos a pessoa na aba PESSOAS do HUB:
 *      - SITUACAO = ATIVO ........ entra;
 *      - não cadastrada .......... vira um pedido (AGUARDANDO) para o administrador;
 *      - AGUARDANDO ou RECUSADO .. não entra.
 *    Contas @tjma.jus.br e externas seguem a mesma regra: quem decide é o cadastro.
 * 4. Com SOMENTE_INSTITUCIONAL = SIM (padrão), contas que não são do Google
 *    Workspace do tribunal são barradas antes do cadastro (nem viram pedido).
 *    A conferência usa o campo "hd" do token, que o Google só preenche para
 *    contas gerenciadas pelo domínio, e não apenas o final do e-mail.
 */

function identificarPessoa_(token, cfg) {
  if (!token) throw erroApi_('SESSAO_EXPIRADA', 'Faça login novamente.');

  var email, nome, dominioDaConta;
  if (cfg.AMBIENTE === 'HOMOLOGACAO' && cfg.TOKEN_DE_TESTE && token.indexOf('teste:') === 0) {
    // Só para o teste de carga em homologação: "teste:<TOKEN_DE_TESTE>:<email>"
    var partes = token.split(':');
    if (partes[1] !== cfg.TOKEN_DE_TESTE) throw erroApi_('SESSAO_EXPIRADA', 'Token de teste inválido.');
    email = partes.slice(2).join(':');
    nome = email;
    dominioDaConta = email.split('@')[1];
  } else {
    var dadosToken = conferirTokenGoogle_(token, cfg);
    email = dadosToken.email;
    nome = dadosToken.name || dadosToken.email;
    dominioDaConta = dadosToken.hd || '';
  }
  if (simNao_(cfg.SOMENTE_INSTITUCIONAL) && dominioDaConta !== cfg.DOMINIO_INSTITUCIONAL) {
    throw erroApi_('DOMINIO_NAO_PERMITIDO', 'Só contas @' + cfg.DOMINIO_INSTITUCIONAL + ' entram no COPLAN HUB.');
  }
  return buscarPessoaCadastrada_(String(email).toLowerCase(), nome, cfg);
}

function conferirTokenGoogle_(token, cfg) {
  var cache = CacheService.getScriptCache();
  var chave = 'tok:' + resumoHash_(token);
  var guardado = cache.get(chave);
  if (guardado) return JSON.parse(guardado);

  var resposta = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resposta.getResponseCode() !== 200) throw erroApi_('SESSAO_EXPIRADA', 'Sessão vencida. Faça login novamente.');
  var t = JSON.parse(resposta.getContentText());

  var agora = Math.floor(Date.now() / 1000);
  if (t.aud !== cfg.GOOGLE_CLIENT_ID) throw erroApi_('SESSAO_EXPIRADA', 'Token emitido para outro site.');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw erroApi_('SESSAO_EXPIRADA', 'Emissor do token inválido.');
  if (Number(t.exp) <= agora) throw erroApi_('SESSAO_EXPIRADA', 'Sessão vencida. Faça login novamente.');
  if (String(t.email_verified) !== 'true') throw erroApi_('SESSAO_EXPIRADA', 'E-mail não verificado pelo Google.');

  var dados = { email: t.email, name: t.name, hd: t.hd };
  var segundos = Math.min(Number(cfg.CACHE_TOKEN_SEG), Number(t.exp) - agora - 30);
  if (segundos > 0) cache.put(chave, JSON.stringify(dados), segundos);
  return dados;
}

function buscarPessoaCadastrada_(email, nome, cfg) {
  var aba = abaDoHub_(cfg, 'PESSOAS');
  var tabela = lerTabela_(aba);
  var linha = tabela.linhas.filter(function (l) { return normalizarEmail_(l.EMAIL) === email; })[0];

  if (!linha) {
    var externo = email.split('@')[1] !== cfg.DOMINIO_INSTITUCIONAL;
    acrescentarLinhas_(aba, tabela.cabecalho, [{
      EMAIL: email, NOME: nome, NOME_NAS_PLANILHAS: '', MATRICULA: '', SETOR: '',
      EXTERNO: externo ? 'SIM' : 'NÃO', ADMIN: 'NÃO', SITUACAO: 'AGUARDANDO',
      SOLICITADO_EM: new Date(), APROVADO_POR: '', APROVADO_EM: '', OBSERVACAO: 'Pedido criado no primeiro acesso.',
    }]);
    registrarLogHub_(cfg, email, 'PEDIDO_DE_ACESSO', email, '');
    throw erroApi_('NAO_CADASTRADO', 'Acesso ainda não liberado. O pedido foi enviado aos administradores.');
  }
  if (String(linha.SITUACAO).toUpperCase() !== 'ATIVO') {
    throw erroApi_('NAO_CADASTRADO', 'Acesso ainda não liberado (situação: ' + linha.SITUACAO + ').');
  }
  return {
    email: email,
    nome: linha.NOME || nome,
    nomeNasPlanilhas: String(linha.NOME_NAS_PLANILHAS || linha.NOME || '').trim(),
    setor: String(linha.SETOR || '').trim(),
    admin: simNao_(linha.ADMIN),
    externo: simNao_(linha.EXTERNO),
  };
}

function acaoSessaoIniciar_(pessoa, dados, cfg) {
  registrarLogHub_(cfg, pessoa.email, 'ENTRADA', '', '');
  return { pessoa: { email: pessoa.email, nome: pessoa.nome, admin: pessoa.admin, setor: pessoa.setor } };
}

function exigirAdmin_(pessoa) {
  if (!pessoa.admin) throw erroApi_('SEM_PERMISSAO', 'Só administradores do HUB podem fazer isso.');
}
