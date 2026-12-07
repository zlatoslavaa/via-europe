import re
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images")
SRC_RE = re.compile(r'(src="(?:\.\./)?assets/images/)([\w-]+)\.jpg(")')
cache = {}
created = 0


def target(name):
    """Повертає назву WebP-файлу для картинки (створює його, якщо потрібно)."""
    global created
    if name in cache:
        return cache[name]
    src = BASE / f"{name}.jpg"
    if not src.exists():
        cache[name] = None
        return None
    if name.endswith("_hero"):
        out, width = BASE / f"{name}.webp", 1600
    else:
        out, width = BASE / f"{name}-900.webp", 900
    if not out.exists():
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        if img.width > width:
            img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
        img.save(out, "WEBP", quality=75, method=4)
        created += 1
    cache[name] = out.name
    return out.name


total = 0
missing = set()
for page in sorted(Path(".").glob("*.html")):
    if page.name == "index.html":
        continue
    with open(page, encoding="utf-8", newline="") as f:
        text = f.read()
    count = 0

    def repl(m):
        global count
        name = target(m.group(2))
        if name is None:
            missing.add(m.group(2))
            return m.group(0)
        count += 1
        return m.group(1) + name + m.group(3)

    new_text = SRC_RE.sub(repl, text)
    if count:
        with open(page, "w", encoding="utf-8", newline="") as f:
            f.write(new_text)
        print(f"{page.name}: замінено {count}")
        total += count

print(f"Усього замінено посилань: {total}; створено нових WebP: {created}")
print(f"Файлів .jpg, яких немає у проєкті (посилання не змінено): {len(missing)}")