# Draws the tab icons (favicon.ico, favicon-32.png, favicon.svg, apple-touch-icon.png) from pixel Muzi:
# a square head-and-shoulders crop of tools/muzi-chibi.png on the site's navy, kept crisp at every size.
# Usage: python3 tools/favicon.py      (needs Pillow)
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAVY = (13, 18, 36, 255)

sprite = Image.open(os.path.join(ROOT, "tools", "muzi-chibi.png")).convert("RGBA")
face = sprite.crop((0, 0, sprite.width, sprite.width))        # top square: hair, face, shoulders

def icon(size):
    """face centered on navy; whole-number pixel scale when it fits, smooth downscale for tiny sizes"""
    room = size * 0.9
    k = int(room // face.width)
    art = face.resize((face.width * k, face.height * k), Image.NEAREST) if k >= 1 else \
          face.resize((round(room), round(room)), Image.LANCZOS)
    im = Image.new("RGBA", (size, size), NAVY)
    im.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2 + (size - art.height) % 2))
    return im

icon(32).save(os.path.join(ROOT, "favicon-32.png"))
icon(180).convert("RGB").save(os.path.join(ROOT, "apple-touch-icon.png"))
icon(64).save(os.path.join(ROOT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
              append_images=[icon(16), icon(32), icon(48)])

# SVG: one <rect> per pixel, so it scales perfectly
n, pad = face.width, 2
rects = []
for y in range(n):
    for x in range(n):
        r, g, b, a = face.getpixel((x, y))
        if a: rects.append(f'<rect x="{x + pad}" y="{y + pad}" width="1.02" height="1.02" fill="#{r:02x}{g:02x}{b:02x}"/>')
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n + 2 * pad} {n + 2 * pad}" shape-rendering="crispEdges">'
       f'<rect width="{n + 2 * pad}" height="{n + 2 * pad}" fill="#0d1224"/>' + "".join(rects) + "</svg>\n")
open(os.path.join(ROOT, "favicon.svg"), "w").write(svg)
print("saved favicon.ico, favicon-32.png, favicon.svg, apple-touch-icon.png")
