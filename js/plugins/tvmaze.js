/* My Drama Plugin — TVMaze Asian Dramas (K-Drama, J-Drama, C-Drama, Thai Drama) */
(function () {
  const COUNTRY_LABELS = {
    KR: { pt: "Coreia do Sul", en: "South Korea" },
    JP: { pt: "Japão", en: "Japan" },
    CN: { pt: "China", en: "China" },
    TW: { pt: "Taiwan", en: "Taiwan" },
    TH: { pt: "Tailândia", en: "Thailand" },
    HK: { pt: "Hong Kong", en: "Hong Kong" }
  };

  const ASIAN_LANGS = new Set(["Korean", "Japanese", "Chinese", "Thai", "Mandarin", "Cantonese"]);

  window.MyDramaPlugins.register({
    id: "tvmaze",
    name: "TVMaze Dramas",
    badge: "REST · Free",
    categories: ["dorama"],
    supportsReader: false,
    requiresKey: false,
    description: {
      pt: "Busca doramas asiáticos (K-Drama, J-Drama, C-Drama, Thai) com pôster, sinopse, emissora e nota sem precisar de chave.",
      en: "Searches Asian dramas (K-Drama, J-Drama, C-Drama, Thai) with posters, synopses, networks, and ratings with no API key."
    },

    async search(query) {
      const { safeUrl, stripHtml } = window.MyDramaPlugins;
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error(`TVMaze HTTP ${res.status}`);
      const rows = await res.json();

      const prioritized = rows
        .map((r) => r.show)
        .filter(Boolean)
        .sort((a, b) => {
          const aAsian = ASIAN_LANGS.has(a.language) || Boolean(COUNTRY_LABELS[a.network?.country?.code || a.webChannel?.country?.code]);
          const bAsian = ASIAN_LANGS.has(b.language) || Boolean(COUNTRY_LABELS[b.network?.country?.code || b.webChannel?.country?.code]);
          return Number(bAsian) - Number(aAsian);
        })
        .slice(0, 8);

      return prioritized.map((show) => {
        const code = show.network?.country?.code || show.webChannel?.country?.code || "";
        const country = COUNTRY_LABELS[code] || (show.language === "Korean"
          ? COUNTRY_LABELS.KR
          : show.language === "Japanese"
            ? COUNTRY_LABELS.JP
            : show.language === "Chinese"
              ? COUNTRY_LABELS.CN
              : { pt: show.network?.country?.name || "Ásia", en: show.network?.country?.name || "Asia" });

        const synopsis = stripHtml(show.summary || "");
        const network = show.network?.name || show.webChannel?.name || "";
        const links = [];
        if (safeUrl(show.url)) links.push({ label: "TVMaze", url: safeUrl(show.url) });
        if (safeUrl(show.officialSite)) links.push({ label: network || "Official", url: safeUrl(show.officialSite) });

        return {
          externalKey: `tvmaze:${show.id}`,
          sourcePlugin: "tvmaze",
          sourceLabel: "TVMaze",
          title: { pt: show.name || "Untitled", en: show.name || "Untitled" },
          originalTitle: "",
          category: "dorama",
          country,
          year: show.premiered ? Number(show.premiered.slice(0, 4)) : null,
          status: show.status === "Running" ? "ongoing" : "completed",
          totalUnits: null,
          genres: { pt: show.genres || [], en: show.genres || [] },
          creator: network,
          synopsis: { pt: synopsis, en: synopsis },
          coverUrl: safeUrl(show.image?.original || show.image?.medium || ""),
          communityScore: show.rating?.average ? Number((show.rating.average / 2).toFixed(1)) : null,
          links
        };
      });
    }
  });
})();
