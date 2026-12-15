# COPLAN HUB

Portal da **Coordenadoria de Planejamento e Inovação** da **Corregedoria Geral da Justiça do Maranhão**.
Reúne num só lugar:

- **Documentos dos setores**: catálogo dos arquivos que ficam no Drive compartilhado;
- **Projetos**: a área de trabalho de cada projeto (Força-tarefa Meta 5, Meta 1, NAUJ, Guias, Oficiais de justiça…), em que a equipe registra o andamento dos processos sem editar a planilha diretamente.

As planilhas do Google continuam sendo o banco de dados. O portal resolve o problema de mais de 100 pessoas editando a mesma planilha ao mesmo tempo: **toda gravação passa por uma fila única, com controle de versão e registro permanente (log)**.

---

## Como as peças se encaixam

```
 Google Sites ──incorpora──► Web App do Apps Script ──► Planilhas do Google
 (menu, textos)              página (site/) + API (backend/src/)   HUB + uma por projeto
```

Tudo fica dentro do Google Workspace do tribunal. Não há tela de login: a pessoa abre o Site com a conta @tjma.jus.br, e o backend reconhece a conta.

| Pasta | O que é |
|---|---|
| `site/` | As telas: HTML, CSS e JavaScript em módulos. É onde se edita a interface. |
| `ferramentas/montar-pagina.js` | Junta a pasta `site/` num único `backend/src/Pagina.html`, que é o que o Apps Script serve. |
| `backend/src/` | A API e a página: identificação, permissões, leitura e gravação nas planilhas. Enviada ao Apps Script com o `clasp`. |
| `backend/testes/` | Testes do backend com um simulador do Apps Script. |
| `docs/` | Arquitetura, API, publicação e como conectar um projeto. |

Mapa do código do site: veja o comentário no topo de `site/js/app.js`.
Mapa do backend: os arquivos `backend/src/00_…` a `10_…` estão em ordem de leitura.

## Ambientes

| Ambiente | Onde | Branch do Git | Publicação |
|---|---|---|---|
| **Produção** | Google Sites do COPLAN HUB | `main` | `backend/PUBLICAR_PRODUCAO.bat` |
| **Homologação** | página oculta do Site (ou outro Site) | `homolog` | `backend/PUBLICAR_HOMOLOGACAO.bat` |
| **Demonstração** | `ABRIR_SITE_LOCAL.bat` no computador | — | dados fictícios, nada é gravado |

Cada ambiente tem o seu projeto Apps Script e as suas planilhas. O ambiente aparece no cabeçalho (selo HOMOLOGAÇÃO).

## Fluxo de trabalho

1. Crie uma branch a partir de `homolog` para cada mudança (`git checkout -b ajuste-filtros homolog`).
2. Teste no computador com `ABRIR_SITE_LOCAL.bat` e `TESTAR_BACKEND.bat`.
3. Junte em `homolog` e rode `backend/PUBLICAR_HOMOLOGACAO.bat`. Confira no Site de homologação.
4. Aprovado: *pull request* de `homolog` para `main` e `backend/PUBLICAR_PRODUCAO.bat`.

O GitHub roda os testes a cada *push* (aba **Actions**).

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): como funciona e por que nada se perde com 100+ pessoas
- [docs/PUBLICACAO.md](docs/PUBLICACAO.md): passo a passo da primeira publicação (Apps Script e Google Sites)
- [docs/CONECTAR_PROJETO.md](docs/CONECTAR_PROJETO.md): como colocar um projeto novo no HUB
- [docs/API.md](docs/API.md): as ações da API, com entradas e saídas
