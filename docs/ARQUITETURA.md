# Arquitetura do COPLAN HUB

## 1. Visão geral

```
                    ┌──────────────────────────────┐
  Pessoas ────────► │ Google Sites (COPLAN HUB)    │  restrito ao domínio tjma.jus.br
  (conta @tjma)     └──────────────┬───────────────┘
                                   │ incorpora o endereço /exec
                    ┌──────────────▼───────────────┐
                    │ Web App do Apps Script       │  página (site/ montada em Pagina.html)
                    │ executa como a conta dona    │  + api(): permissões, trava, versão, log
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

- **Ninguém da equipe edita as planilhas.** Só a conta dona do sistema tem acesso de edição. A equipe trabalha pelo HUB.
- **Cada projeto tem a sua planilha**, com a própria configuração (campos, etiquetas, papéis, quem participa). A planilha do HUB só registra o projeto e controla a manutenção.
- **A página fala com o backend por `google.script.run`**, que já leva a identidade da conta Google. Não há token, senha nem chave no código.

## 2. Identificação e permissões

1. O Web App é publicado com acesso **só para o domínio** `tjma.jus.br`. O próprio Google exige que a pessoa esteja logada numa conta do tribunal para abrir a página. Por isso não há tela de login.
2. O Web App executa como a conta dona (que tem acesso às planilhas). O backend lê o e-mail de quem abriu a página com `Session.getActiveUser()` e confere de novo o domínio. Contas de fora recebem `DOMINIO_NAO_PERMITIDO`.
3. O backend procura o e-mail na aba **PESSOAS** do HUB:
   - `SITUACAO = ATIVO`: entra;
   - e-mail desconhecido: vira um pedido `AGUARDANDO`, que aparece para os administradores em **Administração**;
   - `AGUARDANDO` ou `RECUSADO`: não entra.
4. Isso vale a cada chamada: a identidade nunca vem do navegador, sempre do Google.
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
| Cache | 100 KB por item, até 6 h | só a configuração dos projetos e os idEnvio vão para o cache |
