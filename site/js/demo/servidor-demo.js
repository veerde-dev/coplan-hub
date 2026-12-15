/**
 * BACKEND FICTÍCIO DO MODO DEMONSTRAÇÃO
 * ------------------------------------------------------------------
 * Responde às mesmas ações do backend real (docs/API.md), com dados
 * inventados e guardados só na memória do navegador. Serve para:
 *   - ver e testar as telas sem planilha nenhuma;
 *   - mostrar as garantias de envio (conflito e falha de rede simulados).
 * Recarregar a página volta tudo ao início.
 */

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

import { CONFIG } from '../../config.js';

// ---------------- Pessoas ----------------
// O token da demonstração é "demo:<perfil>:<email>", criado pela tela de entrada.
// O perfil decide o que a pessoa vê; o e-mail passa pela mesma regra de domínio do sistema real.
const PERFIS = {
  gestao: { admin: true, nomeNasPlanilhas: null, vinculo: 'gestao.demo@tjma.jus.br' },
  servidor: { admin: false, nomeNasPlanilhas: 'ANA SERVIDORA', vinculo: 'servidora.demo@tjma.jus.br' },
};

function nomeDoEmail(email) {
  return email.split('@')[0].split(/[._-]+/).filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');
}

/** Devolve a pessoa ou um erro, com as mesmas regras do backend real. */
function identificar(token) {
  const [prefixo, perfil, email] = String(token || '').split(':');
  if (prefixo !== 'demo' || !PERFIS[perfil] || !email) return { erro: erro('SESSAO_EXPIRADA', 'Faça login novamente.') };
  if (email.split('@')[1] !== CONFIG.dominioInstitucional) {
    return { erro: erro('DOMINIO_NAO_PERMITIDO', 'Só contas @' + CONFIG.dominioInstitucional + ' entram no COPLAN HUB.') };
  }
  const p = PERFIS[perfil];
  return { pessoa: { email: p.vinculo, emailReal: email, nome: nomeDoEmail(email), admin: p.admin, nomeNasPlanilhas: p.nomeNasPlanilhas } };
}

// ---------------- Projetos e configuração ----------------
const ETIQUETAS_META5 = [
  ...['BAIXA DEFINITIVA', 'ARQUIVO PROVISÓRIO', 'SUSPENSO', 'EVOLUÇÃO DE CLASSE', 'REMESSA PARA O 2º GRAU'].map((v) => ({ valor: v, categoria: 'VERDE' })),
  ...['BAIXA PELA UNIDADE DE ORIGEM', 'ARQUIVO PROVISÓRIO PELA UNIDADE DE ORIGEM', 'SUSPENSO PELA UNIDADE DE ORIGEM'].map((v) => ({ valor: v, categoria: 'ROXA' })),
  ...['EM CUMPRIMENTO PELA SECRETARIA', 'CONCLUSO', 'PRONTO PARA RESOLUÇÃO'].map((v) => ({ valor: v, categoria: 'ANDAMENTO' })),
];
const ETIQUETAS_META1 = [
  ...['JULGADO', 'SUSPENSO - PROCESSO META 2026'].map((v) => ({ valor: v, categoria: 'VERDE' })),
  ...['EM ANÁLISE PELO GABINETE', 'MINUTA PARA REVISÃO', 'MINUTADO - ASSINATURA DO MAGISTRADO', 'MINUTADO PELA UNIDADE DE ORIGEM', 'PROCESSO NÃO PRONTO AINDA PARA SENTENÇA'].map((v) => ({ valor: v, categoria: 'ANDAMENTO' })),
];
const COMPLEMENTOS = ['AGUARDANDO PRAZO', 'AGUARDANDO DEVOLUÇÃO DE AR', 'EXPEDIR GUIA DE EXECUÇÃO', 'AGUARDANDO O TJ'];

function camposPadrao(etiquetas) {
  return [
    { coluna: 'FASE-PROCESSO', rotulo: 'Fase do processo', tipo: 'lista', opcoes: etiquetas.map((e) => e.valor) },
    { coluna: 'COMPLEMENTO', rotulo: 'Complemento', tipo: 'lista', opcoes: COMPLEMENTOS },
    { coluna: 'DATA PARA REANÁLISE', rotulo: 'Data para reanálise', tipo: 'data' },
    { coluna: 'OBSERVAÇÃO', rotulo: 'Observação', tipo: 'textoLongo', ajuda: 'Opcional. Escreva o que a próxima pessoa precisa saber.' },
  ];
}

const PROJETOS = [
  { codigo: 'META5', nome: 'Força-tarefa Meta 5', publico: 'Servidores de secretaria · baixa definitiva', situacao: 'ATIVO', mensagem: '', responsavel: 'Coordenação Meta 5', etiquetas: ETIQUETAS_META5, colunaPessoa: 'SERVIDOR DE SECRETARIA' },
  { codigo: 'META1', nome: 'Meta 1 – Extraordinário', publico: 'Juízes, analistas e coordenação', situacao: 'ATIVO', mensagem: '', responsavel: 'Coordenação Meta 1', etiquetas: ETIQUETAS_META1, colunaPessoa: 'ANALISTA' },
  { codigo: 'NAUJ', nome: 'NAUJ – Meta 1 e Meta 8', publico: 'Juízes e servidores do NAUJ', situacao: 'SOMENTE_LEITURA', mensagem: 'Atualização da lista de processos em andamento. Retorno previsto: 15h.', responsavel: 'Coordenação geral NAUJ', etiquetas: ETIQUETAS_META1, colunaPessoa: 'SERVIDOR DE SECRETARIA' },
  { codigo: 'GUIAS', nome: 'Guias de execução penal', publico: 'Duplas juiz + servidor volante', situacao: 'ATIVO', mensagem: '', responsavel: 'Secretaria Extraordinária', etiquetas: ETIQUETAS_META5, colunaPessoa: 'SERVIDOR DE SECRETARIA' },
  { codigo: 'OFICIAIS', nome: 'Oficiais de justiça', publico: 'Centrais de mandados', situacao: 'EM_PREPARACAO', mensagem: 'Lista e campos em definição.', responsavel: 'A definir', etiquetas: [], colunaPessoa: 'OFICIAL' },
];

// Quem participa de quê (papel por projeto)
const VINCULOS = {
  'gestao.demo@tjma.jus.br': Object.fromEntries(PROJETOS.map((p) => [p.codigo, 'GESTOR'])),
  'servidora.demo@tjma.jus.br': { META5: 'SERVIDOR', GUIAS: 'SERVIDOR' },
};
const ROTULOS_PAPEL = { GESTOR: 'Gestão', SERVIDOR: 'Servidor(a) de secretaria', ANALISTA: 'Analista', JUIZ: 'Juiz(a)' };

// ---------------- Processos fictícios ----------------
const UNIDADES = ['1ª Vara de Barra do Corda', 'Vara Única de Olinda Nova', '2ª Vara de Imperatriz', '1ª Vara de Pedreiras', '3ª Vara de Caxias', 'Vara Única de Alto Parnaíba'];
const CLASSES = ['Execução Fiscal', 'Procedimento Comum', 'Ação Penal', 'Cumprimento de Sentença', 'Execução Penal'];
const SERVIDORES = ['ANA SERVIDORA', 'BRUNO SERVIDOR', 'CLARA SERVIDORA'];

function sorteio(semente) {
  let s = semente;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function gerarProcessos(codigo, quantidade, etiquetas, semente) {
  const r = sorteio(semente);
  const lista = [];
  for (let i = 1; i <= quantidade; i++) {
    const numero = String(800000 + Math.floor(r() * 99999)).padStart(7, '0') + '-' + String(10 + Math.floor(r() * 89)) +
      '.' + (2015 + Math.floor(r() * 10)) + '.8.10.' + String(Math.floor(r() * 120)).padStart(4, '0');
    const sorteioFase = r();
    const fase = sorteioFase < 0.35 || !etiquetas.length ? '' : etiquetas[Math.floor(r() * etiquetas.length)].valor;
    lista.push({
      ID: codigo + '-' + String(i).padStart(5, '0'),
      PROCESSO: numero,
      UNIDADE: UNIDADES[Math.floor(r() * UNIDADES.length)],
      CLASSE: CLASSES[Math.floor(r() * CLASSES.length)],
      'SERVIDOR DE SECRETARIA': SERVIDORES[i % SERVIDORES.length],
      ANALISTA: SERVIDORES[(i + 1) % SERVIDORES.length],
      'FASE-PROCESSO': fase,
      COMPLEMENTO: '',
      'DATA PARA REANÁLISE': '',
      'OBSERVAÇÃO': '',
      VERSAO: 1 + Math.floor(r() * 4),
      ATUALIZADO_POR: 'carga inicial',
      ATUALIZADO_EM: '2026-12-10T09:00:00',
    });
  }
  return lista;
}

const PROCESSOS = {
  META5: gerarProcessos('META5', 90, ETIQUETAS_META5, 7),
  META1: gerarProcessos('META1', 60, ETIQUETAS_META1, 11),
  NAUJ: gerarProcessos('NAUJ', 40, ETIQUETAS_META1, 23),
  GUIAS: gerarProcessos('GUIAS', 30, ETIQUETAS_META5, 31),
  OFICIAIS: [],
};

// ---------------- Documentos ----------------
const DOCUMENTOS = [
  { titulo: 'Análise da Meta 1 – posição de 10/12/2026', setor: 'COPLAN', tipo: 'Relatório', data: '2026-12-10', visibilidade: 'INTERNO', versao: 'v1', vigente: true, tipoArquivo: 'PDF' },
  { titulo: 'Nota técnica – critérios da Central de Análise de Desempenho', setor: 'COPLAN', tipo: 'Nota técnica', data: '2026-12-05', visibilidade: 'INTERNO', versao: 'v2', vigente: true, tipoArquivo: 'DOC' },
  { titulo: 'Nota técnica – critérios da Central de Análise de Desempenho', setor: 'COPLAN', tipo: 'Nota técnica', data: '2026-11-03', visibilidade: 'INTERNO', versao: 'v1', vigente: false, tipoArquivo: 'DOC' },
  { titulo: 'Manual do servidor – Força-tarefa Meta 5', setor: 'COPLAN', tipo: 'Manual', data: '2026-11-18', visibilidade: 'PROJETO', alvo: 'META5', versao: 'v3', vigente: true, tipoArquivo: 'DOC' },
  { titulo: 'Portaria de instituição do Projeto Produtividade Extraordinária', setor: 'Gabinete da CGJ', tipo: 'Portaria', data: '2026-09-16', visibilidade: 'INTERNO', versao: 'v1', vigente: true, tipoArquivo: 'PDF' },
  { titulo: 'Ata da reunião de coordenação – NAUJ', setor: 'NAUJ', tipo: 'Ata', data: '2026-12-02', visibilidade: 'SETOR', alvo: 'NAUJ', versao: 'v1', vigente: true, tipoArquivo: 'DOC' },
  { titulo: 'Guia de etiquetas da Meta 1', setor: 'COPLAN', tipo: 'Manual', data: '2026-12-01', visibilidade: 'PROJETO', alvo: 'META1', versao: 'v4', vigente: true, tipoArquivo: 'DOC' },
  { titulo: 'Fluxo das guias de execução penal', setor: 'Secretaria Extraordinária', tipo: 'Manual', data: '2026-11-20', visibilidade: 'PROJETO', alvo: 'GUIAS', versao: 'v1', vigente: true, tipoArquivo: 'PDF' },
].map((d, i) => ({ ...d, id: 'DOC-' + (i + 1), link: 'https://drive.google.com/', palavrasChave: '' }));
const SETORES = ['COPLAN', 'Gabinete da CGJ', 'NAUJ', 'Secretaria Extraordinária'];
const TIPOS = ['Portaria', 'Nota técnica', 'Manual', 'Relatório', 'Ata', 'Modelo'];

// Pedidos de acesso: pessoas @tjma.jus.br que entraram pela primeira vez e aguardam liberação.
const PEDIDOS_EXTERNOS = [
  { email: 'maria.souza@tjma.jus.br', nome: 'Maria Souza', motivo: 'primeiro acesso' },
  { email: 'joao.lima@tjma.jus.br', nome: 'João Lima', motivo: 'primeiro acesso' },
];

// ---------------- Simulações das garantias ----------------
const simulacao = { conflitoNoProximo: false, falhaAte: 0 };
const enviosJaGravados = new Set();   // idEnvio -> já gravado (idempotência)

export function simular(tipo) {
  if (tipo === 'conflito') simulacao.conflitoNoProximo = true;
  if (tipo === 'falha') simulacao.falhaAte = Date.now() + 6000;
}

// ---------------- Regras ----------------
function erro(codigo, mensagem) { return { ok: false, erro: { codigo, mensagem } }; }
function ok(dados) { return { ok: true, dados }; }

function projetosDaPessoa(pessoa) {
  const vinculos = VINCULOS[pessoa.email] || {};
  return PROJETOS.filter((p) => vinculos[p.codigo]).map((p) => ({ ...p, papel: vinculos[p.codigo] }));
}

function carteira(projeto, pessoa, papel) {
  const todos = PROCESSOS[projeto.codigo];
  if (papel === 'GESTOR') return todos;
  return todos.filter((p) => p[projeto.colunaPessoa] === pessoa.nomeNasPlanilhas);
}

function numerosDoCartao(projeto, pessoa) {
  const lista = carteira(projeto, pessoa, projeto.papel);
  if (projeto.situacao === 'EM_PREPARACAO') return [{ valor: '—', rotulo: 'lista em definição' }];
  return [
    { valor: lista.length, rotulo: projeto.papel === 'GESTOR' ? 'processos' : 'na sua carteira' },
    { valor: lista.filter((p) => !p['FASE-PROCESSO']).length, rotulo: 'sem etiqueta' },
  ];
}

function horaAgora() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const ACOES = {
  'sessao.iniciar': (pessoa) => ok({ pessoa: { email: pessoa.emailReal, nome: pessoa.nome, admin: pessoa.admin } }),

  'hub.painel': (pessoa) => ok({
    projetos: projetosDaPessoa(pessoa).map((p) => ({
      codigo: p.codigo, nome: p.nome, publico: p.publico, situacao: p.situacao, mensagem: p.mensagem,
      papel: ROTULOS_PAPEL[p.papel], numeros: numerosDoCartao(p, pessoa),
    })),
    documentosRecentes: DOCUMENTOS.filter((d) => d.vigente).slice(0, 4).map((d) => ({ ...d, data: new Date(d.data + 'T12:00').toLocaleDateString('pt-BR') })),
    pendenciasAdmin: pessoa.admin ? PEDIDOS_EXTERNOS.length : 0,
  }),

  'documentos.listar': (pessoa) => {
    const meus = Object.keys(VINCULOS[pessoa.email] || {});
    const visiveis = DOCUMENTOS.filter((d) => pessoa.admin || d.visibilidade === 'INTERNO' || (d.visibilidade === 'PROJETO' && meus.includes(d.alvo)));
    return ok({ documentos: visiveis, setores: SETORES, tipos: TIPOS });
  },

  'documentos.salvar': (pessoa, dados) => {
    if (!pessoa.admin) return erro('SEM_PERMISSAO', 'Só administradores cadastram documentos.');
    const d = dados.documento || {};
    if (!d.titulo || !/^https:\/\//.test(d.link || '')) return erro('DADOS_INVALIDOS', 'Informe o título e um link https:// do Drive.');
    const novo = { ...d, id: 'DOC-' + (DOCUMENTOS.length + 1), vigente: true, tipoArquivo: 'DOC' };
    DOCUMENTOS.unshift(novo);
    return ok({ documento: novo });
  },

  'projeto.abrir': (pessoa, dados) => {
    const projeto = projetosDaPessoa(pessoa).find((p) => p.codigo === dados.projeto);
    if (!projeto) return erro('SEM_PERMISSAO', 'Você não está cadastrado neste projeto.');
    if (projeto.situacao === 'BLOQUEADO' && !pessoa.admin) return erro('MANUTENCAO', 'Projeto em manutenção. ' + projeto.mensagem);
    return ok({
      projeto: { codigo: projeto.codigo, nome: projeto.nome, situacao: projeto.situacao, mensagem: projeto.mensagem },
      papel: projeto.papel,
      papelRotulo: ROTULOS_PAPEL[projeto.papel],
      podeEditar: true,   // em manutenção a tela continua aceitando: a fila guarda e envia depois
      colunasTabela: ['PROCESSO', 'UNIDADE', 'CLASSE', 'FASE-PROCESSO'],
      colunaFase: 'FASE-PROCESSO',
      campos: camposPadrao(projeto.etiquetas),
      etiquetas: projeto.etiquetas,
      processos: carteira(projeto, pessoa, projeto.papel).map((p) => ({ ...p })),
    });
  },

  'projeto.salvar': (pessoa, dados) => {
    if (Date.now() < simulacao.falhaAte) return erro('SEM_CONEXAO', 'Sem resposta do servidor (simulado).');
    const projeto = projetosDaPessoa(pessoa).find((p) => p.codigo === dados.projeto);
    if (!projeto) return erro('SEM_PERMISSAO', 'Você não está cadastrado neste projeto.');
    if (projeto.situacao !== 'ATIVO') return erro('MANUTENCAO', 'Projeto em manutenção: a alteração fica guardada e será enviada depois.');

    const permitidos = camposPadrao(projeto.etiquetas);
    const resultados = dados.alteracoes.map((alt) => {
      if (enviosJaGravados.has(alt.idEnvio)) {
        const p = PROCESSOS[projeto.codigo].find((x) => x.ID === alt.id);
        return { idEnvio: alt.idEnvio, situacao: 'OK', versao: p.VERSAO };
      }
      const processo = PROCESSOS[projeto.codigo].find((x) => x.ID === alt.id);
      if (!processo) return { idEnvio: alt.idEnvio, situacao: 'RECUSADO', motivo: 'Processo não encontrado.' };

      if (simulacao.conflitoNoProximo) {
        simulacao.conflitoNoProximo = false;
        Object.assign(processo, { 'FASE-PROCESSO': 'ARQUIVO PROVISÓRIO', VERSAO: processo.VERSAO + 1, ATUALIZADO_POR: 'Bruno Colega', ATUALIZADO_EM: new Date().toISOString() });
      }
      if (processo.VERSAO !== alt.versao) {
        return { idEnvio: alt.idEnvio, situacao: 'CONFLITO', atual: { ...processo, ATUALIZADO_EM_HORA: horaAgora() } };
      }
      for (const [coluna, valor] of Object.entries(alt.campos)) {
        const campo = permitidos.find((c) => c.coluna === coluna);
        if (!campo) return { idEnvio: alt.idEnvio, situacao: 'RECUSADO', motivo: 'O seu papel não pode alterar ' + coluna + '.' };
        if (campo.tipo === 'lista' && valor && !campo.opcoes.includes(valor)) return { idEnvio: alt.idEnvio, situacao: 'RECUSADO', motivo: 'Valor fora da lista: ' + valor };
      }
      Object.assign(processo, alt.campos, { VERSAO: processo.VERSAO + 1, ATUALIZADO_POR: pessoa.nome, ATUALIZADO_EM: new Date().toISOString() });
      enviosJaGravados.add(alt.idEnvio);
      return { idEnvio: alt.idEnvio, situacao: 'OK', versao: processo.VERSAO };
    });
    return ok({ resultados });
  },

  'admin.painel': (pessoa) => {
    if (!pessoa.admin) return erro('SEM_PERMISSAO', 'Só administradores.');
    return ok({
      projetos: PROJETOS.map((p) => ({ codigo: p.codigo, nome: p.nome, situacao: p.situacao, mensagem: p.mensagem, responsavel: p.responsavel, pessoas: Object.values(VINCULOS).filter((v) => v[p.codigo]).length, linkPlanilha: 'https://docs.google.com/spreadsheets/' })),
      pendentes: PEDIDOS_EXTERNOS,
      totais: { pessoas: Object.keys(VINCULOS).length, externos: 0 },
    });
  },

  'admin.manutencao': (pessoa, dados) => {
    if (!pessoa.admin) return erro('SEM_PERMISSAO', 'Só administradores.');
    const p = PROJETOS.find((x) => x.codigo === dados.projeto);
    if (!p) return erro('DADOS_INVALIDOS', 'Projeto não encontrado.');
    p.situacao = dados.situacao;
    if (dados.mensagem) p.mensagem = dados.mensagem;
    return ok({});
  },

  'admin.criarProjeto': (pessoa, dados) => {
    if (!pessoa.admin) return erro('SEM_PERMISSAO', 'Só administradores.');
    const codigo = String(dados.codigo || '').trim().toUpperCase();
    if (!/^[A-Z0-9_]{2,20}$/.test(codigo) || !dados.nome) return erro('DADOS_INVALIDOS', 'Informe código (2 a 20 letras) e nome.');
    if (PROJETOS.some((p) => p.codigo === codigo)) return erro('DADOS_INVALIDOS', 'Já existe um projeto com o código ' + codigo + '.');
    PROJETOS.push({ codigo, nome: dados.nome, publico: dados.publico || '', situacao: 'EM_PREPARACAO', mensagem: 'Projeto em preparação.', responsavel: dados.responsavel || '', etiquetas: [], colunaPessoa: 'SERVIDOR DE SECRETARIA' });
    PROCESSOS[codigo] = [];
    Object.values(VINCULOS).forEach((v) => { if (v.META1) v[codigo] = 'GESTOR'; });
    return ok({ codigo, planilha: 'https://docs.google.com/spreadsheets/' });
  },

  'admin.decidirAcesso': (pessoa, dados) => {
    if (!pessoa.admin) return erro('SEM_PERMISSAO', 'Só administradores.');
    const i = PEDIDOS_EXTERNOS.findIndex((x) => x.email === dados.email);
    if (i >= 0) PEDIDOS_EXTERNOS.splice(i, 1);
    return ok({});
  },
};

export async function responderDemo({ acao, token, dados }) {
  await espera(250 + Math.random() * 350);
  const { pessoa, erro: falha } = identificar(token);
  if (falha) return falha;
  const funcao = ACOES[acao];
  if (!funcao) return erro('ACAO_DESCONHECIDA', 'Ação desconhecida: ' + acao);
  return funcao(pessoa, dados || {});
}
