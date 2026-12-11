# Arquitetura do COPLAN HUB

## 1. Visão geral

```
                    ┌──────────────────────────────┐
  Pessoas ────────► │ Site estático (GitHub Pages) │  login com Google no navegador
                    └──────────────┬───────────────┘
                                   │ POST { acao, token, dados }
                    ┌──────────────▼───────────────┐
                    │ API (Apps Script, Web App)   │  confere o token, as permissões,
                    │ executa como a conta dona    │  trava, versão, log
                    └───┬──────────────┬───────────┘
                        │              │
         ┌──────────────▼──┐   ┌───────▼──────────────────────┐
         │ Planilha do HUB │   │ Planilha de cada projeto      │
         │ PROJETOS        │   │ PROJETO, PAPEIS, VINCULOS,    │
         │ PESSOAS         │   │ CAMPOS, ETIQUETAS, LISTAS,    │
         │ DOCUMENTOS      │   │ PROCESSOS, RESOLVIDOS,        │
         │ SETORES, TIPOS  │   │ RESUMO, LOG_aaaa_mm           │
         │ LOG_HUB         │   └───────────────────────────────┘
         └─────────────────┘
```

- **Ninguém da equipe edita as planilhas.** Só a conta dona do sistema tem acesso de edição. A equipe trabalha pelo site.
- **Cada projeto tem a sua planilha**, com a própria configuração (campos, etiquetas, papéis, quem participa). A planilha do HUB só registra o projeto e controla a manutenção.
- **O site não tem segredo nenhum.** O ID do cliente OAuth e o endereço da API são públicos por natureza. Quem garante a segurança é o backend: ele confere cada token com o Google e cada permissão na planilha.

## 2. Login e permissões

1. A pessoa clica em **Fazer login com o Google**. O Google devolve ao site um *token de identidade* assinado (vale cerca de 1 hora).
2. O site manda esse token em toda chamada. O backend confere o token com o Google (`tokeninfo`): se foi emitido para o nosso site, se não venceu e se o e-mail é verificado. O resultado fica em cache por até 10 minutos.
3. O backend procura o e-mail na aba **PESSOAS** do HUB:
   - `SITUACAO = ATIVO`: entra;
   - e-mail desconhecido: vira um pedido `AGUARDANDO`, que aparece para os administradores em **Administração**;
   - `AGUARDANDO` ou `RECUSADO`: não entra.
4. **Hoje só entram contas do tribunal** (propriedade `SOMENTE_INSTITUCIONAL = SIM`, o padrão). O backend confere o campo `hd` do token, que o Google só preenche para contas do Google Workspace do domínio `tjma.jus.br`. Uma conta Gmail é barrada com `DOMINIO_NAO_PERMITIDO` e nem vira pedido. No site, `somenteInstitucional: true` em `config.js` ajusta os textos e pede ao Google para sugerir só contas do domínio.
   Para aceitar contas externas no futuro, mude a propriedade para `NÃO` e `somenteInstitucional` para `false`. As contas externas passam a pedir acesso e só entram depois que um administrador aprova.
5. Dentro de um projeto, o papel da pessoa vem da aba **VINCULOS** da planilha do projeto. O que cada papel vê vem da aba **PAPEIS**, e o que cada papel pode alterar vem da aba **CAMPOS**. Administradores do HUB entram em todos os projetos como **Gestão**.

## 3. Concorrência: por que nada se perde

| Risco | Proteção | Onde está no código |
|---|---|---|
| Duas gravações ao mesmo tempo se atropelarem | **Trava** (`LockService`): uma gravação por vez. Quem chega espera na fila até 25 s. | `backend/src/07_Gravacao.js` |
| Gravar na linha errada (linhas que mudaram de lugar) | A linha é achada **pelo ID**, dentro da trava. | `acharLinhaPorId_` |
| Uma pessoa apagar o trabalho da outra | **Versão**: se a planilha já está numa versão diferente da que a pessoa viu, a resposta é **CONFLITO**, e nada é sobrescrito. A pessoa escolhe o que fazer. | `gravarUmaAlteracao_` |
| A resposta se perder e o site reenviar | **idEnvio** único por alteração. O reenvio é reconhecido e não grava de novo. | `gravarUmaAlteracao_` + `site/js/nucleo/fila-envio.js` |
| Servidor ocupado, limite de execuções, queda de rede | A **fila do site** guarda a alteração no navegador (inclusive se a aba fechar) e tenta de novo com espera crescente: 1, 2, 4, 8, 15 e 30 s. | `site/js/nucleo/fila-envio.js` |
| Escrita pendente quando a trava é solta | `SpreadsheetApp.flush()` antes de soltar a trava. | `acaoProjetoSalvar_` |
| Perder o histórico | **Log permanente**: uma linha por campo alterado (antes, depois, quem, quando, resultado), inclusive conflitos e recusas. | `gravarLog_` |

**Capacidade:** cada gravação leva de 0,3 a 0,5 s dentro da trava, ou seja, ~150 gravações por minuto por backend. Quem edita vários processos manda um lote só. O limite do Apps Script é de 30 execuções simultâneas por conta; como cada execução é curta e o site reenvia sozinho, isso não causa perda.

**Se um dia não bastar:** um projeto muito movimentado pode ganhar um backend próprio (outra implantação do mesmo código, com outra trava). Ou a camada de dados pode migrar para um banco (PostgreSQL/Supabase), mantendo o site igual.

## 4. Manutenção sob demanda

Em **Administração**, cada projeto pode ficar:

- **Ativo**;
- **Somente leitura**: a equipe consulta, mas a API recusa gravações com `MANUTENCAO`. O site guarda as alterações na fila e as envia quando o projeto volta;
- **Bloqueado**: o projeto não abre para a equipe.

Administradores continuam com acesso total para fazer a manutenção (ex.: atualizar a lista de processos).

## 5. Log permanente

- Aba mensal `LOG_aaaa_mm` na planilha do projeto, ou numa planilha própria (`ID_PLANILHA_LOG` na aba PROJETO).
- Ao passar de 300 mil linhas, abre-se `LOG_aaaa_mm_2`, e assim por diante. A aba `ARQUIVOS_LOG` registra cada uma.
- Nada é apagado. Ações do HUB (entradas, aprovações, manutenção, documentos) vão para `LOG_HUB`.

## 6. Limites do Google que o projeto respeita

| Limite | Valor | Como lidamos |
|---|---|---|
| Execuções simultâneas por conta | 30 | execuções curtas, lote, nova tentativa automática |
| Tempo por execução | 6 min | nenhuma ação do site chega perto disso |
| Células por planilha | 10 milhões | uma planilha por projeto e log em abas/planilhas separadas |
| Cache | 100 KB por item, até 6 h | só configuração, tokens e idEnvio vão para o cache |
| Chamadas UrlFetch por dia | 100 mil (Workspace) | tokens conferidos ficam em cache por 10 minutos |
