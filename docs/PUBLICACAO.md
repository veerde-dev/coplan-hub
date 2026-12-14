# Publicação: passo a passo da primeira vez

São quatro partes: **GitHub** (site), **Google Cloud** (login), **Apps Script** (API) e **ligar tudo**.
Faça primeiro em **homologação** e só depois repita em **produção**.

> **Antes de começar, confirme com a TI do TJMA:**
> 1. se a política do Google Workspace do tribunal permite publicar um Web App do Apps Script com o acesso **"Qualquer pessoa"**. O backend precisa disso para receber chamadas do site; quem barra o acesso é o próprio backend, conferindo o login;
> 2. se é permitido criar um **ID de cliente OAuth** num projeto do Google Cloud da conta institucional.
> Se alguma das duas estiver bloqueada, o administrador do Workspace precisa liberar. Sem isso, o portal só funciona em modo demonstração.

---

## 1. Site no Cloudflare Pages

O código fica no GitHub (`veerde-dev/coplan-hub`), e o Cloudflare publica o site sozinho a cada *push*.

1. Crie uma conta gratuita em <https://dash.cloudflare.com/> (pode ser com o mesmo e-mail do GitHub).
2. Vá em **Workers & Pages › Create › Pages › Connect to Git** e autorize o Cloudflare a ver o repositório `coplan-hub`.
3. Configure:

   | Campo | Valor |
   |---|---|
   | Project name | `coplan-hub` (vira `coplan-hub.pages.dev`; se o nome estiver ocupado, o Cloudflare sugere outro) |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | deixe vazio |
   | Build output directory | `site` |

4. Clique em **Save and Deploy**. Em cerca de 1 minuto, a produção está em `https://coplan-hub.pages.dev`.
5. Para a homologação ter endereço fixo, abra **Settings › Builds & deployments › Branch control** e marque **Preview branches: Custom branches** com `homolog`. Cada *push* em `homolog` publica em `https://homolog.coplan-hub.pages.dev`.
6. **(Opcional) Domínio próprio:** em **Custom domains**, adicione o domínio e siga as instruções de DNS que o Cloudflare mostrar.

O site descobre sozinho em que ambiente está, pelo endereço (veja `site/config.js`). Enquanto `API_URL` estiver vazio, ele funciona em **modo demonstração**. Os testes do backend rodam no GitHub Actions a cada *push* (aba **Actions**).

## 2. Google Cloud (login com Google)

1. Acesse <https://console.cloud.google.com/> com a conta institucional e crie um projeto (ex.: `coplan-hub`).
2. Em **APIs e serviços › Tela de consentimento OAuth**:
   - **Tipo de usuário: Interno**: hoje só entram contas @tjma.jus.br. Use **Externo** só se um dia o portal aceitar contas de fora (veja `SOMENTE_INSTITUCIONAL`);
   - escopos: só os básicos (`openid`, `email`, `profile`). Com eles, não é preciso verificação do Google;
   - com o tipo Externo, publique o app ("Em produção"): no modo "Teste", só os e-mails listados como testadores conseguem entrar.
3. Em **APIs e serviços › Credenciais › Criar credenciais › ID do cliente OAuth**:
   - tipo: **Aplicativo da Web**;
   - **Origens JavaScript autorizadas**: `https://coplan-hub.pages.dev`, `https://homolog.coplan-hub.pages.dev`, o domínio próprio (se houver) e `http://localhost:8000` (para testar no computador);
   - não precisa de URI de redirecionamento.
4. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`). Ele é o mesmo para homologação e produção.

## 3. Apps Script (API)

Repita para **homologação** e para **produção**:

1. Em <https://script.google.com/>, crie um projeto em branco (ex.: `COPLAN HUB – API – HOMOLOGAÇÃO`). Se puder, crie-o numa pasta do Drive compartilhado da COPLAN.
2. Em **Configurações do projeto**, copie o **ID do script**.
3. Ainda em **Configurações do projeto › Propriedades do script**, crie:

   | Propriedade | Valor |
   |---|---|
   | `AMBIENTE` | `HOMOLOGACAO` ou `PRODUCAO` |
   | `GOOGLE_CLIENT_ID` | o ID do cliente da parte 2 |
   | `TOKEN_DE_TESTE` | só em homologação: um texto longo qualquer, para o teste de carga |
   | `SOMENTE_INSTITUCIONAL` | opcional: `SIM` (padrão, só contas @tjma.jus.br) ou `NÃO` |

4. No seu computador (uma vez só):
   ```
   npm install -g @google/clasp
   clasp login
   ```
   Ative também a "API do Google Apps Script" em <https://script.google.com/home/usersettings>.
5. Copie `backend/ambientes.exemplo.json` para `backend/ambientes.json` e cole os IDs dos scripts. Esse arquivo não vai para o Git.
6. Rode `backend/PUBLICAR_HOMOLOGACAO.bat`. Na primeira vez, ele cria a implantação e mostra o `deploymentId`: cole-o em `ambientes.json`.
7. Abra o projeto no editor do Apps Script e rode, nesta ordem, autorizando quando pedir:
   1. `instalarHub`: cria a planilha do HUB e cadastra você como administrador;
   2. `exemploCriarProjeto`: cria a planilha de um projeto (edite os parâmetros antes);
   3. `instalarGatilhos`: atualiza os números dos cartões a cada 15 minutos.
8. **Mova as planilhas criadas para o Drive compartilhado da COPLAN.** Arquivo no "Meu Drive" pertence à pessoa e some se a conta for desativada.
9. Na primeira publicação, confira a implantação em **Implantar › Gerenciar implantações**: **Executar como: eu** e **Quem pode acessar: Qualquer pessoa**.

## 4. Ligar o site à API

1. Em `site/config.js`, preencha o ambiente:
   ```js
   homologacao: {
     nome: 'Homologação',
     API_URL: 'https://script.google.com/macros/s/<deploymentId>/exec',
     GOOGLE_CLIENT_ID: '<id>.apps.googleusercontent.com',
   },
   ```
2. Faça *commit* na branch `homolog` e *push*. Em cerca de 1 minuto, `https://homolog.coplan-hub.pages.dev` está ligado às planilhas de homologação.
3. **Teste de carga** (homologação): no Apps Script, crie a propriedade `URL_DA_API` com o mesmo endereço `/exec`, ponha pelo menos 150 processos na aba PROCESSOS do projeto de teste e rode `testeDeCarga`. O resultado esperado é `perdas: 0`.
4. Quando estiver aprovado, repita a parte 3 para produção, preencha `producao` em `config.js` e faça o *pull request* de `homolog` para `main`.

## Atualizações depois da primeira vez

- **Site:** só *push* (`homolog` → homologação; `main` → produção). O Cloudflare publica sozinho.
- **Backend:** `PUBLICAR_HOMOLOGACAO.bat` ou `PUBLICAR_PRODUCAO.bat`. Eles rodam os testes, enviam o código e atualizam a mesma implantação, sem mudar o endereço.
- **Contas:** a conta dona (hoje `crsvjunior@tjma.jus.br`) executa tudo. Cadastre mais uma conta institucional como editora dos projetos do Apps Script e administradora do HUB, para o sistema não depender de uma pessoa só.
