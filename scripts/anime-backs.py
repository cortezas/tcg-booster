"""
Dorso del juego Anime: diseño propio (sol naciente, rayos, pétalos de cerezo y «アニメ»), sin logos de nadie.
Renderizado con Chrome sin ventana y guardado como JPG 630×880 en public/backs/anime.jpg.

    python scripts/anime-backs.py            # usa CHROME_BIN o la ruta normal de Chrome en Windows

Después de añadir un dorso nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
"""
import math
import os
import random
import subprocess
import sys
import tempfile

from PIL import Image

W, H = 630, 880
CX, CY = W / 2, 390


def petal(x, y, s, rot, color, op):
    return (f'<path transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f}) scale({s:.2f})" '
            f'd="M0 -14 C9 -14 13 -4 8 6 C5 12 2 14 0 10 C-2 14 -5 12 -8 6 C-13 -4 -9 -14 0 -14Z" '
            f'fill="{color}" opacity="{op:.2f}"/>')


def svg():
    rnd = random.Random(11)
    rays = []
    for i in range(36):
        a1 = i * 2 * math.pi / 36
        a2 = a1 + math.pi / 36
        R = 900
        rays.append(f'<path d="M{CX} {CY} L{CX + R * math.cos(a1):.1f} {CY + R * math.sin(a1):.1f} '
                    f'L{CX + R * math.cos(a2):.1f} {CY + R * math.sin(a2):.1f}Z" fill="#ff4f8b" opacity=".07"/>')
    petals = ''.join(petal(rnd.uniform(30, W - 30), rnd.uniform(30, H - 120), rnd.uniform(0.6, 1.5), rnd.uniform(0, 360),
                           rnd.choice(['#ffc2d6', '#ff8fb3', '#ffe1ea']), rnd.uniform(0.35, 0.9)) for _ in range(26))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1240"/><stop offset=".6" stop-color="#2a0f3a"/><stop offset="1" stop-color="#0d0820"/></linearGradient>
  <radialGradient id="sun" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#ffd1e0"/><stop offset=".55" stop-color="#ff4f8b"/><stop offset="1" stop-color="#c2185b"/></radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
{"".join(rays)}
<circle cx="{CX}" cy="{CY}" r="190" fill="#ff4f8b" opacity=".55" filter="url(#glow)"/>
<circle cx="{CX}" cy="{CY}" r="160" fill="url(#sun)"/>
<g stroke="#1a1240" stroke-width="9" opacity=".55">
  <line x1="{CX - 170}" y1="{CY + 70}" x2="{CX + 170}" y2="{CY + 70}"/>
  <line x1="{CX - 170}" y1="{CY + 100}" x2="{CX + 170}" y2="{CY + 100}"/>
  <line x1="{CX - 170}" y1="{CY + 126}" x2="{CX + 170}" y2="{CY + 126}"/>
</g>
<text x="{CX}" y="{CY + 30}" text-anchor="middle" font-family="'Yu Gothic UI','Yu Gothic','Meiryo','MS Gothic',sans-serif"
  font-weight="900" font-size="104" fill="#ffffff" stroke="#1a1240" stroke-width="5" paint-order="stroke">アニメ</text>
{petals}
<text x="{CX}" y="742" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="54" letter-spacing="18" fill="#ffe1ea">ANIME</text>
<rect x="{CX - 120}" y="764" width="240" height="4" rx="2" fill="#ff4f8b"/>
<rect x="18" y="18" width="{W - 36}" height="{H - 36}" rx="14" fill="none" stroke="#ff4f8b" stroke-width="4" opacity=".8"/>
<rect x="30" y="30" width="{W - 60}" height="{H - 60}" rx="8" fill="none" stroke="#ffe1ea" stroke-width="1.5" opacity=".5"/>
</svg>'''


def chrome():
    for p in [os.environ.get('CHROME_BIN'), r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/opt/pw-browsers/chromium']:
        if p and os.path.exists(p):
            return p
    sys.exit('No encuentro Chrome: define CHROME_BIN')


def main():
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'backs')
    with tempfile.TemporaryDirectory() as tmp:
        page = os.path.join(tmp, 'anime.html')
        png = os.path.join(tmp, 'anime.png')
        with open(page, 'w', encoding='utf-8') as f:
            f.write(f'<!doctype html><meta charset="utf-8"><style>html,body{{margin:0;background:#000}}</style>{svg()}')
        subprocess.run([chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--window-size={W},{H}',
                        f'--screenshot={png}', 'file:///' + page.replace(chr(92), '/')], check=True, capture_output=True)
        Image.open(png).convert('RGB').save(os.path.join(out_dir, 'anime.jpg'), quality=86, optimize=True)
        print('anime.jpg')


if __name__ == '__main__':
    main()
