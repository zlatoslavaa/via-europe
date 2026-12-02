import re
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images")
WIDTH = 900
QUALITY = 75

html = Path("index.html").read_text(encoding="utf-8")
names = sorted(set(re.findall(r'src="assets/images/([\w-]+)\.webp"', html)))

for name in names:
    if name.endswith("-900"):
        continue
    src = BASE / f"{name}.jpg"
    if not src.exists():
        print(f"ПРОПУЩЕНО: немає {src.name}")
        continue
    img = ImageOps.exif_transpose(Image.open(src))
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")
    if img.width > WIDTH:
        img = img.resize((WIDTH, round(img.height * WIDTH / img.width)), Image.LANCZOS)
    out = BASE / f"{name}-900.webp"
    img.save(out, "WEBP", quality=QUALITY, method=4)
    print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB")