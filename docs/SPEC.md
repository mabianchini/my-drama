# Especificação e Arquitetura — My Drama | Specification & Architecture

## 1. Visão Geral / Overview

**PT-BR:** O **My Drama** evolui o protótipo inicial (`my_drama.html`) para uma plataforma completa e bilíngue (PT-BR / EN) de catálogo, avaliação, indicação, lista de desejos e leitura de obras asiáticas (doramas, animes, manhwas, mangás e manhuas).

**EN:** **My Drama** evolves the initial prototype (`my_drama.html`) into a complete bilingual (PT-BR / EN) platform for cataloging, rating, recommending, wishlisting, and reading Asian media (dramas, anime, manhwa, manga, and manhua).

---

## 2. Requisitos Funcionais / Functional Requirements

| ID | Requisito (PT-BR) | Requirement (EN) |
| --- | --- | --- |
| RF-01 | Catálogo com filtros por categoria (Dorama, Anime, Manhwa, Mangá, Manhua), país, busca e ordenação. | Catalog with category filters (Drama, Anime, Manhwa, Manga, Manhua), country, search, and sorting. |
| RF-02 | Ficha detalhada de cada obra com capa, título original, ano, país, episódios/capítulos, elenco/estúdio/autor, gêneros, sinopse PT/EN e onde assistir/ler. | Detailed title view with cover art, original title, year, country, episodes/chapters, cast/studio/author, genres, PT/EN synopsis, and where to watch/read. |
| RF-03 | Sistema de avaliação (1–5 estrelas), tags de reação, comentário e opção "Eu indico" com feed dedicado de indicações. | Rating system (1–5 stars), reaction tags, review comments, and "I recommend" toggle with a dedicated recommendations feed. |
| RF-04 | Lista pessoal com abas: Lista de desejos (Quero ver/ler), Vendo/Lendo (com controle de progresso de episódio/capítulo), Concluído e Favoritos. | Personal list with tabs: Wishlist (Plan to Watch/Read), Watching/Reading (with episode/chapter progress tracker), Completed, and Favorites. |
| RF-05 | Arquitetura de plugins extensível (AniList, Jikan/MAL, TVMaze, TMDB opcional, MangaDex) para importar obras com metadados reais. | Extensible plugin architecture (AniList, Jikan/MAL, TVMaze, optional TMDB, MangaDex) to import titles with live metadata. |
| RF-06 | Leitor integrado de Manhwa/Mangá (rolagem vertical Webtoon e página única) via proxy local seguro no servidor Python, com fallback elegante em hospedagem estática. | Built-in Manhwa/Manga reader (vertical Webtoon scroll and single-page mode) via secure local Python proxy, with graceful fallback on static hosting. |
| RF-07 | Interface totalmente bilíngue (PT-BR / EN), tema claro (Sakura) e escuro (Ameixa Noturna), e backup JSON. | Fully bilingual UI (PT-BR / EN), light (Sakura) and dark (Midnight Plum) themes, and JSON backup export/import. |

---

## 3. Arquitetura / Architecture

```text
index.html
├── css/styles.css          # Design system (Sakura Pastel + Midnight Plum Dark)
├── js/i18n.js              # PT-BR & EN dictionary + reactive translator
├── js/store.js             # Hybrid persistence (localStorage + /api/storage sync)
├── js/plugins/
│   ├── registry.js         # PluginRegistry contract (register, toggle, search, details)
│   ├── anilist.js          # AniList GraphQL API (CORS-native)
│   ├── jikan.js            # Jikan / MyAnimeList API (CORS-native)
│   ├── tvmaze.js           # TVMaze API for Asian Dramas (CORS-native)
│   ├── tmdb.js             # TMDB API (optional API key)
│   └── mangadex.js         # MangaDex search, chapters & reader (proxy + fallback)
├── js/reader.js            # In-app Webtoon / Manga chapter reader modal
├── js/app.js               # SPA views, filters, detail drawer, ratings, recommendations
└── data/catalog.json       # Curated bilingual starter catalog (PT-BR & EN)

server.py                   # Python stdlib HTTP server (zero external dependencies)
├── Static file server      # Serves web app on http://localhost:8080
├── /api/health             # Capability detection (readerProxy: true)
├── /api/storage            # Optional local JSON persistence (data/user_library.json)
└── /api/mangadex/*         # Allowlisted proxy (api.mangadex.org, uploads.mangadex.org, *.mangadex.network)
```

---

## 4. Segurança e Conformidade / Security & Compliance

- **Proteção SSRF no proxy (`server.py`):** o endpoint `/api/mangadex/image` valida estritamente o esquema (`https`) e o hostname contra uma lista permitida (`uploads.mangadex.org`, `*.mangadex.network`), bloqueando qualquer requisição a hosts arbitrários ou endereços privados.
- **Prevenção de XSS no frontend:** toda renderização de dados externos de plugins ou usuários utiliza `document.createElement` e `textContent` (sem `innerHTML` com texto não confiável), e URLs externas são validadas para aceitar apenas `http://` ou `https://`.
- **Sem chaves expostas no repositório:** chaves opcionais (como TMDB) ficam armazenadas apenas localmente no `localStorage` do navegador do usuário.
