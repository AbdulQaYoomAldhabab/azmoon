"""Synthesises عَظْمون's cartoon sound effects into assets/sfx/*.wav (no external samples)."""
import wave, numpy as np
SR = 44100
rng = np.random.default_rng(7)

def t(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.1):
    e = np.ones(n); ai = max(1, int(SR * a)); ri = max(1, int(SR * r))
    e[:ai] = np.linspace(0, 1, ai); e[-ri:] *= np.linspace(1, 0, ri); return e
def sweep(f0, f1, d, shape=np.sin):
    f = np.geomspace(f0, f1, int(SR * d)); return shape(2 * np.pi * np.cumsum(f) / SR)
def tri(x): return 2 / np.pi * np.arcsin(np.sin(x))
def bp(x, lo, hi):   # crude FFT band-pass
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))
def save(name, x, vol=0.8):
    x = x / (np.max(np.abs(x)) + 1e-9) * vol
    with wave.open(f'assets/sfx/{name}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())

def clack(d=0.03, lo=1800, hi=5000):
    n = int(SR * d); x = bp(rng.standard_normal(n), lo, hi) * np.exp(-np.arange(n) / (SR * 0.006))
    x += 0.6 * np.sin(2 * np.pi * rng.uniform(900, 1400) * np.arange(n) / SR) * np.exp(-np.arange(n) / (SR * 0.01))
    return x
def place(total, items):
    out = np.zeros(int(SR * total))
    for at, s in items:
        i = int(SR * at); out[i:i + len(s)] += s[:len(out) - i]
    return out

# pop – appearing
x = sweep(380, 1100, 0.09); save('pop', x * env(len(x), 0.002, 0.05), 0.6)
# boing – landings / jumps
d = 0.45; tt = t(d); f = 160 + 360 * (1 - np.exp(-tt * 9)) + 40 * np.sin(2 * np.pi * 14 * tt) * np.exp(-tt * 4)
x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5.5); save('boing', x, 0.7)
# rattle – bones clattering
save('rattle', place(0.6, [(i * 0.045 + rng.uniform(0, 0.02), clack() * rng.uniform(.5, 1)) for i in range(12)]), 0.75)
# crumble – falling apart (denser, lower)
save('crumble', place(0.9, [(rng.uniform(0, 0.75), clack(0.04, 900, 3500) * rng.uniform(.4, 1)) for _ in range(26)]), 0.8)
# step – bony footstep
save('step', clack(0.04, 700, 2600), 0.45)
# whoosh – spins / fast moves
n = int(SR * 0.45); nz = rng.standard_normal(n); out = np.zeros(n); seg = n // 18
for k in range(18):
    c = 400 + 2200 * np.sin(np.pi * k / 18); out[k*seg:(k+1)*seg] = bp(nz[k*seg:(k+1)*seg], c * .6, c * 1.4)
save('whoosh', out * np.sin(np.linspace(0, np.pi, n)), 0.5)
# slide – slide whistle going down (dropping in)
x = sweep(1500, 330, 0.65, tri); save('slide', x * env(len(x), 0.01, 0.08), 0.5)
# slideup – slide whistle going up (being lifted / jumping away)
x = sweep(330, 1400, 0.5, tri); save('slideup', x * env(len(x), 0.01, 0.08), 0.5)
# thud – landing after being dropped
tt = t(0.35); x = np.sin(2 * np.pi * (70 + 60 * np.exp(-tt * 20)) * tt) * np.exp(-tt * 9) + 0.3 * bp(rng.standard_normal(len(tt)), 80, 600) * np.exp(-tt * 18)
save('thud', x, 0.9)
# giggle – chipmunk "he-he-he"
syl = []
for k, f0 in enumerate([620, 600, 570, 540, 520, 480]):
    d = 0.075; tt = t(d); ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.04 * np.sin(2 * np.pi * 30 * tt))) / SR
    src = sum(np.sin(h * ph) / h for h in range(1, 9))
    v = bp(src, 500, 3200) * np.sin(np.linspace(0, np.pi, len(tt))) ** 0.7
    syl.append((k * 0.115, v))
save('giggle', place(0.8, syl), 0.6)
# yelp – "eek!" when grabbed
d = 0.35; tt = t(d); f0 = 700 + 500 * np.sin(np.pi * tt / d); ph = 2 * np.pi * np.cumsum(f0) / SR
src = sum(np.sin(h * ph) / h for h in range(1, 7)); save('yelp', bp(src, 600, 4000) * env(len(tt), 0.01, 0.12), 0.55)
# tada – little fanfare
notes = [523, 659, 784, 1046]; parts = []
for i, fq in enumerate(notes):
    tt = t(0.32 if i == 3 else 0.12); parts.append((i * 0.09, (tri(2 * np.pi * fq * tt) + 0.3 * np.sin(4 * np.pi * fq * tt)) * np.exp(-tt * 6)))
save('tada', place(0.6, parts), 0.5)
# sparkle – twinkles
save('sparkle', place(0.7, [(i * 0.07, np.sin(2 * np.pi * fq * t(0.25)) * np.exp(-t(0.25) * 14)) for i, fq in enumerate([1568, 2093, 1760, 2637, 2349, 3136])]), 0.35)
# dizzy – wobbly descending tweets
tt = t(0.9); f = 900 - 300 * tt + 120 * np.sin(2 * np.pi * 7 * tt); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.02, 0.2)
save('dizzy', x, 0.4)
print('ok')
