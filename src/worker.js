/**
 * My Drama — Cloudflare Worker (Static Assets + Streaming MangaDex Reader Proxy)
 * Serves the bilingual My Drama web app via env.ASSETS and exposes SSRF-safe
 * /api/health and /api/mangadex/* endpoints for built-in chapter reading on the edge.
 */

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const USER_AGENT = "MyDramaTracker/2.1 (+https://github.com/mabianchini/my-drama)";

function isAllowedImageUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = (parsed.hostname || "").toLowerCase();
    if (host === "uploads.mangadex.org") return true;
    if (host.endsWith(".mangadex.network") && host.length > ".mangadex.network".length) return true;
    return false;
  } catch {
    return false;
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

async function proxyStream(upstreamUrl, cacheControl = "no-store") {
  const upstream = await fetch(upstreamUrl, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json, image/*;q=0.9, */*;q=0.8"
    }
  });
  const headers = new Headers();
  const contentType = upstream.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("Cache-Control", cacheControl);
  return new Response(upstream.body, {
    status: upstream.status,
    headers
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "GET" && path === "/api/health") {
      return jsonResponse({
        ok: true,
        readerProxy: true,
        storageApi: false,
        runtime: "cloudflare-workers",
        version: "2.1.0"
      });
    }

    if (request.method === "GET" && path === "/api/mangadex/search") {
      const title = (url.searchParams.get("title") || "").trim();
      const rawLimit = Number.parseInt(url.searchParams.get("limit") || "12", 10);
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 24) : 12;
      const params = new URLSearchParams();
      params.append("title", title);
      params.append("limit", String(limit));
      params.append("includes[]", "cover_art");
      params.append("includes[]", "author");
      params.append("includes[]", "artist");
      params.append("contentRating[]", "safe");
      params.append("contentRating[]", "suggestive");
      params.append("order[relevance]", "desc");
      return proxyStream(`https://api.mangadex.org/manga?${params.toString()}`);
    }

    if (request.method === "GET" && path.startsWith("/api/mangadex/feed/")) {
      const mangaId = path.slice("/api/mangadex/feed/".length).replace(/^\/+|\/+$/g, "");
      if (!UUID_RE.test(mangaId)) {
        return jsonResponse({ error: "Invalid manga ID" }, 400);
      }
      const lang = (url.searchParams.get("lang") || "all").toLowerCase();
      const params = new URLSearchParams();
      params.append("limit", "100");
      params.append("order[chapter]", "asc");
      params.append("includes[]", "scanlation_group");
      params.append("contentRating[]", "safe");
      params.append("contentRating[]", "suggestive");
      if (lang === "pt") {
        params.append("translatedLanguage[]", "pt-br");
      } else if (lang === "en") {
        params.append("translatedLanguage[]", "en");
      } else {
        params.append("translatedLanguage[]", "pt-br");
        params.append("translatedLanguage[]", "en");
      }
      return proxyStream(`https://api.mangadex.org/manga/${mangaId}/feed?${params.toString()}`);
    }

    if (request.method === "GET" && path.startsWith("/api/mangadex/at-home/")) {
      const chapterId = path.slice("/api/mangadex/at-home/".length).replace(/^\/+|\/+$/g, "");
      if (!UUID_RE.test(chapterId)) {
        return jsonResponse({ error: "Invalid chapter ID" }, 400);
      }
      return proxyStream(`https://api.mangadex.org/at-home/server/${chapterId}`);
    }

    if (request.method === "GET" && path === "/api/mangadex/image") {
      const targetUrl = url.searchParams.get("url") || "";
      if (!isAllowedImageUrl(targetUrl)) {
        return jsonResponse({ error: "Disallowed image host" }, 403);
      }
      return proxyStream(targetUrl, "public, max-age=3600");
    }

    if (path.startsWith("/api/")) {
      return jsonResponse({ error: "Not found" }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("My Drama Worker active (ASSETS binding not attached).", { status: 200 });
  }
};
