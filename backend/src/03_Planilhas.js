/**
 * AJUDANTES PARA LER E ESCREVER NAS PLANILHAS
 * ------------------------------------------------------------------
 * Regra da casa: as colunas são sempre achadas pelo NOME do cabeçalho
 * (linha 1), nunca pela letra. Assim dá para reordenar colunas na
 * planilha sem quebrar o código.
 */

function abrirPlanilha_(id) {
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    throw erroApi_('CONFIGURACAO', 'Não consegui abrir a planilha ' + id + '. Confira o ID e o compartilhamento.');
  }
}

function abaDoHub_(cfg, nome) {
  var aba = abrirPlanilha_(cfg.ID_PLANILHA_HUB).getSheetByName(nome);
  if (!aba) throw erroApi_('CONFIGURACAO', 'A planilha do HUB não tem a aba ' + nome + '. Rode instalarHub().');
  return aba;
}

/**
 * Lê uma aba inteira como lista de objetos { COLUNA: valor, _linha: n }.
 * _linha é o número da linha na planilha (para gravar depois).
 */
function lerTabela_(aba) {
  var ultimaLinha = aba.getLastRow();
  var ultimaColuna = aba.getLastColumn();
  if (ultimaLinha < 1 || ultimaColuna < 1) return { cabecalho: [], linhas: [] };
  var valores = aba.getRange(1, 1, ultimaLinha, ultimaColuna).getValues();
  var cabecalho = valores[0].map(function (c) { return String(c).trim(); });
  var linhas = [];
  for (var i = 1; i < valores.length; i++) {
    var objeto = { _linha: i + 1 };
    var vazia = true;
    for (var j = 0; j < cabecalho.length; j++) {
      if (!cabecalho[j]) continue;
      objeto[cabecalho[j]] = valores[i][j];
      if (valores[i][j] !== '' && valores[i][j] !== null) vazia = false;
    }
    if (!vazia) linhas.push(objeto);
  }
  return { cabecalho: cabecalho, linhas: linhas };
}

/** Lê uma aba no formato CHAVE | VALOR e devolve { CHAVE: valor }. */
function lerChaveValor_(aba) {
  var resultado = {};
  lerTabela_(aba).linhas.forEach(function (l) { resultado[String(l.CHAVE).trim()] = l.VALOR; });
  return resultado;
}

/** Converte um objeto numa linha na ordem do cabeçalho. */
function objetoParaLinha_(cabecalho, objeto) {
  return cabecalho.map(function (c) { return objeto.hasOwnProperty(c) ? objeto[c] : ''; });
}

/** Acrescenta linhas no fim da aba (appendRow é seguro com várias pessoas ao mesmo tempo). */
function acrescentarLinhas_(aba, cabecalho, objetos) {
  objetos.forEach(function (o) { aba.appendRow(objetoParaLinha_(cabecalho, o)); });
}

/** Grava um bloco de linhas de uma vez (use só dentro da trava). */
function gravarBlocoNoFim_(aba, linhas) {
  if (!linhas.length) return;
  aba.getRange(aba.getLastRow() + 1, 1, linhas.length, linhas[0].length).setValues(linhas);
}

/** Cria a aba com o cabeçalho, se ainda não existir. */
function garantirAba_(planilha, nome, cabecalho) {
  var aba = planilha.getSheetByName(nome);
  if (!aba) {
    aba = planilha.insertSheet(nome);
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]);
    aba.setFrozenRows(1);
  }
  return aba;
}

/** Datas viram texto aaaa-mm-dd (o site trabalha com texto). */
function paraTexto_(valor) {
  if (valor instanceof Date) return Utilities.formatDate(valor, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (valor === null || valor === undefined) return '';
  return valor;
}

function simNao_(valor) {
  return /^(SIM|S|TRUE|VERDADEIRO|1)$/i.test(String(valor).trim());
}

function normalizarEmail_(valor) {
  return String(valor || '').trim().toLowerCase();
}

/** Lista "A, B , C" -> ['A','B','C'] */
function listaDeTexto_(valor) {
  return String(valor || '').split(',').map(function (x) { return x.trim(); }).filter(String);
}

function resumoHash_(texto) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/** Registro de ações do HUB (entradas, aprovações, manutenção, documentos). */
function registrarLogHub_(cfg, email, acao, alvo, detalhe) {
  try {
    var aba = abaDoHub_(cfg, 'LOG_HUB');
    aba.appendRow([new Date(), email, acao, alvo, typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)]);
  } catch (e) {
    console.error('Falha ao registrar no LOG_HUB: ' + e);
  }
}
