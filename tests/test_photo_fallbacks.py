"""Validate the photo fallback inventory without adding image dependencies."""

import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


def read_data(name):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))


class PhotoFallbacksTest(unittest.TestCase):
    def test_paths_sources_and_purpose(self):
        registry = read_data("photo-fallbacks.json")
        media = read_data("product-media.json")
        editorial = {row["id"]: row for row in read_data("editorial-photos.json")["photos"]}
        news = {row["id"]: row for row in read_data("news.json")}
        self.assertEqual(registry["schema"], 1)
        seen = set()
        scenarios = set()

        for row in registry["photos"]:
            with self.subTest(photo=row["id"]):
                self.assertNotIn(row["id"], seen)
                seen.add(row["id"])
                image = (ROOT / row["path"]).resolve()
                self.assertTrue(image.is_relative_to(ROOT) and image.is_file())
                self.assertIn(image.suffix.lower(), {".jpg", ".jpeg", ".png", ".webp"})
                self.assertGreater(min(row["width"], row["height"]), 0)
                self.assertIn(row["crop"], {"safe-contain", "keep-subject"})
                scenarios.update(row["scenarios"])
                ref = row["source"]
                if row["scope"] == "licensed-context":
                    self.assertEqual(row["kind"], "photo")
                    match = [candidate for candidate in media[ref["mediaKey"]]
                             if candidate["image_url"].removeprefix("./") == row["path"] and candidate["verified"]]
                    self.assertEqual(len(match), 1)
                    for field in ("source", "source_url", "license", "license_url", "alt", "alt_en"):
                        self.assertTrue(match[0].get(field), field)
                else:
                    self.assertTrue(row["alt"]["ru"] and row["alt"]["en"])
                    if "newsId" in ref:
                        self.assertEqual(news[ref["newsId"]]["image_url"].removeprefix("./"), row["path"])
                    elif "editorialId" in ref:
                        self.assertEqual(editorial[ref["editorialId"]]["path"], row["path"])
                    elif "page" in ref:
                        self.assertIn(row["path"], (ROOT / ref["page"]).read_text(encoding="utf-8"))
                    elif row["scope"] == "owner-supplied-reserve":
                        self.assertEqual(row["kind"], "photo")
                        self.assertTrue(row["path"].startswith("data/images/reserve/"))
                        self.assertTrue(ref["credit"])
                        self.assertLessEqual(max(row["width"], row["height"]), 1440)
                    else:
                        self.assertEqual(row["scope"], "illustration-only")
                        self.assertEqual(row["kind"], "illustration")
                        self.assertTrue(ref["credit"])

        self.assertEqual(scenarios, {"hero", "routes", "news", "workshops", "bikepacking", "tech", "tires"})
