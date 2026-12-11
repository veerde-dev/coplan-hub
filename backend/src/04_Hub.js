/**
 * HUB: PROJETOS CONECTADOS E PAINEL INICIAL
 * ------------------------------------------------------------------
 * Aba PROJETOS do HUB (uma linha por projeto):
 *   CODIGO | NOME | PUBLICO | ID_PLANILHA | RESPONSAVEL | SITUACAO | MENSAGEM | ORDEM
 *   SITUACAO: ATIVO, SOMENTE_LEITURA, BLOQUEADO ou EM_PREPARACAO
 *
 * Quem participa de cada projeto fica na aba VINCULOS da planilha do
 * PRÓPRIO projeto (EMAIL | PAPEL), para a coordenação do projeto cuidar.
 */

function listarProjetosDoHub_(cfg) {
  return lerTabela_(abaDoHub_(cfg, 'PROJETOS')).linhas
    .filter(function (p) { return p.CODIGO && p.ID_PLANILHA; })
    .sort(function (a, b) { return (Number(a.ORDEM) || 999) - (Number(b.ORDEM) || 999); })
    .map(function (p) {
      return {
        codigo: String(p.CODIGO).trim(), nome: p.NOME, publico: p.PUBLICO, idPlanilha: String(p.ID_PLANILHA).trim(),
        responsavel: p.RESPONSAVEL, situacao: String(p.SITUACAO || 'ATIVO').trim().toUpperCase(), mensagem: p.MENSAGEM,
        _linha: p._linha,
      };
    });
}

function buscarProjeto_(cfg, codigo) {
  var projeto = listarProjetosDoHub_(cfg).filter(function (p) { return p.codigo === codigo; })[0];
  if (!projeto) throw erroApi_('DADOS_INVALIDOS', 'Projeto não encontrado: ' + codigo);
  return projeto;
}

/** Papel da pessoa no projeto ('' se não participa). Administradores do HUB entram como GESTOR. */
function papelNoProjeto_(pessoa, projeto, cfg) {
  var vinculos = lerConfigProjeto_(projeto, cfg).vinculos;
  if (vinculos[pessoa.email]) return vinculos[pessoa.email];
  return pessoa.admin ? 'GESTOR' : '';
}

function acaoHubPainel_(pessoa, dados, cfg) {
  var projetos = [];
  listarProjetosDoHub_(cfg).forEach(function (p) {
    var papel;
    try { papel = papelNoProjeto_(pessoa, p, cfg); } catch (e) { papel = pessoa.admin ? 'GESTOR' : ''; }
    if (!papel) return;
    var configuracao = null;
    try { configuracao = lerConfigProjeto_(p, cfg); } catch (e) { /* projeto ainda sem planilha pronta */ }
    projetos.push({
      codigo: p.codigo, nome: p.nome, publico: p.publico, situacao: p.situacao, mensagem: p.mensagem,
      papel: configuracao ? configuracao.rotuloDoPapel(papel) : papel,
      numeros: numerosDoResumo_(p, cfg),
    });
  });

  var documentos = documentosVisiveis_(pessoa, cfg)
    .filter(function (d) { return d.vigente; })
    .sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); })
    .slice(0, 5)
    .map(function (d) { d.data = Utilities.formatDate(new Date(d.data + 'T12:00:00'), Session.getScriptTimeZone(), 'dd/MM/yyyy'); return d; });

  var pendencias = 0;
  if (pessoa.admin) {
    pendencias = lerTabela_(abaDoHub_(cfg, 'PESSOAS')).linhas.filter(function (l) { return String(l.SITUACAO).toUpperCase() === 'AGUARDANDO'; }).length;
  }
  return { projetos: projetos, documentosRecentes: documentos, pendenciasAdmin: pendencias };
}

/**
 * Números do cartão do projeto, lidos da aba RESUMO da planilha do projeto
 * (atualizada por gatilho – veja atualizarResumos() em 08_Admin.js).
 * Ler o resumo é muito mais rápido do que contar a base inteira a cada visita.
 */
function numerosDoResumo_(projeto, cfg) {
  if (projeto.situacao === 'EM_PREPARACAO') return [{ valor: '—', rotulo: 'em preparação' }];
  try {
    var aba = abrirPlanilha_(projeto.idPlanilha).getSheetByName('RESUMO');
    if (!aba) return [];
    var r = lerChaveValor_(aba);
    return [
      { valor: Number(r.TOTAL) || 0, rotulo: 'processos' },
      { valor: Number(r.SEM_ETIQUETA) || 0, rotulo: 'sem etiqueta' },
    ];
  } catch (e) {
    return [];
  }
}
