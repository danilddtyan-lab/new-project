"""Prepare a single reviewed Veloburo news entry for an editor branch."""

import hashlib
import json
import os
import re
import sys
import tempfile
import unicodedata
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend import CATEGORIES, REGIONS, order_news


def field(value, label, limit):
    result = unicodedata.normalize("NFC", value.strip())
    bad_control = any(
        unicodedata.category(char) in {"Cc", "Cf"} and char not in "\r\n\t"
        for char in result
    )
    if not result or len(result) > limit or bad_control:
        raise ValueError(f"{label}: требуется от 1 до {limit} знаков без управляющих символов")
    return " ".join(result.split())


def make_entry(*, title, summary, category, region, source_name, url, published):
    title = field(title, "Заголовок", 160)
    summary = field(summary, "Краткое описание", 1200)
    source_name = field(source_name, "Название источника", 100)
    if category not in CATEGORIES or region not in REGIONS:
        raise ValueError("Выбери категорию и регион из списка")
    try:
        day = date.fromisoformat(published.strip())
        if day.isoformat() != published.strip():
            raise ValueError
    except ValueError as error:
        raise ValueError("Дата должна быть в формате ГГГГ-ММ-ДД") from error
    url = url.strip()
    try:
        parsed = urlsplit(url)
        port = parsed.port
    except ValueError as error:
        raise ValueError("Некорректная ссылка на источник") from error
    if (not 1 <= len(url) <= 2048 or
            any(char.isspace() or ord(char) < 32 or ord(char) == 127 for char in url)
            or "\\" in url or parsed.scheme != "https" or not parsed.hostname
            or parsed.username is not None or parsed.password is not None
            or port not in (None, 443)
            or not re.fullmatch(r"[^.:@%]+(?:\.[^.:@%]+)+", parsed.hostname)):
        raise ValueError("Нужна полная HTTPS-ссылка на источник без учётных данных")
    digest = hashlib.sha256((day.isoformat() + ":" + title.casefold()).encode()).hexdigest()[:16]
    return {"id": f"editor-{day.isoformat()}-{digest}", "date": day.isoformat(),
            "title": title, "summary": summary, "category": category, "region": region,
            "url": url, "source_name": source_name, "verified": True}


def add_entry(path, entry):
    previous = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(previous, list):
        raise ValueError("Архив новостей должен содержать список")
    if any(
        row["id"] == entry["id"] or
        (row["date"] == entry["date"] and field(row["title"], "Заголовок", 2048).casefold()
         == entry["title"].casefold())
        for row in previous
    ):
        raise ValueError("Новость с таким заголовком и датой уже есть")
    updated = sorted([*previous, entry], key=order_news)
    fd, name = tempfile.mkstemp(dir=path.parent, suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as temp:
            json.dump(updated, temp, ensure_ascii=False, indent=2)
            temp.write("\n")
        os.chmod(name, path.stat().st_mode & 0o777)
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


def main():
    try:
        entry = make_entry(**{key: os.environ.get("NEWS_" + key.upper(), "") for key in
            ("title", "summary", "category", "region", "source_name", "url", "published")})
        add_entry(ROOT / "data" / "news.json", entry)
    except (ValueError, OSError) as error:
        print(f"Новость не сохранена: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
