from pathlib import Path
from PIL import Image, ImageOps

src = Path("assets/images/hero.jpg")
out = Path("assets/images/hero-mobile.webp")

img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
w = 1280
img = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
img.save(out, "WEBP", quality=68, method=4)
print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB ({img.width}x{img.height})")