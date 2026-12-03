"""
Dorsos del pase de temporada 2 («Bóveda Abisal»): diseño propio en SVG, renderizado con Chrome sin ventana y guardado
como JPG en public/backs/season-<nombre>.jpg (630×880, como los de la temporada 1).

    python scripts/season-backs.py            # usa CHROME_BIN o la ruta normal de Chrome en Windows

Después de añadir un dorso nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
"""
import math
import os
import subprocess
import sys
import tempfile

from PIL import Image

W, H = 630, 880
CX, CY = W / 2, 410
SUB = 'BÓVEDA ABISAL · T2'

# Pista gratis: trazos perla/aguamarina. Pista élite: dorado sobre azul abisal.
FREE = {'bg1': '#0d3a4f', 'bg2': '#04121e', 'line': '#9fe6f0', 'line2': '#e8fbff', 'text': '#eafcff', 'sub': '#7cc7d4'}
ELITE = {'bg1': '#132a52', 'bg2': '#050b1c', 'line': '#d9b45a', 'line2': '#fff1c9', 'text': '#fff4d6', 'sub': '#b08a3e'}


def pt(r, a):
    return CX + r * math.cos(a), CY + r * math.sin(a)


def coral(c):
    # Ramas de coral que salen de la base, dentro de un círculo.
    out = [f'<circle cx="{CX}" cy="{CY}" r="190" fill="none" stroke="{c["line"]}" stroke-width="3"/>',
           f'<circle cx="{CX}" cy="{CY}" r="172" fill="none" stroke="{c["line"]}" stroke-width="1" opacity=".6"/>']

    def branch(x, y, ang, length, depth):
        if depth == 0 or length < 14:
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="{c["line2"]}"/>')
            return
        x2, y2 = x + length * math.cos(ang), y + length * math.sin(ang)
        out.append(f'<path d="M{x:.1f} {y:.1f} L{x2:.1f} {y2:.1f}" stroke="{c["line"]}" stroke-width="{1.2 + depth * 0.9:.1f}" stroke-linecap="round"/>')
        branch(x2, y2, ang - 0.42, length * 0.72, depth - 1)
        branch(x2, y2, ang + 0.38, length * 0.7, depth - 1)

    branch(CX, CY + 150, -math.pi / 2, 92, 5)
    return out


def marea(c):
    out = [f'<circle cx="{CX}" cy="{CY}" r="190" fill="none" stroke="{c["line"]}" stroke-width="3"/>',
           '<clipPath id="clip"><circle cx="315" cy="410" r="176"/></clipPath>']
    waves = []
    for i in range(9):
        y0 = CY - 140 + i * 35
        d = f'M{CX - 200} {y0}'
        for k in range(10):
            x = CX - 200 + k * 40
            d += f' Q{x + 10} {y0 - 14 - (i % 3) * 3} {x + 20} {y0} T{x + 40} {y0}'
        waves.append(f'<path d="{d}" fill="none" stroke="{c["line"] if i % 2 else c["line2"]}" stroke-width="{2.2 if i % 2 else 1.4}" opacity="{0.55 + 0.05 * i:.2f}"/>')
    out.append(f'<g clip-path="url(#clip)">{"".join(waves)}</g>')
    out.append(f'<circle cx="{CX}" cy="{CY - 70}" r="26" fill="{c["line2"]}" opacity=".9"/>')
    return out


def abismo(c):
    out = []
    for i, r in enumerate([190, 160, 130, 100, 70, 40]):
        out.append(f'<circle cx="{CX}" cy="{CY}" r="{r}" fill="none" stroke="{c["line"]}" stroke-width="{3 if i == 0 else 1.2}" opacity="{1 - i * 0.1:.2f}"/>')
    d = ''
    for k in range(0, 720, 6):
        a = math.radians(k)
        r = 170 - k * 0.22
        x, y = pt(r, a)
        d += ('M' if not d else ' L') + f'{x:.1f} {y:.1f}'
    out.append(f'<path d="{d}" fill="none" stroke="{c["line2"]}" stroke-width="2"/>')
    out.append(f'<circle cx="{CX}" cy="{CY}" r="12" fill="{c["line2"]}"/>')
    return out


def perla(c):
    # Concha (abanico) con una perla.
    out = [f'<circle cx="{CX}" cy="{CY}" r="190" fill="none" stroke="{c["line"]}" stroke-width="3"/>']
    base = (CX, CY + 120)
    for i in range(11):
        a = math.pi + (i + 0.5) * math.pi / 11
        x, y = base[0] + 170 * math.cos(a), base[1] + 170 * math.sin(a)
        out.append(f'<path d="M{base[0]} {base[1]} L{x:.1f} {y:.1f}" stroke="{c["line"]}" stroke-width="2"/>')
    arc = ' '.join(f'{base[0] + 170 * math.cos(math.pi + t * math.pi / 60):.1f},{base[1] + 170 * math.sin(math.pi + t * math.pi / 60) - 10 * abs(math.sin(t * math.pi / 60 * 11)):.1f}' for t in range(61))
    out.append(f'<polyline points="{arc}" fill="none" stroke="{c["line"]}" stroke-width="3"/>')
    out.append(f'<circle cx="{CX}" cy="{CY + 70}" r="34" fill="url(#pearl)"/>')
    return out


def leviatan(c):
    # Serpiente marina enroscada en anillo, con escamas.
    out = [f'<circle cx="{CX}" cy="{CY}" r="190" fill="none" stroke="{c["line"]}" stroke-width="3"/>']
    d = ''
    for k in range(0, 341, 4):
        a = math.radians(k - 80)
        r = 130 + 14 * math.sin(math.radians(k * 6))
        x, y = pt(r, a)
        d += ('M' if not d else ' L') + f'{x:.1f} {y:.1f}'
    out.append(f'<path d="{d}" fill="none" stroke="{c["line2"]}" stroke-width="10" stroke-linecap="round" opacity=".9"/>')
    out.append(f'<path d="{d}" fill="none" stroke="{c["bg2"]}" stroke-width="3" stroke-dasharray="2 10"/>')
    hx, hy = pt(130 + 14 * math.sin(math.radians(340 * 6)), math.radians(260))
    out.append(f'<circle cx="{hx:.1f}" cy="{hy:.1f}" r="16" fill="{c["line2"]}"/>')
    for k in range(24):
        a = k * math.pi / 12
        x1, y1 = pt(176, a)
        x2, y2 = pt(190, a)
        out.append(f'<path d="M{x1:.1f} {y1:.1f} L{x2:.1f} {y2:.1f}" stroke="{c["line"]}" stroke-width="1.5"/>')
    return out


def kraken(c):
    out = [f'<circle cx="{CX}" cy="{CY}" r="190" fill="none" stroke="{c["line"]}" stroke-width="3"/>',
           f'<circle cx="{CX}" cy="{CY}" r="44" fill="none" stroke="{c["line2"]}" stroke-width="3"/>',
           f'<circle cx="{CX}" cy="{CY}" r="14" fill="{c["line2"]}"/>']
    for k in range(8):
        a0 = k * math.pi / 4 + math.pi / 8
        d = ''
        for t in range(0, 41):
            r = 48 + t * 3.2
            a = a0 + 0.9 * math.sin(t / 40 * math.pi) * (1 if k % 2 else -1)
            x, y = pt(r, a)
            d += ('M' if not d else ' L') + f'{x:.1f} {y:.1f}'
        out.append(f'<path d="{d}" fill="none" stroke="{c["line"]}" stroke-width="5" stroke-linecap="round"/>')
        tx, ty = pt(48 + 40 * 3.2, a0)
        out.append(f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="5" fill="{c["line2"]}"/>')
    return out


BACKS = [
    ('coral', 'CORAL', FREE, coral),
    ('marea', 'MAREA', FREE, marea),
    ('abismo', 'ABISMO', FREE, abismo),
    ('perla', 'PERLA', ELITE, perla),
    ('leviatan', 'LEVIATÁN', ELITE, leviatan),
    ('kraken', 'KRAKEN', ELITE, kraken),
]


def svg(name, c, emblem):
    corners = ''.join(
        f'<path d="M{x} {y + dy * 60} L{x} {y} L{x + dx * 60} {y}" fill="none" stroke="{c["line2"]}" stroke-width="4"/>'
        for x, y, dx, dy in [(60, 60, 1, 1), (570, 60, -1, 1), (60, 820, 1, -1), (570, 820, -1, -1)]
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
  <radialGradient id="bg" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="{c["bg1"]}"/><stop offset="1" stop-color="{c["bg2"]}"/></radialGradient>
  <linearGradient id="frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{c["line"]}"/><stop offset="1" stop-color="{c["line2"]}"/></linearGradient>
  <radialGradient id="pearl" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#eaf6ff"/><stop offset="1" stop-color="#8fb4c9"/></radialGradient>
  <pattern id="lines" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0 L0 22" stroke="#ffffff" stroke-opacity=".035" stroke-width="2"/></pattern>
</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
<rect width="{W}" height="{H}" fill="url(#lines)"/>
<rect x="30" y="30" width="{W - 60}" height="{H - 60}" rx="26" fill="none" stroke="url(#frame)" stroke-width="5"/>
<rect x="44" y="44" width="{W - 88}" height="{H - 88}" rx="16" fill="none" stroke="{c["line2"]}" stroke-opacity=".35" stroke-width="1.5"/>
{corners}
{"".join(emblem(c))}
<text x="{CX}" y="745" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="44" letter-spacing="9" fill="{c["text"]}">{name}</text>
<text x="{CX}" y="785" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="14" letter-spacing="5" fill="{c["sub"]}">{SUB}</text>
</svg>'''


def chrome():
    for p in [os.environ.get('CHROME_BIN'), r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/opt/pw-browsers/chromium']:
        if p and os.path.exists(p):
            return p
    sys.exit('No encuentro Chrome: define CHROME_BIN')


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, 'public', 'backs')
    with tempfile.TemporaryDirectory() as tmp:
        for slug, name, c, emblem in BACKS:
            html = os.path.join(tmp, f'{slug}.html')
            png = os.path.join(tmp, f'{slug}.png')
            with open(html, 'w', encoding='utf-8') as f:
                f.write(f'<!doctype html><meta charset="utf-8"><style>html,body{{margin:0;background:#000}}</style>{svg(name, c, emblem)}')
            subprocess.run([chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--window-size={W},{H}',
                            f'--screenshot={png}', 'file:///' + html.replace('\\', '/')], check=True, capture_output=True)
            Image.open(png).convert('RGB').save(os.path.join(out_dir, f'season-{slug}.jpg'), quality=86, optimize=True)
            print('season-' + slug + '.jpg')


if __name__ == '__main__':
    main()
