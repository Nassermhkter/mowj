#!/usr/bin/env python3
"""Re-render the still posters of the showroom (shown instantly while 3D loads, and as the fallback).
Usage: python3 scripts/make-posters.py [http://localhost:3000]   (needs: pip install playwright pillow; playwright install chromium)
Run it with the dev server up after you change walls, pieces or colours. It opens /?hq in a
software-GPU Chromium, waits for the 3D room, hides the floating buttons and writes
client/public/scene/poster-desktop.webp (1920x1200) and poster-mobile.webp (780x1688).
"""
import asyncio
import io
import os
import sys

from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client", "public", "scene")
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
SHOTS = [
    ("poster-desktop.webp", {"width": 1920, "height": 1200}, 1, False),
    ("poster-mobile.webp", {"width": 390, "height": 844}, 2, True),
]


async def main(base: str) -> None:
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        for name, viewport, scale, mobile in SHOTS:
            ctx = await browser.new_context(viewport=viewport, device_scale_factor=scale, is_mobile=mobile, has_touch=mobile)
            page = await ctx.new_page()
            await page.goto(base.rstrip("/") + "/?hq", wait_until="domcontentloaded")
            await page.wait_for_function("window.__showroomReady === true", timeout=180_000)
            await page.add_style_tag(content="[data-ui], [data-sonner-toaster] { visibility: hidden !important; }")
            await page.wait_for_timeout(2500)
            png = await page.screenshot()
            Image.open(io.BytesIO(png)).convert("RGB").save(os.path.join(OUT, name), "WEBP", quality=82, method=6)
            print("wrote", os.path.join(OUT, name))
            await ctx.close()
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"))
