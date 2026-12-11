# Como conectar um projeto novo ao HUB

Exemplo: o projeto **Oficiais de justiça**, código `OFICIAIS`.

## 1. Criar a planilha do projeto

No editor do Apps Script (do ambiente certo), edite e rode:

```js
function exemploCriarProjeto() {
  criarPlanilhaDeProjeto('OFICIAIS', 'Oficiais de justiça', 'Centrais de mandados', 'Coordenação X');
}
```

A função:

- cria a planilha `COPLAN HUB – OFICIAIS – <AMBIENTE>`, com todas as abas;
- registra o projeto na aba **PROJETOS** do HUB como `EM_PREPARACAO`.

Depois, mova a planilha para o Drive compartilhado da COPLAN.

## 2. Configurar (na planilha do projeto)

| Aba | O que preencher |
|---|---|
| **PROJETO** | `COLUNAS_TABELA`: colunas mostradas na lista (a 1ª é o link para editar). `COLUNA_FASE`: a coluna de etiqueta. `ID_PLANILHA_LOG`: opcional, uma planilha separada para o log. |
| **PAPEIS** | Um papel por linha. `COLUNAS_DA_PESSOA` diz em quais colunas o nome da pessoa aparece (ex.: `OFICIAL, OFICIAL VOLANTE`). Com `VE_TODOS = SIM`, o papel vê o projeto inteiro (coordenação). |
| **VINCULOS** | E-mail e papel de cada participante. A pessoa também precisa estar **ATIVA** na aba PESSOAS do HUB, com o `NOME_NAS_PLANILHAS` exatamente como aparece nas colunas do projeto. |
| **CAMPOS** | O que pode ser alterado pelo site. `TIPO`: `lista`, `data`, `texto` ou `textoLongo`. `LISTA`: `ETIQUETAS` ou o nome de uma lista da aba LISTAS. `PAPEIS_QUE_EDITAM`: `TODOS` ou `OFICIAL, COORDENADOR`. |
| **ETIQUETAS** | As fases e a categoria de cada uma: `VERDE` (resolvido pelo projeto), `ROXA` (resolvido pela unidade de origem) ou `ANDAMENTO`. |
| **LISTAS** | Outras listas fechadas (ex.: `COMPLEMENTO`). |
| **PROCESSOS** | A lista de trabalho. As colunas `ID`, `VERSAO`, `ATUALIZADO_EM` e `ATUALIZADO_POR` são obrigatórias. Comece cada `VERSAO` em 1, e use IDs únicos que nunca mudam (ex.: `OF-00001`). Acrescente as colunas do projeto à vontade. **Não use fórmulas nesta aba.** |

Mudanças nas abas de configuração aparecem no site em até 5 minutos (cache).

## 3. Ligar

Em **Administração**, mude o projeto para **Ativo**. Ele aparece no início para quem está na aba VINCULOS.

## 4. Atualizar a lista de processos depois

1. Em **Administração**, ponha o projeto em **Somente leitura**.
2. Atualize a aba PROCESSOS: acrescente processos novos no fim, com `VERSAO = 1`, e mova os que saíram para RESOLVIDOS.
3. Ao mexer em uma linha que já existe, **some 1 à VERSAO**. Assim, quem estava com a versão antiga recebe CONFLITO em vez de sobrescrever.
4. Volte o projeto para **Ativo**. As alterações que a equipe fez durante a manutenção são enviadas sozinhas.
