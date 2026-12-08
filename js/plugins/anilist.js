/* My Drama Plugin — AniList (GraphQL API for Anime, Manga, Manhwa, Manhua) */
(function () {
  const ENDPOINT = "https://graphql.anilist.co";

  const COUNTRY_MAP = {
    JP: { pt: "Japão", en: "Japan" },
    KR: { pt: "Coreia do Sul", en: "South Korea" },
    CN: { pt: "China", en: "China" },
    TW: { pt: "Taiwan", en: "Taiwan" }
  };

  function classifyCategory(media) {
    if (media.type === "ANIME") return "anime";
    if (media.countryOfOrigin === "KR") return "manhwa";
    if (media.countryOfOrigin === "CN" || media.countryOfOrigin === "TW") return "manhua";
    return "manga";
  }

  window.MyDramaPlugins.register({
    id: "anilist",
    name: "AniList",
    badge: "GraphQL · Free",
    categories: ["anime", "manhwa", "manga", "manhua"],
    supportsReader: false,
    requiresKey: false,
    description: {
      pt: "Busca e importa Animes, Manhwas, Mangás e Manhuas com capas em HD, notas, gêneros e links oficiais.",
      en: "Search & import Anime, Manhwa, Manga, and Manhua with HD covers, scores, genres, and official links."
    },

    async search(query, { category }) {
      const { safeUrl, stripHtml } = window.MyDramaPlugins;
      const typeFilter =
        category === "anime"
          ? "ANIME"
          : ["manhwa", "manga", "manhua"].includes(category)
            ? "MANGA"
            : undefined;

      const countryFilter =
        category === "manhwa" ? "KR" : category === "manhua" ? "CN" : category === "manga" ? "JP" : undefined;

      const gql = `
        query ($search: String, $type: MediaType, $country: CountryCode) {
          Page(page: 1, perPage: 8) {
            media(search: $search, type: $type, countryOfOrigin: $country, isAdult: false, sort: SEARCH_MATCH) {
              id
              type
              countryOfOrigin
              status
              episodes
              chapters
              seasonYear
              startDate { year }
              averageScore
              genres
              description(asHtml: false)
              siteUrl
              title { romaji english native }
              coverImage { extraLarge large }
              studios(isMain: true) { nodes { name } }
              staff(perPage: 2) { nodes { name { full } } }
              externalLinks { site url }
            }
          }
        }
      `;

      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          query: gql,
          variables: {
            search: query,
            ...(typeFilter ? { type: typeFilter } : {}),
            ...(countryFilter ? { country: countryFilter } : {})
          }
        })
      });

      if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
      const json = await res.json();
      const list = json?.data?.Page?.media || [];

      return list.map((m) => {
        const cat = classifyCategory(m);
        const displayName = m.title?.english || m.title?.romaji || m.title?.native || "Untitled";
        const synopsisClean = stripHtml(m.description || "");
        const country = COUNTRY_MAP[m.countryOfOrigin] || { pt: "Ásia", en: "Asia" };
        const creator =
          m.studios?.nodes?.[0]?.name ||
          (m.staff?.nodes || []).map((s) => s.name?.full).filter(Boolean).join(", ") ||
          "";

        const links = [];
        if (safeUrl(m.siteUrl)) links.push({ label: "AniList", url: safeUrl(m.siteUrl) });
        for (const ext of (m.externalLinks || []).slice(0, 3)) {
          const u = safeUrl(ext.url);
          if (u && ext.site) links.push({ label: ext.site, url: u });
        }

        return {
          externalKey: `anilist:${m.id}`,
          sourcePlugin: "anilist",
          sourceLabel: "AniList",
          title: { pt: displayName, en: displayName },
          originalTitle: m.title?.native || m.title?.romaji || "",
          category: cat,
          country,
          year: m.seasonYear || m.startDate?.year || null,
          status: m.status === "RELEASING" ? "ongoing" : "completed",
          totalUnits: m.type === "ANIME" ? m.episodes || null : m.chapters || null,
          genres: { pt: m.genres || [], en: m.genres || [] },
          creator,
          synopsis: { pt: synopsisClean, en: synopsisClean },
          coverUrl: safeUrl(m.coverImage?.extraLarge || m.coverImage?.large || ""),
          communityScore: m.averageScore ? Number((m.averageScore / 20).toFixed(1)) : null,
          links
        };
      });
    }
  });
})();
