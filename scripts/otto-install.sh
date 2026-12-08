#!/bin/sh
# Installs si:otto, the shop's clerk, into ~/silicons/otto and connects it to the local silicon interpreter.
# Run it again whenever the shelves change: it rewrites Otto's shelf list from src/data/catalogue.json.
#
# The STK is read from ~/.silicon/otto.stk (mode 600) by silicon.yaml; it is never copied here.
set -eu

repo=$(cd "$(dirname "$0")/.." && pwd)
home="$HOME/silicons/otto"
silicon="${SILICON_BIN:-$HOME/.local/share/silicon/bin/silicon}"

mkdir -p "$home/workspace"
chmod 700 "$home"
cp "$repo/silicons/otto/silicon.yaml" "$repo/silicons/otto/otto.silicon" "$repo/silicons/otto/persona.md" "$home/"
mkdir -p "$home/bin"
cp "$repo/silicons/otto/bin/otto-answer" "$repo/silicons/otto/bin/otto-answer.py" "$repo/silicons/otto/bin/otto-via-interpreter" "$home/bin/"
chmod +x "$home/bin/otto-answer" "$home/bin/otto-via-interpreter"

# Otto's own Python with the Claude SDK, for bin/otto-answer: the system python3 usually doesn't have it.
[ -x "$home/.venv/bin/python3" ] || python3 -m venv "$home/.venv"
"$home/.venv/bin/python3" -m pip install -q --disable-pip-version-check -r "$repo/silicons/otto/requirements.txt"

# The shelves, one line per thing we stock: what Otto may pick from, by id.
python3 - "$repo/src/data/catalogue.json" > "$home/shelves.md" <<'PY'
import json, sys
data = json.load(open(sys.argv[1]))
kind = {"books": "book", "music": "record", "films": "film"}
shelf_of = {i: s for s in data["shelves"] for i in s["items"]}
print("# The shelves\n")
print("One line per thing we stock: id | kind | title by maker, year | genre | shelf | our note.\n")
for item in data["items"].values():
    shelf = shelf_of.get(item["id"])
    bits = [
        item["id"],
        kind.get(item["aisle"], item["aisle"]),
        f'{item["title"]} by {item["creator"]}' + (f', {item["year"]}' if item.get("year") else ""),
        item.get("genre") or "-",
        shelf["title"] if shelf else "-",
        item.get("note") or "",
    ]
    print(" | ".join(str(b) for b in bits))
PY

"$silicon" compile "$home/silicon.yaml"
"$silicon" connect "$home/silicon.yaml"
