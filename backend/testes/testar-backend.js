/**
 * TESTES DO BACKEND (rode com:  node backend/testes/testar-backend.js)
 * Cada teste imprime ✓ ou ✗. No fim, o total. Sai com erro se algum falhar.
 */

const { criarAmbiente } = require('./simulador-apps-script');

let falhas = 0;
function confere(descricao, condicao, detalhe) {
  if (condicao) console.log('  ✓ ' + descricao);
  else { falhas++; console.log('  ✗ ' + descricao + (detalhe ? '\n      ' + JSON.stringify(detalhe) : '')); }
}

function montarCenario() {
  const amb = criarAmbiente({ emailDono: 'admin@tjma.jus.br' });
  const gs = amb.gs;
  gs.instalarHub();
  gs.criarPlanilhaDeProjeto('META5', 'Força-tarefa Meta 5', 'Servidores', 'Coord. Meta 5');

  const hub = amb.planilhas[amb.propriedades.ID_PLANILHA_HUB];
  const idProjeto = hub.getSheetByName('PROJETOS').getRange(2, 4).getValues()[0][0];
  const proj = amb.planilhas[idProjeto];

  // Ativa o projeto e cadastra pessoas
  hub.getSheetByName('PROJETOS').getRange(2, 6).setValue('ATIVO');
  const pessoas = hub.getSheetByName('PESSOAS');
  const cab = pessoas.getRange(1, 1, 1, pessoas.getLastColumn()).getValues()[0];
  const linha = (o) => cab.map((c) => (c in o ? o[c] : ''));
  pessoas.appendRow(linha({ EMAIL: 'ana@tjma.jus.br', NOME: 'Ana', NOME_NAS_PLANILHAS: 'ANA SERVIDORA', SETOR: 'COPLAN', EXTERNO: 'NÃO', ADMIN: 'NÃO', SITUACAO: 'ATIVO' }));
  pessoas.appendRow(linha({ EMAIL: 'bruno@tjma.jus.br', NOME: 'Bruno', NOME_NAS_PLANILHAS: 'BRUNO SERVIDOR', SETOR: 'NAUJ', EXTERNO: 'NÃO', ADMIN: 'NÃO', SITUACAO: 'ATIVO' }));
  proj.getSheetByName('VINCULOS').appendRow(['ana@tjma.jus.br', 'SERVIDOR', '']);
  proj.getSheetByName('VINCULOS').appendRow(['bruno@tjma.jus.br', 'SERVIDOR', '']);

  // 10 processos: pares da Ana, ímpares do Bruno
  const abaProc = proj.getSheetByName('PROCESSOS');
  const cabProc = abaProc.getRange(1, 1, 1, abaProc.getLastColumn()).getValues()[0];
  for (let i = 1; i <= 10; i++) {
    const o = { ID: 'M5-' + i, VERSAO: 1, PROCESSO: '000000' + i + '-11.2020.8.10.0001', UNIDADE: 'Vara ' + i, CLASSE: 'Execução Fiscal', 'SERVIDOR DE SECRETARIA': i % 2 ? 'BRUNO SERVIDOR' : 'ANA SERVIDORA' };
    abaProc.appendRow(cabProc.map((c) => (c in o ? o[c] : '')));
  }

  amb.registrarToken('tok-admin', 'admin@tjma.jus.br', 'Admin');
  amb.registrarToken('tok-ana', 'ana@tjma.jus.br', 'Ana');
  amb.registrarToken('tok-bruno', 'bruno@tjma.jus.br', 'Bruno');
  amb.registrarToken('tok-externo', 'alguem@gmail.com', 'Alguém de fora');
  return { amb, hub, proj, abaProc };
}

console.log('\nIdentificação pela conta Google e cadastro');
{
  const { amb, hub } = montarCenario();
  const antes = hub.getSheetByName('PESSOAS').getLastRow();
  confere('sem conta identificada -> NAO_IDENTIFICADO', amb.chamar('sessao.iniciar', 'ninguem', {}).erro.codigo === 'NAO_IDENTIFICADO');
  const r = amb.chamar('sessao.iniciar', 'tok-ana', {});
  confere('pessoa ativa entra', r.ok && r.dados.pessoa.email === 'ana@tjma.jus.br', r);
  const g = amb.chamar('sessao.iniciar', 'tok-externo', {});
  confere('conta de fora do domínio -> DOMINIO_NAO_PERMITIDO', g.erro && g.erro.codigo === 'DOMINIO_NAO_PERMITIDO', g);
  confere('conta de fora nem vira pedido de acesso', hub.getSheetByName('PESSOAS').getLastRow() === antes);
  amb.registrarToken('tok-novo', 'novo.servidor@tjma.jus.br');
  const n = amb.chamar('sessao.iniciar', 'tok-novo', {});
  confere('conta do tribunal não cadastrada -> pedido AGUARDANDO', n.erro && n.erro.codigo === 'NAO_CADASTRADO' && hub.getSheetByName('PESSOAS').getLastRow() === antes + 1, n);
  const painel = amb.chamar('admin.painel', 'tok-admin', {});
  confere('admin vê o pedido pendente', painel.ok && painel.dados.pendentes.some((p) => p.email === 'novo.servidor@tjma.jus.br'), painel);
  amb.chamar('admin.decidirAcesso', 'tok-admin', { email: 'novo.servidor@tjma.jus.br', aprovar: true });
  confere('depois de aprovado, entra', amb.chamar('sessao.iniciar', 'tok-novo', {}).ok);
  confere('não-admin não acessa admin.painel', amb.chamar('admin.painel', 'tok-ana', {}).erro.codigo === 'SEM_PERMISSAO');
}

console.log('\nInstalação pelo navegador');
{
  const { criarAmbiente } = require('./simulador-apps-script');
  const amb = criarAmbiente({ emailDono: 'dono@tjma.jus.br' });
  amb.registrarToken('dono', 'dono@tjma.jus.br');
  amb.registrarToken('outra', 'outra.pessoa@tjma.jus.br');
  confere('ambiente novo -> NAO_INSTALADO', amb.chamar('sessao.iniciar', 'dono', {}).erro.codigo === 'NAO_INSTALADO');
  confere('só a dona instala', amb.chamar('instalacao.instalar', 'outra', {}).erro.codigo === 'SEM_PERMISSAO');
  const r = amb.chamar('instalacao.instalar', 'dono', {});
  confere('dona instala', r.ok && r.dados.instalado, r);
  confere('instalar de novo não recria', amb.chamar('instalacao.instalar', 'dono', {}).dados.jaInstalado === true);
  const s = amb.chamar('sessao.iniciar', 'dono', {});
  confere('depois de instalar, a dona entra como admin', s.ok && s.dados.pessoa.admin === true, s);
  const c = amb.chamar('admin.criarProjeto', 'dono', { codigo: 'oficiais', nome: 'Oficiais de justiça', publico: 'Centrais', responsavel: 'Coord.' });
  confere('admin cria projeto pelo navegador', c.ok && c.dados.codigo === 'OFICIAIS', c);
  confere('projeto criado aparece como EM_PREPARACAO', amb.chamar('admin.painel', 'dono', {}).dados.projetos.some((p) => p.codigo === 'OFICIAIS' && p.situacao === 'EM_PREPARACAO'));
  confere('código repetido é recusado', amb.chamar('admin.criarProjeto', 'dono', { codigo: 'OFICIAIS', nome: 'X' }).erro.codigo === 'DADOS_INVALIDOS');
  confere('não-admin não cria projeto', amb.chamar('admin.criarProjeto', 'outra', { codigo: 'ZZ', nome: 'Z' }).ok === false);
}

console.log('\nPágina (doGet)');
{
  const { amb } = montarCenario();
  const pagina = amb.abrirPagina({ tela: 'documentos', incorporado: '1' });
  confere('serve a página com os dados iniciais', pagina.conteudo.includes('"tela":"documentos"') && pagina.conteudo.includes('"incorporado":true') && pagina.conteudo.includes('"ambiente":"HOMOLOGACAO"'));
  confere('pode ser incorporada no Google Sites (ALLOWALL)', pagina.xframe === 'ALLOWALL');
  const suja = amb.abrirPagina({ tela: '"><script>alert(1)</script>' });
  confere('parâmetro tela é limpo (sem < > ")', !/<script>alert/.test(suja.conteudo.split('window.COPLAN')[1] || ''));
}

console.log('\nCarteira e visibilidade');
{
  const { amb } = montarCenario();
  const ana = amb.chamar('projeto.abrir', 'tok-ana', { projeto: 'META5' });
  confere('Ana vê só os 5 processos dela', ana.ok && ana.dados.processos.length === 5, ana.erro);
  confere('campos e etiquetas vêm da configuração', ana.ok && ana.dados.campos.length === 4 && ana.dados.etiquetas.length === 9);
  const adm = amb.chamar('projeto.abrir', 'tok-admin', { projeto: 'META5' });
  confere('admin (gestão) vê os 10', adm.ok && adm.dados.processos.length === 10);
  const painel = amb.chamar('hub.painel', 'tok-ana', {});
  confere('hub.painel lista o projeto da Ana', painel.ok && painel.dados.projetos.length === 1 && painel.dados.projetos[0].codigo === 'META5', painel);
}

console.log('\nGravação: versão, conflito, idempotência, permissões');
{
  const { amb, proj, abaProc } = montarCenario();
  const alt = (idEnvio, id, versao, campos) => ({ idEnvio, id, versao, campos });

  let r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e1', 'M5-2', 1, { 'FASE-PROCESSO': 'BAIXA DEFINITIVA' })] });
  confere('gravação válida -> OK, versão 2', r.ok && r.dados.resultados[0].situacao === 'OK' && r.dados.resultados[0].versao === 2, r);
  confere('planilha recebeu o valor', abaProc.getRange(3, 10).getValues()[0][0] === 'BAIXA DEFINITIVA');

  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e1', 'M5-2', 1, { 'FASE-PROCESSO': 'BAIXA DEFINITIVA' })] });
  confere('mesmo idEnvio reenviado -> OK sem gravar de novo', r.dados.resultados[0].situacao === 'OK' && abaProc.getRange(3, 2).getValues()[0][0] === 2, r);

  r = amb.chamar('projeto.salvar', 'tok-admin', { projeto: 'META5', alteracoes: [alt('e2', 'M5-2', 1, { 'FASE-PROCESSO': 'SUSPENSO' })] });
  confere('versão antiga -> CONFLITO e nada sobrescrito', r.dados.resultados[0].situacao === 'CONFLITO' && abaProc.getRange(3, 10).getValues()[0][0] === 'BAIXA DEFINITIVA', r);
  confere('conflito traz os dados atuais', r.dados.resultados[0].atual && r.dados.resultados[0].atual.VERSAO === 2 && r.dados.resultados[0].atual['FASE-PROCESSO'] === 'BAIXA DEFINITIVA');

  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e3', 'M5-4', 1, { 'FASE-PROCESSO': 'ETIQUETA INVENTADA' })] });
  confere('valor fora da lista -> RECUSADO', r.dados.resultados[0].situacao === 'RECUSADO', r);
  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e4', 'M5-4', 1, { PROCESSO: 'trocado' })] });
  confere('coluna que o papel não edita -> RECUSADO', r.dados.resultados[0].situacao === 'RECUSADO', r);
  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e5', 'M5-1', 1, { 'OBSERVAÇÃO': 'x' })] });
  confere('processo de outra pessoa -> RECUSADO', r.dados.resultados[0].situacao === 'RECUSADO', r);
  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('e6', 'M5-4', 1, { 'DATA PARA REANÁLISE': '20/12/2026' })] });
  confere('data fora do formato -> RECUSADO', r.dados.resultados[0].situacao === 'RECUSADO', r);

  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [
    alt('l1', 'M5-4', 1, { 'FASE-PROCESSO': 'CONCLUSO', 'OBSERVAÇÃO': 'lote' }),
    alt('l2', 'M5-6', 1, { 'FASE-PROCESSO': 'SUSPENSO' }),
    alt('l3', 'M5-8', 1, { COMPLEMENTO: 'AGUARDANDO PRAZO' }),
  ] });
  confere('lote de 3 -> 3 OK', r.dados.resultados.every((x) => x.situacao === 'OK'), r);

  const log = proj.getSheets().find((a) => a.getName().startsWith('LOG_'));
  const linhasLog = log ? log.getLastRow() - 1 : 0;
  // OK: e1 (1 campo) + lote (2+1+1) = 5; CONFLITO e2 = 1; RECUSADOS e3, e4, e5, e6 = 4  -> 10
  confere('log registrou alterações, conflito e recusas (10 linhas)', linhasLog === 10, { linhasLog });

  amb.ocuparTrava(true);
  r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [alt('t1', 'M5-10', 1, { 'OBSERVAÇÃO': 'y' })] });
  confere('trava ocupada -> OCUPADO (o site reenvia)', r.erro && r.erro.codigo === 'OCUPADO', r);
  amb.ocuparTrava(false);
}

console.log('\nManutenção sob demanda');
{
  const { amb } = montarCenario();
  amb.chamar('admin.manutencao', 'tok-admin', { projeto: 'META5', situacao: 'SOMENTE_LEITURA', mensagem: 'Volta às 15h' });
  let r = amb.chamar('projeto.salvar', 'tok-ana', { projeto: 'META5', alteracoes: [{ idEnvio: 'm1', id: 'M5-2', versao: 1, campos: { 'OBSERVAÇÃO': 'z' } }] });
  confere('somente leitura -> MANUTENCAO na gravação', r.erro && r.erro.codigo === 'MANUTENCAO', r);
  confere('somente leitura -> ainda abre para consulta', amb.chamar('projeto.abrir', 'tok-ana', { projeto: 'META5' }).ok);
  amb.chamar('admin.manutencao', 'tok-admin', { projeto: 'META5', situacao: 'BLOQUEADO', mensagem: '' });
  r = amb.chamar('projeto.abrir', 'tok-ana', { projeto: 'META5' });
  confere('bloqueado -> não abre para a equipe', r.erro && r.erro.codigo === 'MANUTENCAO', r);
  confere('bloqueado -> admin continua abrindo', amb.chamar('projeto.abrir', 'tok-admin', { projeto: 'META5' }).ok);
}

console.log('\nDocumentos e resumo');
{
  const { amb, proj } = montarCenario();
  let r = amb.chamar('documentos.salvar', 'tok-admin', { documento: { titulo: 'Manual Meta 5', setor: 'COPLAN', tipo: 'Manual', data: '2026-12-01', link: 'https://drive.google.com/x', visibilidade: 'PROJETO', alvo: 'META5' } });
  confere('admin cadastra documento', r.ok, r);
  amb.chamar('documentos.salvar', 'tok-admin', { documento: { titulo: 'Ata NAUJ', setor: 'NAUJ', tipo: 'Ata', data: '2026-12-02', link: 'https://drive.google.com/y', visibilidade: 'SETOR', alvo: 'NAUJ' } });
  r = amb.chamar('documentos.salvar', 'tok-admin', { documento: { titulo: 'Ruim', link: 'javascript:alert(1)', visibilidade: 'INTERNO' } });
  confere('link que não é https é recusado', r.erro && r.erro.codigo === 'DADOS_INVALIDOS');
  const ana = amb.chamar('documentos.listar', 'tok-ana', {}).dados.documentos.map((d) => d.titulo);
  const bruno = amb.chamar('documentos.listar', 'tok-bruno', {}).dados.documentos.map((d) => d.titulo);
  confere('Ana (projeto META5, setor COPLAN) vê o manual, não a ata do NAUJ', ana.includes('Manual Meta 5') && !ana.includes('Ata NAUJ'), ana);
  confere('Bruno (setor NAUJ) vê a ata', bruno.includes('Ata NAUJ'), bruno);
  confere('não-admin não cadastra documento', amb.chamar('documentos.salvar', 'tok-ana', { documento: {} }).erro.codigo === 'SEM_PERMISSAO');

  amb.gs.atualizarResumos();
  const resumo = Object.fromEntries(proj.getSheetByName('RESUMO').getRange(2, 1, 6, 2).getValues());
  confere('resumo conta 10 processos, 10 sem etiqueta', resumo.TOTAL === 10 && resumo.SEM_ETIQUETA === 10, resumo);
}

console.log('\n' + (falhas ? falhas + ' teste(s) falharam.' : 'Todos os testes passaram.'));
process.exit(falhas ? 1 : 0);
