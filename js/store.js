/* My Drama — State & Hybrid Storage (localStorage + optional Python server sync) */
(function () {
  const STORAGE_KEY = "mydrama_v2_state";
  const LEGACY_KEY = "mydrama";
  const THEME_KEY = "mydrama_theme";

  const state = {
    catalog: {},
    customTitles: {},
    removedCatalogIds: [],
    reviews: {},
    list: {},
    pluginSettings: {
      enabled: {
        anilist: true,
        jikan: true,
        kitsu: true,
        mangaupdates: true,
        tvmaze: true,
        mangadex: true,
        tmdb: true
      },
      apiKeys: {
        tmdb: ""
      }
    },
    server: {
      online: false,
      readerProxy: false,
      storageApi: false
    },
    listeners: new Set()
  };

  function emit() {
    for (const fn of state.listeners) {
      try {
        fn(state);
      } catch (err) {
        console.error("Store listener error:", err);
      }
    }
  }

  function subscribe(fn) {
    state.listeners.add(fn);
    return () => state.listeners.delete(fn);
  }

  function getSerializableUserData() {
    return {
      version: 2,
      customTitles: state.customTitles,
      removedCatalogIds: state.removedCatalogIds,
      reviews: state.reviews,
      list: state.list,
      pluginSettings: state.pluginSettings
    };
  }

  function persistLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(getSerializableUserData()));
    } catch (e) {}
  }

  let syncTimer = null;
  function persistServerDebounced() {
    if (!state.server.storageApi) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      try {
        await fetch("/api/storage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(getSerializableUserData())
        });
      } catch (e) {}
    }, 300);
  }

  function saveAll() {
    persistLocal();
    persistServerDebounced();
    emit();
  }

  function applyUserData(raw) {
    if (!raw || typeof raw !== "object") return;
    if (raw.customTitles && typeof raw.customTitles === "object") {
      state.customTitles = raw.customTitles;
    }
    if (Array.isArray(raw.removedCatalogIds)) {
      state.removedCatalogIds = raw.removedCatalogIds;
    }
    if (raw.reviews && typeof raw.reviews === "object") {
      state.reviews = raw.reviews;
    }
    if (raw.list && typeof raw.list === "object") {
      state.list = raw.list;
    }
    if (raw.pluginSettings && typeof raw.pluginSettings === "object") {
      state.pluginSettings.enabled = {
        ...state.pluginSettings.enabled,
        ...(raw.pluginSettings.enabled || {})
      };
      state.pluginSettings.apiKeys = {
        ...state.pluginSettings.apiKeys,
        ...(raw.pluginSettings.apiKeys || {})
      };
    }
  }

  function migrateLegacyIfPresent() {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      if (!legacyRaw) return;
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.t) {
        for (const [id, item] of Object.entries(legacy.t)) {
          if (!state.customTitles[id]) {
            state.customTitles[id] = {
              id,
              title: { pt: item.nome || "Sem título", en: item.nome || "Untitled" },
              originalTitle: "",
              category: item.tipo || "dorama",
              country: { pt: item.pais || "", en: item.pais || "" },
              year: null,
              status: "completed",
              totalUnits: null,
              genres: { pt: [], en: [] },
              creator: "",
              synopsis: { pt: item.sinopse || "", en: item.sinopse || "" },
              coverUrl: "",
              links: [],
              createdAt: item.criado || Date.now(),
              source: "legacy"
            };
          }
        }
      }
      if (legacy?.a?.eu) {
        for (const [id, rev] of Object.entries(legacy.a.eu)) {
          if (!state.reviews[id]) {
            state.reviews[id] = {
              stars: rev.estrelas || 0,
              comment: rev.comentario || "",
              recommend: Boolean(rev.indica),
              tags: [],
              updatedAt: rev.quando || Date.now()
            };
          }
        }
      }
      if (legacy?.l) {
        const mapStatus = { quero: "wishlist", assistindo: "watching", concluido: "completed" };
        for (const [id, s] of Object.entries(legacy.l)) {
          if (!state.list[id] && mapStatus[s]) {
            state.list[id] = {
              status: mapStatus[s],
              progress: 0,
              favorite: false,
              updatedAt: Date.now()
            };
          }
        }
      }
    } catch (e) {}
  }

  async function init() {
    // 1. Load local state first
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        applyUserData(JSON.parse(saved));
      } else {
        migrateLegacyIfPresent();
      }
    } catch (e) {}

    // 2. Load curated bilingual starter catalog
    try {
      const res = await fetch("./data/catalog.json");
      if (res.ok) {
        const items = await res.json();
        const map = {};
        for (const item of items) {
          map[item.id] = item;
        }
        state.catalog = map;
      }
    } catch (e) {
      console.warn("Could not load starter catalog:", e);
    }

    // 3. Detect local Python server capabilities (reader proxy + storage API)
    try {
      const healthRes = await fetch("/api/health", { cache: "no-store" });
      if (healthRes.ok) {
        const info = await healthRes.json();
        if (info && info.ok) {
          state.server.online = true;
          state.server.readerProxy = Boolean(info.readerProxy);
          state.server.storageApi = Boolean(info.storageApi);
        }
      }
    } catch (e) {}

    // 4. Sync with server storage if available and local is empty or older
    if (state.server.storageApi) {
      try {
        const sRes = await fetch("/api/storage", { cache: "no-store" });
        if (sRes.ok) {
          const remote = await sRes.json();
          if (remote && Object.keys(remote).length > 0 && !localStorage.getItem(STORAGE_KEY)) {
            applyUserData(remote);
            persistLocal();
          }
        }
      } catch (e) {}
    }

    emit();
  }

  function getAllTitles() {
    const merged = {};
    for (const [id, item] of Object.entries(state.catalog)) {
      if (!state.removedCatalogIds.includes(id)) {
        merged[id] = item;
      }
    }
    for (const [id, item] of Object.entries(state.customTitles)) {
      merged[id] = item;
    }
    return merged;
  }

  function getTitle(id) {
    return getAllTitles()[id] || null;
  }

  function saveTitle(item) {
    const id = item.id || ("t-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    const record = { ...item, id, createdAt: item.createdAt || Date.now() };
    state.customTitles[id] = record;
    state.removedCatalogIds = state.removedCatalogIds.filter((x) => x !== id);
    saveAll();
    return record;
  }

  function removeTitle(id) {
    delete state.customTitles[id];
    if (state.catalog[id] && !state.removedCatalogIds.includes(id)) {
      state.removedCatalogIds.push(id);
    }
    saveAll();
  }

  function saveReview(titleId, review) {
    state.reviews[titleId] = {
      stars: Number(review.stars) || 0,
      comment: String(review.comment || "").trim(),
      recommend: Boolean(review.recommend),
      tags: Array.isArray(review.tags) ? review.tags : [],
      updatedAt: Date.now()
    };
    saveAll();
  }

  function getReview(titleId) {
    return state.reviews[titleId] || null;
  }

  function updateListEntry(titleId, patch) {
    const prev = state.list[titleId] || { status: "", progress: 0, favorite: false };
    const next = { ...prev, ...patch, updatedAt: Date.now() };
    if (!next.status && !next.favorite && !next.progress) {
      delete state.list[titleId];
    } else {
      state.list[titleId] = next;
    }
    saveAll();
  }

  function getListEntry(titleId) {
    return state.list[titleId] || { status: "", progress: 0, favorite: false };
  }

  function setPluginEnabled(pluginId, enabled) {
    state.pluginSettings.enabled[pluginId] = Boolean(enabled);
    saveAll();
  }

  function setPluginApiKey(pluginId, key) {
    state.pluginSettings.apiKeys[pluginId] = String(key || "").trim();
    saveAll();
  }

  function isTitleImported(externalKey) {
    if (!externalKey) return false;
    return Object.values(getAllTitles()).some((t) => t.externalKey === externalKey || t.mangadexId === externalKey);
  }

  function exportBackupJson() {
    return JSON.stringify(getSerializableUserData(), null, 2);
  }

  function importBackupJson(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid JSON");
    }
    applyUserData(parsed);
    saveAll();
  }

  function getTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    } catch (e) {
      return "light";
    }
  }

  function setTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
  }

  setTheme(getTheme());

  window.MyDramaStore = {
    state,
    init,
    subscribe,
    getAllTitles,
    getTitle,
    saveTitle,
    removeTitle,
    saveReview,
    getReview,
    updateListEntry,
    getListEntry,
    setPluginEnabled,
    setPluginApiKey,
    isTitleImported,
    exportBackupJson,
    importBackupJson,
    getTheme,
    setTheme
  };
})();
