import re
from pathlib import Path

URLS = [
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@700;800&display=swap",
    "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css",
    "https://cdn.jsdelivr.net/npm/aos@2.3.4/dist/aos.css",
]

path = Path("index.html")
with open(path, encoding="utf-8", newline="") as f:
    text = f.read()

nl = "\r\n" if "\r\n" in text else "\n"
done = 0

for url in URLS:
    pattern = re.compile(r'<link\b[^>]*?href="' + re.escape(url) + r'"[^>]*?/>', re.S)
    m = pattern.search(text)
    if not m:
        print(f"НЕ ЗНАЙДЕНО: {url}")
        continue
    tag = m.group(0)
    if 'media="print"' in tag:
        print(f"ПРОПУЩЕНО (вже неблокуючий): {url}")
        continue
    async_tag = (
        tag[:-2].rstrip()
        + nl + '      media="print"'
        + nl + '      onload="this.media=\'all\'"'
        + nl + "    />"
    )
    new = async_tag + nl + "    <noscript>" + tag + "</noscript>"
    text = text[: m.start()] + new + text[m.end():]
    done += 1
    print(f"ГОТОВО: {url.split('/')[2]}")

with open(path, "w", encoding="utf-8", newline="") as f:
    f.write(text)
print(f"Змінено підключень: {done}")