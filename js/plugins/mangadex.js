/* My Drama Plugin — MangaDex (Live Search + Chapter Feed + Built-in Reader via Local Proxy) */
(function () {
  const DIRECT_API = "https://api.mangadex.org";

  function mapLangToCategory(origLang) {
    if (origLang === "ko") return "manhwa";
    if (origLang === "zh" || origLang === "zh-hk") return "manhua";
    return "manga";
  }

  function mapLangToCountry(origLang) {
    if (origLang === "ko") return { pt: "Coreia do Sul", en: "South Korea" };
    if (origLang === "zh" || origLang === "zh-hk") return { pt: "China", en: "China" };
    return { pt: "Japão", en: "Japan" };
  }

  function pickMdText(obj, preferred) {
    if (!obj || typeof obj !== "object") return "";
    for (const key of preferred) {
      if (obj[key]) return obj[key];
    }
    const vals = Object.values(obj);
    return vals[0] || "";
  }

  window.MyDramaPlugins.register({
    id: "mangadex",
    name: "MangaDex + Leitor",
    badge: "Reader Plugin",
    categories: ["manhwa", "manga", "manhua"],
    supportsReader: true,
    requiresKey: false,
    description: {
      pt: "Busca Manhwas, Mangás e Manhuas, lista capítulos em PT-BR e EN e libera o leitor integrado no site (via servidor local) ou leitura direta.",
      en: "Searches Manhwa, Manga, and Manhua, lists PT-BR & EN chapters, and unlocks the built-in chapter reader (via local server) or direct reading links."
    },

    async search(query, { server }) {
      const useProxy = Boolean(server?.readerProxy);
      let url;
      if (useProxy) {
        url = `/api/mangadex/search?title=${encodeURIComponent(query)}&limit=10`;
      } else {
        const params = new URLSearchParams();
        params.append("title", query);
        params.append("limit", "10");
        params.append("includes[]", "cover_art");
        params.append("includes[]", "author");
        params.append("contentRating[]", "safe");
        params.append("contentRating[]", "suggestive");
        params.append("order[relevance]", "desc");
        url = `${DIRECT_API}/manga?${params.toString()}`;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error(`MangaDex HTTP ${res.status}`);
      const json = await res.json();

      return (json.data || []).map((m) => {
        const attr = m.attributes || {};
        const titles = attr.title || {};
        const altTitles = attr.altTitles || [];
        const ptAlt = altTitles.find((t) => t["pt-br"] || t.pt);
        const enTitle = pickMdText(titles, ["en", "ja-ro", "ko-ro"]);
        const ptTitle = (ptAlt && (ptAlt["pt-br"] || ptAlt.pt)) || enTitle;

        const desc = attr.description || {};
        const ptDesc = pickMdText(desc, ["pt-br", "pt", "en"]);
        const enDesc = pickMdText(desc, ["en", "pt-br"]);

        const coverRel = (m.relationships || []).find((r) => r.type === "cover_art" && r.attributes?.fileName);
        const authorRel = (m.relationships || []).find((r) => r.type === "author" && r.attributes?.name);
        const rawCover = coverRel
          ? `https://uploads.mangadex.org/covers/${m.id}/${coverRel.attributes.fileName}.512.jpg`
          : "";
        const coverUrl = rawCover && useProxy ? `/api/mangadex/image?url=${encodeURIComponent(rawCover)}` : rawCover;

        const origLang = attr.originalLanguage || "ja";
        const genres = (attr.tags || [])
          .filter((t) => t.attributes?.group === "genre")
          .map((t) => t.attributes?.name?.en)
          .filter(Boolean)
          .slice(0, 5);

        return {
          externalKey: `mangadex:${m.id}`,
          mangadexId: m.id,
          sourcePlugin: "mangadex",
          sourceLabel: "MangaDex",
          title: { pt: ptTitle || "Sem título", en: enTitle || "Untitled" },
          originalTitle: pickMdText(titles, ["ko", "ja", "zh"]) || "",
          category: mapLangToCategory(origLang),
          country: mapLangToCountry(origLang),
          year: attr.year || null,
          status: attr.status === "completed" ? "completed" : "ongoing",
          totalUnits: attr.lastChapter ? Number(attr.lastChapter) || null : null,
          genres: { pt: genres, en: genres },
          creator: authorRel?.attributes?.name || "",
          synopsis: { pt: ptDesc, en: enDesc },
          coverUrl,
          communityScore: null,
          links: [{ label: "MangaDex", url: `https://mangadex.org/title/${m.id}` }]
        };
      });
    },

    async getChapters(mangaId, { lang = "all", server }) {
      const useProxy = Boolean(server?.readerProxy);
      let url;
      if (useProxy) {
        url = `/api/mangadex/feed/${encodeURIComponent(mangaId)}?lang=${encodeURIComponent(lang)}`;
      } else {
        const params = new URLSearchParams();
        params.append("limit", "100");
        params.append("order[chapter]", "asc");
        params.append("includes[]", "scanlation_group");
        params.append("contentRating[]", "safe");
        params.append("contentRating[]", "suggestive");
        if (lang === "pt") params.append("translatedLanguage[]", "pt-br");
        else if (lang === "en") params.append("translatedLanguage[]", "en");
        else {
          params.append("translatedLanguage[]", "pt-br");
          params.append("translatedLanguage[]", "en");
        }
        url = `${DIRECT_API}/manga/${encodeURIComponent(mangaId)}/feed?${params.toString()}`;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error(`MangaDex Feed HTTP ${res.status}`);
      const json = await res.json();

      return (json.data || []).map((ch) => {
        const a = ch.attributes || {};
        const group = (ch.relationships || []).find((r) => r.type === "scanlation_group")?.attributes?.name || "";
        return {
          id: ch.id,
          chapter: a.chapter || "?",
          volume: a.volume || "",
          title: a.title || "",
          language: a.translatedLanguage || "en",
          pages: a.pages || 0,
          group,
          externalUrl: a.externalUrl || `https://mangadex.org/chapter/${ch.id}`,
          isExternalOnly: Boolean(a.externalUrl)
        };
      });
    },

    async getChapterPages(chapterId, { server }) {
      const useProxy = Boolean(server?.readerProxy);
      if (!useProxy) {
        return { mode: "external", pages: [] };
      }
      const res = await fetch(`/api/mangadex/at-home/${encodeURIComponent(chapterId)}`);
      if (!res.ok) throw new Error(`MangaDex At-Home HTTP ${res.status}`);
      const json = await res.json();
      const baseUrl = json.baseUrl;
      const hash = json.chapter?.hash;
      const files = json.chapter?.dataSaver?.length ? json.chapter.dataSaver : json.chapter?.data || [];
      const quality = json.chapter?.dataSaver?.length ? "data-saver" : "data";

      if (!baseUrl || !hash || !files.length) {
        return { mode: "empty", pages: [] };
      }

      const pages = files.map((file) => {
        const raw = `${baseUrl}/${quality}/${hash}/${file}`;
        return `/api/mangadex/image?url=${encodeURIComponent(raw)}`;
      });
      return { mode: "proxy", pages };
    }
  });
})();
