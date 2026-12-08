
from pathlib import Path
from PIL import Image, ImageOps

BASE = Path("assets/images/places")
QUALITY = 78

# 1. Перейменування вже створених WebP
for file in BASE.iterdir():
    if not file.is_file() or file.suffix.lower() != ".webp":
        continue

    name = file.stem

    for suffix in ("-jpeg", "-jpg", "-png"):
        if name.lower().endswith(suffix):
            name = name[:-len(suffix)]
            break
    else:
        continue

    new_file = file.with_name(name + ".webp")

    if new_file.exists():
        print(f"Пропущено (файл вже існує): {new_file.name}")
        continue

    file.rename(new_file)
    print(f"Перейменовано: {file.name} → {new_file.name}")


# 2. Конвертація нових JPG, JPEG та PNG
extensions = {".jpg", ".jpeg", ".png"}

for src in BASE.iterdir():
    if not src.is_file() or src.suffix.lower() not in extensions:
        continue

    # Назва без додаткових суфіксів
    output = src.with_suffix(".webp")

    # Не перезаписуємо наявні WebP
    if output.exists():
        print(f"Пропущено (WebP вже існує): {output.name}")
        continue

    with Image.open(src) as image:
        image = ImageOps.exif_transpose(image)

        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")

        image.save(
            output,
            "WEBP",
            quality=QUALITY,
            method=4
        )

    print(f"Створено: {output.name}")

print("\nГотово!")
