"""Splits the v3 sprite sheets into one strip per move (assets/clips/<name>.png) and
precomputes the union hit-test mask (assets/clips/hitmask.png), so the app only decodes
the frames a move actually uses."""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "assets", "v3")
OUT = os.path.join(HERE, "..", "assets", "clips")
CW, CH = 384, 416
SHEETS = [
    ("azmoon-core-v3.png", [("idle", 8), ("runRight", 8), ("runLeft", 8), ("wave", 8), ("jump", 8), ("failed", 8),
                            ("waiting", 6), ("busy", 6), ("review", 6), ("lookA", 8), ("lookB", 8)]),
    ("azmoon-extras-v3.png", [("laugh", 8), ("dangle", 6), ("fall", 6), ("landDizzy", 8), ("hang", 8), ("dance", 8),
                              ("moonwalk", 8), ("peek", 6), ("talk", 4), ("stretch", 8), ("drink", 8), ("sleep", 6),
                              ("sneak", 8), ("spin", 8), ("armWave", 4)]),
    ("azmoon-headchase-v3.png", [("headPop", 8), ("headless", 8), ("headRoll", 8), ("headCatch", 8)]),
    ("azmoon-bones-v3.png", [("layers0", 8), ("layers1", 8), ("collapse", 8), ("reassemble", 8), ("pile", 4)]),
]
UNUSED = {"runLeft", "failed", "busy", "lookA", "lookB"}
MASK = ["idle", "runRight", "wave", "jump", "waiting", "review", "laugh", "dangle", "fall", "landDizzy", "dance",
        "moonwalk", "stretch", "drink", "sneak", "spin", "armWave", "headPop", "headless", "headCatch"]

os.makedirs(OUT, exist_ok=True)
mask = Image.new("L", (CW, CH), 0)
for sheet, rows in SHEETS:
    im = Image.open(os.path.join(SRC, sheet)).convert("RGBA")
    for r, (name, n) in enumerate(rows):
        strip = im.crop((0, r * CH, n * CW, (r + 1) * CH))
        if name in MASK:
            for c in range(n):
                a = strip.crop((c * CW, 0, (c + 1) * CW, CH)).getchannel("A")
                mask = Image.fromarray(__import__("numpy").maximum(__import__("numpy").array(mask), __import__("numpy").array(a)))
        if name not in UNUSED:
            strip.save(os.path.join(OUT, name + ".png"), optimize=True)
mask.save(os.path.join(OUT, "hitmask.png"), optimize=True)
print("ok")
