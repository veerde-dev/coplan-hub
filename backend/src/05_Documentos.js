/**
 * DOCUMENTOS DOS SETORES (catálogo)
 * ------------------------------------------------------------------
 * Aba DOCUMENTOS do HUB:
 *   ID | TITULO | SETOR | TIPO | DATA | LINK | VISIBILIDADE | ALVO | VERSAO | VIGENTE | PALAVRAS_CHAVE | CADASTRADO_POR | CADASTRADO_EM
 *
 * VISIBILIDADE:
 *   INTERNO ... qualquer pessoa ativa no HUB
 *   SETOR ..... só quem tem SETOR = ALVO na aba PESSOAS
 *   PROJETO ... só quem participa do projeto ALVO (código)
 * Administradores veem tudo.
 *
 * Os arquivos continuam no Drive compartilhado: o catálogo guarda só o link.
 * (O Drive continua aplicando as permissões dele quando a pessoa abre o arquivo.)
 * Abas SETORES e TIPOS_DOCUMENTO: uma coluna NOME com as opções do formulário.
 */

function documentosVisiveis_(pessoa, cfg) {
  var projetosDaPessoa = null;   // calculado só se precisar
  function participa(codigo) {
    if (!projetosDaPessoa) {
      projetosDaPessoa = {};
      listarProjetosDoHub_(cfg).forEach(function (p) {
        try { if (papelNoProjeto_(pessoa, p, cfg)) projetosDaPessoa[p.codigo] = true; } catch (e) { /* ignora */ }
      });
    }
    return Boolean(projetosDaPessoa[codigo]);
  }

  return lerTabela_(abaDoHub_(cfg, 'DOCUMENTOS')).linhas
    .map(function (l) {
      return {
        id: l.ID, titulo: l.TITULO, setor: l.SETOR, tipo: l.TIPO, data: paraTexto_(l.DATA), link: l.LINK,
        visibilidade: String(l.VISIBILIDADE || 'INTERNO').toUpperCase(), alvo: String(l.ALVO || '').trim(),
        versao: l.VERSAO, vigente: l.VIGENTE === '' ? true : simNao_(l.VIGENTE), palavrasChave: l.PALAVRAS_CHAVE,
        tipoArquivo: /\.pdf|\/pdf/i.test(l.LINK) ? 'PDF' : 'DOC',
      };
    })
    .filter(function (d) {
      if (pessoa.admin || d.visibilidade === 'INTERNO') return true;
      if (d.visibilidade === 'SETOR') return d.alvo && d.alvo === pessoa.setor;
      if (d.visibilidade === 'PROJETO') return participa(d.alvo);
      return false;
    });
}

function opcoesDoHub_(cfg, nomeAba) {
  var aba = abrirPlanilha_(cfg.ID_PLANILHA_HUB).getSheetByName(nomeAba);
  return aba ? lerTabela_(aba).linhas.map(function (l) { return l.NOME; }).filter(String) : [];
}

function acaoDocumentosListar_(pessoa, dados, cfg) {
  return {
    documentos: documentosVisiveis_(pessoa, cfg),
    setores: opcoesDoHub_(cfg, 'SETORES'),
    tipos: opcoesDoHub_(cfg, 'TIPOS_DOCUMENTO'),
  };
}

function acaoDocumentosSalvar_(pessoa, dados, cfg) {
  exigirAdmin_(pessoa);
  var d = dados.documento || {};
  if (!d.titulo || !/^https:\/\//i.test(d.link || '')) throw erroApi_('DADOS_INVALIDOS', 'Informe o título e um link https:// do arquivo.');
  if (['INTERNO', 'SETOR', 'PROJETO'].indexOf(d.visibilidade) < 0) throw erroApi_('DADOS_INVALIDOS', 'Visibilidade inválida.');

  var aba = abaDoHub_(cfg, 'DOCUMENTOS');
  var cabecalho = lerTabela_(aba).cabecalho;
  var id = 'DOC-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);
  var linha = {
    ID: id, TITULO: d.titulo, SETOR: d.setor, TIPO: d.tipo, DATA: d.data, LINK: d.link, VISIBILIDADE: d.visibilidade,
    ALVO: d.alvo || (d.visibilidade === 'SETOR' ? d.setor : ''), VERSAO: d.versao || 'v1', VIGENTE: 'SIM',
    PALAVRAS_CHAVE: d.palavrasChave || '', CADASTRADO_POR: pessoa.email, CADASTRADO_EM: new Date(),
  };
  acrescentarLinhas_(aba, cabecalho, [linha]);
  registrarLogHub_(cfg, pessoa.email, 'DOCUMENTO_CADASTRADO', id, d.titulo);
  return {
    documento: {
      id: id, titulo: linha.TITULO, setor: linha.SETOR, tipo: linha.TIPO, data: linha.DATA, link: linha.LINK,
      visibilidade: linha.VISIBILIDADE, alvo: linha.ALVO, versao: linha.VERSAO, vigente: true, tipoArquivo: 'DOC',
    },
  };
}
