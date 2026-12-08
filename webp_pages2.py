import re
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images")
SRC_RE = re.compile(r'(src="(?:\.\./)?assets/images/)([\w-]+)\.(jpg|webp)(")')
SKIP_SUFFIX = ("-480", "-900", "-1600")
created = 0


def make(src, out, width):
    global created
    img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(out, "WEBP", quality=75, method=4)
    created += 1


def target(name, ext):
    """Назва легшого WebP-файлу або None, якщо міняти не потрібно/неможливо."""
    if name.endswith(SKIP_SUFFIX):
        return None
    if name.endswith("_hero"):
        if ext == "webp":
            return None                      # hero вже WebP 1600 px
        out, jpg = BASE / f"{name}.webp", BASE / f"{name}.jpg"
        if not out.exists() and jpg.exists():
            make(jpg, out, 1600)
        return out.name if out.exists() else None
    out, jpg = BASE / f"{name}-900.webp", BASE / f"{name}.jpg"
    if not out.exists():
        if not jpg.exists():
            return None
        make(jpg, out, 900)
    return out.name


total = 0
for page in sorted(Path(".").glob("*.html")):
    if page.name == "index.html":
        continue
    with open(page, encoding="utf-8", newline="") as f:
        text = f.read()
    changed = [0]

    def repl(m):
        new = target(m.group(2), m.group(3))
        if new is None:
            return m.group(0)
        changed[0] += 1
        return m.group(1) + new + m.group(4)

    new_text = SRC_RE.sub(repl, text)
    if changed[0]:
        with open(page, "w", encoding="utf-8", newline="") as f:
            f.write(new_text)
        print(f"{page.name}: замінено {changed[0]}")
        total += changed[0]

print(f"Усього замінено посилань: {total}; створено нових WebP: {created}")