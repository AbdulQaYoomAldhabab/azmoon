# Packs the animation rows the game needs into one sheet small enough for tablet GPUs
# (max texture 4096). Needs Pillow.
# Usage: python3 tools/pack_game_sheet.py   (run from the repo root)
import json
from PIL import Image

SCALE = 0.75
CW, CH = 384, 416
ROWS = [  # (anim key, source sheet, source state)
    ("idle", "core", "idle"), ("run-headed", "core", "running-right"), ("wave", "core", "waving"),
    ("jump-headed", "core", "jumping"),
    ("head-pop", "headchase", "head-pop"), ("headless-run", "headchase", "headless-run"),
    ("head-roll", "headchase", "head-roll"), ("head-catch", "headchase", "head-catch"),
    ("laugh", "extras", "laugh"), ("dance", "extras", "dance"),
    ("layers0", "bones", "exploded-layers-0"), ("layers1", "bones", "exploded-layers-1"),
]
cw, ch = round(CW * SCALE), round(CH * SCALE)
out = Image.new("RGBA", (cw * 8, ch * len(ROWS)))
manifest = {"scale": SCALE, "cell_width": cw, "cell_height": ch, "columns": 8, "rows": {}}
cache = {}
for i, (key, sheet, state) in enumerate(ROWS):
    if sheet not in cache:
        cache[sheet] = (Image.open(f"assets/v3/azmoon-{sheet}-v3.png").convert("RGBA"),
                        json.load(open(f"assets/v3/azmoon-{sheet}-v3.json")))
    img, man = cache[sheet]
    r = next(r for r in man["rows"] if r["state"] == state)
    strip = img.crop((0, r["row"] * CH, CW * 8, (r["row"] + 1) * CH)).resize((cw * 8, ch), Image.LANCZOS)
    out.paste(strip, (0, i * ch))
    manifest["rows"][key] = {"row": i, "frames": r["frames"], "fps": r["fps"] or 0, "loop": bool(r["loop"])}
    if "pieces" in r: manifest["rows"][key]["pieces"] = r["pieces"]
bones = cache["bones"][1]
pivots = bones["pivots"] if isinstance(bones["pivots"], dict) else json.loads(bones["pivots"].replace("'", '"'))
manifest["bones"] = {"stack_order": bones["stack_order"], "pivots": pivots}  # pivots in source px (384x416 cell)
out.save("game/public/art/azmoon-game.png", optimize=True)
json.dump(manifest, open("game/public/art/azmoon-game.json", "w"), indent=1)
print(out.size)
