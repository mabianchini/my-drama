/* My Drama Plugin — Jikan / MyAnimeList REST API */
(function () {
  const BASE = "https://api.jikan.moe/v4";

  window.MyDramaPlugins.register({
    id: "jikan",
    name: "Jikan / MyAnimeList",
    badge: "REST · Free",
    categories: ["anime", "manhwa", "manga", "manhua"],
    supportsReader: false,
    requiresKey: false,
    description: {
      pt: "Consulta o MyAnimeList (via Jikan) para puxar notas MAL, rankings, sinopses e capas de animes, mangás e manhwas.",
      en: "Queries MyAnimeList (via Jikan) for MAL scores, rankings, synopses, and covers for anime, manga, and manhwa."
    },

    async search(query, { category }) {
      const { safeUrl } = window.MyDramaPlugins;
      const isManga = ["manhwa", "manga", "manhua"].includes(category);
      const endpoint = isManga ? "manga" : "anime";
      const params = new URLSearchParams({ q: query, limit: "6", sfw: "true" });
      if (category === "manhwa") params.set("type", "manhwa");
      if (category === "manhua") params.set("type", "manhua");
      if (category === "manga") params.set("type", "manga");

      const res = await fetch(`${BASE}/${endpoint}?${params.toString()}`);
      if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
      const json = await res.json();
      const items = json?.data || [];

      return items.map((item) => {
        const rawType = String(item.type || "").toLowerCase();
        const cat = isManga
          ? rawType === "manhwa"
            ? "manhwa"
            : rawType === "manhua"
              ? "manhua"
              : "manga"
          : "anime";

        const country =
          cat === "manhwa"
            ? { pt: "Coreia do Sul", en: "South Korea" }
            : cat === "manhua"
              ? { pt: "China", en: "China" }
              : { pt: "Japão", en: "Japan" };

        const name = item.title_english || item.title || "Untitled";
        const creator = isManga
          ? (item.authors || []).map((a) => a.name).join(", ")
          : (item.studios || []).map((s) => s.name).join(", ");
        const genres = (item.genres || []).map((g) => g.name);
        const syn = (item.synopsis || "").replace(/\s*\[Written by MAL Rewrite\]\s*/i, "").trim();

        return {
          externalKey: `jikan:${endpoint}:${item.mal_id}`,
          sourcePlugin: "jikan",
          sourceLabel: "MyAnimeList",
          title: { pt: name, en: name },
          originalTitle: item.title_japanese || "",
          category: cat,
          country,
          year: item.year || item.published?.prop?.from?.year || item.aired?.prop?.from?.year || null,
          status: String(item.status || "").toLowerCase().includes("airing") || String(item.status || "").toLowerCase().includes("publishing")
            ? "ongoing"
            : "completed",
          totalUnits: isManga ? item.chapters || null : item.episodes || null,
          genres: { pt: genres, en: genres },
          creator,
          synopsis: { pt: syn, en: syn },
          coverUrl: safeUrl(item.images?.jpg?.large_image_url || item.images?.jpg?.image_url || ""),
          communityScore: item.score ? Number((item.score / 2).toFixed(1)) : null,
          links: safeUrl(item.url) ? [{ label: "MyAnimeList", url: safeUrl(item.url) }] : []
        };
      });
    }
  });
})();
