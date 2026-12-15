# Publicação: 100% na nuvem

Tudo se faz pelo navegador, de qualquer dispositivo (inclusive o celular). Nada precisa ser instalado nem rodado no computador.

```
 GitHub (código) ──push──► GitHub Actions ──pacote testado──► Publicador (Apps Script) ──► Apps Script do ambiente
                           monta a página e roda os testes     botão "Publicar"            página + API (/exec)
                                                                                                    │
                                                                    Google Sites ◄──incorpora───────┘
```

- **Código:** GitHub `veerde-dev/coplan-hub`. A branch `homolog` é homologação e a `main` é produção. Dá para editar pelo site do GitHub (tecla `.` abre o editor no navegador) ou pedir ao Claude, que envia as mudanças.
- **GitHub Actions:** a cada *push*, monta a página a partir de `site/`, roda os testes e, se tudo passar, guarda o pacote pronto nas branches `publicado-homologacao` e `publicado-producao`.
- **Publicador:** um projeto Apps Script com um painel. O botão **Publicar** leva o pacote para o projeto Apps Script do ambiente (veja `publicador/LEIA-ME.md`).
- **Apps Script do ambiente:** serve o COPLAN HUB. O Web App é restrito ao domínio `tjma.jus.br`, então não há tela de login.
- **Google Sites:** a casca, com o menu, os textos e o COPLAN HUB incorporado em cada página.

---

## 1. Publicador (uma vez)

Siga `publicador/LEIA-ME.md`, seção "Instalação". Faça com a conta **@tjma.jus.br** dona do sistema. Ao final, você tem o endereço do painel do Publicador.

## 2. Ambiente de homologação

1. Em <https://script.google.com/>, crie um projeto em branco: `COPLAN HUB – Homologação`. Se puder, crie-o numa pasta do Drive compartilhado da COPLAN.
2. Copie o **ID do script** (Configurações do projeto › IDs).
3. No painel do Publicador, cole o ID em **Homologação**, clique em **Salvar ID** e depois em **Publicar homologação**.
4. Clique em **abrir o COPLAN HUB**. Na primeira abertura, clique em **Instalar o COPLAN HUB neste ambiente**. Isso cria a planilha do HUB, cadastra você como administrador e agenda a atualização dos números a cada 15 minutos.
5. Em **Administração › Criar projeto**, crie os projetos (ex.: `META5`). Cada um ganha a sua planilha, com as abas de configuração. Preencha-as (veja `docs/CONECTAR_PROJETO.md`) e mude o projeto para **Ativo**.
6. **Mova as planilhas criadas para o Drive compartilhado da COPLAN.** Arquivo no "Meu Drive" pertence à pessoa e some se a conta for desativada.

## 3. Google Sites

No site do COPLAN HUB (`sites.google.com`, conta do tribunal):

1. Crie as páginas: **Início**, **Documentos**, **Projetos** e **Administração**.
2. Em cada página, use **Inserir › Incorporar › Por URL** e cole o endereço do HUB (o mesmo do link "abrir o COPLAN HUB" do painel) com a tela e `incorporado=1`:

   | Página do Site | Endereço a incorporar |
   |---|---|
   | Início | `…/exec?incorporado=1&tela=inicio` |
   | Documentos | `…/exec?incorporado=1&tela=documentos` |
   | Projetos | `…/exec?incorporado=1&tela=inicio` |
   | Administração | `…/exec?incorporado=1&tela=admin` |

   Um projeto pode ter a própria página no Site: `…/exec?incorporado=1&tela=projeto/META5`.
3. Estique o quadro incorporado até ocupar a página.
4. Em **Configurações › Marca**, ponha o logotipo da Corregedoria.
5. **Publicar**: em **Quem pode ver meu site**, deixe restrito ao **Tribunal de Justiça do Maranhão**.

Homologação: use uma página oculta no Site (ex.: "Homologação"), ou um segundo Site, com o endereço de homologação. O HUB mostra o selo **HOMOLOGAÇÃO** no cabeçalho.

## 4. Produção

Quando a homologação estiver aprovada:

1. No GitHub, abra um *pull request* de `homolog` para `main` e junte.
2. Crie o projeto `COPLAN HUB – Produção`, cole o ID dele em **Produção** no painel e clique em **Publicar produção**. O painel pede uma segunda confirmação.
3. Abra o HUB de produção, instale e crie os projetos, como na homologação.
4. Incorpore os endereços de produção nas páginas do Site.

## Atualizações depois da primeira vez

1. A mudança entra no GitHub, na branch `homolog`.
2. Espere o GitHub Actions ficar verde (aba **Actions**, 1 a 2 minutos).
3. No painel do Publicador, clique em **Publicar homologação** e confira no Site de homologação.
4. Aprovada: *pull request* de `homolog` para `main`, espere o Actions e clique em **Publicar produção**.

O painel mostra lado a lado o que está no GitHub e o que está no ar, e avisa quando há versão nova para publicar.

## Teste de carga (homologação)

1. Ponha pelo menos 150 processos na aba PROCESSOS do projeto de teste (`CODIGO_DE_TESTE` em `backend/src/10_TesteDeCarga.js`).
2. No projeto Apps Script de homologação, crie a propriedade `URL_DA_API` com o endereço `/exec`.
3. No editor do Apps Script, rode `testeDeCarga`. O resultado esperado é `perdas: 0`.

O teste chama o próprio HUB 150 vezes ao mesmo tempo, com a sua conta. Por isso o projeto pede o escopo de leitura do Drive: o Google exige esse escopo para chamar um Web App restrito ao domínio.

## Alternativa pelo computador (opcional)

Se um dia preferir, `backend/PUBLICAR_HOMOLOGACAO.bat` e `backend/PUBLICAR_PRODUCAO.bat` fazem o mesmo com o `clasp` (exigem Node.js, `npm install -g @google/clasp`, `clasp login` e o arquivo `backend/ambientes.json`). Não é preciso usar os dois caminhos.

## Contas

A conta dona (hoje `crsvjunior@tjma.jus.br`) executa tudo. Cadastre mais uma conta institucional como editora dos projetos do Apps Script e do Site, e como administradora do HUB, para o sistema não depender de uma pessoa só.
