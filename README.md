# COPLAN HUB

Portal da **Coordenadoria de Planejamento e Inovação** da **Corregedoria Geral da Justiça do Maranhão**.
Reúne num só lugar:

- **Documentos dos setores**: catálogo dos arquivos que ficam no Drive compartilhado;
- **Projetos**: a área de trabalho de cada projeto (Força-tarefa Meta 5, Meta 1, NAUJ, Guias, Oficiais de justiça…), em que a equipe registra o andamento dos processos sem editar a planilha diretamente.

As planilhas do Google continuam sendo o banco de dados. O portal resolve o problema de mais de 100 pessoas editando a mesma planilha ao mesmo tempo: **toda gravação passa por uma fila única, com controle de versão e registro permanente (log)**.

---

## Como as peças se encaixam

```
 GitHub ──push──► GitHub Actions ──pacote testado──► Publicador ──► Apps Script ◄──incorpora── Google Sites
 (código)         monta e testa                      (botão)        página + API                 (menu, textos)
                                                                        │
                                                                        └──► Planilhas do Google (HUB + uma por projeto)
```

Tudo roda na nuvem, dentro do Google Workspace do tribunal. Dá para publicar do celular. Não há tela de login: a pessoa abre o Site com a conta @tjma.jus.br, e o backend reconhece a conta.

| Pasta | O que é |
|---|---|
| `site/` | As telas: HTML, CSS e JavaScript em módulos. É onde se edita a interface. |
| `backend/src/` | A API: identificação, permissões, leitura e gravação nas planilhas. |
| `ferramentas/` | `montar-pagina.js` junta `site/` num único `Pagina.html`; `montar-pacote.js` prepara o pacote do Publicador. Os dois rodam no GitHub Actions. |
| `publicador/` | O Publicador: projeto Apps Script com o painel do botão **Publicar**. |
| `backend/testes/` | Testes do backend com um simulador do Apps Script (rodam a cada push). |
| `docs/` | Arquitetura, API, publicação e como conectar um projeto. |

Mapa do código do site: veja o comentário no topo de `site/js/app.js`.
Mapa do backend: os arquivos `backend/src/00_…` a `10_…` estão em ordem de leitura.

## Ambientes

| Ambiente | Branch do Git | Como publicar |
|---|---|---|
| **Homologação** | `homolog` | push → Actions verde → **Publicar homologação** no painel |
| **Produção** | `main` | pull request `homolog` → `main` → Actions verde → **Publicar produção** |
| **Demonstração** | — | `ABRIR_SITE_LOCAL.bat` no computador (opcional): dados fictícios |

Cada ambiente tem o seu projeto Apps Script e as suas planilhas. O ambiente aparece no cabeçalho (selo HOMOLOGAÇÃO).

## Fluxo de trabalho

1. A mudança entra na branch `homolog`: pelo site do GitHub, pelo editor no navegador (tecla `.` no repositório) ou pelo Claude.
2. O GitHub Actions monta a página e roda os testes (aba **Actions**). Se algum teste falhar, nada fica disponível para publicar.
3. No painel do Publicador: **Publicar homologação**. Confira no Site.
4. Aprovado: *pull request* de `homolog` para `main` e **Publicar produção**.

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): como funciona e por que nada se perde com 100+ pessoas
- [docs/PUBLICACAO.md](docs/PUBLICACAO.md): passo a passo da publicação, 100% na nuvem (Publicador, Apps Script e Google Sites)
- [publicador/LEIA-ME.md](publicador/LEIA-ME.md): instalação e uso do Publicador
- [docs/CONECTAR_PROJETO.md](docs/CONECTAR_PROJETO.md): como colocar um projeto novo no HUB
- [docs/API.md](docs/API.md): as ações da API, com entradas e saídas
