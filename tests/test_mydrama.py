import json
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import server

ROOT = Path(__file__).resolve().parents[1]


class TestCatalogAndI18n(unittest.TestCase):
    def test_catalog_bilingual_integrity(self):
        catalog_path = ROOT / "data" / "catalog.json"
        self.assertTrue(catalog_path.is_file())
        items = json.loads(catalog_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(items), 30)

        valid_cats = {"dorama", "anime", "manhwa", "manga", "manhua"}
        seen_ids = set()

        for item in items:
            self.assertNotIn(item["id"], seen_ids, f"Duplicate id: {item['id']}")
            seen_ids.add(item["id"])
            self.assertIn(item["category"], valid_cats)
            self.assertTrue(item["title"]["pt"].strip())
            self.assertTrue(item["title"]["en"].strip())
            self.assertTrue(item["country"]["pt"].strip())
            self.assertTrue(item["country"]["en"].strip())
            self.assertTrue(item["synopsis"]["pt"].strip())
            self.assertTrue(item["synopsis"]["en"].strip())
            self.assertTrue(item["coverUrl"].startswith("https://"))
            if item["category"] in {"manhwa", "manga", "manhua"}:
                self.assertRegex(item.get("mangadexId", ""), server.UUID_RE)

    def test_i18n_key_parity_pt_en(self):
        text = (ROOT / "js" / "i18n.js").read_text(encoding="utf-8")
        pt_block = text.split("pt: {")[1].split("    },\n    en: {")[0]
        en_block = text.split("en: {")[1].split("    }\n  };")[0]
        pt_keys = set(re.findall(r"^\s+([a-zA-Z0-9_]+):", pt_block, re.M))
        en_keys = set(re.findall(r"^\s+([a-zA-Z0-9_]+):", en_block, re.M))
        self.assertGreater(len(pt_keys), 80)
        self.assertEqual(pt_keys, en_keys, f"Mismatched i18n keys: {pt_keys ^ en_keys}")

    def test_index_assets_exist(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        scripts = re.findall(r'<script src="([^"]+)"', html)
        styles = re.findall(r'<link rel="stylesheet" href="([^"]+)"', html)
        self.assertGreaterEqual(len(scripts), 10)
        for expected in ("js/plugins/kitsu.js", "js/plugins/mangaupdates.js"):
            self.assertIn(expected, scripts)
        for asset in scripts + styles:
            if asset.startswith("http"):
                continue
            self.assertTrue((ROOT / asset).is_file(), f"Missing asset referenced in index.html: {asset}")


class TestServerAndSecurity(unittest.TestCase):
    def test_image_allowlist_ssrf_protection(self):
        self.assertTrue(server.is_allowed_image_url("https://uploads.mangadex.org/covers/abc/def.jpg"))
        self.assertTrue(server.is_allowed_image_url("https://cmdxd98sb0x3yprd.mangadex.network/data/hash/1.jpg"))

        blocked = [
            "http://uploads.mangadex.org/covers/a.jpg",
            "https://127.0.0.1/secret",
            "https://169.254.169.254/latest/meta-data/",
            "https://uploads.mangadex.org.evil.com/x.jpg",
            "https://mangadex.network/x.jpg",
            "file:///etc/passwd",
            "",
        ]
        for bad in blocked:
            self.assertFalse(server.is_allowed_image_url(bad), f"Should block: {bad}")

    def test_live_http_endpoints(self):
        orig_data_file = server.DATA_FILE
        with tempfile.TemporaryDirectory() as tmp:
            server.DATA_FILE = Path(tmp) / "user_library.json"
            httpd = server.create_server("127.0.0.1", 0)
            port = httpd.server_address[1]
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                base = f"http://127.0.0.1:{port}"

                # Health check
                with urllib.request.urlopen(f"{base}/api/health") as r:
                    self.assertEqual(r.status, 200)
                    data = json.loads(r.read().decode("utf-8"))
                    self.assertTrue(data["ok"])
                    self.assertTrue(data["readerProxy"])

                # Index HTML
                with urllib.request.urlopen(f"{base}/index.html") as r:
                    self.assertEqual(r.status, 200)
                    self.assertIn("My Drama", r.read().decode("utf-8"))

                # Blocked paths
                for forbidden in ("/server.py", "/.git/HEAD", "/.agents/skills/ai-squad-sdd/SKILL.md"):
                    with self.assertRaises(urllib.error.HTTPError) as ctx:
                        urllib.request.urlopen(f"{base}{forbidden}")
                    self.assertEqual(ctx.exception.code, 403)

                # Invalid MangaDex UUID
                with self.assertRaises(urllib.error.HTTPError) as ctx:
                    urllib.request.urlopen(f"{base}/api/mangadex/feed/not-a-uuid")
                self.assertEqual(ctx.exception.code, 400)

                # Blocked SSRF image URL
                with self.assertRaises(urllib.error.HTTPError) as ctx:
                    urllib.request.urlopen(f"{base}/api/mangadex/image?url=http://127.0.0.1:{port}/api/health")
                self.assertEqual(ctx.exception.code, 403)

                # Storage POST + GET round-trip
                sample = {"version": 2, "reviews": {"kdrama-goblin": {"stars": 5, "recommend": True}}}
                req = urllib.request.Request(
                    f"{base}/api/storage",
                    data=json.dumps(sample).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req) as r:
                    self.assertEqual(r.status, 200)
                with urllib.request.urlopen(f"{base}/api/storage") as r:
                    loaded = json.loads(r.read().decode("utf-8"))
                    self.assertEqual(loaded, sample)
            finally:
                httpd.shutdown()
                httpd.server_close()
                server.DATA_FILE = orig_data_file


if __name__ == "__main__":
    unittest.main()
