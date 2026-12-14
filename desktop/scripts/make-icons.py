"""
Builds the PC app's icons from the brand master (public/brand/husky-mark-blue.png,
the husky head mark on transparency; DESIGN.md: "Use its compact head mark in
navigation and app icons").

    python desktop/scripts/make-icons.py      (needs Pillow)

Writes, all committed:
    desktop/build/icon.ico            Windows app + installer icon, 16-256 px
    desktop/build/icon.png            1024 px, transparent (Linux, fallbacks)
    desktop/build/icon.icns           macOS: the head on a white rounded tile, as macOS expects
    desktop/build/tray.ico            Windows tray, 16/20/24/32 px
    desktop/build/tray.png    macOS menu bar (16 px) and @2x (32 px)
    desktop/src/renderer/assets/husky-mark.png   256 px, for the app's own screens

Every size is resampled from the master (Lanczos) and the small ones are
sharpened a touch, so 16 and 24 px stay crisp instead of being a blur of a
256 px bitmap that Windows shrank on the fly.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "public" / "brand" / "husky-mark-blue.png"
BUILD = ROOT / "desktop" / "build"
ASSETS = ROOT / "desktop" / "src" / "renderer" / "assets"


def square_mark(margin: float) -> Image.Image:
    """The mark cropped to its pixels, centred on a transparent square with `margin` on each side."""
    src = Image.open(MASTER).convert("RGBA")
    bbox = src.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    mark = src.crop(bbox)
    side = int(max(mark.size) * (1 + 2 * margin))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(mark, ((side - mark.width) // 2, (side - mark.height) // 2), mark)
    return canvas


def sized(master: Image.Image, px: int) -> Image.Image:
    out = master.resize((px, px), Image.Resampling.LANCZOS)
    if px <= 48:
        out = out.filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=1))
    return out


def mac_tile(master: Image.Image, px: int = 1024) -> Image.Image:
    """macOS Big Sur+ grid: an 824 px rounded tile on a 1024 canvas, soft shadow, art inset."""
    scale = px / 1024
    tile = int(824 * scale)
    radius = int(185 * scale)
    canvas = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    offset = (px - tile) // 2

    shadow = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (offset, offset + int(10 * scale), offset + tile, offset + tile + int(10 * scale)),
        radius,
        fill=(0, 0, 0, 70),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(int(14 * scale))))

    body = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle((offset, offset, offset + tile, offset + tile), radius, fill=(255, 255, 255, 255))
    canvas.alpha_composite(body)

    art = int(tile * 0.84)
    head = master.resize((art, art), Image.Resampling.LANCZOS)
    canvas.alpha_composite(head, ((px - art) // 2, (px - art) // 2 + int(6 * scale)))
    return canvas


def main() -> None:
    BUILD.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)

    app = square_mark(margin=0.03)
    big = sized(app, 1024)
    big.save(BUILD / "icon.png")

    ico_sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
    frames = [sized(app, s) for s in ico_sizes]
    frames[-1].save(BUILD / "icon.ico", format="ICO", sizes=[(s, s) for s in ico_sizes], append_images=frames[:-1])

    tray_sizes = [16, 20, 24, 32]
    tray = [sized(app, s) for s in tray_sizes]
    tray[-1].save(BUILD / "tray.ico", format="ICO", sizes=[(s, s) for s in tray_sizes], append_images=tray[:-1])
    sized(app, 16).save(BUILD / "tray.png")
    sized(app, 32).save(BUILD / "tray@2x.png")

    tile = mac_tile(app)
    tile.save(BUILD / "icon.icns", format="ICNS")

    sized(app, 256).save(ASSETS / "husky-mark.png", optimize=True)
    print("icons written to", BUILD, "and", ASSETS)


if __name__ == "__main__":
    main()
