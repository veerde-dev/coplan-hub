# API do COPLAN HUB

A página chama a função `api(texto)` do backend com `google.script.run`. O texto é um JSON:

```json
{ "acao": "projeto.salvar", "dados": { } }
```

Quem está chamando vem da conta Google de quem abriu a página (`Session.getActiveUser()`): não há token. O mesmo formato é aceito por `POST` no endereço `/exec`, o que só é usado pelo teste de carga.

Resposta:

```json
{ "ok": true,  "dados": { } }
{ "ok": false, "erro": { "codigo": "CONFLITO", "mensagem": "..." } }
```

## Códigos de erro

| Código | Significado | O que o site faz |
|---|---|---|
| `NAO_INSTALADO` | o ambiente ainda não tem a planilha do HUB | a conta dona vê o botão **Instalar** |
| `NAO_IDENTIFICADO` | o Google não informou a conta (ex.: página aberta fora do domínio) | mostra a mensagem na entrada |
| `NAO_CADASTRADO` | pessoa sem acesso liberado (o pedido é criado) | mostra a mensagem na entrada |
| `DOMINIO_NAO_PERMITIDO` | conta de fora do @tjma.jus.br | mostra a mensagem na entrada |
| `SEM_PERMISSAO` | papel não permite a ação | mostra a mensagem |
| `MANUTENCAO` | projeto em manutenção | guarda na fila e tenta depois |
| `OCUPADO`, `LIMITE_EXECUCOES`, `ERRO_SERVIDOR`, `SEM_CONEXAO` | temporários | guarda na fila e tenta de novo |
| `DADOS_INVALIDOS`, `CONFIGURACAO`, `ACAO_DESCONHECIDA` | erro de uso ou de configuração | mostra a mensagem |

## Ações

### `sessao.iniciar`
Entrada: nada. Saída: `{ pessoa: { email, nome, admin, setor } }`.

### `hub.painel`
Saída:
- `projetos`: `[{ codigo, nome, publico, situacao, mensagem, papel, numeros: [{ valor, rotulo }] }]`, só os projetos da pessoa;
- `documentosRecentes`: os 5 mais recentes que ela pode ver;
- `pendenciasAdmin`: número de pedidos de acesso (só para administradores).

### `documentos.listar`
Saída: `{ documentos: [{ id, titulo, setor, tipo, data, link, visibilidade, alvo, versao, vigente }], setores: [], tipos: [] }`.

### `documentos.salvar` (administradores)
Entrada: `{ documento: { titulo, setor, tipo, data, link, visibilidade, alvo?, versao?, palavrasChave? } }`. O `link` precisa começar com `https://`.

### `projeto.abrir`
Entrada: `{ projeto: "META5" }`.
Saída:

```js
{
  projeto: { codigo, nome, situacao, mensagem },
  papel, papelRotulo, podeEditar,
  colunasTabela: ["PROCESSO", "UNIDADE", "CLASSE", "FASE-PROCESSO"],
  colunaFase: "FASE-PROCESSO",
  campos: [{ coluna, rotulo, tipo, opcoes, ajuda }],   // só os que o papel edita
  etiquetas: [{ valor, categoria }],                    // VERDE, ROXA, ANDAMENTO
  processos: [{ ID, VERSAO, ATUALIZADO_POR, ...colunas }]  // só a carteira da pessoa
}
```

### `projeto.salvar`
Entrada:

```js
{ projeto: "META5",
  alteracoes: [{ idEnvio: "uuid", id: "M5-00012", versao: 3, campos: { "FASE-PROCESSO": "BAIXA DEFINITIVA" } }] }
```

Saída: `{ resultados: [{ idEnvio, situacao, versao?, atual?, motivo? }] }`, um por alteração:
- `OK`: gravado; `versao` é a nova versão;
- `CONFLITO`: outra pessoa gravou antes; `atual` traz os valores atuais, quem gravou e quando;
- `RECUSADO`: campo não permitido, valor fora da lista, data inválida, processo fora da carteira ou não encontrado (`motivo`).

No máximo 200 alterações por envio.

### `admin.painel` (administradores)
Saída: `{ projetos: [{ codigo, nome, situacao, mensagem, responsavel, pessoas, linkPlanilha }], pendentes: [{ email, nome, motivo }], totais: { pessoas, externos } }`.

### `admin.manutencao` (administradores)
Entrada: `{ projeto, situacao: "ATIVO" | "SOMENTE_LEITURA" | "BLOQUEADO" | "EM_PREPARACAO", mensagem? }`.

### `instalacao.instalar` (só a conta dona do sistema)
Cria a planilha do HUB, cadastra a dona como administradora e agenda os resumos. Roda antes de existir a planilha. Saída: `{ instalado, planilha }` ou `{ jaInstalado: true }`.

### `admin.criarProjeto` (administradores)
Entrada: `{ codigo, nome, publico?, responsavel? }`. Cria a planilha do projeto com as abas de configuração e registra no HUB como `EM_PREPARACAO`. Saída: `{ codigo, planilha }`.

### `admin.decidirAcesso` (administradores)
Entrada: `{ email, aprovar: true | false }`.

## Como criar uma ação nova

1. Escreva a função no arquivo do assunto em `backend/src/`, com a assinatura `function acaoAlgo_(pessoa, dados, cfg)`.
2. Registre-a em `acoes_()` (`backend/src/01_Api.js`).
3. Acrescente um teste em `backend/testes/testar-backend.js`.
4. Se o modo demonstração precisar dela, acrescente-a em `site/js/demo/servidor-demo.js`.
5. Documente-a aqui.
