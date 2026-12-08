
from pathlib import Path
from PIL import Image, ImageOps

PLACES = Path("assets/images/places")

created = 0
skipped = 0
errors = 0

for src in sorted(PLACES.iterdir()):

    if not src.is_file():
        continue

    if src.suffix.lower() not in (".jpg", ".jpeg", ".png"):
        continue

    # Для кожного формату створюємо окрему назву
    out = PLACES / f"{src.stem}-{src.suffix[1:].lower()}.webp"

    # Не перезаписуємо вже наявні WebP
    if out.exists():
        print(f"ПРОПУЩЕНО (вже існує): {out.name}")
        skipped += 1
        continue

    try:
        with Image.open(src) as original:
            img = ImageOps.exif_transpose(original)

            if img.mode not in ("RGB", "RGBA"):
                img = img.convert(
                    "RGBA" if "transparency" in img.info else "RGB"
                )

            if img.width > 900:
                height = round(img.height * 900 / img.width)
                img = img.resize(
                    (900, height),
                    Image.Resampling.LANCZOS
                )

            img.save(out, "WEBP", quality=72, method=4)

        print(f"СТВОРЕНО: {src.name} -> {out.name}")
        created += 1

    except Exception as error:
        print(f"ПОМИЛКА: {src.name}: {error}")
        errors += 1

print("\n--- РЕЗУЛЬТАТ ---")
print(f"Створено нових WebP: {created}")
print(f"Пропущено: {skipped}")
print(f"Помилок: {errors}")
