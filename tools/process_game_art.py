# Turns generated art into game-ready files. Needs Pillow.
#
#   python3 tools/process_game_art.py sprite <in.png> --frames N --state headless-jump --fps 12 \
#       --out game/public/art/headless-jump [--body-height 245] [--loop]
#
# sprite: finds the N figures in a generated strip or grid, removes the background, scales them
# to Azmoon's size, puts the soles on y=406 and the body's centre on x=192, and writes
# <out>.png (8 columns of 384x416) and <out>.json.
import argparse, json, sys
from PIL import Image, ImageChops, ImageFilter

CW, CH, COLS, BASELINE, CENTER_X = 384, 416, 8, 406, 192
ALPHA_MIN = 40


def clean_alpha(img, bg_tolerance=18):
    """Returns RGBA with a hard-ish alpha: keeps real transparency, or keys out a flat background."""
    img = img.convert("RGBA")
    a = img.getchannel("A")
    if a.getextrema()[0] > 250:  # no transparency: key out the corner colour
        bg = Image.new("RGB", img.size, img.convert("RGB").getpixel((2, 2)))
        diff = ImageChops.difference(img.convert("RGB"), bg).convert("L")
        a = diff.point(lambda v: 255 if v > bg_tolerance else 0)
    a = a.point(lambda v: 0 if v < ALPHA_MIN else v)
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))  # ~2 px fringe erode
    img.putalpha(a)
    return img


def runs(profile, min_len, min_gap):
    """Spans where profile is non-zero, merging gaps shorter than min_gap."""
    spans, start = [], None
    for i, v in enumerate(list(profile) + [0]):
        if v and start is None: start = i
        elif not v and start is not None: spans.append([start, i]); start = None
    merged = []
    for s in spans:
        if merged and s[0] - merged[-1][1] < min_gap: merged[-1][1] = s[1]
        else: merged.append(s)
    return [s for s in merged if s[1] - s[0] >= min_len]


def find_figures(img, n):
    """Bounding boxes of the n figures, in reading order."""
    a = img.getchannel("A").point(lambda v: 255 if v else 0)
    w, h = a.size
    rows = runs([a.crop((0, y, w, y + 1)).getbbox() is not None for y in range(h)], h // 20, h // 60)
    boxes = []
    for y0, y1 in rows:
        band = a.crop((0, y0, w, y1))
        for x0, x1 in runs([band.crop((x, 0, x + 1, y1 - y0)).getbbox() is not None for x in range(w)], w // 40, w // 120):
            bb = a.crop((x0, y0, x1, y1)).getbbox()
            boxes.append((x0 + bb[0], y0 + bb[1], x0 + bb[2], y0 + bb[3]))
    if len(boxes) != n:
        sys.exit(f"expected {n} figures, found {len(boxes)}: {boxes}")
    return boxes


def centroid_x(img):
    a = img.getchannel("A")
    w, h = a.size
    cols = [sum(a.crop((x, 0, x + 1, h)).getdata()) for x in range(w)]
    total = sum(cols) or 1
    return sum(x * c for x, c in enumerate(cols)) / total


def sprite(args):
    src = clean_alpha(Image.open(args.input))
    figs = [src.crop(b) for b in find_figures(src, args.frames)]
    scale = args.body_height / figs[args.scale_frame].height
    sheet = Image.new("RGBA", (CW * COLS, CH))
    for i, f in enumerate(figs):
        f = f.resize((max(1, round(f.width * scale)), max(1, round(f.height * scale))), Image.LANCZOS)
        x = round(CENTER_X - centroid_x(f))
        x = min(max(x, 2), CW - f.width - 2)
        y = BASELINE - f.height
        if f.width > CW - 4 or y < 0: sys.exit(f"frame {i} does not fit its cell at this scale: {f.size}")
        cell = Image.new("RGBA", (CW, CH))
        cell.paste(f, (x, y))
        sheet.paste(cell, (i * CW, 0))
    sheet.save(args.out + ".png", optimize=True)
    manifest = {"cell_width": CW, "cell_height": CH, "columns": COLS, "baseline_y": BASELINE,
                "rows": [{"state": args.state, "row": 0, "frames": args.frames, "fps": args.fps, "loop": args.loop}]}
    json.dump(manifest, open(args.out + ".json", "w"), indent=1)
    print("wrote", args.out + ".png", sheet.size)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sprite")
    s.add_argument("input"); s.add_argument("--frames", type=int, required=True)
    s.add_argument("--state", required=True); s.add_argument("--fps", type=int, default=12)
    s.add_argument("--loop", action="store_true"); s.add_argument("--out", required=True)
    s.add_argument("--body-height", type=float, default=245, help="height in px of the standing headless body")
    s.add_argument("--scale-frame", type=int, default=-1, help="which frame is the standing pose (default: last)")
    s.set_defaults(fn=sprite)
    a = p.parse_args()
    a.fn(a)
