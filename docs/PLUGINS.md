# Guia de Plugins — My Drama | Plugins Guide

## 🇧🇷 Português (PT-BR)

O **My Drama** utiliza um registro modular de plugins em `js/plugins/registry.js`. Cada plugin pode fornecer:
- **Busca e importação de metadados** (`search(query, options)`)
- **Detalhes completos de uma obra** (`getDetails(externalId)`)
- **Capítulos e páginas para leitura** (`getChapters(externalId, lang)` e `getChapterPages(chapterId)`)

### Plugins incluídos

| Plugin | Categorias | Chave de API? | Leitura Integrada? | Observações |
| --- | --- | --- | --- | --- |
| **AniList** (`anilist`) | Anime, Manhwa, Mangá, Manhua | Não | Links oficiais | API GraphQL pública, capas HD e metadados completos. |
| **Jikan / MAL** (`jikan`) | Anime, Manhwa, Mangá, Manhua | Não | Links oficiais | Dados do MyAnimeList com notas e sinopses. |
| **Kitsu** (`kitsu`) | Anime, Manhwa, Mangá, Manhua | Não | Links oficiais | API JSON:API com pôsteres HD e classificação etária. |
| **MangaUpdates** (`mangaupdates`) | Manhwa, Mangá, Manhua | Não | Links oficiais | Base extensa de Manhwas, Mangás e Manhuas com gêneros e nota Bayesiana. |
| **TVMaze** (`tvmaze`) | K-Drama, J-Drama, C-Drama, Thai | Não | Links oficiais | Busca séries/doramas asiáticos com pôster, elenco e emissora. |
| **MangaDex** (`mangadex`) | Manhwa, Mangá, Manhua | Não | **Sim** (com `server.py`) | Busca obras, lista capítulos em PT-BR e EN e abre o leitor integrado no site (ou links diretos no modo estático). |
| **TMDB** (`tmdb`) | K-Drama, J-Drama, C-Drama, Anime | Sim (opcional) | Links oficiais | Informe sua chave gratuita do TMDB na aba **Plugins** para sinopses em PT-BR e EN. |

### Como criar um novo plugin

Registre um novo objeto no `PluginRegistry` implementando:

```javascript
window.MyDramaPlugins.register({
  id: "meu-plugin",
  name: "Meu Provedor",
  categories: ["dorama", "manhwa"],
  supportsReader: false,
  requiresKey: false,
  description: {
    pt: "Descrição em português do plugin.",
    en: "English description of the plugin."
  },
  async search(query, { category, lang, apiKey }) {
    // Retorna array de objetos normalizados no formato My Drama
    return [];
  }
});
```

---

## 🇺🇸 English (EN)

**My Drama** uses a modular plugin registry in `js/plugins/registry.js`. Each plugin can provide:
- **Live metadata search & import** (`search(query, options)`)
- **Detailed work information** (`getDetails(externalId)`)
- **Chapter lists & reader pages** (`getChapters(externalId, lang)` and `getChapterPages(chapterId)`)

### Included Plugins

| Plugin | Categories | API Key? | Built-in Reader? | Notes |
| --- | --- | --- | --- | --- |
| **AniList** (`anilist`) | Anime, Manhwa, Manga, Manhua | No | Official links | Public GraphQL API with HD covers and full metadata. |
| **Jikan / MAL** (`jikan`) | Anime, Manhwa, Manga, Manhua | No | Official links | MyAnimeList scores, rankings, and synopses. |
| **Kitsu** (`kitsu`) | Anime, Manhwa, Manga, Manhua | No | Official links | JSON:API with HD posters and age ratings. |
| **MangaUpdates** (`mangaupdates`) | Manhwa, Manga, Manhua | No | Official links | Extensive Manhwa/Manga/Manhua catalog with genres and Bayesian ratings. |
| **TVMaze** (`tvmaze`) | K-Drama, J-Drama, C-Drama, Thai | No | Official links | Asian dramas with posters, schedules, networks, and synopses. |
| **MangaDex** (`mangadex`) | Manhwa, Manga, Manhua | No | **Yes** (with `server.py`) | Searches titles, lists PT-BR & EN chapters, and opens the built-in webtoon/page reader locally (or direct reading links on static hosting). |
| **TMDB** (`tmdb`) | K-Drama, J-Drama, C-Drama, Anime | Yes (optional) | Official links | Add a free TMDB API key in the **Plugins** tab for rich localized PT-BR & EN drama info. |
