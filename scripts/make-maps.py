#!/usr/bin/env python3
"""Prepare the showroom pictures and textures in client/public/scene/.

Usage: python3 scripts/make-maps.py --src <folder of transparent PNGs> [--only <file-stem>] [--textures]

For every transparent PNG in --src it trims the empty border, centres hanging pieces
on their hook / strap (prefixes j- and b-), bleeds edge colours so no white fringe
shows, and writes client/public/scene/pieces/<stem>.webp (1024 px) plus <stem>-sm.webp
(512 px, used on phones). --textures rebuilds the plaster, oak, floor, pegboard and
kraft textures in client/public/scene/textures/. Needs: pip install pillow numpy
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PIECES = os.path.join(ROOT, "client", "public", "scene", "pieces")
OUT_TEX = os.path.join(ROOT, "client", "public", "scene", "textures")


def bleed_edges(im: Image.Image) -> Image.Image:
    """Replace the colour of half-transparent edge pixels with nearby solid colour."""
    a = np.asarray(im).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3:4] / 255.0
    solid = (alpha > 0.9).astype(np.float32)
    acc = rgb * solid
    w = solid.copy()
    for radius in (2, 6, 14):
        acc_b = np.asarray(Image.fromarray(np.clip(acc, 0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(radius))).astype(np.float32)
        w_b = np.asarray(Image.fromarray((w[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(radius))).astype(np.float32)[..., None] / 255.0
        fill = acc_b / np.maximum(w_b, 1e-3)
        need = (solid < 0.5) & (w_b > 0.02)
        rgb = np.where(need, fill, rgb)
    # Slightly tighten the alpha so soft halos from the generator disappear.
    alpha = np.clip((alpha - 0.08) / 0.92, 0, 1)
    out = np.concatenate([rgb, alpha * 255.0], axis=-1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def prepare_piece(path: str) -> None:
    stem = os.path.splitext(os.path.basename(path))[0]
    im = Image.open(path).convert("RGBA")
    alpha = np.asarray(im)[..., 3]
    ys, xs = np.where(alpha > 48)  # ignore faint generator shadows
    if len(xs) == 0:
        print("skip (empty)", stem)
        return
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    im = im.crop((x0, y0, x1, y1))
    alpha = np.asarray(im)[..., 3]
    w, h = im.size
    if stem.startswith(("j-", "b-")):
        # Centre on the hook / strap top: mean x of solid pixels in the top 2% rows.
        top_rows = alpha[: max(2, int(h * 0.02))]
        cols = np.where(top_rows.max(axis=0) > 60)[0]
        hook_x = float(cols.mean()) if len(cols) else w / 2
        half = max(hook_x, w - hook_x)
        canvas = Image.new("RGBA", (int(round(half * 2)), h), (0, 0, 0, 0))
        canvas.paste(im, (int(round(half - hook_x)), 0))
        im = canvas
    # Small transparent margin so mip-mapping never smears the edge.
    w, h = im.size
    pad = int(max(w, h) * 0.012) + 2
    canvas = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad))
    im = bleed_edges(canvas)
    os.makedirs(OUT_PIECES, exist_ok=True)
    for suffix, size in (("", 1024), ("-sm", 512)):
        copy = im.copy()
        copy.thumbnail((size, size), Image.LANCZOS)
        copy.save(os.path.join(OUT_PIECES, f"{stem}{suffix}.webp"), "WEBP", quality=86, method=6)
    print("piece", stem, im.size)


def periodic_noise(n: int, scale: float, seed: int) -> np.ndarray:
    """Tileable fractal noise in 0..1 built in the frequency domain."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal((n, n))
    f = np.fft.fftfreq(n)
    fx, fy = np.meshgrid(f, f)
    r = np.sqrt(fx ** 2 + fy ** 2) + 1e-6
    spectrum = np.fft.fft2(white) / (r ** scale)
    spectrum[0, 0] = 0
    out = np.real(np.fft.ifft2(spectrum))
    out = (out - out.min()) / (out.max() - out.min())
    return out


def hex_rgb(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def save_tex(name: str, arr: np.ndarray, quality: int = 84) -> None:
    os.makedirs(OUT_TEX, exist_ok=True)
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(os.path.join(OUT_TEX, name), "WEBP", quality=quality, method=6)
    print("texture", name)


def make_textures() -> None:
    n = 1024
    # Plaster: near-white luminance variation (multiplied by the wall colour in the shader).
    big = periodic_noise(n, 1.9, 1)
    fine = periodic_noise(n, 1.1, 2)
    plaster = 0.93 + (big - 0.5) * 0.07 + (fine - 0.5) * 0.035
    save_tex("plaster.webp", np.repeat((plaster * 255)[..., None], 3, axis=-1))

    # Oak: warm, quiet grain along x, tileable (long soft bands plus fine pores).
    y = np.linspace(0, 1, n, endpoint=False)[:, None]
    warp = periodic_noise(n, 2.6, 3)
    ring = np.sin((y * 22 + warp * 1.6) * 2 * np.pi)
    streak = np.sin((y * 160 + periodic_noise(n, 1.4, 10) * 3.0) * 2 * np.pi)
    fleck = periodic_noise(n, 0.6, 4)
    t = 0.55 + 0.1 * ring + 0.05 * streak + 0.1 * (fleck - 0.5)
    lo, hi = hex_rgb("#A47A50"), hex_rgb("#CBA57C")
    oak = lo + (hi - lo) * np.clip(t, 0, 1)[..., None]
    save_tex("oak.webp", oak)

    # Floor: warm polished concrete, very soft.
    f1 = periodic_noise(n, 2.0, 5)
    f2 = periodic_noise(n, 1.0, 6)
    floor = 0.9 + (f1 - 0.5) * 0.12 + (f2 - 0.5) * 0.05
    save_tex("floor.webp", np.repeat((floor * 255)[..., None], 3, axis=-1))

    # Pegboard tile: oak-toned board with one dark hole per 128 px tile (repeat it on the board).
    m = 128
    yy, xx = np.mgrid[0:m, 0:m]
    d = np.sqrt((xx - m / 2) ** 2 + (yy - m / 2) ** 2)
    hole = np.clip((d - 13) / 3.0, 0, 1)
    rim = np.exp(-((d - 16.5) ** 2) / 6.0) * 0.08
    board = hex_rgb("#C7A57D") * (0.97 + periodic_noise(m, 1.3, 7)[..., None] * 0.05)
    dark = hex_rgb("#2A2019")
    peg = dark + (board - dark) * hole[..., None] - rim[..., None] * 255
    save_tex("pegboard.webp", peg, 90)

    # Kraft paper for hang tags.
    k = 512
    paper = periodic_noise(k, 1.2, 8)
    fib = periodic_noise(k, 0.4, 9)
    kraft = hex_rgb("#CDB08A") * (0.94 + (paper - 0.5) * 0.1 + (fib - 0.5) * 0.06)[..., None]
    save_tex("kraft.webp", kraft)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", help="folder with transparent PNG pictures")
    ap.add_argument("--only", help="process one file stem only")
    ap.add_argument("--textures", action="store_true", help="rebuild the textures")
    args = ap.parse_args()
    if not args.src and not args.textures:
        ap.print_help()
        sys.exit(1)
    if args.src:
        for f in sorted(os.listdir(args.src)):
            if not f.lower().endswith(".png"):
                continue
            if args.only and os.path.splitext(f)[0] != args.only:
                continue
            prepare_piece(os.path.join(args.src, f))
    if args.textures:
        make_textures()


if __name__ == "__main__":
    main()
