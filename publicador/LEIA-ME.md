# Publicador do COPLAN HUB

Um projeto Apps Script pequeno, com um painel de um botão por ambiente. Ele leva o código do GitHub para o Apps Script, sem precisar do seu computador. Funciona no celular.

## Como ele funciona

1. Você (ou o Claude) faz um *push* no GitHub: na branch `homolog` (homologação) ou na `main` (produção).
2. O GitHub Actions monta a página, roda os testes e, se tudo passar, guarda o pacote pronto na branch `publicado-homologacao` ou `publicado-producao`.
3. No painel do Publicador, você clica em **Publicar**. Ele baixa o pacote, troca o código do projeto Apps Script do ambiente e atualiza a implantação. O endereço `/exec`, que está no Google Sites, continua o mesmo.

## Instalação (uma vez, pelo navegador)

1. Em <https://script.google.com/home/usersettings>, ligue a **API do Google Apps Script**.
2. Em <https://script.google.com/>, crie um projeto em branco chamado `COPLAN HUB – Publicador`.
3. Apague o conteúdo do arquivo `Código.gs` e cole o conteúdo de [`Publicador.js`](Publicador.js).
4. Em **Configurações do projeto** (engrenagem), marque **Mostrar arquivo de manifesto "appsscript.json" no editor**. Volte ao editor e substitua o conteúdo de `appsscript.json` pelo de [`appsscript.json`](appsscript.json).
5. Salve e clique em **Implantar › Nova implantação**. Tipo: **App da Web**. Executar como: **eu**. Quem pode acessar: **somente eu**. Autorize quando pedir.
6. Guarde o **URL do app da Web** nos favoritos (inclusive no celular): esse é o painel do Publicador.

## Primeira publicação de um ambiente

1. Em <https://script.google.com/>, crie um projeto em branco para o ambiente (ex.: `COPLAN HUB – Homologação`).
2. Em **Configurações do projeto › IDs**, copie o **ID do script**.
3. No painel do Publicador, cole o ID no ambiente, clique em **Salvar ID** e depois em **Publicar**.
4. O painel mostra o link **abrir o COPLAN HUB**. Na primeira abertura, o HUB oferece o botão **Instalar o COPLAN HUB neste ambiente**: ele cria a planilha do HUB e cadastra você como administrador.

## Se algo der errado

- **"Ative a API do Google Apps Script"**: faça o passo 1 da instalação e tente de novo.
- **"Ainda não há pacote"**: o GitHub Actions ainda não rodou (ou um teste falhou). Veja a aba **Actions** do repositório.
- **Voltar uma versão:** no projeto do ambiente, abra **Implantar › Gerenciar implantações**, edite a implantação e escolha uma versão anterior. Cada publicação vira uma versão numerada, que aparece no histórico do painel.
- **Atualizar o próprio Publicador:** repita os passos 3 e 5 da instalação. Em **Gerenciar implantações**, edite a implantação existente para o endereço não mudar.
