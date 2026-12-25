"""Turns the renders in art/out into the app's pictures. python art/pack.py [piece ...]"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

out = Path("art/out")
for name in ("hero", "hero-tall"):
    if (out / f"{name}.png").exists():
        Image.open(out / f"{name}.png").convert("RGB").save(f"src/assets/{name}.webp", quality=84, method=6)
if (out / "board.png").exists():
    Image.open(out / "board.png").convert("RGB").save("src/assets/board.webp", quality=74, method=6)
if (out / "icon.png").exists():
    icon = Image.open(out / "icon.png").convert("RGB")
    for name, size in (("icon-512", 512), ("apple-touch-icon", 180), ("favicon", 64)):
        icon.resize((size, size), Image.LANCZOS).save(f"public/{name}.png", optimize=True)

# New pieces: a tight dark halo and a soft contact shadow, as the kit's own pieces have.
for name in sys.argv[1:]:
    art = Image.open(out / f"{name}.png").convert("RGBA")
    alpha = art.getchannel("A")
    def shade(radius, strength, dy=0):
        layer = Image.new("RGBA", art.size, (0, 0, 0, 0))
        mask = alpha.point(lambda v: int(v * strength)).filter(ImageFilter.GaussianBlur(radius))
        layer.paste((0, 0, 0, 255), (0, dy), mask)
        return layer
    page = Image.new("RGBA", art.size, (0, 0, 0, 0))
    page.alpha_composite(shade(14, 0.5, 12))
    page.alpha_composite(shade(5, 0.5 if "white" in name else 0.3))
    page.alpha_composite(art)
    page.resize((288, 288), Image.LANCZOS).save(f"src/assets/pieces/{name}.webp", quality=92, method=6)
