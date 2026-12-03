"""
Dorsos de Cómics · Marvel y DC: diseño propio al estilo de viñeta (trama de puntos, rayos y onomatopeya), sin logos
de las editoriales. Renderizado con Chrome sin ventana y guardado como JPG 630×880 en public/backs/:

    comics.jpg          genérico (amarillo)
    comics-marvel.jpg   cartas de Marvel (rojo)   → backVariant() = 'marvel'
    comics-dc.jpg       cartas de DC (azul)        → backVariant() = 'dc'

    python scripts/comics-backs.py            # usa CHROME_BIN o la ruta normal de Chrome en Windows

Después de añadir un dorso nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
"""
import math
import os
import subprocess
import sys
import tempfile

from PIL import Image

W, H = 630, 880
CX, CY = W / 2, 400

VARIANTS = {
    'comics': {'bg': '#f5c518', 'bg2': '#e8a10c', 'dots': '#c9480f', 'ray': '#ffe066', 'burst': '#e23636',
               'burst2': '#ffffff', 'word': '#e23636', 'ink': '#111111', 'band': '#111111', 'label': 'MARVEL · DC'},
    'comics-marvel': {'bg': '#d8232a', 'bg2': '#8e0f14', 'dots': '#5c070b', 'ray': '#f0464c', 'burst': '#ffd23f',
                      'burst2': '#ffffff', 'word': '#d8232a', 'ink': '#111111', 'band': '#111111', 'label': 'MARVEL'},
    'comics-dc': {'bg': '#1565d8', 'bg2': '#0a2f73', 'dots': '#061c47', 'ray': '#3f86ee', 'burst': '#ffd23f',
                  'burst2': '#ffffff', 'word': '#1565d8', 'ink': '#111111', 'band': '#111111', 'label': 'DC'},
}


def burst(r_out, r_in, n, rot=0.0):
    pts = []
    for i in range(n * 2):
        a = rot + i * math.pi / n
        r = r_out if i % 2 == 0 else r_in * (0.92 + 0.16 * ((i * 7) % 5) / 4)
        pts.append(f'{CX + r * math.cos(a):.1f},{CY + r * math.sin(a):.1f}')
    return ' '.join(pts)


def svg(c):
    rays = []
    for i in range(24):
        a1 = i * 2 * math.pi / 24
        a2 = a1 + math.pi / 24
        R = 900
        rays.append(f'<path d="M{CX} {CY} L{CX + R * math.cos(a1):.1f} {CY + R * math.sin(a1):.1f} '
                    f'L{CX + R * math.cos(a2):.1f} {CY + R * math.sin(a2):.1f}Z" fill="{c["ray"]}" opacity=".55"/>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
  <radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="{c["bg"]}"/><stop offset="1" stop-color="{c["bg2"]}"/></radialGradient>
  <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <circle cx="7" cy="7" r="3.2" fill="{c["dots"]}"/></pattern>
  <radialGradient id="fade" cx="50%" cy="45%" r="70%"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></radialGradient>
  <mask id="m"><rect width="{W}" height="{H}" fill="url(#fade)"/></mask>
</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
{"".join(rays)}
<rect width="{W}" height="{H}" fill="url(#dots)" opacity=".55" mask="url(#m)"/>
<polygon points="{burst(255, 190, 16, -0.1)}" fill="{c["ink"]}" transform="translate(8 10)"/>
<polygon points="{burst(255, 190, 16, -0.1)}" fill="{c["burst"]}" stroke="{c["ink"]}" stroke-width="7" stroke-linejoin="round"/>
<polygon points="{burst(200, 158, 14, 0.12)}" fill="{c["burst2"]}" stroke="{c["ink"]}" stroke-width="5" stroke-linejoin="round"/>
<g transform="rotate(-8 {CX} {CY})" font-family="Impact, 'Arial Black', sans-serif" text-anchor="middle">
  <text x="{CX + 6}" y="{CY + 40}" font-size="106" fill="{c["ink"]}">CÓMICS</text>
  <text x="{CX}" y="{CY + 34}" font-size="106" fill="{c["word"]}" stroke="{c["ink"]}" stroke-width="6" paint-order="stroke">CÓMICS</text>
</g>
<rect x="0" y="726" width="{W}" height="86" fill="{c["band"]}"/>
<text x="{CX}" y="787" text-anchor="middle" font-family="Impact, 'Arial Black', sans-serif" font-size="50" letter-spacing="10" fill="#ffffff">{c["label"]}</text>
<rect x="18" y="18" width="{W - 36}" height="{H - 36}" rx="14" fill="none" stroke="{c["ink"]}" stroke-width="8"/>
<rect x="30" y="30" width="{W - 60}" height="{H - 60}" rx="8" fill="none" stroke="#ffffff" stroke-width="3" opacity=".8"/>
</svg>'''


def chrome():
    for p in [os.environ.get('CHROME_BIN'), r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/opt/pw-browsers/chromium']:
        if p and os.path.exists(p):
            return p
    sys.exit('No encuentro Chrome: define CHROME_BIN')


def main():
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'public', 'backs')
    with tempfile.TemporaryDirectory() as tmp:
        for slug, c in VARIANTS.items():
            html = os.path.join(tmp, f'{slug}.html')
            png = os.path.join(tmp, f'{slug}.png')
            with open(html, 'w', encoding='utf-8') as f:
                f.write(f'<!doctype html><meta charset="utf-8"><style>html,body{{margin:0;background:#000}}</style>{svg(c)}')
            subprocess.run([chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--window-size={W},{H}',
                            f'--screenshot={png}', 'file:///' + html.replace('\\', '/')], check=True, capture_output=True)
            Image.open(png).convert('RGB').save(os.path.join(out_dir, f'{slug}.jpg'), quality=86, optimize=True)
            print(slug + '.jpg')


if __name__ == '__main__':
    main()
