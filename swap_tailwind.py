import re
import sys
from pathlib import Path

TEST_FILES = ["about.html", "germany.html", "planner.html"]
SKIP = {"marseille.html", "strasbourg.html", "naples.html", "verona.html"}
LINK = '<link rel="stylesheet" href="css/tailwind.css" />'

CDN_RE = re.compile(r'<script\s+src="https://cdn\.tailwindcss\.com"\s*></script>')
CFG_RE = re.compile(
    r'(?:[ \t]*<!--[^>]*?-->[ \t]*\r?\n)?'      # необов'язковий коментар перед блоком
    r'[ \t]*<script>\s*tailwind\.config\s*=\s*\{.*?\}\s*;?\s*</script>[ \t]*(?:\r?\n)?',
    re.S,
)


def process(path):
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()

    if "tailwind.css" in text:
        print(f"ПРОПУЩЕНО (вже переведено): {path.name}")
        return
    if not CDN_RE.search(text) or not CFG_RE.search(text):
        print(f"НЕ ВДАЛОСЬ (не знайдено CDN-скрипт або налаштування): {path.name}")
        return

    text = CFG_RE.sub("", text, count=1)       # спершу прибираємо блок налаштувань
    text = CDN_RE.sub(LINK, text, count=1)     # потім замінюємо CDN-скрипт на CSS-файл

    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    print(f"ГОТОВО: {path.name}")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "--test":
        files = [Path(n) for n in TEST_FILES]
    elif mode == "--all":
        files = sorted(p for p in Path(".").glob("*.html") if p.name not in SKIP)
    else:
        print("Використання: python swap_tailwind.py --test   або   python swap_tailwind.py --all")
        return
    for f in files:
        process(f)


main()
