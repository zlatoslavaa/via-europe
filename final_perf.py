import re
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images")
NAMES = [
    "travel_planing", "european_street", "travel_flatlay", "train_station",
    "italy", "france", "spain", "greece", "portugal", "germany",
]

# 1. Легший hero для телефонів (вище стиснення)
img = ImageOps.exif_transpose(Image.open(BASE / "hero.jpg")).convert("RGB")
img = img.resize((1280, round(img.height * 1280 / img.width)), Image.LANCZOS)
out = BASE / "hero-mobile.webp"
before = out.stat().st_size / 1024 if out.exists() else 0
img.save(out, "WEBP", quality=50, method=4)
print(f"hero-mobile.webp: {before:.0f} KB -> {out.stat().st_size / 1024:.0f} KB")

# 2. Копії 480 px для карток «Переваги» і «Напрямки»
for name in NAMES:
    src = BASE / f"{name}.jpg"
    if not src.exists():
        print(f"ПРОПУЩЕНО: немає {src.name}")
        continue
    img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    img = img.resize((480, round(img.height * 480 / img.width)), Image.LANCZOS)
    out = BASE / f"{name}-480.webp"
    img.save(out, "WEBP", quality=72, method=4)
    print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB")

# 3. index.html: srcset для карток + відкладене підключення Font Awesome
path = Path("index.html")
with open(path, encoding="utf-8", newline="") as f:
    text = f.read()
nl = "\r\n" if "\r\n" in text else "\n"
SIZES = "(min-width: 1024px) 30vw, 50vw"

added = 0
for name in NAMES:
    m = re.search(r'([ \t]*)src="assets/images/' + re.escape(name) + r'-900\.webp"', text)
    if not m:
        print(f"НЕ ЗНАЙДЕНО в index.html: {name}")
        continue
    if "srcset=" in text[m.end(): m.end() + 150]:
        print(f"ПРОПУЩЕНО (srcset вже є): {name}")
        continue
    indent = m.group(1)
    add = (
        nl + indent + f'srcset="assets/images/{name}-480.webp 480w, assets/images/{name}-900.webp 900w"'
        + nl + indent + f'sizes="{SIZES}"'
    )
    text = text[: m.end()] + add + text[m.end():]
    added += 1

OLD = "onload=\"this.media='all'\""
NEW = ("onload=\"var l=this;function a(){l.media='all'}"
       "document.readyState==='complete'?a():addEventListener('load',a)\"")
fa_changed = 0

def fix_fa(m):
    global fa_changed
    tag = m.group(0)
    if OLD in tag:
        fa_changed += 1
        return tag.replace(OLD, NEW)
    return tag

text = re.sub(r'<link\b[^>]*?font-awesome[^>]*?/>', fix_fa, text, flags=re.S)

with open(path, "w", encoding="utf-8", newline="") as f:
    f.write(text)
print(f"index.html: додано srcset для {added} зображень; Font Awesome відкладено: {fa_changed}")