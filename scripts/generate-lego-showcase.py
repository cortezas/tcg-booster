"""Portadas tipo «caja de set» para el abanico de LEGO en la portada (public/bloques/escaparate/*.webp).

Usa el render del modelo montado (public/bloques/fotos) y las fuentes de @fontsource.
Uso: python scripts/generate-lego-showcase.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FOTOS = ROOT / 'public/bloques/fotos'
OUT = ROOT / 'public/bloques/escaparate'
FONTS = ROOT / 'node_modules/@fontsource'
W, H = 420, 588
S = 2  # se dibuja al doble y se reduce (bordes suaves)

SETS = [
    # foto, nombre, número, piezas, año, tema, fondo (arriba, abajo), acento
    ('s10179', 'Halcón Milenario', '10179', 5228, 2007, 'Star Wars · UCS', ('#1b2a4a', '#05070d'), '#e8c36a'),
    ('s10176', 'Castillo del rey', '10176', 957, 2006, 'Castillo', ('#2f5fb3', '#0c1630'), '#f2d06b'),
    ('s6285', 'Barracuda de los Mares Negros', '6285', 992, 1989, 'Piratas', ('#1f7f8c', '#081c26'), '#f0b54a'),
]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size * S)


def hex_rgb(h: str) -> tuple[int, int, int]:
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))  # type: ignore[return-value]


def gradient(top: str, bottom: str) -> Image.Image:
    a, b = hex_rgb(top), hex_rgb(bottom)
    g = Image.new('RGB', (1, H * S))
    for y in range(H * S):
        t = (y / (H * S)) ** 1.2
        g.putpixel((0, y), tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)))
    return g.resize((W * S, H * S))


def stud(d: ImageDraw.ImageDraw, cx: float, cy: float, r: float, color: tuple[int, ...]) -> None:
    d.ellipse((cx - r, cy - r + r * 0.25, cx + r, cy + r + r * 0.25), fill=tuple(max(0, c - 70) for c in color[:3]))
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)
    d.ellipse((cx - r * 0.55, cy - r * 0.6, cx + r * 0.1, cy - r * 0.05), fill=tuple(min(255, c + 60) for c in color[:3]))


def wrap(d: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, cur = [], ''
    for word in text.split():
        nxt = f'{cur} {word}'.strip()
        if d.textlength(nxt, font=f) <= width or not cur:
            cur = nxt
        else:
            lines.append(cur)
            cur = word
    return lines + [cur]


def card(foto: str, name: str, number: str, pieces: int, year: int, theme: str, bg: tuple[str, str], accent: str) -> Image.Image:
    im = gradient(*bg).convert('RGBA')
    acc = hex_rgb(accent)

    # Trama de tacos muy suave de fondo.
    tex = Image.new('RGBA', im.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(tex)
    step = 34 * S
    for y in range(-step // 2, H * S + step, step):
        for x in range(-step // 2, W * S + step, step):
            td.ellipse((x - 10 * S, y - 10 * S, x + 10 * S, y + 10 * S), outline=(255, 255, 255, 14), width=2 * S)
    im = Image.alpha_composite(im, tex)

    # Estrellas (UCS / espacio) o destellos.
    rnd = random.Random(number)
    sd = ImageDraw.Draw(im)
    for _ in range(70 if 'Star Wars' in theme else 0):
        x, y, r = rnd.uniform(0, W * S), rnd.uniform(0, H * S * 0.75), rnd.choice([1, 1, 1.5, 2]) * S
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, rnd.randint(40, 150)))

    # Halo detrás del modelo.
    glow = Image.new('RGBA', im.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = W * S / 2, H * S * 0.5
    gd.ellipse((cx - 190 * S, cy - 160 * S, cx + 190 * S, cy + 160 * S), fill=(*acc, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(60 * S))
    im = Image.alpha_composite(im, glow)

    # Modelo: recortado a su contenido y lo más grande posible.
    m = Image.open(FOTOS / f'{foto}.webp').convert('RGBA')
    m = m.crop(m.getbbox())
    box_w, box_h = 392 * S, 300 * S
    k = min(box_w / m.width, box_h / m.height)
    m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS)
    mx, my = round(cx - m.width / 2), round(cy - m.height / 2 + 6 * S)
    # Sombra en el suelo.
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((cx - m.width * 0.42, my + m.height - 16 * S, cx + m.width * 0.42, my + m.height + 18 * S), fill=(0, 0, 0, 150))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(14 * S)))
    im.alpha_composite(m, (mx, my))

    # Oscurecido abajo para el texto.
    fade = Image.new('RGBA', im.size, (0, 0, 0, 0))
    fd = ImageDraw.Draw(fade)
    for y in range(int(H * S * 0.68), H * S):
        t = (y - H * S * 0.68) / (H * S * 0.32)
        fd.line((0, y, W * S, y), fill=(0, 0, 0, round(200 * t)))
    im = Image.alpha_composite(im, fade)

    d = ImageDraw.Draw(im)
    pad = 22 * S
    # Ladrillo rojo 2×2 (esquina superior izquierda), como el sello de una caja.
    bx, by, bs = pad, pad, 54 * S
    d.rounded_rectangle((bx, by + 6 * S, bx + bs, by + bs + 6 * S), 8 * S, fill=(120, 14, 16))
    d.rounded_rectangle((bx, by, bx + bs, by + bs), 8 * S, fill=(214, 32, 36))
    for i in range(2):
        for j in range(2):
            stud(d, bx + bs * (0.3 + 0.4 * i), by + bs * (0.3 + 0.4 * j), 9 * S, (236, 58, 58))
    # Tema.
    ft = font('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff', 13)
    d.text((bx + bs + 12 * S, by + 6 * S), theme.upper(), font=ft, fill=(*acc, 255))
    fy = font('jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff', 12)
    d.text((bx + bs + 12 * S, by + 28 * S), str(year), font=fy, fill=(255, 255, 255, 170))
    # Número del set (arriba a la derecha).
    fn = font('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff', 18)
    tw = d.textlength(number, font=fn)
    px, py = W * S - pad - tw - 24 * S, pad + 8 * S
    d.rounded_rectangle((px, py, px + tw + 24 * S, py + 36 * S), 18 * S, fill=(255, 255, 255, 235))
    d.text((px + 12 * S, py + 7 * S), number, font=fn, fill=(15, 18, 26))

    # Nombre y piezas.
    fname = font('unbounded/files/unbounded-latin-800-normal.woff', 30)
    lines = wrap(d, name, fname, W * S - 2 * pad)
    if len(lines) > 2:
        fname = font('unbounded/files/unbounded-latin-800-normal.woff', 24)
        lines = wrap(d, name, fname, W * S - 2 * pad)
    lh = fname.size * 1.12
    fp = font('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff', 15)
    y = H * S - pad - 30 * S - lh * len(lines)
    for line in lines:
        d.text((pad + 2 * S, y + 2 * S), line, font=fname, fill=(0, 0, 0, 140))
        d.text((pad, y), line, font=fname, fill=(255, 255, 255))
        y += lh
    piezas = f'{pieces:,}'.replace(',', '.') + ' piezas'
    d.text((pad, H * S - pad - 20 * S), piezas, font=fp, fill=(*acc, 255))

    # Brillo diagonal y marco fino.
    shine = Image.new('RGBA', im.size, (0, 0, 0, 0))
    sd2 = ImageDraw.Draw(shine)
    sd2.polygon([(W * S * 0.55, 0), (W * S * 0.75, 0), (W * S * 0.25, H * S), (W * S * 0.05, H * S)], fill=(255, 255, 255, 14))
    im = Image.alpha_composite(im, shine)
    ImageDraw.Draw(im).rounded_rectangle((S, S, W * S - S, H * S - S), 14 * S, outline=(255, 255, 255, 40), width=2 * S)
    return im.resize((W, H), Image.LANCZOS).convert('RGB')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for s in SETS:
        card(*s).save(OUT / f'{s[0]}.webp', quality=86, method=6)
        print('ok', s[0])
