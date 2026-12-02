import json
import tempfile
import unittest
from pathlib import Path

from backend import order_news
from scripts.publish_news import add_entry, make_entry


class NewsEditorTest(unittest.TestCase):
    def input(self, **updates):
        values = dict(title="Тестовая велогонка", summary="Короткая редакционная заметка.",
                      category="гонки", region="Кыргызстан", url="https://example.org/news",
                      source_name="Организатор", published="2026-12-02")
        values.update(updates)
        return make_entry(**values)

    def test_normalization_and_deterministic_id(self):
        item = self.input(title=" Тестовая\n велогонка ")
        self.assertEqual(item["title"], "Тестовая велогонка")
        self.assertEqual(item["id"], self.input(title="тестовая велогонка")["id"])
        self.assertTrue(item["verified"])

    def test_rejects_non_https_and_ambiguous_urls(self):
        for link in ("http://example.org", "javascript:alert(1)", "https://example.org@malicious.example",
                     "https://example.org\\@malicious.example", "https://local", "https://example.org:444",
                     "https://example.org:bad", "https://%65xample.org", "https://exa\tmple.org"):
            with self.subTest(link=link), self.assertRaises(ValueError):
                self.input(url=link)

    def test_rejects_out_of_schema(self):
        for overrides in ({"category": "прочее"}, {"region": "Европа"}, {"published": "20261202"},
                          {"published": "2026-02-30"}, {"title": "x" * 161}, {"summary": "\x00"},
                          {"source_name": "  "}):
            with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                self.input(**overrides)

    def test_add_preserves_fields_order_and_rejects_duplicates(self):
        old = self.input(title="Другая новость", region="международные")
        old["image_url"] = "./data/images/editorial/example.webp"
        old["id"] = "manual-news-1"
        another = self.input(title="Другой анонс", published="2026-11-28")
        entry = self.input()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "news.json"
            path.write_text(json.dumps([another, old], ensure_ascii=False), encoding="utf-8")
            add_entry(path, entry)
            self.assertEqual(json.loads(path.read_text()), sorted([another, old, entry], key=order_news))
            saved = path.read_bytes()
            with self.assertRaises(ValueError):
                add_entry(path, entry)
            with self.assertRaises(ValueError):
                add_entry(path, dict(entry, id="older-custom-id"))
            self.assertEqual(path.read_bytes(), saved)


if __name__ == "__main__":
    unittest.main()
