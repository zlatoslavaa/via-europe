import re
from pathlib import Path
from PIL import Image, ImageOps

PLACES = Path("assets/images/places")
REF_RE = re.compile(r'(places/)([^\'"`\\\r\n]+?)\.jpg')
FILES = sorted(Path("js").rglob("*.js")) + sorted(Path(".").glob("*.html"))
created = 0
missing = set()


def to_webp(name):
    """Створює WebP 900 px поруч з .jpg. Повертає True, якщо .jpg існує."""
    global created
    src = PLACES / f"{name}.jpg"
    out = PLACES / f"{name}.webp"
    if not src.exists():
        return False
    if not out.exists():
        try:
            img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
            if img.width > 900:
                img = img.resize((900, round(img.height * 900 / img.width)), Image.LANCZOS)
            img.save(out, "WEBP", quality=72, method=4)
        except Exception as error:
            print(f"ПОМИЛКА з файлом {name}.jpg: {error}")
            return False
        created += 1
    return True


total = 0
for path in FILES:
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()
    changed = [0]

    def repl(m):
        name = m.group(2)
        if to_webp(name):
            changed[0] += 1
            return m.group(1) + name + ".webp"
        missing.add(name)
        return m.group(0)

    new_text = REF_RE.sub(repl, text)
    if changed[0]:
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(new_text)
        print(f"{path}: замінено {changed[0]}")
        total += changed[0]

print(f"Усього замінено посилань: {total}; створено нових WebP: {created}")
print(f"Посилань на фото, яких немає в папці places (не змінено): {len(missing)}")