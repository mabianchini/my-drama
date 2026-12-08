# My Drama — Avaliador de Doramas, Animes, Manhwas & Mangás | Asian Drama, Anime & Manhwa Tracker

🌐 **Acesso Online (Cloudflare Workers — com Leitor Integrado de Capítulos):** https://my-drama.mabianchini.workers.dev  
📄 **Espelho Estático (GitHub Pages):** https://mabianchini.github.io/my-drama/

[Português (PT-BR)](#-português-pt-br) · [English (EN)](#-english-en)

---

## 🇧🇷 Português (PT-BR)

**My Drama** é uma aplicação web bilíngue (PT-BR / EN) para avaliar, indicar, organizar sua lista de desejos e explorar **doramas (K-Drama, J-Drama, C-Drama, Thai Drama), animes, manhwas, mangás e manhuas**, com um **sistema extensível de plugins** que puxa metadados em tempo real e oferece **leitura integrada de capítulos** de manhwas e mangás.

### Funcionalidades principais
- **Catálogo rico e bilíngue (PT-BR / EN):** 33 obras curadas (K-Dramas, C-Dramas, J-Dramas, Thai Dramas, Animes, Manhwas, Mangás e Manhuas) com capa HD, título original, filtro por país, botão **Surpreenda-me**, episódios/capítulos, elenco/autor/estúdio, sinopse em português e inglês e links oficiais (incluindo MyDramaList).
- **Avaliação e indicações:** notas de 1 a 5 estrelas, selos de reação (*Choro garantido*, *Maratona*, *Arte incrível*, *Final perfeito*, etc.), comentários e feed dedicado de **Indicações** com botão de compartilhamento.
- **Lista pessoal e lista de desejos:** organize títulos em **Quero ver/ler (Lista de desejos)**, **Vendo/Lendo** (com contador de progresso `+1 ep / +1 cap`), **Concluído** e **Favoritos**, com backup (exportar/importar JSON).
- **Hub de Plugins extensível (7 provedores):**
  - **AniList (GraphQL):** busca e importa Animes, Mangás, Manhwas e Manhuas com capa HD, sinopse, gêneros, nota e links oficiais (sem precisar de chave de API).
  - **Jikan / MyAnimeList (REST):** busca e importa Animes, Mangás e Manhwas com ranking e pontuação MAL (sem chave de API).
  - **Kitsu (JSON:API):** busca Animes, Mangás, Manhwas e Manhuas com pôsteres HD e classificação etária (sem chave de API).
  - **MangaUpdates (REST):** base completa de Manhwas, Mangás e Manhuas com gêneros e notas Bayesianas (sem chave de API).
  - **TVMaze (REST):** busca e importa Doramas asiáticos (K-Drama, J-Drama, C-Drama, Thai) com sinopse, pôster, emissora e episódios (sem chave de API).
  - **MangaDex + Leitor Integrado:** busca Mangás/Manhwas/Manhuas, lista capítulos em **PT-BR e EN** e permite **ler os capítulos diretamente no site** (modo Webtoon rolagem vertical ou página por página) quando executado com o servidor local Python (`server.py`), ou abre diretamente nas plataformas oficiais/MangaDex quando hospedado estaticamente.
  - **TMDB (opcional):** adicione sua chave gratuita do TMDB nas configurações do plugin para puxar sinopses e pôsteres localizados de doramas em PT-BR e EN.
- **Identidade visual Sakura & Modo Escuro:** evolução do tema pastel Sakura/Lavanda do protótipo original `My Drama`, agora com alternância para o modo **Ameixa Noturna (Dark Mode)** e seletor instantâneo de idioma **PT / EN**.

### Como executar localmente (com Leitor Integrado + persistência local)
Requer apenas **Python 3.10+** (sem dependências externas):

```bash
python server.py
```

Depois abra no navegador: `http://localhost:8080`

### Modo estático (GitHub Pages) e Deploy na Cloudflare (Workers)
- **Cloudflare Workers (`src/worker.js`):** serve todo o frontend estático + proxy streaming seguro (`/api/mangadex/*`) com leitor integrado funcionando diretamente na nuvem (`https://my-drama.mabianchini.workers.dev`), pronto para vincular um domínio personalizado em **Workers & Pages → my-drama → Settings → Domains & Routes**.
- **GitHub Pages:** `index.html` funciona diretamente sem backend (AniList, Jikan, Kitsu, MangaUpdates, TVMaze e TMDB rodam direto no navegador).

### Testes automatizados
```bash
python -m unittest discover -s tests -v
```

### Documentação
- [Especificação & Arquitetura (PT/EN)](docs/SPEC.md)
- [Guia de Plugins & Extensibilidade (PT/EN)](docs/PLUGINS.md)

---

## 🇺🇸 English (EN)

**My Drama** is a bilingual (PT-BR / EN) web application to rate, recommend, manage your watchlist/wishlist, and explore **Asian dramas (K-Drama, J-Drama, C-Drama, Thai Drama), anime, manhwa, manga, and manhua**, featuring an **extensible plugin system** that pulls live metadata and includes a **built-in chapter reader** for manga and manhwa.

### Key Features
- **Rich Bilingual Catalog (PT-BR / EN):** 33 curated Asian titles (K-Dramas, C-Dramas, J-Dramas, Thai Dramas, Anime, Manhwa, Manga, and Manhua) with HD cover art, original title, country filter, **Surprise Me** picker, episodes/chapters, genres, cast/author/studio, bilingual synopses, and official streaming/reading links (including MyDramaList).
- **Ratings & Recommendations:** 1–5 star ratings, reaction tags (*Tearjerker*, *Binge-worthy*, *Amazing Art*, *Great Ending*, etc.), reviews, and a dedicated **Recommendations** feed with shareable cards.
- **Personal List & Wishlist:** organize titles into **Plan to Watch/Read (Wishlist)**, **Watching/Reading** (with `+1 ep / +1 ch` progress tracker), **Completed**, and **Favorites**, plus JSON backup export/import.
- **Extensible Plugin Hub (7 Providers):**
  - **AniList (GraphQL):** live search & import for Anime, Manga, Manhwa, and Manhua with HD covers, genres, scores, and official links (no API key required).
  - **Jikan / MyAnimeList (REST):** live search & import for Anime, Manga, and Manhwa with MAL rankings and scores (no API key required).
  - **Kitsu (JSON:API):** live search & import for Anime, Manga, Manhwa, and Manhua with HD posters and age ratings (no API key required).
  - **MangaUpdates (REST):** comprehensive Manhwa, Manga, and Manhua catalog with genres and Bayesian scores (no API key required).
  - **TVMaze (REST):** live search & import for Asian Dramas (K-Drama, J-Drama, C-Drama, Thai) with posters, synopses, networks, and episode details (no API key required).
  - **MangaDex + Built-in Reader:** search Manga/Manhwa/Manhua, filter chapters in **PT-BR and EN**, and **read chapters directly inside the app** (Vertical Webtoon scroll or Single-Page mode) when running the local Python server (`server.py`), with graceful direct reading links on static GitHub Pages.
  - **TMDB (optional):** optionally enter a free TMDB API key in plugin settings for rich localized PT-BR & EN drama metadata and posters.
- **Sakura Light & Midnight Plum Dark Themes:** evolved from the original pastel Sakura/Lavender `My Drama` design with one-click dark mode and live **PT / EN** language switching.

### Running Locally (with Built-in Reader & Local Persistence)
Requires only **Python 3.10+** (zero third-party pip packages):

```bash
python server.py
```

Then open: `http://localhost:8080`

### Static Hosting (GitHub Pages) & Cloudflare Workers Deploy
- **Cloudflare Workers (`src/worker.js`):** serves all static assets + an SSRF-safe streaming proxy (`/api/mangadex/*`) so the built-in chapter reader works directly online (`https://my-drama.mabianchini.workers.dev`), ready to attach any custom domain under **Workers & Pages → my-drama → Settings → Domains & Routes**.
- **GitHub Pages:** `index.html` runs natively with zero backend (AniList, Jikan, Kitsu, MangaUpdates, TVMaze, and TMDB run directly in the browser).

### Automated Tests
```bash
python -m unittest discover -s tests -v
```

### Documentation
- [Specification & Architecture (PT/EN)](docs/SPEC.md)
- [Plugins & Extension Guide (PT/EN)](docs/PLUGINS.md)
