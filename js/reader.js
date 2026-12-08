/* My Drama — Built-in Manhwa / Manga / Manhua Chapter Reader (MangaDex Plugin) */
(function () {
  const { t, pickLang } = window.MyDramaI18n;
  const store = window.MyDramaStore;

  let readerDialog = null;
  let currentTitle = null;
  let currentMangaId = "";
  let chapters = [];
  let activeChapterIdx = -1;
  let pages = [];
  let pageIndex = 0;
  let readingMode = "webtoon"; // "webtoon" | "paged"
  let chapterLang = "all"; // "all" | "pt" | "en"

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) node[k] = v;
      else if (k === "className") node.className = v;
      else if (k === "textContent") node.textContent = v;
      else if (v != null && v !== false) node.setAttribute(k, String(v));
    }
    node.append(...children.filter((c) => c != null && c !== false));
    return node;
  }

  function ensureDialog() {
    if (!readerDialog) {
      readerDialog = document.getElementById("reader-dialog");
      document.addEventListener("keydown", (e) => {
        if (!readerDialog?.open || readingMode !== "paged" || !pages.length) return;
        if (e.key === "ArrowRight" && pageIndex < pages.length - 1) {
          pageIndex++;
          renderReader();
        } else if (e.key === "ArrowLeft" && pageIndex > 0) {
          pageIndex--;
          renderReader();
        }
      });
    }
    return readerDialog;
  }

  async function resolveMangaDexId(titleObj) {
    if (titleObj.mangadexId) return titleObj.mangadexId;
    const mdPlugin = window.MyDramaPlugins.get("mangadex");
    if (!mdPlugin) return "";
    const query = pickLang(titleObj.title, "en") || pickLang(titleObj.title, "pt");
    if (!query) return "";
    try {
      const results = await mdPlugin.search(query, { server: store.state.server });
      if (results.length && results[0].mangadexId) {
        return results[0].mangadexId;
      }
    } catch (e) {}
    return "";
  }

  async function openReader(titleObj, onToast) {
    const dialog = ensureDialog();
    currentTitle = titleObj;
    chapters = [];
    activeChapterIdx = -1;
    pages = [];
    pageIndex = 0;

    renderLoading(t("readerLoadingChapters"));
    dialog.showModal();

    currentMangaId = await resolveMangaDexId(titleObj);
    if (!currentMangaId) {
      renderEmpty(t("readerNoChapters"));
      return;
    }

    await loadChapters(onToast);
  }

  async function loadChapters(onToast) {
    renderLoading(t("readerLoadingChapters"));
    const mdPlugin = window.MyDramaPlugins.get("mangadex");
    try {
      chapters = await mdPlugin.getChapters(currentMangaId, {
        lang: chapterLang,
        server: store.state.server
      });
      activeChapterIdx = -1;
      pages = [];
      renderReader(onToast);
    } catch (err) {
      renderEmpty(`${t("readerNoChapters")} (${err.message})`);
    }
  }

  async function openChapter(index, onToast) {
    const ch = chapters[index];
    if (!ch) return;

    if (!store.state.server.readerProxy || ch.isExternalOnly) {
      window.open(ch.externalUrl, "_blank", "noopener,noreferrer");
      return;
    }

    activeChapterIdx = index;
    pageIndex = 0;
    pages = [];
    renderLoading(t("readerLoadingPages"));

    const mdPlugin = window.MyDramaPlugins.get("mangadex");
    try {
      const res = await mdPlugin.getChapterPages(ch.id, { server: store.state.server });
      pages = res.pages || [];
      if (!pages.length) {
        window.open(ch.externalUrl, "_blank", "noopener,noreferrer");
        activeChapterIdx = -1;
        renderReader(onToast);
        return;
      }

      // Auto-track reading progress if title is on shelf
      const chNum = Math.floor(Number(ch.chapter));
      if (currentTitle?.id && store.getTitle(currentTitle.id) && Number.isFinite(chNum) && chNum > 0) {
        const entry = store.getListEntry(currentTitle.id);
        if (chNum > (entry.progress || 0)) {
          store.updateListEntry(currentTitle.id, {
            status: entry.status || "watching",
            progress: chNum
          });
          if (onToast) onToast(t("readerProgressUpdated", { n: chNum }));
        }
      }

      renderReader(onToast);
    } catch (err) {
      renderEmpty(`Error: ${err.message}`);
    }
  }

  function renderLoading(message) {
    const dialog = ensureDialog();
    const titleName = currentTitle ? pickLang(currentTitle.title) : t("readerTitle");
    dialog.replaceChildren(
      el(
        "div",
        { className: "reader-shell" },
        el(
          "div",
          { className: "reader-toolbar" },
          el("strong", { textContent: `${t("readerTitle")} · ${titleName}` }),
          el("button", { type: "button", textContent: t("close"), onclick: () => dialog.close() })
        ),
        el("div", { className: "reader-body" }, el("p", { className: "aviso", textContent: message }))
      )
    );
  }

  function renderEmpty(message) {
    const dialog = ensureDialog();
    const titleName = currentTitle ? pickLang(currentTitle.title) : t("readerTitle");
    dialog.replaceChildren(
      el(
        "div",
        { className: "reader-shell" },
        el(
          "div",
          { className: "reader-toolbar" },
          el("strong", { textContent: `${t("readerTitle")} · ${titleName}` }),
          el("button", { type: "button", textContent: t("close"), onclick: () => dialog.close() })
        ),
        el(
          "div",
          { className: "reader-body" },
          el(
            "div",
            { className: "vazio" },
            el("p", { textContent: message }),
            currentMangaId &&
              el("a", {
                className: "link-pill",
                href: `https://mangadex.org/title/${currentMangaId}`,
                target: "_blank",
                rel: "noopener noreferrer",
                textContent: t("readerOpenExternal")
              })
          )
        )
      )
    );
  }

  function renderReader(onToast) {
    const dialog = ensureDialog();
    const titleName = currentTitle ? pickLang(currentTitle.title) : t("readerTitle");
    const isReading = activeChapterIdx >= 0 && pages.length > 0;
    const ch = isReading ? chapters[activeChapterIdx] : null;

    const langSelect = el(
      "select",
      {
        className: "sort-select",
        "aria-label": "Chapter language",
        onchange: (e) => {
          chapterLang = e.target.value;
          loadChapters(onToast);
        }
      },
      el("option", { value: "all", textContent: t("readerLangAll"), ...(chapterLang === "all" ? { selected: "selected" } : {}) }),
      el("option", { value: "pt", textContent: t("readerLangPt"), ...(chapterLang === "pt" ? { selected: "selected" } : {}) }),
      el("option", { value: "en", textContent: t("readerLangEn"), ...(chapterLang === "en" ? { selected: "selected" } : {}) })
    );

    const toolbarControls = el(
      "div",
      { className: "linha" },
      !isReading && langSelect,
      isReading &&
        el("button", {
          type: "button",
          textContent: readingMode === "webtoon" ? t("readerModePaged") : t("readerModeWebtoon"),
          onclick: () => {
            readingMode = readingMode === "webtoon" ? "paged" : "webtoon";
            renderReader(onToast);
          }
        }),
      isReading &&
        el("button", {
          type: "button",
          textContent: "☰",
          title: "Chapters",
          onclick: () => {
            activeChapterIdx = -1;
            pages = [];
            renderReader(onToast);
          }
        }),
      currentMangaId &&
        el("a", {
          className: "link-pill",
          href: ch ? ch.externalUrl : `https://mangadex.org/title/${currentMangaId}`,
          target: "_blank",
          rel: "noopener noreferrer",
          textContent: t("readerOpenExternal")
        }),
      el("button", { type: "button", textContent: t("close"), onclick: () => dialog.close() })
    );

    const bodyChildren = [];

    if (!store.state.server.readerProxy) {
      bodyChildren.push(el("div", { className: "reader-notice", textContent: t("readerStaticNotice") }));
    }

    if (isReading) {
      const navRow = el(
        "div",
        { className: "linha", style: "justify-content: space-between" },
        el("button", {
          type: "button",
          textContent: t("readerPrevChapter"),
          disabled: activeChapterIdx <= 0,
          onclick: () => openChapter(activeChapterIdx - 1, onToast)
        }),
        el("strong", {
          textContent: `${t("readerChapterPrefix")} ${ch.chapter}${ch.title ? " — " + ch.title : ""} (${ch.language.toUpperCase()})`
        }),
        el("button", {
          type: "button",
          textContent: t("readerNextChapter"),
          disabled: activeChapterIdx >= chapters.length - 1,
          onclick: () => openChapter(activeChapterIdx + 1, onToast)
        })
      );

      bodyChildren.push(navRow);

      if (readingMode === "webtoon") {
        bodyChildren.push(
          el(
            "div",
            { className: "reader-pages" },
            ...pages.map((src, i) =>
              el("img", {
                src,
                alt: `Page ${i + 1}`,
                loading: i < 3 ? "eager" : "lazy"
              })
            )
          )
        );
      } else {
        bodyChildren.push(
          el(
            "div",
            { className: "reader-pages paged" },
            el("img", { src: pages[pageIndex], alt: `Page ${pageIndex + 1}` }),
            el(
              "div",
              { className: "linha" },
              el("button", {
                type: "button",
                textContent: "←",
                disabled: pageIndex <= 0,
                onclick: () => {
                  pageIndex--;
                  renderReader(onToast);
                }
              }),
              el("strong", { textContent: `${pageIndex + 1} / ${pages.length}` }),
              el("button", {
                type: "button",
                textContent: "→",
                disabled: pageIndex >= pages.length - 1,
                onclick: () => {
                  pageIndex++;
                  renderReader(onToast);
                }
              })
            )
          )
        );
      }

      bodyChildren.push(navRow.cloneNode(true));
      // Rebind cloned bottom nav buttons cleanly
      const bottomNav = bodyChildren[bodyChildren.length - 1];
      bottomNav.children[0].onclick = () => openChapter(activeChapterIdx - 1, onToast);
      bottomNav.children[2].onclick = () => openChapter(activeChapterIdx + 1, onToast);
    } else if (!chapters.length) {
      const officialLinks = (currentTitle?.links || [])
        .filter((l) => window.MyDramaPlugins.safeUrl(l.url))
        .map((l) =>
          el("a", {
            className: "link-pill",
            href: window.MyDramaPlugins.safeUrl(l.url),
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: `${l.label} ↗`
          })
        );
      bodyChildren.push(
        el(
          "div",
          { className: "vazio" },
          el("p", { style: "margin:0", textContent: t("readerNoChapters") }),
          officialLinks.length > 0 && el("div", { className: "linha" }, ...officialLinks)
        )
      );
    } else {
      bodyChildren.push(
        el(
          "div",
          { className: "chapter-list" },
          ...chapters.map((item, idx) =>
            el(
              "button",
              {
                type: "button",
                className: "chapter-btn",
                onclick: () => openChapter(idx, onToast)
              },
              el("span", {
                textContent: `${t("readerChapterPrefix")} ${item.chapter}${item.title ? " · " + item.title.slice(0, 24) : ""}`
              }),
              el("span", {
                className: "tag-chip",
                textContent: `${item.language === "pt-br" ? "PT-BR" : "EN"}${item.isExternalOnly ? " ↗" : ""}`
              })
            )
          )
        )
      );
    }

    dialog.replaceChildren(
      el(
        "div",
        { className: "reader-shell" },
        el("div", { className: "reader-toolbar" }, el("strong", { textContent: `${t("readerTitle")} · ${titleName}` }), toolbarControls),
        el("div", { className: "reader-body" }, ...bodyChildren)
      )
    );
  }

  window.MyDramaReader = { openReader };
})();
