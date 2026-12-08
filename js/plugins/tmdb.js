/* My Drama Plugin — TMDB (Optional API Key for rich PT-BR & EN K-Drama/Anime metadata) */
(function () {
  const COUNTRY_LABELS = {
    KR: { pt: "Coreia do Sul", en: "South Korea" },
    JP: { pt: "Japão", en: "Japan" },
    CN: { pt: "China", en: "China" },
    TW: { pt: "Taiwan", en: "Taiwan" },
    TH: { pt: "Tailândia", en: "Thailand" }
  };

  window.MyDramaPlugins.register({
    id: "tmdb",
    name: "TMDB (Doramas PT/EN)",
    badge: "REST · Optional Key",
    categories: ["dorama", "anime"],
    supportsReader: false,
    requiresKey: true,
    description: {
      pt: "Com sua chave gratuita do TMDB, puxa sinopses oficiais em PT-BR e EN, pôsteres HD e notas de doramas asiáticos.",
      en: "With your free TMDB API key, pulls official PT-BR & EN synopses, HD posters, and ratings for Asian dramas."
    },

    async search(query, { apiKey }) {
      if (!apiKey) return [];
      const { safeUrl } = window.MyDramaPlugins;

      const [ptRes, enRes] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/search/tv?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&query=${encodeURIComponent(query)}`),
        fetch(`https://api.themoviedb.org/3/search/tv?api_key=${encodeURIComponent(apiKey)}&language=en-US&query=${encodeURIComponent(query)}`)
      ]);

      if (!ptRes.ok) throw new Error(`TMDB HTTP ${ptRes.status}`);
      const ptData = await ptRes.json();
      const enData = enRes.ok ? await enRes.json() : { results: [] };
      const enById = new Map((enData.results || []).map((x) => [x.id, x]));

      return (ptData.results || []).slice(0, 8).map((show) => {
        const enShow = enById.get(show.id) || show;
        const origin = (show.origin_country || [])[0] || "";
        const country = COUNTRY_LABELS[origin] || { pt: origin || "Ásia", en: origin || "Asia" };
        const isAnime = origin === "JP" && (show.genre_ids || []).includes(16);

        return {
          externalKey: `tmdb:${show.id}`,
          sourcePlugin: "tmdb",
          sourceLabel: "TMDB",
          title: { pt: show.name || enShow.name || "Untitled", en: enShow.name || show.name || "Untitled" },
          originalTitle: show.original_name || "",
          category: isAnime ? "anime" : "dorama",
          country,
          year: show.first_air_date ? Number(show.first_air_date.slice(0, 4)) : null,
          status: "completed",
          totalUnits: null,
          genres: { pt: [], en: [] },
          creator: "",
          synopsis: {
            pt: show.overview || enShow.overview || "",
            en: enShow.overview || show.overview || ""
          },
          coverUrl: show.poster_path ? safeUrl(`https://image.tmdb.org/t/p/w500${show.poster_path}`) : "",
          communityScore: show.vote_average ? Number((show.vote_average / 2).toFixed(1)) : null,
          links: [{ label: "TMDB", url: `https://www.themoviedb.org/tv/${show.id}` }]
        };
      });
    }
  });
})();
