/* My Drama — Extensible Plugin Registry */
(function () {
  const plugins = new Map();

  function safeUrl(url) {
    if (!url || typeof url !== "string") return "";
    try {
      const u = new URL(url);
      return (u.protocol === "https:" || u.protocol === "http:") ? u.href : "";
    } catch (e) {
      return "";
    }
  }

  function stripHtml(text) {
    if (!text) return "";
    return String(text)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&#039;|&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function register(plugin) {
    if (!plugin || !plugin.id) {
      throw new Error("Plugin must have an id");
    }
    plugins.set(plugin.id, plugin);
  }

  function getAll() {
    return Array.from(plugins.values());
  }

  function get(id) {
    return plugins.get(id) || null;
  }

  async function searchAll(query, { category = "", lang = "pt", pluginSettings = null, server = null } = {}) {
    const enabled = pluginSettings?.enabled || {};
    const apiKeys = pluginSettings?.apiKeys || {};
    const active = getAll().filter((p) => {
      if (enabled[p.id] === false) return false;
      if (p.requiresKey && !apiKeys[p.id]) return false;
      if (category && Array.isArray(p.categories) && !p.categories.includes(category)) return false;
      return true;
    });

    const settled = await Promise.allSettled(
      active.map(async (p) => {
        const items = await p.search(query, {
          category,
          lang,
          apiKey: apiKeys[p.id] || "",
          server: server || { online: false, readerProxy: false }
        });
        return { pluginId: p.id, pluginName: p.name, items: Array.isArray(items) ? items : [] };
      })
    );

    const results = [];
    const errors = [];
    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      const plugin = active[i];
      if (outcome.status === "fulfilled") {
        results.push(...outcome.value.items);
      } else {
        errors.push({ pluginId: plugin.id, pluginName: plugin.name, message: String(outcome.reason?.message || outcome.reason) });
      }
    }
    return { results, errors, queriedCount: active.length };
  }

  window.MyDramaPlugins = {
    register,
    getAll,
    get,
    searchAll,
    safeUrl,
    stripHtml
  };
})();
