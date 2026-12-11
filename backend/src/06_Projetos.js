/**
 * PROJETOS: CONFIGURAÇÃO E CARTEIRA
 * ------------------------------------------------------------------
 * Cada projeto tem a SUA planilha (criada por criarPlanilhaDeProjeto()),
 * com as abas:
 *
 *   PROJETO ...... CHAVE | VALOR   (COLUNAS_TABELA, COLUNA_FASE, ID_PLANILHA_LOG)
 *   PAPEIS ....... PAPEL | ROTULO | COLUNAS_DA_PESSOA | VE_TODOS
 *                  ex.: SERVIDOR | Servidor(a) de secretaria | SERVIDOR DE SECRETARIA, SERVIDOR DE SECRETARIA VOLANTE | NÃO
 *   VINCULOS ..... EMAIL | PAPEL | OBSERVACAO
 *   CAMPOS ....... COLUNA | ROTULO | TIPO | LISTA | PAPEIS_QUE_EDITAM | AJUDA | ORDEM
 *                  TIPO: lista, data, texto, textoLongo
 *                  LISTA: ETIQUETAS ou o nome de uma lista da aba LISTAS
 *                  PAPEIS_QUE_EDITAM: TODOS ou "SERVIDOR, GESTOR"
 *   ETIQUETAS .... ETIQUETA | CATEGORIA (VERDE, ROXA, ANDAMENTO) | ATIVA
 *   LISTAS ....... LISTA | VALOR
 *   PROCESSOS .... ID | VERSAO | ATUALIZADO_EM | ATUALIZADO_POR | (colunas do projeto…)
 *   RESOLVIDOS, RESUMO, ARQUIVOS_LOG e as abas LOG_aaaa_mm
 *
 * A configuração é guardada em cache por alguns minutos (CACHE_CONFIG_SEG):
 * uma mudança nas abas de configuração aparece no site em até 5 minutos.
 */

function lerConfigProjeto_(projeto, cfg) {
  var cache = CacheService.getScriptCache();
  var chave = 'cfgproj:' + projeto.codigo;
  var guardado = cache.get(chave);
  var c = guardado ? JSON.parse(guardado) : montarConfigProjeto_(projeto);
  if (!guardado) cache.put(chave, JSON.stringify(c), Number(cfg.CACHE_CONFIG_SEG));
  c.rotuloDoPapel = function (papel) { return (c.papeis[papel] && c.papeis[papel].rotulo) || (papel === 'GESTOR' ? 'Gestão' : papel); };
  return c;
}

function montarConfigProjeto_(projeto) {
  var planilha = abrirPlanilha_(projeto.idPlanilha);
  function aba(nome) {
    var a = planilha.getSheetByName(nome);
    if (!a) throw erroApi_('CONFIGURACAO', 'A planilha do projeto ' + projeto.codigo + ' não tem a aba ' + nome + '.');
    return a;
  }
  var geral = lerChaveValor_(aba('PROJETO'));

  var papeis = { GESTOR: { rotulo: 'Gestão', colunas: [], veTodos: true } };
  lerTabela_(aba('PAPEIS')).linhas.forEach(function (l) {
    papeis[String(l.PAPEL).trim().toUpperCase()] = { rotulo: l.ROTULO, colunas: listaDeTexto_(l.COLUNAS_DA_PESSOA), veTodos: simNao_(l.VE_TODOS) };
  });

  var vinculos = {};
  lerTabela_(aba('VINCULOS')).linhas.forEach(function (l) {
    if (l.EMAIL) vinculos[normalizarEmail_(l.EMAIL)] = String(l.PAPEL).trim().toUpperCase();
  });

  var etiquetas = lerTabela_(aba('ETIQUETAS')).linhas
    .filter(function (l) { return l.ETIQUETA && (l.ATIVA === '' || simNao_(l.ATIVA)); })
    .map(function (l) { return { valor: String(l.ETIQUETA).trim(), categoria: String(l.CATEGORIA || 'ANDAMENTO').trim().toUpperCase() }; });

  var listas = {};
  lerTabela_(aba('LISTAS')).linhas.forEach(function (l) {
    var nome = String(l.LISTA).trim().toUpperCase();
    (listas[nome] = listas[nome] || []).push(String(l.VALOR).trim());
  });

  var campos = lerTabela_(aba('CAMPOS')).linhas
    .filter(function (l) { return l.COLUNA; })
    .sort(function (a, b) { return (Number(a.ORDEM) || 99) - (Number(b.ORDEM) || 99); })
    .map(function (l) {
      var nomeLista = String(l.LISTA || '').trim().toUpperCase();
      return {
        coluna: String(l.COLUNA).trim(),
        rotulo: l.ROTULO || l.COLUNA,
        tipo: String(l.TIPO || 'texto').trim(),
        opcoes: nomeLista === 'ETIQUETAS' ? etiquetas.map(function (e) { return e.valor; }) : (listas[nomeLista] || []),
        papeis: listaDeTexto_(l.PAPEIS_QUE_EDITAM || 'TODOS').map(function (p) { return p.toUpperCase(); }),
        ajuda: l.AJUDA || '',
      };
    });

  return {
    colunasTabela: listaDeTexto_(geral.COLUNAS_TABELA || 'PROCESSO'),
    colunaFase: String(geral.COLUNA_FASE || 'FASE-PROCESSO').trim(),
    idPlanilhaLog: String(geral.ID_PLANILHA_LOG || '').trim(),
    papeis: papeis, vinculos: vinculos, etiquetas: etiquetas, campos: campos,
  };
}

function camposQueOPapelEdita_(configuracao, papel) {
  return configuracao.campos.filter(function (c) {
    return c.papeis.indexOf('TODOS') >= 0 || c.papeis.indexOf(papel) >= 0;
  });
}

/** Confere se a pessoa pode abrir o projeto e devolve { projeto, configuracao, papel }. */
function contextoDoProjeto_(pessoa, codigo, cfg) {
  var projeto = buscarProjeto_(cfg, codigo);
  var papel = papelNoProjeto_(pessoa, projeto, cfg);
  if (!papel) throw erroApi_('SEM_PERMISSAO', 'Você não está cadastrado neste projeto.');
  if (projeto.situacao === 'EM_PREPARACAO' && !pessoa.admin) throw erroApi_('MANUTENCAO', 'Projeto em preparação.');
  if (projeto.situacao === 'BLOQUEADO' && !pessoa.admin) throw erroApi_('MANUTENCAO', 'Projeto em manutenção. ' + (projeto.mensagem || ''));
  return { projeto: projeto, configuracao: lerConfigProjeto_(projeto, cfg), papel: papel };
}

/** O processo pertence à carteira da pessoa? */
function pertenceACarteira_(linha, pessoa, papelConfig) {
  if (!papelConfig || papelConfig.veTodos) return true;
  var nome = String(pessoa.nomeNasPlanilhas || '').trim().toUpperCase();
  if (!nome) return false;
  return papelConfig.colunas.some(function (col) { return String(linha[col] || '').trim().toUpperCase() === nome; });
}

function acaoProjetoAbrir_(pessoa, dados, cfg) {
  var ctx = contextoDoProjeto_(pessoa, dados.projeto, cfg);
  var c = ctx.configuracao;
  var papelConfig = c.papeis[ctx.papel];
  var campos = camposQueOPapelEdita_(c, ctx.papel);

  var colunasEnviadas = ['ID', 'VERSAO', 'ATUALIZADO_POR']
    .concat(c.colunasTabela)
    .concat(campos.map(function (x) { return x.coluna; }));

  var aba = abrirPlanilha_(ctx.projeto.idPlanilha).getSheetByName('PROCESSOS');
  var processos = lerTabela_(aba).linhas
    .filter(function (l) { return l.ID && pertenceACarteira_(l, pessoa, papelConfig); })
    .map(function (l) {
      var p = {};
      colunasEnviadas.forEach(function (col) { p[col] = paraTexto_(l[col]); });
      p.ID = String(p.ID);
      p.VERSAO = Number(p.VERSAO) || 0;
      return p;
    });

  return {
    projeto: { codigo: ctx.projeto.codigo, nome: ctx.projeto.nome, situacao: ctx.projeto.situacao, mensagem: ctx.projeto.mensagem },
    papel: ctx.papel,
    papelRotulo: c.rotuloDoPapel(ctx.papel),
    podeEditar: campos.length > 0,
    colunasTabela: c.colunasTabela,
    colunaFase: c.colunaFase,
    campos: campos.map(function (x) { return { coluna: x.coluna, rotulo: x.rotulo, tipo: x.tipo, opcoes: x.opcoes, ajuda: x.ajuda }; }),
    etiquetas: c.etiquetas,
    processos: processos,
  };
}
