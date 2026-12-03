"""Build the two equivalent tyre comparison pages from one template."""

from html import escape
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://danilddtyan-lab.github.io/new-project"
COPY = {
    "ru": dict(
        brand="Велобюро", title="Сравнить покрышки", section="ВЕЛОБЮРО / ТЕХНИКА",
        intro="Сравни ширину и наружный диаметр двух покрышек. Начни с маркировки на боковине.",
        skip="Перейти к содержимому", noscript="Для расчёта нужен JavaScript. Маркировку можно расшифровать по ссылке ниже.",
        current="Текущая покрышка", next="Новая покрышка", format="Например, 45-622: 45 мм номинальной ширины, 622 мм посадочного диаметра.",
        measure="Добавить фактические замеры", measure_note="Замеры установленной и накачанной покрышки в миллиметрах. Пустое поле оставляет приблизительный размер по маркировке.",
        width="Фактическая ширина, мм", diameter="Фактический наружный диаметр, мм",
        clearance="Зазоры с текущей покрышкой", side_gap="С меньшей стороны, мм", top_gap="Над протектором, мм",
        clearance_note="Сравнение зазора только для одинакового посадочного диаметра и парных фактических замеров. Боковой расчёт предполагает, что колесо и обе покрышки отцентрированы.",
        result="Сравнение размеров", side="Вид сбоку", cross="Условный поперечный разрез",
        disclaimer="Контур приблизительный: без замеров высота шины принята равной её ширине. Не используйте расчёт как подтверждение совместимости. Сверьте ограничения рамы, вилки и обода и измерьте зазоры после установки.",
        catalog="К каталогу покрышек", source="Как читать ETRTO · Schwalbe",
    ),
    "en": dict(
        brand="Veloburo", title="Compare tyres", section="VELOBURO / TECH",
        intro="Compare the width and outer diameter of two tyres. Start with the markings on the sidewall.",
        skip="Skip to content", noscript="The calculator needs JavaScript. The sizing reference below is still available.",
        current="Current tyre", next="New tyre", format="For example, 45-622 means a nominal width of 45 mm and a bead-seat diameter of 622 mm.",
        measure="Add actual measurements", measure_note="Enter measurements of inflated, mounted tyres in millimetres. Leave a field empty to use the nominal estimate.",
        width="Measured width, mm", diameter="Measured outer diameter, mm",
        clearance="Clearance with your current tyre", side_gap="Narrower side, mm", top_gap="Above the tread, mm",
        clearance_note="Clearance compares matching bead-seat diameters and paired actual measurements only. Side clearance assumes a centred wheel and tyres.",
        result="Size comparison", side="Side view", cross="Illustrative cross-section",
        disclaimer="The outline is approximate: without measurements, tyre height is assumed to equal its width. Do not use this to confirm fit. Check the frame, fork and rim limits and measure clearance after mounting.",
        catalog="Tyre catalogue", source="How to read ETRTO · Schwalbe",
    ),
}

def main():
    template=Template((ROOT/"templates/tire-compare.html.in").read_text(encoding="utf-8"))
    for lang, copy in COPY.items():
        en=lang=="en"
        path=("en/" if en else "")+"tire-compare.html"
        links=dict(lang=lang,base=BASE,canonical=f"{BASE}/{path}",root="../" if en else "./",
                   other="../tire-compare.html" if en else "./en/tire-compare.html",
                   other_lang="ru" if en else "en",other_badge="RU" if en else "EN")
        (ROOT/path).write_text(template.substitute({k:escape(v,quote=True) for k,v in (copy|links).items()}),encoding="utf-8")

if __name__=="__main__":
    main()
