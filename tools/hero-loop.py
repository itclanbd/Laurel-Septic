"""Render a seamless Ken Burns loop from still photos; raw RGB frames go to stdout."""
import sys
from PIL import Image

PHOTOS = sys.argv[1]
W, H, FPS = 1280, 720, 30
SEG, FADE = 5.0, 1.0          # each shot is on screen 5 s, crossfades take 1 s
STEP = SEG - FADE

# (file, zoom start, zoom end, focus start (fx, fy), focus end) -- focus is the crop centre, 0..1
SHOTS = [
    ("hero-pumping.jpg",    1.00, 1.10, (0.55, 0.50), (0.62, 0.55)),
    ("tank-fiberglass.jpg", 1.12, 1.00, (0.58, 0.45), (0.52, 0.42)),
    ("truck-hoses.jpg",     1.00, 1.10, (0.60, 0.50), (0.52, 0.48)),
    ("tank-gravel-bed.jpg", 1.10, 1.00, (0.48, 0.62), (0.56, 0.58)),
]
imgs = [Image.open(f"{PHOTOS}/{f}").convert("RGB") for f, *_ in SHOTS]


def ease(t):
    return t * t * (3 - 2 * t)


def shot_frame(k, u):
    """Shot k at local time u seconds (0..SEG)."""
    im = imgs[k]
    _, z0, z1, (ax, ay), (bx, by) = SHOTS[k]
    t = max(0.0, min(1.0, u / SEG))
    z = z0 + (z1 - z0) * t
    fx, fy = ax + (bx - ax) * t, ay + (by - ay) * t
    iw, ih = im.size
    # largest 16:9 box that fits, then shrink by zoom
    bw = min(iw, ih * W / H) / z
    bh = bw * H / W
    cx = min(max(fx * iw, bw / 2), iw - bw / 2)
    cy = min(max(fy * ih, bh / 2), ih - bh / 2)
    return im.resize((W, H), Image.BICUBIC, box=(cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2))


def frame(T):
    n = len(SHOTS)
    layers = []
    for k in range(n + 1):           # shot n is shot 0 again, fading in at the end
        start = k * STEP
        u = T - start
        if 0 <= u < SEG:
            layers.append((k % n, u, start))
    base_k, base_u, _ = layers[0]
    out = shot_frame(base_k, base_u)
    for k, u, start in layers[1:]:
        a = ease(min(1.0, u / FADE))
        out = Image.blend(out, shot_frame(k, u), a)
    return out


total_end = len(SHOTS) * STEP + FADE   # 17 s; output 1..17 so the loop point is seamless
nframes = int(round((total_end - FADE) * FPS))
out = sys.stdout.buffer
for i in range(nframes):
    out.write(frame(FADE + i / FPS).tobytes())
