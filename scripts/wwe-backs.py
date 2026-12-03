"""
Dorsos de WWE: el logotipo oficial (la «W» blanca con la franja roja) centrado sobre fondo negro.
Logotipo: `scripts/data/wwe-logo.svg`, de Wikimedia Commons («File:WWE white logo.svg», sin su cuadro gris de fondo; dominio público por ser un
logotipo de texto/formas simples; sigue siendo marca registrada de WWE). Renderizado con Chrome sin ventana y guardado
como JPG en public/backs/:

    wwe.jpg     vertical   630×880
    wwe-h.jpg   horizontal 880×630 (cartas apaisadas: backVariant() = 'h')

    python scripts/wwe-backs.py            # usa CHROME_BIN o la ruta normal de Chrome en Windows

Después de añadir un dorso nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
"""
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, 'data', 'wwe-logo.svg')


def html(W, H):
    logo = 'file:///' + LOGO.replace(chr(92), '/')
    size = min(W * 0.7, H * 0.7)
    return f'''<!doctype html><meta charset="utf-8"><style>
html,body{{margin:0;width:{W}px;height:{H}px;background:#000;overflow:hidden}}
.bg{{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#1d1d20 0,#0b0b0c 55%,#000 100%)}}
.frame{{position:absolute;inset:16px;border:4px solid #26262a;border-radius:14px}}
.frame2{{position:absolute;inset:26px;border:2px solid #3a3a40;border-radius:9px}}
img{{position:absolute;left:50%;top:50%;width:{size:.0f}px;transform:translate(-50%,-50%);filter:drop-shadow(0 0 18px rgba(212,32,42,.35))}}
</style><div class="bg"></div><div class="frame"></div><div class="frame2"></div><img src="{logo}">'''


def chrome():
    for p in [os.environ.get('CHROME_BIN'), r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/opt/pw-browsers/chromium']:
        if p and os.path.exists(p):
            return p
    sys.exit('No encuentro Chrome: define CHROME_BIN')


def main():
    out_dir = os.path.join(HERE, '..', 'public', 'backs')
    with tempfile.TemporaryDirectory() as tmp:
        for slug, (W, H) in {'wwe': (630, 880), 'wwe-h': (880, 630)}.items():
            page = os.path.join(tmp, f'{slug}.html')
            png = os.path.join(tmp, f'{slug}.png')
            with open(page, 'w', encoding='utf-8') as f:
                f.write(html(W, H))
            subprocess.run([chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
                            f'--window-size={W},{H}', f'--screenshot={png}', 'file:///' + page.replace(chr(92), '/')],
                           check=True, capture_output=True)
            Image.open(png).convert('RGB').save(os.path.join(out_dir, f'{slug}.jpg'), quality=88, optimize=True)
            print(slug + '.jpg')


if __name__ == '__main__':
    main()
