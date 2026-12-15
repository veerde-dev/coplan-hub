/**
 * QUEM ESTÁ USANDO O HUB
 * ------------------------------------------------------------------
 * A página é publicada como Web App com acesso restrito ao domínio do
 * tribunal: o próprio Google só deixa abrir quem está logado numa conta
 * @tjma.jus.br. Aqui pegamos o e-mail dessa conta (Session.getActiveUser)
 * e procuramos a pessoa na aba PESSOAS do HUB:
 *   - SITUACAO = ATIVO ........ entra;
 *   - não cadastrada .......... vira um pedido (AGUARDANDO) para o administrador;
 *   - AGUARDANDO ou RECUSADO .. não entra.
 * Por segurança, o domínio do e-mail é conferido de novo aqui.
 */

function identificarPessoa_(cfg) {
  var email = normalizarEmail_(Session.getActiveUser().getEmail());
  if (!email) {
    throw erroApi_('NAO_IDENTIFICADO', 'Não foi possível identificar a conta. Abra o COPLAN HUB logado na conta @' + cfg.DOMINIO_INSTITUCIONAL + '.');
  }
  if (email.split('@')[1] !== cfg.DOMINIO_INSTITUCIONAL) {
    throw erroApi_('DOMINIO_NAO_PERMITIDO', 'Só contas @' + cfg.DOMINIO_INSTITUCIONAL + ' entram no COPLAN HUB.');
  }
  return buscarPessoaCadastrada_(email, email, cfg);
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
