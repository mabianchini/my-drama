#!/usr/bin/env python3
"""
My Drama — Local Web Server & MangaDex Reader Proxy (Zero external dependencies).
Servidor local + proxy seguro para leitura integrada de Manhwas/Mangás e persistência JSON.

Usage / Uso:
    python server.py [--port 8080] [--host 127.0.0.1]
"""

import argparse
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
DATA_FILE = ROOT_DIR / "data" / "user_library.json"
MAX_STORAGE_BYTES = 5 * 1024 * 1024  # 5 MB safety limit
UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
USER_AGENT = "MyDramaTracker/2.0 (https://github.com/my-drama-app)"

BLOCKED_PREFIXES = ("/.git", "/.agents", "/tests", "/server.py")


def is_allowed_image_url(raw_url: str) -> bool:
    """Strictly allowlist MangaDex CDN hosts to prevent SSRF."""
    try:
        parsed = urllib.parse.urlparse(raw_url)
    except ValueError:
        return False
    if parsed.scheme != "https":
        return False
    host = (parsed.hostname or "").lower()
    if host == "uploads.mangadex.org":
        return True
    if host.endswith(".mangadex.network") and len(host) > len(".mangadex.network"):
        return True
    return False


def fetch_upstream(url: str, timeout: int = 15) -> tuple[int, bytes, str]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, image/*;q=0.9, */*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            ctype = resp.headers.get("Content-Type", "application/octet-stream")
            return resp.status, resp.read(), ctype
    except urllib.error.HTTPError as err:
        return err.code, err.read(), err.headers.get("Content-Type", "application/json")
    except urllib.error.URLError as err:
        payload = json.dumps({"error": f"Upstream unreachable: {err.reason}"}).encode("utf-8")
        return HTTPStatus.BAD_GATEWAY, payload, "application/json"


class MyDramaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        # Clean concise server log
        print(f"[MyDrama] {self.address_string()} - {format % args}")

    def send_json(self, status: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_bytes(self, status: int, data: bytes, content_type: str, cache: str = "no-store"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            return self.send_json(
                HTTPStatus.OK,
                {"ok": True, "readerProxy": True, "storageApi": True, "version": "2.0.0"},
            )

        if path == "/api/storage":
            if not DATA_FILE.is_file():
                return self.send_json(HTTPStatus.OK, {})
            try:
                content = json.loads(DATA_FILE.read_text(encoding="utf-8"))
                return self.send_json(HTTPStatus.OK, content)
            except (OSError, json.JSONDecodeError):
                return self.send_json(HTTPStatus.OK, {})

        if path == "/api/mangadex/search":
            title = (qs.get("title", [""])[0] or "").strip()
            limit = min(max(int(qs.get("limit", ["12"])[0] or 12), 1), 24)
            params = [
                ("title", title),
                ("limit", str(limit)),
                ("includes[]", "cover_art"),
                ("includes[]", "author"),
                ("includes[]", "artist"),
                ("contentRating[]", "safe"),
                ("contentRating[]", "suggestive"),
                ("order[relevance]", "desc"),
            ]
            upstream_url = "https://api.mangadex.org/manga?" + urllib.parse.urlencode(params)
            status, data, ctype = fetch_upstream(upstream_url)
            return self.send_bytes(status, data, ctype)

        if path.startswith("/api/mangadex/feed/"):
            manga_id = path.removeprefix("/api/mangadex/feed/").strip("/")
            if not UUID_RE.match(manga_id):
                return self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid manga ID"})
            lang = (qs.get("lang", ["all"])[0] or "all").lower()
            params = [
                ("limit", "100"),
                ("order[chapter]", "asc"),
                ("includes[]", "scanlation_group"),
                ("contentRating[]", "safe"),
                ("contentRating[]", "suggestive"),
            ]
            if lang == "pt":
                params.append(("translatedLanguage[]", "pt-br"))
            elif lang == "en":
                params.append(("translatedLanguage[]", "en"))
            else:
                params.append(("translatedLanguage[]", "pt-br"))
                params.append(("translatedLanguage[]", "en"))
            upstream_url = f"https://api.mangadex.org/manga/{manga_id}/feed?" + urllib.parse.urlencode(params)
            status, data, ctype = fetch_upstream(upstream_url)
            return self.send_bytes(status, data, ctype)

        if path.startswith("/api/mangadex/at-home/"):
            chapter_id = path.removeprefix("/api/mangadex/at-home/").strip("/")
            if not UUID_RE.match(chapter_id):
                return self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid chapter ID"})
            upstream_url = f"https://api.mangadex.org/at-home/server/{chapter_id}"
            status, data, ctype = fetch_upstream(upstream_url)
            return self.send_bytes(status, data, ctype)

        if path == "/api/mangadex/image":
            target_url = qs.get("url", [""])[0]
            if not is_allowed_image_url(target_url):
                return self.send_json(HTTPStatus.FORBIDDEN, {"error": "Disallowed image host"})
            status, data, ctype = fetch_upstream(target_url, timeout=20)
            return self.send_bytes(status, data, ctype, cache="public, max-age=3600")

        # Block sensitive/internal paths from static file serving
        lowered = path.lower()
        for prefix in BLOCKED_PREFIXES:
            if lowered == prefix or lowered.startswith(prefix + "/"):
                return self.send_json(HTTPStatus.FORBIDDEN, {"error": "Forbidden path"})

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/storage":
            return self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})

        if length <= 0 or length > MAX_STORAGE_BYTES:
            return self.send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "Payload size out of bounds"})

        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError("Root must be a JSON object")
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as err:
            return self.send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid JSON: {err}"})

        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        DATA_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        return self.send_json(HTTPStatus.OK, {"ok": True})


def create_server(host: str = "127.0.0.1", port: int = 8080) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), MyDramaHandler)


def main():
    parser = argparse.ArgumentParser(description="My Drama local server & MangaDex reader proxy")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8080")))
    args = parser.parse_args()

    server = create_server(args.host, args.port)
    print(f"🌸 My Drama rodando em http://{args.host}:{args.port} (Ctrl+C para sair)")
    print(f"🌸 My Drama running at http://{args.host}:{args.port} (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nEncerrando servidor My Drama...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
