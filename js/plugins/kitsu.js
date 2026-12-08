/* My Drama Plugin — Kitsu (JSON:API for Anime, Manga, Manhwa & Manhua) */
(function () {
  const BASE = "https://kitsu.io/api/edge";

  function inferCategory(kind, subtype) {
    if (kind === "anime") return "anime";
    const s = String(subtype || "").toLowerCase();
    if (s === "manhwa" || s === "oel") return "manhwa";
    if (s === "manhua") return "manhua";
    return "manga";
  }

  function inferCountry(cat) {
    if (cat === "manhwa") return { pt: "Coreia do Sul", en: "South Korea" };
    if (cat === "manhua") return { pt: "China", en: "China" };
    return { pt: "Japão", en: "Japan" };
  }

  window.MyDramaPlugins.register({
    id: "kitsu",
    name: "Kitsu",
    badge: "JSON:API · Free",
    categories: ["anime", "manhwa", "manga", "manhua"],
    supportsReader: false,
    requiresKey: false,
    description: {
      pt: "Busca Animes, Manhwas, Mangás e Manhuas na API Kitsu com pôsteres HD, sinopses, notas da comunidade e classificação etária.",
      en: "Searches Anime, Manhwa, Manga, and Manhua on Kitsu API with HD posters, synopses, community scores, and age ratings."
    },

    async search(query, { category }) {
      const { safeUrl, stripHtml } = window.MyDramaPlugins;
      const kind = ["manhwa", "manga", "manhua"].includes(category) ? "manga" : "anime";
      const url = `${BASE}/${kind}?filter[text]=${encodeURIComponent(query)}&page[limit]=6`;

      const res = await fetch(url, { headers: { Accept: "application/vnd.api+json" } });
      if (!res.ok) throw new Error(`Kitsu HTTP ${res.status}`);
      const json = await res.json();
      const rows = json?.data || [];

      return rows
        .filter((row) => !row.attributes?.nsfw)
        .map((row) => {
          const a = row.attributes || {};
          const cat = inferCategory(kind, a.subtype);
          const name = a.titles?.en || a.titles?.en_jp || a.canonicalTitle || "Untitled";
          const orig = a.titles?.ja_jp || a.titles?.ko_kr || "";
          const syn = stripHtml(a.synopsis || a.description || "");
          const cover = safeUrl(a.posterImage?.large || a.posterImage?.medium || a.posterImage?.original || "");
          const year = a.startDate ? Number(String(a.startDate).slice(0, 4)) : null;
          const score = a.averageRating ? Number((Number(a.averageRating) / 20).toFixed(1)) : null;
          const slug = a.slug || row.id;

          return {
            externalKey: `kitsu:${kind}:${row.id}`,
            sourcePlugin: "kitsu",
            sourceLabel: "Kitsu",
            title: { pt: name, en: name },
            originalTitle: orig,
            category: cat,
            country: inferCountry(cat),
            year,
            status: a.status === "current" ? "ongoing" : "completed",
            totalUnits: kind === "anime" ? a.episodeCount || null : a.chapterCount || null,
            genres: { pt: a.ageRating ? [a.ageRating] : [], en: a.ageRating ? [a.ageRating] : [] },
            creator: a.ageRatingGuide || "",
            synopsis: { pt: syn, en: syn },
            coverUrl: cover,
            communityScore: score,
            links: [{ label: "Kitsu", url: `https://kitsu.app/${kind}/${slug}` }]
          };
        });
    }
  });
})();
