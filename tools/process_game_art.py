# Turns generated art into game-ready files. Needs Pillow.
#
#   python3 tools/process_game_art.py sprite <in.png> --frames N --state headless-jump --fps 12 \
#       --out game/public/art/headless-jump [--body-height 245] [--loop]
#   python3 tools/process_game_art.py layer <in.png> --height H [--tileable | --tile-on-gaps]
#       [--mirror F] [--crop-top F] [--soften S] [--jpg] --out game/public/art/bg-<name>
#   python3 tools/process_game_art.py atlas <in.png> --names a,b,c [--max-size 320]
#       [--hit name=fw,fh ...] --out game/public/art/obstacles
#
# layer: one backdrop strip. Trims it, makes the left and right edges meet (cross-fade, or for
#   a fence a cut in the middle of the gaps between pickets; for hills --mirror F keeps the
#   left fraction F and adds its mirror image, which always joins up) and scales it to height H.
# atlas: finds the named items, trims them and packs them into one sheet with a JSON of
#   { name: { frame:{x,y,w,h}, hit:{x,y,w,h} } } (hit is relative to the frame's top-left).
# sprite: finds the N figures in a generated strip or grid, removes the background, scales them
# to Azmoon's size, puts the soles on y=406 and the body's centre on x=192, and writes
# <out>.png (8 columns of 384x416) and <out>.json.
import argparse, json, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

CW, CH, COLS, BASELINE, CENTER_X = 384, 416, 8, 406, 192
ALPHA_MIN = 40


def clean_alpha(img, bg_tolerance=18):
    """Returns RGBA with a hard-ish alpha: keeps real transparency, or keys out a flat background."""
    img = img.convert("RGBA")
    a = img.getchannel("A")
    if a.getextrema()[0] > 250:  # no transparency: flood the background in from the top corners
        rgb = img.convert("RGB")
        key = (255, 0, 254)
        for xy in ((0, 0), (img.width - 1, 0)):
            ImageDraw.floodfill(rgb, xy, key, thresh=bg_tolerance * 3)
        a = ImageChops.difference(rgb, Image.new("RGB", img.size, key)).convert("L").point(lambda v: 255 if v else 0)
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
    rows = runs([a.crop((0, y, w, y + 1)).getbbox() is not None for y in range(h)], h // 60, h // 40)
    boxes = []
    for y0, y1 in rows:
        band = a.crop((0, y0, w, y1))
        for x0, x1 in runs([band.crop((x, 0, x + 1, y1 - y0)).getbbox() is not None for x in range(w)], w // 60, w // 50):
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


def top_at(alpha, x0, x1):
    """Average height of the first opaque pixel over columns x0..x1."""
    h = alpha.size[1]
    tops = [(alpha.crop((x, 0, x + 1, h)).getbbox() or (0, h))[1] for x in range(x0, x1)]
    return sum(tops) / len(tops)


def level_edges(img):
    """Tilts a transparent strip very slightly so its outline is at the same height at both ends."""
    a = img.getchannel("A")
    w, h = img.size
    if a.getextrema()[0] > 250: return img  # opaque band: nothing to level
    delta = top_at(a, w - 12, w) - top_at(a, 0, 12)
    pad = int(abs(delta)) + 2
    tall = Image.new("RGBA", (w, h + pad))
    tall.paste(img, (0, 0))
    tall.paste(img.crop((0, h - 1, w, h)).resize((w, pad)), (0, h))  # keep the bottom filled
    out = tall.transform(tall.size, Image.AFFINE, (1, 0, 0, delta / (w - 1), 1, -delta / 2), Image.BICUBIC)
    return out.crop((0, 0, w, h))


def crossfade_edges(img, overlap):
    """Shortens the strip by `overlap` px so that its right edge flows into its left edge."""
    img = level_edges(img)
    w, h = img.size
    body = img.crop((0, 0, w - overlap, h))
    tail = img.crop((w - overlap, 0, w, h))
    mask = Image.linear_gradient("L").rotate(-90, expand=True).resize((overlap, h))  # 255 at left → 0
    head = body.crop((0, 0, overlap, h))
    body.paste(Image.composite(tail, head, mask), (0, 0))
    return body


def cut_on_gaps(img):
    """For a fence: cuts in the middle of the first and last gap between pickets."""
    a = img.getchannel("A")
    w, h = a.size
    cover = [sum(1 for v in a.crop((x, 0, x + 1, h)).getdata() if v) for x in range(w)]
    mid = (min(cover) + max(cover)) / 2
    gaps = runs([c < mid for c in cover], 2, 1)
    gaps = [g for g in gaps if g[0] > 0 and g[1] < w]
    if len(gaps) < 2: sys.exit("could not find gaps between pickets")
    x0, x1 = sum(gaps[0]) // 2, sum(gaps[-1]) // 2
    return img.crop((x0, 0, x1, h))


def flat_spots(img, near0, near1):
    """Columns nearest to near0 and near1 where the outline is level (a hilltop or a dip),
    so that a mirror placed there joins without a kink."""
    a = img.getchannel("A")
    w, h = a.size
    step = 4
    tops = [(a.crop((x, 0, x + 1, h)).getbbox() or (0, h))[1] for x in range(0, w, step)]
    k = 12
    smooth = [sum(tops[max(0, i - k):i + k + 1]) / len(tops[max(0, i - k):i + k + 1]) for i in range(len(tops))]
    spots = [i * step for i in range(k, len(smooth) - k)
             if (smooth[i] - smooth[i - 1]) * (smooth[i + 1] - smooth[i]) <= 0 and smooth[i - 1] != smooth[i + 1]]
    if len(spots) < 2: return near0, near1
    x0 = min(spots, key=lambda x: abs(x - near0))
    x1 = min((x for x in spots if x > x0 + w // 5), key=lambda x: abs(x - near1), default=near1)
    return x0, x1


def layer(args):
    img = Image.open(args.input)
    img = img.convert("RGB") if args.jpg else clean_alpha(img)
    if not args.jpg:
        bb = img.getbbox()
        img = img.crop((0, bb[1], img.width, bb[3]))  # trim top and bottom only: the strip runs edge to edge
    if args.crop_top: img = img.crop((0, 0, img.width, round(img.height * args.crop_top)))
    if args.soften:
        from PIL import ImageEnhance
        a = img.getchannel("A") if img.mode == "RGBA" else None
        img = ImageEnhance.Color(img.convert("RGB")).enhance(1 - args.soften).convert("RGBA" if a else "RGB")
        if a: img.putalpha(a)
    if args.mirror:
        x0, x1 = flat_spots(img, 0, round(img.width * args.mirror))
        half = img.crop((x0, 0, x1, img.height))
        img = Image.new(half.mode, (half.width * 2, half.height))
        img.paste(half, (0, 0)); img.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (half.width, 0))
    if args.tile_on_gaps: img = cut_on_gaps(img)
    if args.tileable: img = crossfade_edges(img, max(64, img.width // 16))
    width = args.width or round(img.width * args.height / img.height)
    img = img.resize((width, args.height), Image.LANCZOS)
    if args.jpg: img.save(args.out + ".jpg", quality=88, optimize=True)
    else: img.save(args.out + ".png", optimize=True)
    print("wrote", args.out, img.size)


def atlas(args):
    names = args.names.split(",")
    hits = dict((n, tuple(float(v) for v in f.split(","))) for n, f in (h.split("=") for h in args.hit or []))
    src = clean_alpha(Image.open(args.input))
    items = [src.crop(b) for b in find_figures(src, len(names))]
    k = args.max_size / max(max(i.size) for i in items)
    items = [i.resize((max(1, round(i.width * k)), max(1, round(i.height * k))), Image.LANCZOS) for i in items]
    pad = 4
    cw, ch = max(i.width for i in items) + pad, max(i.height for i in items) + pad
    cols = min(4, len(items))
    sheet = Image.new("RGBA", (cw * cols, ch * -(-len(items) // cols)))
    manifest = {}
    for n, (name, it) in enumerate(zip(names, items)):
        x = (n % cols) * cw + (cw - it.width) // 2
        y = (n // cols) * ch + ch - it.height - pad // 2  # every item sits on its cell's baseline
        sheet.paste(it, (x, y))
        fw, fh = hits.get(name, (0.7, 0.75))
        hw, hh = round(it.width * fw), round(it.height * fh)
        manifest[name] = {"frame": {"x": x, "y": y, "w": it.width, "h": it.height},
                          "hit": {"x": (it.width - hw) // 2, "y": it.height - hh, "w": hw, "h": hh}}
    sheet.save(args.out + ".png", optimize=True)
    json.dump(manifest, open(args.out + ".json", "w"), indent=1)
    print("wrote", args.out + ".png", sheet.size, {n: (m["frame"]["w"], m["frame"]["h"]) for n, m in manifest.items()})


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
    l = sub.add_parser("layer")
    l.add_argument("input"); l.add_argument("--height", type=int, required=True); l.add_argument("--width", type=int)
    l.add_argument("--tileable", action="store_true"); l.add_argument("--mirror", type=float); l.add_argument("--tile-on-gaps", action="store_true")
    l.add_argument("--crop-top", type=float); l.add_argument("--soften", type=float, help="0..1: pull the colours toward a calmer, less saturated look"); l.add_argument("--jpg", action="store_true"); l.add_argument("--out", required=True)
    l.set_defaults(fn=layer)
    t = sub.add_parser("atlas")
    t.add_argument("input"); t.add_argument("--names", required=True); t.add_argument("--max-size", type=int, default=320)
    t.add_argument("--hit", action="append"); t.add_argument("--out", required=True)
    t.set_defaults(fn=atlas)
    a = p.parse_args()
    a.fn(a)
