"""Build localized field guides from shared source records and one HTML template."""

from html import escape
import json
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
GUIDES = json.loads((ROOT / "data/field-notes.json").read_text(encoding="utf-8"))
MODELS = json.loads((ROOT / "data/field-note-models.json").read_text(encoding="utf-8"))
TEMPLATE = Template((ROOT / "templates/field-note.html.in").read_text(encoding="utf-8"))
LANGUAGES = {
    "ru": ("Велобюро", "Перейти к содержимому", "Источники и инструкции производителей"),
    "en": ("Veloburo", "Skip to content", "Sources and manufacturer instructions"),
}


def render_sections(records):
    """Keep guide prose static and escape all editorial strings."""
    rendered = []
    for index, (title, *paragraphs) in enumerate(records, start=1):
        key = f"chapter-{index}"
        body = "".join(f"<p>{escape(paragraph)}</p>" for paragraph in paragraphs)
        rendered.append(f'<section aria-labelledby="{key}"><h2 id="{key}">{escape(title)}</h2>{body}</section>')
    return "\n  ".join(rendered)


def render_models(slug, lang):
    """Share model names, measurements and source URLs across both languages."""
    heading, use, check, source, intro = {
        "ru": ("Конкретные модели", "Для чего", "Что проверить", "Данные производителя",
               "Модели для сравнения, не список наличия. Совместимость зависит от конкретной сборки."),
        "en": ("Specific models", "Best for", "What to check", "Manufacturer specifications",
               "Examples to compare, not a stock list. Compatibility depends on your build."),
    }[lang]
    rows = []
    for item in MODELS[slug]:
        name, spec = escape(item["name"]), escape(item["spec"])
        url = urlsplit(item["source"])
        if url.scheme != "https" or not url.hostname:
            raise ValueError(f"Invalid manufacturer URL: {name}")
        href = escape(item["source"], quote=True)
        scenario, limit = map(escape, item[lang])
        rows.append(
            f'<li><h3>{name}</h3><p class="field-model-spec">{spec}</p>'
            f'<dl><div><dt>{use}</dt><dd>{scenario}</dd></div>'
            f'<div><dt>{check}</dt><dd>{limit}</dd></div></dl>'
            f'<a href="{href}" aria-label="{source}: {name}">{source}</a></li>'
        )
    return (f'<section class="field-models" aria-labelledby="field-models-title">'
            f'<h2 id="field-models-title">{heading}</h2><p>{intro}</p><ul>'
            + "".join(rows) + "</ul></section>")


def build():
    """Give each locale the same content structure and common manufacturer links."""
    for slug, guide in GUIDES.items():
        sources = "".join(
            f'<li><a href="{escape(url, quote=True)}">{escape(label)}</a></li>'
            for label, url in guide["sources"]
        )
        for lang, (site, skip, source_heading) in LANGUAGES.items():
            locale = ROOT / "en" if lang == "en" else ROOT
            root_href = "../.." if lang == "en" else ".."
            parent = guide["parent"]
            back_root = ".." if (locale / parent).is_file() else root_href
            text = guide[lang]
            html = TEMPLATE.substitute(
                lang=lang, root=root_href, site=escape(site), skip=escape(skip),
                models=render_models(slug, lang),
                title=escape(text["title"]), label=escape(text["label"]),
                description=escape(text["desc"], quote=True), quick=escape(text["quick"]),
                sections=render_sections(text["sections"]), sources=sources,
                source_heading=escape(source_heading), back=escape(text["back"]),
                back_url=f"{back_root}/{parent}", home="../index.html",
            )
            target = locale / "field-notes" / f"{slug}.html"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build()
