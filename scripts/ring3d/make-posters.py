"""Renders The Ring's still pictures (templates/the-ring/assets/ring-<metal>-<stone>.webp) from the same 3D ring the
invitation draws, so the editor, thumbnails and devices without WebGL show the same ring. Needs a local server on :8811
serving the repository (python3 -m http.server 8811) and Playwright with Chromium.
Run: python3 scripts/ring3d/make-posters.py [path-to-chromium]"""
import asyncio, io, sys
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

BASE = 'http://localhost:8811'
OUT = Path(__file__).resolve().parents[2] / 'templates' / 'the-ring' / 'assets'
HARNESS = '''<!doctype html><meta charset="utf-8">
<body style="margin:0;background:transparent">
<div id="h" style="position:relative;width:700px;height:700px"></div>
<script type="module">
import { mountRing } from "/vendor/ring3d.js";
window.ring = mountRing(document.getElementById("h"), { metal: "gold", stone: "diamond", engrave: "", onReady() { window.ready = true; } });
window.ring.setPose({ rx: -1.05, ry: 0.5, rz: 0, x: 0, y: -0.12, s: 1.08, spin: 0, link: 0 });
</script></body>'''

async def run():
    OUT.mkdir(parents=True, exist_ok=True)
    exe = sys.argv[1] if len(sys.argv) > 1 else None
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=exe, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        page = await browser.new_page(viewport={'width': 700, 'height': 700})
        await page.route(BASE + '/__posters', lambda r: r.fulfill(status=200, content_type='text/html', body=HARNESS))
        await page.goto(BASE + '/__posters')
        await page.wait_for_function('window.ready === true', timeout=60000)
        for metal in ('gold', 'rose', 'platinum'):
            for stone in ('diamond', 'none'):
                await page.evaluate(f"ring.setOptions({{metal:'{metal}', stone:'{stone}'}})")
                await page.wait_for_timeout(2500)
                png = await page.screenshot(omit_background=True)
                img = Image.open(io.BytesIO(png)).convert('RGBA').resize((560, 560), Image.LANCZOS)
                img.save(OUT / f'ring-{metal}-{stone}.webp', 'WEBP', quality=86, method=6)
                print('wrote', f'ring-{metal}-{stone}.webp')
        await browser.close()

asyncio.run(run())
