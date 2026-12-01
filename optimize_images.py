import sys
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images")
HERO_NAMES = {"hero.jpg"}      # головний фон: ширше
HERO_MAX_W = 1920
OTHER_MAX_W = 1600             # картки, галерея Fancybox
QUALITY = 78


def convert(path: Path):
    img = Image.open(path)
    img = ImageOps.exif_transpose(img)      # враховує поворот з камери
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")

    max_w = HERO_MAX_W if path.name in HERO_NAMES else OTHER_MAX_W
    if img.width > max_w:
        new_h = round(img.height * max_w / img.width)
        img = img.resize((max_w, new_h), Image.LANCZOS)

    out = path.with_suffix(".webp")
    img.save(out, "WEBP", quality=QUALITY, method=4)

    before = path.stat().st_size / 1024 / 1024
    after = out.stat().st_size / 1024
    print(f"{path.name}: {before:.2f} MB -> {out.name}: {after:.0f} KB ({img.width}x{img.height})")


def main():
    args = sys.argv[1:]
    if not args:
        print("Вкажи файли: python optimize_images.py hero.jpg greece.jpg")
        print("Або всі jpg у корені assets/images: python optimize_images.py --all")
        return
    if args == ["--all"]:
        files = sorted(BASE.glob("*.jpg"))
    else:
        files = [BASE / name for name in args]
    for f in files:
        convert(f)


main()