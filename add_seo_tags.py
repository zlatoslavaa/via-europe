import re
import sys
from pathlib import Path

BASE = "https://via-europe.vercel.app"
TEST_FILES = ["about.html", "paris.html", "germany.html"]

TITLE_RE = re.compile(r"<title>([^<]+)</title>")
DESC_RE = re.compile(r'<meta\s+name="description"\s+content="([^"]*)"\s*/?>', re.S)


def process(path):
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()

    if 'rel="canonical"' in text:
        print(f"ПРОПУЩЕНО (canonical вже є): {path.name}")
        return

    title = TITLE_RE.search(text)
    desc = DESC_RE.search(text)
    if not title or not desc:
        print(f"НЕ ВДАЛОСЬ (немає title або description у очікуваному вигляді): {path.name}")
        return

    nl = "\r\n" if "\r\n" in text else "\n"
    url = f"{BASE}/{path.name}"
    safe_title = title.group(1).strip().replace('"', "&quot;")

    lines = [
        '    <link rel="icon" type="image/svg+xml" href="assets/icons/logo3.svg" />',
        f'    <link rel="canonical" href="{url}" />',
        '    <meta property="og:type" content="website" />',
        '    <meta property="og:site_name" content="Via Europe" />',
        f'    <meta property="og:title" content="{safe_title}" />',
        f'    <meta property="og:description" content="{desc.group(1)}" />',
        f'    <meta property="og:url" content="{url}" />',
        f'    <meta property="og:image" content="{BASE}/assets/images/hero.webp" />',
        '    <meta property="og:locale" content="uk_UA" />',
    ]
    block = nl + nl.join(lines)
    text = text[: desc.end()] + block + text[desc.end():]

    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    print(f"ГОТОВО: {path.name}")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "--test":
        files = [Path(n) for n in TEST_FILES]
    elif mode == "--all":
        files = sorted(p for p in Path(".").glob("*.html") if p.name != "index.html")
    else:
        print("Використання: python add_seo_tags.py --test   або   python add_seo_tags.py --all")
        return
    for f in files:
        process(f)


main()