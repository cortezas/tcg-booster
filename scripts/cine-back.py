# Dorso de «Cine»: telón azul noche, película perforada a los lados y un disco Blu-ray con «CINE».
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math, sys
root = sys.argv[1]
W, H, S = 630, 880, 2
im = Image.new('RGB', (W*S, H*S), (6, 10, 24))
d = ImageDraw.Draw(im)
for y in range(H*S):
    t = y/(H*S)
    d.line((0,y,W*S,y), fill=(int(8+14*(1-t)), int(16+30*(1-t)), int(40+70*(1-t))))
# Pliegues del telón
cur = Image.new('RGBA', im.size, (0,0,0,0)); cd = ImageDraw.Draw(cur)
for i in range(0, W*S, 46*S):
    cd.rectangle((i, 0, i+20*S, H*S), fill=(255,255,255,10))
im = Image.alpha_composite(im.convert('RGBA'), cur.filter(ImageFilter.GaussianBlur(14*S)))
# Haz de luz
beam = Image.new('RGBA', im.size, (0,0,0,0)); bd = ImageDraw.Draw(beam)
bd.polygon([(W*S*0.5, -40*S), (W*S*0.05, H*S), (W*S*0.95, H*S)], fill=(120,170,255,40))
im = Image.alpha_composite(im, beam.filter(ImageFilter.GaussianBlur(40*S)))
d = ImageDraw.Draw(im)
# Película a los lados
for x0 in (0, W*S-58*S):
    d.rectangle((x0, 0, x0+58*S, H*S), fill=(10,11,16,255))
    for y in range(10*S, H*S, 44*S):
        d.rounded_rectangle((x0+17*S, y, x0+41*S, y+26*S), 5*S, fill=(60,70,95,255))
# Disco
cx, cy, r = W*S/2, H*S*0.45, 190*S
disc = Image.new('RGBA', im.size, (0,0,0,0)); dd = ImageDraw.Draw(disc)
cols = [(240,246,255),(170,200,255),(255,214,245),(198,255,240),(240,246,255),(150,190,255)]
steps = 360
for a in range(steps):
    t = a/steps*len(cols); i = int(t)%len(cols); f = t-int(t); c1=cols[i]; c2=cols[(i+1)%len(cols)]
    col = tuple(int(c1[k]+(c2[k]-c1[k])*f) for k in range(3))+(255,)
    dd.pieslice((cx-r, cy-r, cx+r, cy+r), a, a+1.5, fill=col)
dd.ellipse((cx-r*0.36, cy-r*0.36, cx+r*0.36, cy+r*0.36), fill=(200,210,230,255))
dd.ellipse((cx-r*0.12, cy-r*0.12, cx+r*0.12, cy+r*0.12), fill=(0,0,0,0))
glow = disc.filter(ImageFilter.GaussianBlur(30*S))
im = Image.alpha_composite(im, glow)
im = Image.alpha_composite(im, disc)
d = ImageDraw.Draw(im)
d.ellipse((cx-r*0.12, cy-r*0.12, cx+r*0.12, cy+r*0.12), fill=(8,14,32,255))
d.ellipse((cx-r, cy-r, cx+r, cy+r), outline=(255,255,255,120), width=3*S)
f = ImageFont.truetype(root+'/node_modules/@fontsource/unbounded/files/unbounded-latin-900-normal.woff', 96*S)
txt='CINE'; tw=d.textlength(txt, font=f)
d.text((cx-tw/2+4*S, H*S*0.78+6*S), txt, font=f, fill=(0,0,0,150))
d.text((cx-tw/2, H*S*0.78), txt, font=f, fill=(255,255,255,255))
f2 = ImageFont.truetype(root+'/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff', 20*S)
t2='BLU-RAY · 4K ULTRA HD'; tw=d.textlength(t2, font=f2)
d.text((cx-tw/2, H*S*0.9), t2, font=f2, fill=(150,190,255,255))
im.convert('RGB').resize((W,H), Image.LANCZOS).save(root+'/public/backs/cine.jpg', quality=88)
