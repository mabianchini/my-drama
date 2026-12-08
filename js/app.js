/* My Drama — Main UI Application */
(function () {
  const { t, getLang, setLang, pickLang, pickLangList } = window.MyDramaI18n;
  const store = window.MyDramaStore;
  const plugins = window.MyDramaPlugins;
  const reader = window.MyDramaReader;

  const CATEGORIES = [
    { id: "", key: "catAll", glyph: "花" },
    { id: "dorama", key: "catDorama", glyph: "드" },
    { id: "anime", key: "catAnime", glyph: "ア" },
    { id: "manhwa", key: "catManhwa", glyph: "만" },
    { id: "manga", key: "catManga", glyph: "漫" },
    { id: "manhua", key: "catManhua", glyph: "华" }
  ];

  const REACTION_TAGS = [
    "tagTearjerker",
    "tagBinge",
    "tagArt",
    "tagOst",
    "tagTwist",
    "tagComfort",
    "tagRomance",
    "tagAction"
  ];

  const ui = {
    tab: "discover", // "discover" | "recommendations" | "mylist" | "plugins"
    category: "",
    country: "",
    search: "",
    sort: "featured",
    listSubTab: "wishlist", // "wishlist" | "watching" | "completed" | "favorites"
    pluginQuery: "",
    pluginCategory: "",
    pluginLoading: false,
    pluginResults: [],
    pluginErrors: [],
    hasSearchedPlugins: false
  };

  let toastTimer = null;

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) node[k] = v;
      else if (k === "className") node.className = v;
      else if (k === "textContent") node.textContent = v;
      else if (k === "value") node.value = v;
      else if (k === "checked") node.checked = Boolean(v);
      else if (k === "disabled") node.disabled = Boolean(v);
      else if (v != null && v !== false) node.setAttribute(k, String(v));
    }
    node.append(...children.filter((c) => c != null && c !== false));
    return node;
  }

  function showToast(msg) {
    const box = document.getElementById("toast");
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      box.hidden = true;
    }, 2800);
  }

  function getCategoryGlyph(cat) {
    return (CATEGORIES.find((c) => c.id === cat) || CATEGORIES[0]).glyph;
  }

  function getCategoryLabel(cat) {
    const entry = CATEGORIES.find((c) => c.id === cat);
    return entry ? t(entry.key) : cat;
  }

  function isReadableCategory(cat) {
    return cat === "manhwa" || cat === "manga" || cat === "manhua";
  }

  function buildCoverNode(item, wrapClass = "capa-wrap") {
    const wrap = el("div", { className: wrapClass });
    const fallback = el("div", {
      className: `capa-fallback t-${item.category || "dorama"}`,
      textContent: getCategoryGlyph(item.category),
      "aria-hidden": "true"
    });

    const url = plugins.safeUrl(item.coverUrl);
    if (url) {
      const img = el("img", {
        className: "capa-img",
        src: url,
        alt: pickLang(item.title),
        loading: "lazy",
        referrerpolicy: "no-referrer"
      });
      img.onerror = () => {
        img.replaceWith(fallback);
      };
      wrap.append(img);
    } else {
      wrap.append(fallback);
    }
    return wrap;
  }

  function formatUnits(item) {
    if (!item.totalUnits) return "";
    const unit = isReadableCategory(item.category) ? t("chaptersUnit") : t("episodesUnit");
    return `${item.totalUnits} ${unit}`;
  }

  function getEffectiveScore(item) {
    const rev = store.getReview(item.id);
    if (rev && rev.stars > 0) return rev.stars;
    return item.communityScore || 0;
  }

  function matchCountry(item, filterCode) {
    if (!filterCode) return true;
    const raw = `${pickLang(item.country, "pt")} ${pickLang(item.country, "en")}`.toLowerCase();
    if (filterCode === "KR") return raw.includes("coreia") || raw.includes("korea");
    if (filterCode === "JP") return raw.includes("japão") || raw.includes("japan");
    if (filterCode === "CN") return raw.includes("china") || raw.includes("taiwan") || raw.includes("hong kong");
    if (filterCode === "TH") return raw.includes("tailândia") || raw.includes("thailand");
    return true;
  }

  function filterAndSortTitles(listItems) {
    const q = ui.search.trim().toLowerCase();
    const filtered = listItems.filter((item) => {
      if (ui.category && item.category !== ui.category) return false;
      if (!matchCountry(item, ui.country)) return false;
      if (!q) return true;
      const haystack = [
        pickLang(item.title, "pt"),
        pickLang(item.title, "en"),
        item.originalTitle || "",
        pickLang(item.country, "pt"),
        pickLang(item.country, "en"),
        item.creator || "",
        ...pickLangList(item.genres, "pt"),
        ...pickLangList(item.genres, "en")
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (ui.sort === "rating") {
      filtered.sort((a, b) => getEffectiveScore(b) - getEffectiveScore(a));
    } else if (ui.sort === "year") {
      filtered.sort((a, b) => (b.year || 0) - (a.year || 0));
    } else if (ui.sort === "title") {
      filtered.sort((a, b) => pickLang(a.title).localeCompare(pickLang(b.title)));
    }
    return filtered;
  }

  function buildTitleCard(item) {
    const rev = store.getReview(item.id);
    const listEntry = store.getListEntry(item.id);
    const score = rev?.stars ? `★ ${rev.stars.toFixed(1)}` : item.communityScore ? `★ ${Number(item.communityScore).toFixed(1)}` : "";

    const cover = buildCoverNode(item, "capa-wrap");
    cover.append(el("span", { className: "badge-cat", textContent: getCategoryLabel(item.category) }));
    if (score) cover.append(el("span", { className: "badge-score", textContent: score }));
    if (isReadableCategory(item.category)) {
      cover.append(el("span", { className: "badge-reader", textContent: "📖" }));
    }
    if (listEntry.status || listEntry.favorite) {
      const icon = listEntry.favorite
        ? "♥"
        : listEntry.status === "wishlist"
          ? "✦"
          : listEntry.status === "watching"
            ? "▶"
            : "✓";
      cover.append(el("span", { className: "badge-list", textContent: icon }));
    }

    const metaParts = [pickLang(item.country), item.year, formatUnits(item)].filter(Boolean);

    return el(
      "button",
      {
        type: "button",
        className: "cartao",
        onclick: () => openDetailModal(item.id)
      },
      cover,
      el(
        "div",
        { className: "cartao-body" },
        el("h3", { textContent: pickLang(item.title) }),
        el("span", { className: "cartao-meta", textContent: metaParts.join(" · ") }),
        listEntry.progress > 0 &&
          el("span", {
            className: "cartao-meta",
            textContent: `${t("progressLabel")}: ${listEntry.progress}${item.totalUnits ? "/" + item.totalUnits : ""}`
          })
      )
    );
  }

  function renderHeader() {
    document.getElementById("hero-title").textContent = t("appTitle");
    document.getElementById("hero-sub").textContent = t("appSubtitle");

    const langBtn = document.getElementById("btn-lang");
    langBtn.textContent = getLang() === "pt" ? "🇧🇷 PT → EN" : "🇺🇸 EN → PT";

    const themeBtn = document.getElementById("btn-theme");
    themeBtn.textContent = store.getTheme() === "dark" ? `🌸 ${t("btnThemeLight")}` : `🌙 ${t("btnThemeDark")}`;

    const all = Object.values(store.getAllTitles());
    const wishlistCount = Object.values(store.state.list).filter((x) => x.status === "wishlist").length;
    const watchingCount = Object.values(store.state.list).filter((x) => x.status === "watching").length;
    const recsCount = Object.values(store.state.reviews).filter((x) => x.recommend).length;

    const statsEl = document.getElementById("hero-stats");
    statsEl.replaceChildren(
      el("span", { className: "stat-pill", textContent: `📚 ${all.length} ${t("statsTitles")}` }),
      el("span", { className: "stat-pill", textContent: `✦ ${wishlistCount} ${t("statsWishlist")}` }),
      el("span", { className: "stat-pill", textContent: `▶ ${watchingCount} ${t("statsWatching")}` }),
      el("span", { className: "stat-pill", textContent: `♡ ${recsCount} ${t("statsRecs")}` })
    );

    const serverBanner = document.getElementById("server-banner");
    const online = store.state.server.readerProxy;
    serverBanner.replaceChildren(
      el(
        "span",
        {},
        el("span", { className: `server-dot ${online ? "online" : ""}` }),
        online ? t("serverStatusOnline") : t("serverStatusStatic")
      ),
      el(
        "div",
        { className: "linha" },
        el("button", {
          type: "button",
          className: "suave",
          textContent: `↓ ${t("backupExport")}`,
          onclick: () => {
            const blob = new Blob([store.exportBackupJson()], { type: "application/json" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "my-drama-backup.json";
            a.click();
            URL.revokeObjectURL(a.href);
            showToast(t("backupExported"));
          }
        }),
        el("button", {
          type: "button",
          className: "suave",
          textContent: `↑ ${t("backupImport")}`,
          onclick: () => document.getElementById("backup-file-input").click()
        })
      )
    );
  }

  function renderNavAndFilters() {
    const tabs = [
      { id: "discover", label: t("navDiscover") },
      { id: "recommendations", label: t("navRecommendations") },
      { id: "mylist", label: t("navMyList") },
      { id: "plugins", label: `🔌 ${t("navPlugins")}` }
    ];

    const navTabs = document.getElementById("nav-tabs");
    navTabs.replaceChildren(
      ...tabs.map((tab) =>
        el("button", {
          type: "button",
          textContent: tab.label,
          "aria-pressed": String(ui.tab === tab.id),
          onclick: () => {
            ui.tab = tab.id;
            render();
          }
        })
      )
    );

    document.getElementById("btn-add").textContent = t("btnAddTitle");
    document.getElementById("btn-surprise").textContent = t("btnSurpriseMe");

    const filtersBar = document.getElementById("filters-bar");
    filtersBar.hidden = ui.tab === "recommendations" || ui.tab === "plugins";

    const searchInput = document.getElementById("search-input");
    searchInput.placeholder = t("searchPlaceholder");
    if (searchInput.value !== ui.search) searchInput.value = ui.search;

    const countrySelect = document.getElementById("country-select");
    countrySelect.replaceChildren(
      el("option", { value: "", textContent: t("countryAll") }),
      el("option", { value: "KR", textContent: `🇰🇷 ${t("countryKR")}` }),
      el("option", { value: "JP", textContent: `🇯🇵 ${t("countryJP")}` }),
      el("option", { value: "CN", textContent: `🇨🇳 ${t("countryCN")}` }),
      el("option", { value: "TH", textContent: `🇹🇭 ${t("countryTH")}` })
    );
    countrySelect.value = ui.country;

    const sortSelect = document.getElementById("sort-select");
    sortSelect.replaceChildren(
      el("option", { value: "featured", textContent: t("sortFeatured") }),
      el("option", { value: "rating", textContent: t("sortRating") }),
      el("option", { value: "year", textContent: t("sortYear") }),
      el("option", { value: "title", textContent: t("sortTitle") })
    );
    sortSelect.value = ui.sort;

    const catRow = document.getElementById("category-pills");
    catRow.replaceChildren(
      ...CATEGORIES.map((c) =>
        el("button", {
          type: "button",
          textContent: t(c.key),
          "aria-pressed": String(ui.category === c.id),
          onclick: () => {
            ui.category = c.id;
            render();
          }
        })
      )
    );
  }

  function renderDiscover(container) {
    const items = filterAndSortTitles(Object.values(store.getAllTitles()));
    if (!items.length) {
      container.replaceChildren(
        el(
          "div",
          { className: "vazio" },
          el("h2", { textContent: t("emptyCatalogTitle") }),
          el("p", { className: "aviso", textContent: t("emptyCatalogDesc") }),
          el("button", {
            type: "button",
            className: "principal",
            textContent: `🔌 ${t("navPlugins")}`,
            onclick: () => {
              ui.tab = "plugins";
              render();
            }
          })
        )
      );
      return;
    }
    container.replaceChildren(el("div", { className: "grade" }, ...items.map(buildTitleCard)));
  }

  function renderMyList(container) {
    const subTabs = [
      { id: "wishlist", label: `✦ ${t("statusWishlist")}` },
      { id: "watching", label: `▶ ${t("statusWatching")}` },
      { id: "completed", label: `✓ ${t("statusCompleted")}` },
      { id: "favorites", label: `♥ ${t("statusFavorites")}` }
    ];

    const subBar = el(
      "div",
      { className: "linha", style: "margin-bottom: 14px" },
      ...subTabs.map((s) =>
        el("button", {
          type: "button",
          textContent: s.label,
          "aria-pressed": String(ui.listSubTab === s.id),
          onclick: () => {
            ui.listSubTab = s.id;
            render();
          }
        })
      )
    );

    const all = Object.values(store.getAllTitles());
    const matching = all.filter((item) => {
      const entry = store.getListEntry(item.id);
      if (ui.listSubTab === "favorites") return Boolean(entry.favorite);
      return entry.status === ui.listSubTab;
    });
    const sorted = filterAndSortTitles(matching);

    const body = sorted.length
      ? el("div", { className: "grade" }, ...sorted.map(buildTitleCard))
      : el(
          "div",
          { className: "vazio" },
          el("h2", { textContent: t("emptyListTitle") }),
          el("p", { className: "aviso", textContent: t("emptyListDesc") })
        );

    container.replaceChildren(subBar, body);
  }

  function renderRecommendations(container) {
    const allTitles = store.getAllTitles();
    const recs = Object.entries(store.state.reviews)
      .filter(([id, rev]) => rev && rev.recommend && allTitles[id])
      .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));

    if (!recs.length) {
      container.replaceChildren(
        el(
          "div",
          { className: "vazio" },
          el("h2", { textContent: t("emptyRecsTitle") }),
          el("p", { className: "aviso", textContent: t("emptyRecsDesc") }),
          el("button", {
            type: "button",
            className: "principal",
            textContent: t("navDiscover"),
            onclick: () => {
              ui.tab = "discover";
              render();
            }
          })
        )
      );
      return;
    }

    container.replaceChildren(
      el(
        "div",
        { className: "rec-grid" },
        ...recs.map(([id, rev]) => {
          const item = allTitles[id];
          const titleText = pickLang(item.title);
          return el(
            "article",
            { className: "indic" },
            buildCoverNode(item, "indic-cover"),
            el(
              "div",
              { className: "indic-body" },
              el("span", { className: "indic-who", textContent: t("recommendedBy", { name: t("youLabel") }) }),
              el("h3", { textContent: titleText }),
              el("div", { textContent: "★".repeat(rev.stars || 0) + "☆".repeat(Math.max(0, 5 - (rev.stars || 0))) }),
              rev.tags?.length > 0 &&
                el("div", { className: "linha" }, ...rev.tags.map((tk) => el("span", { className: "tag-chip", textContent: t(tk) }))),
              rev.comment && el("p", { style: "margin: 4px 0", textContent: rev.comment }),
              el(
                "div",
                { className: "linha" },
                el("button", { type: "button", className: "suave", textContent: t("viewDetails"), onclick: () => openDetailModal(id) }),
                el("button", {
                  type: "button",
                  className: "suave",
                  textContent: t("copyRec"),
                  onclick: async () => {
                    const share = `🌸 My Drama — ${titleText} (${"★".repeat(rev.stars || 0)})\n${rev.comment || ""}`.trim();
                    try {
                      await navigator.clipboard.writeText(share);
                      showToast(t("copiedRec"));
                    } catch (e) {}
                  }
                })
              )
            )
          );
        })
      )
    );
  }

  async function runPluginSearch() {
    const q = ui.pluginQuery.trim();
    if (!q) return;
    ui.pluginLoading = true;
    ui.hasSearchedPlugins = true;
    ui.pluginResults = [];
    ui.pluginErrors = [];
    render();

    const { results, errors } = await plugins.searchAll(q, {
      category: ui.pluginCategory,
      lang: getLang(),
      pluginSettings: store.state.pluginSettings,
      server: store.state.server
    });

    ui.pluginLoading = false;
    ui.pluginResults = results;
    ui.pluginErrors = errors;
    render();
  }

  function renderPlugins(container) {
    const allPlugins = plugins.getAll();

    const pluginCards = el(
      "div",
      { className: "plugins-grid" },
      ...allPlugins.map((p) => {
        const isEnabled = store.state.pluginSettings.enabled[p.id] !== false;
        const cardChildren = [
          el(
            "div",
            { className: "plugin-card-head" },
            el("strong", { textContent: p.name }),
            el("span", { className: "plugin-badge", textContent: p.badge || p.id })
          ),
          el("p", { className: "aviso", textContent: pickLang(p.description) }),
          el(
            "div",
            { className: "linha", style: "justify-content: space-between; margin-top: auto" },
            el("span", { className: "aviso", textContent: p.categories.map(getCategoryLabel).join(" · ") }),
            el("button", {
              type: "button",
              "aria-pressed": String(isEnabled),
              textContent: isEnabled ? t("pluginEnabled") : t("pluginDisabled"),
              onclick: () => store.setPluginEnabled(p.id, !isEnabled)
            })
          )
        ];

        if (p.requiresKey) {
          const keyInput = el("input", {
            type: "password",
            placeholder: t("pluginKeyPlaceholder"),
            value: store.state.pluginSettings.apiKeys[p.id] || ""
          });
          cardChildren.push(
            el(
              "div",
              { className: "linha" },
              keyInput,
              el("button", {
                type: "button",
                className: "suave",
                textContent: t("saveKeyBtn"),
                onclick: () => {
                  store.setPluginApiKey(p.id, keyInput.value);
                  showToast(t("keySaved"));
                }
              })
            )
          );
        }

        return el("div", { className: "plugin-card" }, ...cardChildren);
      })
    );

    const queryInput = el("input", {
      className: "busca",
      type: "search",
      placeholder: t("pluginSearchPlaceholder"),
      value: ui.pluginQuery,
      oninput: (e) => {
        ui.pluginQuery = e.target.value;
      },
      onkeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runPluginSearch();
        }
      }
    });

    const catSelect = el(
      "select",
      {
        className: "sort-select",
        onchange: (e) => {
          ui.pluginCategory = e.target.value;
        }
      },
      ...CATEGORIES.map((c) => el("option", { value: c.id, textContent: t(c.key) }))
    );
    catSelect.value = ui.pluginCategory;

    const searchBox = el(
      "div",
      { className: "plugin-search-box" },
      el("h2", { textContent: t("pluginsHeading") }),
      el("p", { className: "aviso", textContent: t("pluginsIntro") }),
      el(
        "div",
        { className: "linha" },
        queryInput,
        catSelect,
        el("button", {
          type: "button",
          className: "principal",
          textContent: `🔍 ${t("pluginSearchBtn")}`,
          disabled: ui.pluginLoading,
          onclick: runPluginSearch
        })
      ),
      pluginCards
    );

    let resultsNode;
    if (ui.pluginLoading) {
      resultsNode = el("div", { className: "vazio" }, el("p", { textContent: t("searchingPlugins") }));
    } else if (!ui.hasSearchedPlugins) {
      resultsNode = el("div", { className: "vazio" }, el("p", { className: "aviso", textContent: t("noPluginResults") }));
    } else if (!ui.pluginResults.length) {
      resultsNode = el("div", { className: "vazio" }, el("p", { className: "aviso", textContent: t("pluginNoMatches") }));
    } else {
      resultsNode = el(
        "div",
        { className: "plugin-results" },
        ...ui.pluginResults.map((item) => {
          const already = store.isTitleImported(item.externalKey) || store.isTitleImported(item.mangadexId);
          return el(
            "article",
            { className: "plugin-result-card" },
            buildCoverNode(item, "plugin-result-cover"),
            el(
              "div",
              { className: "plugin-result-info" },
              el(
                "div",
                { className: "linha", style: "justify-content: space-between" },
                el("span", { className: "plugin-badge", textContent: item.sourceLabel }),
                el("span", { className: "aviso", textContent: `${getCategoryLabel(item.category)}${item.year ? " · " + item.year : ""}` })
              ),
              el("h3", { textContent: pickLang(item.title) }),
              item.synopsis && el("p", { className: "plugin-synopsis", textContent: pickLang(item.synopsis) }),
              el(
                "div",
                { className: "linha", style: "margin-top: auto" },
                el("button", {
                  type: "button",
                  className: already ? "suave" : "principal",
                  disabled: already,
                  textContent: already ? t("importedBtn") : t("importBtn"),
                  onclick: () => {
                    const saved = store.saveTitle(item);
                    showToast(`${pickLang(saved.title)} ✓`);
                  }
                }),
                (item.mangadexId || isReadableCategory(item.category)) &&
                  el("button", {
                    type: "button",
                    className: "suave",
                    textContent: `📖 ${t("readDirectBtn")}`,
                    onclick: () => reader.openReader(item, showToast)
                  })
              )
            )
          );
        })
      );
    }

    container.replaceChildren(searchBox, resultsNode);
  }

  function openDetailModal(id) {
    const item = store.getTitle(id);
    if (!item) return;

    const dialog = document.getElementById("detail-dialog");
    const entry = store.getListEntry(id);
    const rev = { stars: 0, comment: "", recommend: false, tags: [], ...(store.getReview(id) || {}) };

    let draftStars = rev.stars;
    const draftTags = new Set(rev.tags || []);
    let confirmRemove = false;

    const starsBox = el("div", { className: "estrelas", role: "group", "aria-label": t("myRating") });
    const paintStars = () => {
      [...starsBox.children].forEach((b, i) => {
        b.classList.toggle("on", i < draftStars);
        b.setAttribute("aria-pressed", String(i + 1 === draftStars));
      });
    };
    for (let i = 1; i <= 5; i++) {
      starsBox.append(
        el("button", {
          type: "button",
          textContent: "★",
          "aria-label": `${i}/5`,
          onclick: () => {
            draftStars = i;
            paintStars();
          }
        })
      );
    }
    paintStars();

    const tagsBox = el("div", { className: "linha" });
    const paintTags = () => {
      tagsBox.replaceChildren(
        ...REACTION_TAGS.map((tk) =>
          el("button", {
            type: "button",
            textContent: t(tk),
            "aria-pressed": String(draftTags.has(tk)),
            onclick: () => {
              if (draftTags.has(tk)) draftTags.delete(tk);
              else draftTags.add(tk);
              paintTags();
            }
          })
        )
      );
    };
    paintTags();

    const commentArea = el("textarea", {
      rows: 3,
      maxLength: 600,
      placeholder: t("reviewPlaceholder"),
      value: rev.comment || ""
    });
    const recCheckbox = el("input", { type: "checkbox", checked: Boolean(rev.recommend) });
    const feedback = el("p", { className: "aviso", role: "status" });

    const listControls = el("div", { className: "linha" });
    const paintListControls = () => {
      const cur = store.getListEntry(id);
      const statuses = [
        { id: "wishlist", label: `✦ ${t("statusWishlist")}` },
        { id: "watching", label: `▶ ${t("statusWatching")}` },
        { id: "completed", label: `✓ ${t("statusCompleted")}` }
      ];

      const progressWidget = el(
        "div",
        { className: "progress-box" },
        el("span", { className: "aviso", textContent: t("progressLabel") }),
        el("button", {
          type: "button",
          textContent: "−",
          onclick: () => {
            const next = Math.max(0, (cur.progress || 0) - 1);
            store.updateListEntry(id, { progress: next });
            paintListControls();
          }
        }),
        el("strong", { textContent: `${cur.progress || 0}${item.totalUnits ? " / " + item.totalUnits : ""}` }),
        el("button", {
          type: "button",
          textContent: "+",
          onclick: () => {
            const next = (cur.progress || 0) + 1;
            const autoStatus = item.totalUnits && next >= item.totalUnits ? "completed" : cur.status || "watching";
            store.updateListEntry(id, { progress: next, status: autoStatus });
            paintListControls();
          }
        })
      );

      listControls.replaceChildren(
        ...statuses.map((s) =>
          el("button", {
            type: "button",
            textContent: s.label,
            "aria-pressed": String(cur.status === s.id),
            onclick: () => {
              const nextStatus = cur.status === s.id ? "" : s.id;
              const patch = { status: nextStatus };
              if (nextStatus === "completed" && item.totalUnits) patch.progress = item.totalUnits;
              store.updateListEntry(id, patch);
              paintListControls();
            }
          })
        ),
        el("button", {
          type: "button",
          textContent: cur.favorite ? `♥ ${t("favoritedBtn")}` : `♡ ${t("favoriteBtn")}`,
          "aria-pressed": String(Boolean(cur.favorite)),
          onclick: () => {
            store.updateListEntry(id, { favorite: !cur.favorite });
            paintListControls();
          }
        }),
        progressWidget
      );
    };
    paintListControls();

    const genres = pickLangList(item.genres);
    const links = (item.links || []).filter((l) => plugins.safeUrl(l.url));
    const hasMdl = links.some((l) => l.label.toLowerCase().includes("mydramalist"));
    if (item.category === "dorama" && !hasMdl) {
      const q = encodeURIComponent(pickLang(item.title, "en") || pickLang(item.title, "pt"));
      links.push({ label: "MyDramaList", url: `https://mydramalist.com/search?q=${q}` });
    }
    const canRead = Boolean(item.mangadexId) || isReadableCategory(item.category);

    const content = el(
      "div",
      { className: "dialog-scroll" },
      el(
        "div",
        { className: "detail-header" },
        buildCoverNode(item, "detail-poster"),
        el(
          "div",
          { style: "display:flex;flex-direction:column;gap:10px;min-width:0" },
          el("h2", { textContent: pickLang(item.title) }),
          item.originalTitle && el("div", { className: "aviso", textContent: item.originalTitle }),
          el(
            "div",
            { className: "detail-meta-list" },
            el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("format") }), getCategoryLabel(item.category)),
            pickLang(item.country) &&
              el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("country") }), pickLang(item.country)),
            item.year && el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("year") }), String(item.year)),
            formatUnits(item) && el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("length") }), formatUnits(item)),
            item.communityScore &&
              el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("communityScore") }), `★ ${item.communityScore}`),
            item.creator && el("div", { className: "detail-meta-item" }, el("strong", { textContent: t("creator") }), item.creator)
          ),
          genres.length > 0 && el("div", { className: "linha" }, ...genres.map((g) => el("span", { className: "tag-chip", textContent: g }))),
          el(
            "div",
            { className: "linha" },
            canRead &&
              el("button", {
                type: "button",
                className: "principal",
                textContent: `📖 ${store.state.server.readerProxy ? t("openInReader") : t("readNow")}`,
                onclick: () => {
                  dialog.close();
                  reader.openReader(item, showToast);
                }
              }),
            ...links.map((l) =>
              el("a", {
                className: "link-pill",
                href: plugins.safeUrl(l.url),
                target: "_blank",
                rel: "noopener noreferrer",
                textContent: `${l.label} ↗`
              })
            )
          )
        )
      ),
      pickLang(item.synopsis) &&
        el("div", { className: "section-box" }, el("h3", { textContent: t("synopsis") }), el("p", { style: "margin:0", textContent: pickLang(item.synopsis) })),
      el("div", { className: "section-box" }, el("h3", { textContent: t("yourListStatus") }), listControls),
      el(
        "div",
        { className: "section-box" },
        el("h3", { textContent: t("yourReview") }),
        starsBox,
        el("div", { className: "aviso", textContent: t("tagsLabel") }),
        tagsBox,
        commentArea,
        el("label", { className: "check" }, recCheckbox, t("recommendToggle")),
        el(
          "div",
          { className: "linha", style: "justify-content: space-between" },
          el(
            "div",
            { className: "linha" },
            el("button", {
              type: "button",
              className: "principal",
              textContent: t("saveReview"),
              onclick: () => {
                if (!draftStars) {
                  feedback.textContent = t("pickStarsFirst");
                  return;
                }
                store.saveReview(id, {
                  stars: draftStars,
                  comment: commentArea.value,
                  recommend: recCheckbox.checked,
                  tags: Array.from(draftTags)
                });
                feedback.textContent = t("reviewSaved");
                showToast(t("reviewSaved"));
              }
            }),
            el("button", { type: "button", textContent: t("close"), onclick: () => dialog.close() })
          ),
          el("button", {
            type: "button",
            className: "perigo",
            textContent: t("removeTitle"),
            onclick: (e) => {
              if (!confirmRemove) {
                confirmRemove = true;
                e.target.textContent = t("confirmRemove");
                return;
              }
              store.removeTitle(id);
              dialog.close();
            }
          })
        ),
        feedback
      )
    );

    dialog.replaceChildren(content);
    dialog.showModal();
  }

  function openAddTitleModal() {
    const dialog = document.getElementById("detail-dialog");
    const fNamePt = el("input", { required: true, maxLength: 120 });
    const fNameEn = el("input", { maxLength: 120 });
    const fOrig = el("input", { maxLength: 120 });
    const fCat = el(
      "select",
      {},
      ...CATEGORIES.filter((c) => c.id).map((c) => el("option", { value: c.id, textContent: t(c.key) }))
    );
    const fCountry = el("input", { placeholder: "Coreia do Sul / Japão / China…", maxLength: 60 });
    const fYear = el("input", { type: "number", min: 1950, max: 2035 });
    const fUnits = el("input", { type: "number", min: 1, max: 9999 });
    const fCreator = el("input", { maxLength: 160 });
    const fGenres = el("input", { placeholder: "Romance, Fantasia, Ação", maxLength: 160 });
    const fCover = el("input", { type: "url", placeholder: "https://..." });
    const fLink = el("input", { type: "url", placeholder: "https://..." });
    const fSynPt = el("textarea", { rows: 3, maxLength: 600 });
    const fSynEn = el("textarea", { rows: 3, maxLength: 600 });
    const errText = el("p", { className: "aviso", role: "status" });

    const form = el(
      "form",
      {
        className: "dialog-scroll",
        onsubmit: (e) => {
          e.preventDefault();
          const pt = fNamePt.value.trim();
          const en = fNameEn.value.trim() || pt;
          if (!pt) return;
          const dup = Object.values(store.getAllTitles()).some(
            (x) => pickLang(x.title, "pt").toLowerCase() === pt.toLowerCase()
          );
          if (dup) {
            errText.textContent = t("duplicateTitle");
            return;
          }
          const genresArr = fGenres.value
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean);
          const linkUrl = plugins.safeUrl(fLink.value.trim());

          store.saveTitle({
            title: { pt, en },
            originalTitle: fOrig.value.trim(),
            category: fCat.value,
            country: { pt: fCountry.value.trim(), en: fCountry.value.trim() },
            year: fYear.value ? Number(fYear.value) : null,
            status: "completed",
            totalUnits: fUnits.value ? Number(fUnits.value) : null,
            genres: { pt: genresArr, en: genresArr },
            creator: fCreator.value.trim(),
            synopsis: { pt: fSynPt.value.trim(), en: fSynEn.value.trim() || fSynPt.value.trim() },
            coverUrl: plugins.safeUrl(fCover.value.trim()),
            links: linkUrl ? [{ label: "Link", url: linkUrl }] : [],
            source: "manual"
          });
          dialog.close();
          showToast(`${pt} ✓`);
        }
      },
      el("h2", { textContent: t("addTitleHeading") }),
      el(
        "div",
        { className: "form-grid" },
        el("label", { className: "field" }, t("fieldNamePt"), fNamePt),
        el("label", { className: "field" }, t("fieldNameEn"), fNameEn),
        el("label", { className: "field" }, t("fieldOriginal"), fOrig),
        el("label", { className: "field" }, t("fieldCategory"), fCat),
        el("label", { className: "field" }, t("fieldCountry"), fCountry),
        el("label", { className: "field" }, t("fieldYear"), fYear),
        el("label", { className: "field" }, t("fieldTotalUnits"), fUnits),
        el("label", { className: "field" }, t("fieldCreator"), fCreator),
        el("label", { className: "field" }, t("fieldGenres"), fGenres),
        el("label", { className: "field" }, t("fieldCoverUrl"), fCover),
        el("label", { className: "field" }, t("fieldReadUrl"), fLink)
      ),
      el("label", { className: "field" }, t("fieldSynopsisPt"), fSynPt),
      el("label", { className: "field" }, t("fieldSynopsisEn"), fSynEn),
      errText,
      el(
        "div",
        { className: "linha" },
        el("button", { type: "submit", className: "principal", textContent: t("btnSave") }),
        el("button", { type: "button", textContent: t("btnCancel"), onclick: () => dialog.close() })
      )
    );

    dialog.replaceChildren(form);
    dialog.showModal();
  }

  function render() {
    renderHeader();
    renderNavAndFilters();
    const main = document.getElementById("main-content");
    if (ui.tab === "discover") renderDiscover(main);
    else if (ui.tab === "mylist") renderMyList(main);
    else if (ui.tab === "recommendations") renderRecommendations(main);
    else renderPlugins(main);
  }

  function bindGlobalEvents() {
    document.getElementById("btn-lang").onclick = () => {
      setLang(getLang() === "pt" ? "en" : "pt");
      render();
    };
    document.getElementById("btn-theme").onclick = () => {
      store.setTheme(store.getTheme() === "dark" ? "light" : "dark");
      render();
    };
    document.getElementById("btn-add").onclick = openAddTitleModal;
    document.getElementById("btn-surprise").onclick = () => {
      const pool = filterAndSortTitles(Object.values(store.getAllTitles()));
      if (!pool.length) {
        showToast(t("surpriseEmpty"));
        return;
      }
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      openDetailModal(chosen.id);
    };
    document.getElementById("search-input").oninput = (e) => {
      ui.search = e.target.value;
      render();
    };
    document.getElementById("country-select").onchange = (e) => {
      ui.country = e.target.value;
      render();
    };
    document.getElementById("sort-select").onchange = (e) => {
      ui.sort = e.target.value;
      render();
    };
    document.getElementById("backup-file-input").onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        store.importBackupJson(await file.text());
        showToast(t("backupImported"));
      } catch (err) {
        showToast(t("backupInvalid"));
      }
      e.target.value = "";
    };
  }

  store.subscribe(render);
  bindGlobalEvents();
  store.init();
})();
