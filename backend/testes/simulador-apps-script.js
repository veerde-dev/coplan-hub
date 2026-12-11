/**
 * SIMULADOR MÍNIMO DO APPS SCRIPT (para testar o backend no computador)
 * ------------------------------------------------------------------
 * Imita só o que o backend usa: planilhas em memória, cache, trava,
 * propriedades, UrlFetchApp (conferência do token) e ContentService.
 * Não substitui o teste de carga real (10_TesteDeCarga.js), mas pega
 * erros de lógica antes de publicar.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

class Faixa {
  constructor(aba, linha, coluna, nLinhas, nColunas) { Object.assign(this, { aba, linha, coluna, nLinhas, nColunas }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nLinhas; i++) {
      const l = this.aba.dados[this.linha - 1 + i] || [];
      const row = [];
      for (let j = 0; j < this.nColunas; j++) { const v = l[this.coluna - 1 + j]; row.push(v === undefined ? '' : v); }
      out.push(row);
    }
    return out;
  }
  setValues(valores) {
    valores.forEach((row, i) => row.forEach((v, j) => {
      const li = this.linha - 1 + i;
      while (this.aba.dados.length <= li) this.aba.dados.push([]);
      this.aba.dados[li][this.coluna - 1 + j] = v;
    }));
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  getRow() { return this.linha; }
  createTextFinder(texto) {
    const faixa = this;
    return {
      matchEntireCell() { return this; },
      findNext() {
        const vals = faixa.getValues();
        for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals[i].length; j++) {
          if (String(vals[i][j]) === String(texto)) return new Faixa(faixa.aba, faixa.linha + i, faixa.coluna + j, 1, 1);
        }
        return null;
      },
    };
  }
}

class Aba {
  constructor(nome) { this.nome = nome; this.dados = []; }
  getName() { return this.nome; }
  getLastRow() { let n = this.dados.length; while (n > 0 && !(this.dados[n - 1] || []).some((v) => v !== '' && v !== undefined)) n--; return n; }
  getLastColumn() { return Math.max(0, ...this.dados.map((l) => l.length)); }
  getMaxRows() { return 1000; }
  getRange(l, c, nl = 1, nc = 1) { return new Faixa(this, l, c, nl, nc); }
  appendRow(valores) { this.getRange(this.getLastRow() + 1, 1, 1, valores.length).setValues([valores]); }
  setFrozenRows() {}
}

class Planilha {
  constructor(id, nome) { this.id = id; this.nome = nome; this.abas = [new Aba('Página1')]; }
  getId() { return this.id; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; }
  getSheets() { return this.abas; }
  getSheetByName(n) { return this.abas.find((a) => a.nome === n) || null; }
  insertSheet(n) { const a = new Aba(n); this.abas.push(a); return a; }
  deleteSheet(a) { this.abas = this.abas.filter((x) => x !== a); }
}

function criarAmbiente({ clientId = 'cliente-teste', emailDono = 'dono@tjma.jus.br' } = {}) {
  const planilhas = {};
  let contador = 0;
  const cache = new Map();
  const propriedades = { AMBIENTE: 'HOMOLOGACAO', GOOGLE_CLIENT_ID: clientId };
  const tokens = {};   // token -> { email, name }
  let travaOcupada = false;

  const contexto = {
    console,
    Date, JSON, Math, Number, String, Object, Array, Error, RegExp, encodeURIComponent,
    SpreadsheetApp: {
      openById(id) { if (!planilhas[id]) throw new Error('não existe'); return planilhas[id]; },
      create(nome) { const id = 'P' + (++contador); planilhas[id] = new Planilha(id, nome); return planilhas[id]; },
      flush() {},
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperties: () => ({ ...propriedades }),
          getProperty: (k) => propriedades[k] || null,
          setProperty: (k, v) => { propriedades[k] = v; },
        };
      },
    },
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, v) }) },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => { if (travaOcupada) return false; travaOcupada = true; return true; },
        releaseLock: () => { travaOcupada = false; },
      }),
    },
    UrlFetchApp: {
      fetch(url) {
        const token = decodeURIComponent(url.split('id_token=')[1]);
        const t = tokens[token];
        if (!t) return { getResponseCode: () => 400, getContentText: () => '{}' };
        const corpo = { aud: clientId, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 3000), email_verified: 'true', email: t.email, name: t.name };
        if (t.hd) corpo.hd = t.hd;
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify(corpo) };
      },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, texto) => Array.from(crypto.createHash('sha256').update(texto).digest()).map((b) => (b > 127 ? b - 256 : b)),
      formatDate: (d, tz, fmt) => {
        const p = (n) => String(n).padStart(2, '0');
        return fmt.replace('yyyy', d.getFullYear()).replace('MM', p(d.getMonth() + 1)).replace('dd', p(d.getDate()))
          .replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())).replace('ss', p(d.getSeconds()));
      },
      getUuid: () => crypto.randomUUID(),
      sleep: () => {},
    },
    Session: { getScriptTimeZone: () => 'America/Fortaleza', getEffectiveUser: () => ({ getEmail: () => emailDono }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) },
  };
  vm.createContext(contexto);
  const pasta = path.join(__dirname, '..', 'src');
  fs.readdirSync(pasta).filter((f) => f.endsWith('.js')).sort().forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(pasta, f), 'utf8'), contexto, { filename: f });
  });

  return {
    gs: contexto,
    planilhas,
    propriedades,
    cache,
    /** hd: domínio do Google Workspace da conta (o Google só envia para contas gerenciadas). */
    registrarToken(token, email, name, hd) {
      tokens[token] = { email, name, hd: hd === undefined ? (email.endsWith('@tjma.jus.br') ? 'tjma.jus.br' : '') : hd };
    },
    ocuparTrava(sim) { travaOcupada = sim; },
    /** Chama a API como o site faria. */
    chamar(acao, token, dados) {
      const r = contexto.doPost({ postData: { contents: JSON.stringify({ acao, token, dados }) } });
      return JSON.parse(r.texto);
    },
  };
}

module.exports = { criarAmbiente };
