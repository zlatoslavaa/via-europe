import re
from pathlib import Path

# 1. index.html: виправлення відкладеного підключення Font Awesome
index = Path("index.html")
with open(index, encoding="utf-8", newline="") as f:
    text = f.read()
BAD = "document.readyState==='complete'?a():addEventListener('load',a)"
GOOD = "document.readyState==='complete'?a():window.addEventListener('load',a)"
n = text.count(BAD)
if n:
    with open(index, "w", encoding="utf-8", newline="") as f:
        f.write(text.replace(BAD, GOOD))
print(f"index.html: виправлено обробників Font Awesome: {n}")

# 2. Шрифт Montserrat на сторінках, де був Archivo Black (він не має кирилиці)
OLD = "family=Archivo+Black&family=Inter:wght@400;500;600;700&display=swap"
NEW = "family=Inter:wght@400;500;600;700&family=Montserrat:wght@700;800&display=swap"
changed = 0
for p in sorted(Path(".").glob("*.html")):
    with open(p, encoding="utf-8", newline="") as f:
        t = f.read()
    if OLD in t:
        t = t.replace(OLD, NEW).replace("шрифтів Archivo Black та Inter", "шрифтів Montserrat та Inter")
        with open(p, "w", encoding="utf-8", newline="") as f:
            f.write(t)
        changed += 1
print(f"Сторінок, де підключено Montserrat: {changed}")