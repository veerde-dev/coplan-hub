# Publicação: passo a passo da primeira vez

Tudo fica dentro do Google Workspace do tribunal:

```
 Google Sites (COPLAN HUB) ──incorpora──► Web App do Apps Script ──► Planilhas do Google
   páginas, menu, textos                  página + API (esta pasta)    HUB + uma por projeto
```

- O **código** fica no GitHub (`veerde-dev/coplan-hub`), com as branches `homolog` e `main`.
- O **Apps Script** guarda a página (montada a partir de `site/`) e a API (`backend/src/`). Há um projeto Apps Script para homologação e outro para produção.
- O **Google Sites** é a casca: menu, textos e, em cada página, o COPLAN HUB incorporado.
- **Não há tela de login.** O Web App é restrito ao domínio `tjma.jus.br`, e o Google só deixa abrir quem está logado numa conta do tribunal. O backend lê o e-mail dessa conta e confere o cadastro na aba PESSOAS.

Faça primeiro em **homologação** e só depois em **produção**.

---

## 1. Preparar o computador (uma vez)

1. Instale o Node.js (versão 20 ou mais nova).
2. No terminal:
   ```
   npm install -g @google/clasp
   clasp login
   ```
   Faça o login com a conta **@tjma.jus.br** dona do sistema.
3. Ative a "API do Google Apps Script" em <https://script.google.com/home/usersettings>.

## 2. Criar os projetos do Apps Script

Repita para **homologação** e para **produção**:

1. Em <https://script.google.com/>, crie um projeto em branco (ex.: `COPLAN HUB – HOMOLOGAÇÃO`). Se puder, crie-o numa pasta do Drive compartilhado da COPLAN.
2. Em **Configurações do projeto**, copie o **ID do script**.
3. Ainda em **Configurações do projeto › Propriedades do script**, crie `AMBIENTE` com o valor `HOMOLOGACAO` ou `PRODUCAO`.
4. Copie `backend/ambientes.exemplo.json` para `backend/ambientes.json` e cole os IDs dos scripts. Esse arquivo não vai para o Git.

## 3. Publicar

1. Rode `backend/PUBLICAR_HOMOLOGACAO.bat`. Ele monta a página, roda os testes, envia tudo para o Apps Script e cria a implantação.
2. Na primeira vez, ele mostra o `deploymentId`: cole-o em `ambientes.json`. Das próximas vezes, ele atualiza a mesma implantação e o endereço não muda.
3. Abra o projeto no editor do Apps Script e rode, nesta ordem, autorizando quando pedir:
   1. `instalarHub`: cria a planilha do HUB e cadastra você como administrador;
   2. `exemploCriarProjeto`: cria a planilha de um projeto (edite os parâmetros antes);
   3. `instalarGatilhos`: atualiza os números dos cartões a cada 15 minutos.
4. **Mova as planilhas criadas para o Drive compartilhado da COPLAN.** Arquivo no "Meu Drive" pertence à pessoa e some se a conta for desativada.
5. Confira em **Implantar › Gerenciar implantações**: tipo **App da Web**, **Executar como: eu** e **Quem pode acessar: qualquer pessoa no Tribunal de Justiça do Maranhão** (o domínio). O `appsscript.json` já pede isso.
6. Copie o **URL do app da Web** (termina em `/exec`). Abra-o no navegador: o COPLAN HUB deve aparecer, já com o seu nome.

## 4. Montar o Google Sites

No site do COPLAN HUB (`sites.google.com`, conta do tribunal):

1. Crie as páginas: **Início**, **Documentos**, **Projetos** e **Administração**. O menu do Site passa a ser o menu do HUB.
2. Em cada página, use **Inserir › Incorporar › Por URL** e cole o endereço `/exec` com a tela e `incorporado=1`:

   | Página do Site | Endereço a incorporar |
   |---|---|
   | Início | `…/exec?incorporado=1&tela=inicio` |
   | Documentos | `…/exec?incorporado=1&tela=documentos` |
   | Projetos | `…/exec?incorporado=1&tela=inicio` (a pessoa escolhe o projeto nos cartões) |
   | Administração | `…/exec?incorporado=1&tela=admin` |

   Um projeto pode ter a própria página no Site: `…/exec?incorporado=1&tela=projeto/META5`.
3. Estique o quadro incorporado até a largura e a altura da página (arrastando as bordas). O conteúdo rola dentro dele.
4. Em **Configurações › Marca**, ponha o logotipo da Corregedoria. Com `incorporado=1`, o cabeçalho do HUB fica enxuto para não repetir a marca.
5. **Publicar**: em **Quem pode ver meu site**, deixe restrito ao **Tribunal de Justiça do Maranhão**.

Homologação: crie uma página oculta no Site (ex.: "Homologação"), ou um segundo Site, incorporando o `/exec` de homologação. O HUB mostra o selo **HOMOLOGAÇÃO** no cabeçalho.

## 5. Teste de carga (homologação)

1. Ponha pelo menos 150 processos na aba PROCESSOS do projeto de teste (`CODIGO_DE_TESTE` em `10_TesteDeCarga.js`).
2. No Apps Script de homologação, crie a propriedade `URL_DA_API` com o endereço `/exec`.
3. Rode `testeDeCarga`. O resultado esperado é `perdas: 0`.

O teste chama o próprio Web App 150 vezes ao mesmo tempo, com a sua conta. Por isso o projeto pede o escopo de leitura do Drive: o Google exige esse escopo para chamar um Web App restrito ao domínio.

## Atualizações depois da primeira vez

1. Edite os arquivos de `site/` e `backend/src/`. Para ver as telas no computador, use `ABRIR_SITE_LOCAL.bat` (modo demonstração).
2. Rode `TESTAR_BACKEND.bat`.
3. Faça *commit* na branch `homolog` e rode `backend/PUBLICAR_HOMOLOGACAO.bat`. O Google Sites de homologação mostra a versão nova na hora.
4. Aprovado: *pull request* de `homolog` para `main` e `backend/PUBLICAR_PRODUCAO.bat`.

**Contas:** a conta dona (hoje `crsvjunior@tjma.jus.br`) executa tudo. Cadastre mais uma conta institucional como editora dos projetos do Apps Script e do Site, e como administradora do HUB, para o sistema não depender de uma pessoa só.
