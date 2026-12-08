/* My Drama Plugin — MangaUpdates (REST API for Manhwa, Manga, Manhua & Webtoons) */
(function () {
  const ENDPOINT = "https://api.mangaupdates.com/v1/series/search";

  function mapType(rawType) {
    const t = String(rawType || "").toLowerCase();
    if (t.includes("manhwa")) return "manhwa";
    if (t.includes("manhua")) return "manhua";
    return "manga";
  }

  function mapCountry(cat) {
    if (cat === "manhwa") return { pt: "Coreia do Sul", en: "South Korea" };
    if (cat === "manhua") return { pt: "China", en: "China" };
    return { pt: "Japão", en: "Japan" };
  }

  window.MyDramaPlugins.register({
    id: "mangaupdates",
    name: "MangaUpdates (Baka-Updates)",
    badge: "REST · Free",
    categories: ["manhwa", "manga", "manhua"],
    supportsReader: false,
    requiresKey: false,
    description: {
      pt: "Base completa de Manhwas, Mangás e Manhuas com gêneros, notas Bayesianas, ano e status de publicação.",
      en: "Comprehensive Manhwa, Manga, and Manhua database with genres, Bayesian ratings, release year, and publication status."
    },

    async search(query, { category }) {
      const { safeUrl, stripHtml } = window.MyDramaPlugins;
      const body = { search: query, perpage: 6 };
      if (category === "manhwa") body.type = ["Manhwa"];
      else if (category === "manhua") body.type = ["Manhua"];
      else if (category === "manga") body.type = ["Manga"];

      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(`MangaUpdates HTTP ${res.status}`);
      const json = await res.json();
      const rows = json?.results || [];

      return rows
        .map((entry) => entry.record)
        .filter(Boolean)
        .map((rec) => {
          const cat = mapType(rec.type);
          const genres = (rec.genres || []).map((g) => g.genre).filter(Boolean).slice(0, 5);
          const syn = stripHtml(rec.description || "");
          const score = rec.bayesian_rating ? Number((Number(rec.bayesian_rating) / 2).toFixed(1)) : null;

          return {
            externalKey: `mangaupdates:${rec.series_id}`,
            sourcePlugin: "mangaupdates",
            sourceLabel: "MangaUpdates",
            title: { pt: rec.title || "Sem título", en: rec.title || "Untitled" },
            originalTitle: "",
            category: cat,
            country: mapCountry(cat),
            year: rec.year ? Number(rec.year) || null : null,
            status: "completed",
            totalUnits: null,
            genres: { pt: genres, en: genres },
            creator: "",
            synopsis: { pt: syn, en: syn },
            coverUrl: safeUrl(rec.image?.url?.original || rec.image?.url?.thumb || ""),
            communityScore: score,
            links: safeUrl(rec.url) ? [{ label: "MangaUpdates", url: safeUrl(rec.url) }] : []
          };
        });
    }
  });
})();
