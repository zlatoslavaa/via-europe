from pathlib import Path

PAGE = """<!DOCTYPE html>
<html lang="uk">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Сторінка в розробці — Via Europe</title>
    <meta name="robots" content="noindex" />
    <link rel="icon" type="image/svg+xml" href="assets/icons/logo3.svg" />
  </head>
  <body></body>
</html>
"""

# 1. Порожні сторінки для міст, яких ще немає
for name in ["marseille", "strasbourg", "naples", "verona"]:
    path = Path(f"{name}.html")
    if path.exists():
        print(f"ПРОПУЩЕНО (вже існує): {path.name}")
        continue
    path.write_text(PAGE, encoding="utf-8")
    print(f"СТВОРЕНО: {path.name}")

# 2. Виправлення помилкового посилання в italy.html (1/venice.html -> venice.html)
italy = Path("italy.html")
old = b'href="1/venice.html"'
new = b'href="venice.html"'
data = italy.read_bytes()
count = data.count(old)
if count:
    italy.write_bytes(data.replace(old, new))
print(f"italy.html: виправлено посилань на Венецію: {count}")