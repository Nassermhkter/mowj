#!/usr/bin/env python3
"""Draw the brand logo files in client/public/brand/ (logo.svg, mark.svg, favicon.svg, mark.png).

Usage: python3 scripts/make-logo.py ["Loose Thread"]   (needs: pip install fonttools pillow cairosvg)
The wordmark text is converted to outlines from client/public/fonts/fraunces-wall.ttf so the
SVG needs no font. Colours come from the values below (keep them in sync with brand.config.ts).
"""
import os
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client", "public", "brand")
FONT = os.path.join(ROOT, "client", "public", "fonts", "fraunces-wall.ttf")
INK = "#1E1D1B"
RUST = "#A4462B"
PLASTER = "#E7E2DA"

# A wooden-hanger outline whose hook unwinds into a loose thread (64 × 64 box).
HANGER = (
    "M32 25.5 V21.2 C32 18.4 34.6 16.6 37 17.6 C39.6 18.7 39.8 22.4 37.2 23.6"  # hook
    " M32 25.5 L9.5 40.2 C7.2 41.7 8.2 44.6 10.9 44.6 H53.1 C55.8 44.6 56.8 41.7 54.5 40.2 Z"  # shoulders
)
THREAD = "M37 17.6 C40.5 12.5 45.5 15.4 48.5 11.6 C51.2 8.2 54.6 9.6 57 7.4"


def mark_svg(size=64, bg=None):
    rect = f'<rect width="64" height="64" rx="14" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">{rect}'
        f'<path d="{HANGER}" fill="none" stroke="{INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="{THREAD}" fill="none" stroke="{RUST}" stroke-width="2.4" stroke-linecap="round"/></svg>'
    )


def text_path(text, font_path, units_height=100.0):
    font = TTFont(font_path)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    scale = units_height / upm
    asc = font["hhea"].ascent
    x = 0.0
    parts = []
    for ch in text:
        gname = cmap.get(ord(ch))
        if gname is None:
            continue
        pen = SVGPathPen(gs)
        tpen = TransformPen(pen, (scale, 0, 0, -scale, x, asc * scale))
        gs[gname].draw(tpen)
        d = pen.getCommands()
        if d:
            parts.append(d)
        x += gs[gname].width * scale
    # cap height box: from ascent line to baseline
    return " ".join(parts), x, asc * scale


def main():
    text = sys.argv[1] if len(sys.argv) > 1 else "Loose Thread"
    os.makedirs(OUT, exist_ok=True)
    d, width, baseline = text_path(text, FONT)
    # Wordmark: mark on the left, text on the right, aligned on cap height.
    cap = 0.70 * 100  # Fraunces cap height ≈ 0.7 em
    mark_size = cap * 1.5
    pad = 8
    top = baseline - cap / 2 - mark_size / 2 - pad
    gap = 16
    total_w = mark_size + gap + width + pad
    h = mark_size + pad * 2
    logo = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top:.1f} {total_w:.1f} {h:.1f}" width="{total_w:.0f}" height="{h:.0f}" role="img" aria-label="{text}">'
        f'<g transform="translate(0 {top + pad:.1f}) scale({mark_size / 64:.4f})">'
        f'<path d="{HANGER}" fill="none" stroke="{INK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="{THREAD}" fill="none" stroke="{RUST}" stroke-width="3.2" stroke-linecap="round"/></g>'
        f'<path transform="translate({mark_size + gap:.1f} 0)" fill="{INK}" d="{d}"/></svg>'
    )
    with open(os.path.join(OUT, "logo.svg"), "w") as f:
        f.write(logo)
    with open(os.path.join(OUT, "mark.svg"), "w") as f:
        f.write(mark_svg())
    with open(os.path.join(OUT, "favicon.svg"), "w") as f:
        f.write(mark_svg(bg=PLASTER))
    try:
        import cairosvg

        cairosvg.svg2png(bytestring=mark_svg(512, bg=PLASTER).encode(), write_to=os.path.join(OUT, "mark.png"), output_width=512, output_height=512)
        cairosvg.svg2png(bytestring=mark_svg(180, bg=PLASTER).encode(), write_to=os.path.join(OUT, "apple-touch-icon.png"), output_width=180, output_height=180)
    except Exception as e:  # cairosvg is optional
        print("PNG export skipped:", e)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
