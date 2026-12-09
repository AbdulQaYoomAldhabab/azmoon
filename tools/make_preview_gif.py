# Builds docs/preview.gif from the clip sprite sheets. Needs Pillow and ffmpeg.
# Usage: python3 tools/make_preview_gif.py . docs/preview.gif
import sys, os, subprocess
from PIL import Image, ImageDraw, ImageFont

repo, out = sys.argv[1], sys.argv[2]
clips = [("wave", "Wave", 10, 2), ("dance", "Dance", 10, 3), ("moonwalk", "Moonwalk", 10, 2),
         ("spin", "Spin jump", 12, 2), ("laugh", "Laugh", 10, 2), ("headPop", "Head pop", 10, 1),
         ("headRoll", "Runaway skull", 10, 1), ("headCatch", "Got it!", 10, 1),
         ("collapse", "Fall apart…", 10, 1), ("reassemble", "…and rebuild", 10, 1),
         ("runRight", "Run", 14, 3), ("sleep", "Nap", 6, 2)]
W, H = 400, 400
BG = (246, 239, 226)
SCALE = 0.85
font = None
for p in ["/System/Library/Fonts/SFNSRounded.ttf", "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",
          "/System/Library/Fonts/Helvetica.ttc"]:
    if os.path.exists(p):
        font = ImageFont.truetype(p, 26); break

tmp = os.path.join(os.path.dirname(out), "gif_frames"); os.makedirs(tmp, exist_ok=True)
for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
n = 0
OUT_FPS = 20
for name, label, fps, loops in clips:
    sheet = Image.open(os.path.join(repo, "assets/clips", name + ".png")).convert("RGBA")
    cw, ch = 384, sheet.height
    count = sheet.width // cw
    cells = [sheet.crop((i * cw, 0, (i + 1) * cw, ch)) for i in range(count)]
    cells = [c.resize((int(cw * SCALE), int(ch * SCALE)), Image.LANCZOS) for c in cells]
    seq = cells * loops
    hold = max(1, round(OUT_FPS / fps))
    for c in seq:
        frame = Image.new("RGBA", (W, H), BG + (255,))
        # ground shadow
        d = ImageDraw.Draw(frame)
        d.ellipse((W/2 - 90, 330, W/2 + 90, 350), fill=(225, 214, 194, 255))
        frame.alpha_composite(c, ((W - c.width) // 2, 345 - c.height + int(10 * SCALE)))
        d = ImageDraw.Draw(frame)
        tw = d.textlength(label, font=font)
        d.text(((W - tw) / 2, 362), label, fill=(90, 70, 50), font=font)
        for _ in range(hold):
            frame.convert("RGB").save(os.path.join(tmp, f"f{n:05d}.png")); n += 1
print("frames", n)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(OUT_FPS), "-i", os.path.join(tmp, "f%05d.png"),
                "-vf", "split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a",
                "-loop", "0", out], check=True)
print(out, os.path.getsize(out) // 1024, "KB")
