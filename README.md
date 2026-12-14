# COPLAN HUB

Portal da **Coordenadoria de Planejamento e Inovação** da **Corregedoria Geral da Justiça do Maranhão**.
Reúne num só lugar:

- **Documentos dos setores**: catálogo dos arquivos que ficam no Drive compartilhado;
- **Projetos**: a área de trabalho de cada projeto (Força-tarefa Meta 5, Meta 1, NAUJ, Guias, Oficiais de justiça…), em que a equipe registra o andamento dos processos sem editar a planilha diretamente.

As planilhas do Google continuam sendo o banco de dados. O portal resolve o problema de mais de 100 pessoas editando a mesma planilha ao mesmo tempo: **toda gravação passa por uma fila única, com controle de versão e registro permanente (log)**.

---

## Como as peças se encaixam

```
 Navegador ──► Site (Cloudflare) ──► API (Apps Script) ──► Planilhas do Google
               pasta site/              pasta backend/        HUB + uma por projeto
```

| Pasta | O que é | Onde roda |
|---|---|---|
| `site/` | As telas: HTML, CSS e JavaScript em módulos, **sem etapa de build**. | Cloudflare |
| `backend/src/` | A API: login, permissões, leitura e gravação nas planilhas. | Apps Script (enviado com o `clasp`) |
| `backend/testes/` | Testes do backend com um simulador do Apps Script. | Computador / GitHub Actions (a cada push) |
| `docs/` | Arquitetura, API, publicação e como conectar um projeto. | — |

Mapa do código do site: veja o comentário no topo de `site/js/app.js`.
Mapa do backend: os arquivos `backend/src/00_…` a `10_…` estão em ordem de leitura.

## Ambientes

| Ambiente | Site | Branch do Git | Backend |
|---|---|---|---|
| **Produção** | `https://coplan-hub.<subdominio>.workers.dev` (ou domínio próprio) | `main` | projeto Apps Script de produção + planilhas de produção |
| **Homologação** | `https://homolog-coplan-hub.<subdominio>.workers.dev` | `homolog` | projeto Apps Script de homologação + planilhas de teste |
| **Demonstração** | qualquer um dos dois enquanto `API_URL` estiver vazio | — | dados fictícios no próprio navegador |

O site descobre o ambiente pelo endereço. Os endereços da API de cada ambiente ficam em `site/config.js`.

## Fluxo de trabalho

1. Crie uma branch a partir de `homolog` para cada mudança (`git checkout -b ajuste-filtros homolog`).
2. Abra um *pull request* para `homolog`. Ao juntar, o Cloudflare publica a homologação sozinho.
3. Teste no endereço de homologação. Se o backend mudou, rode `backend/PUBLICAR_HOMOLOGACAO.bat`.
4. Aprovado: *pull request* de `homolog` para `main`. A produção é publicada sozinha.
   Se o backend mudou, rode `backend/PUBLICAR_PRODUCAO.bat`.

## No dia a dia (Windows)

| Quero… | Faça |
|---|---|
| ver o site no meu computador | dois cliques em `ABRIR_SITE_LOCAL.bat` (abre em modo demonstração) |
| testar o backend | dois cliques em `TESTAR_BACKEND.bat` |
| publicar o backend | `backend/PUBLICAR_HOMOLOGACAO.bat` ou `backend/PUBLICAR_PRODUCAO.bat` |
| publicar o site | só fazer *push* na branch (`homolog` ou `main`); o Cloudflare publica |

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): como funciona e por que nada se perde com 100+ pessoas
- [docs/PUBLICACAO.md](docs/PUBLICACAO.md): passo a passo da primeira publicação (Cloudflare, Google Cloud, Apps Script)
- [docs/CONECTAR_PROJETO.md](docs/CONECTAR_PROJETO.md): como colocar um projeto novo no HUB
- [docs/API.md](docs/API.md): as ações da API, com entradas e saídas
