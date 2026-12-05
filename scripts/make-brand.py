"""Derive transparent Connect logo assets from apps/courier/public/brand/connect-logo.jpg (run: python scripts/make-brand.py).
Needs Pillow. Output: connect-logo.png (loop + wordmark), connect-mark.png (loop only), connect-icon.png (180px, off-white tile)."""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "apps" / "courier" / "public" / "brand"
src = Image.open(OUT / "connect-logo.jpg").convert("RGB")
BG = (246, 245, 241)


def key(img: Image.Image) -> Image.Image:
    """Soft-key the off-white background to transparency."""
    px = img.load()
    rgba = Image.new("RGBA", img.size)
    out = rgba.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b = px[x, y]
            d = max(abs(r - BG[0]), abs(g - BG[1]), abs(b - BG[2]))
            a = max(0, min(255, int((d - 6) * 255 / 40)))
            out[x, y] = (r, g, b, a)
    return rgba


def save(box, name, pad=14):
    c = key(src.crop(box))
    bbox = c.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox()
    c = c.crop(bbox)
    canvas = Image.new("RGBA", (c.width + pad * 2, c.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(c, (pad, pad))
    canvas.save(OUT / name, optimize=True)
    return canvas


save((200, 280, 830, 760), "connect-logo.png")
mark = save((300, 280, 720, 620), "connect-mark.png")
# separate layers for the animated logo: teal loop and orange arrow (same size as connect-mark.png)
loop, arrow = mark.copy(), mark.copy()
lp, ap, mp = loop.load(), arrow.load(), mark.load()
for y in range(mark.height):
    for x in range(mark.width):
        r, g, b, a = mp[x, y]
        if a and r > b:
            lp[x, y] = (r, g, b, 0)
        else:
            ap[x, y] = (r, g, b, 0)
loop.save(OUT / "connect-mark-loop.png", optimize=True)
arrow.save(OUT / "connect-mark-arrow.png", optimize=True)
tile = Image.new("RGBA", (180, 180), BG + (255,))
m = mark.copy()
m.thumbnail((140, 140))
tile.alpha_composite(m, ((180 - m.width) // 2, (180 - m.height) // 2))
tile.save(OUT / "connect-icon.png")
