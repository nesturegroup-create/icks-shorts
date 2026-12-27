"""Backgrounds. Each set is painted once (2880x1620 for a 1920x1080 world), then the camera moves inside it."""
import skia, math, random
import numpy as np, cv2
from .draw import *

W, H, S = 1920, 1080, 1.5
FLOOR = 985          # where feet stand
R = skia.Rect.MakeLTRB


def box(c, x, y, w, h, color, r=6, ol=4, sh=(10, -6), amt=.2): cel(c, rrect(x, y, w, h, r), color, ol, sh, amt)


def grain(c, x, y, w, h, color, n=14, seed=1, vert=False):
    rn = random.Random(seed); c.save(); c.clipRect(R(x, y, x + w, y + h))
    for _ in range(n):
        if vert: a = x + rn.random() * w; b = y + rn.random() * h; c.drawLine(a, b, a, b + 40 + rn.random() * 120, line(color, 3, 90))
        else: a = x + rn.random() * w; b = y + rn.random() * h; c.drawLine(a, b, a + 60 + rn.random() * 180, b, line(color, 3, 90))
    c.restore()


def floor(c, color, y=800, kind='wood'):
    c.drawRect(R(0, y, W, H), fill('#fff', shader=vgrad(y, H, dark(color, .28), color, light(color, .12))))
    if kind == 'wood':
        yy, k = y, 0
        while yy < H:
            h = 16 + k * 9; c.drawLine(0, yy + h, W, yy + h, line(dark(color, .4), 3, 150)); rn = random.Random(k)
            for i in range(9): x = rn.random() * W; c.drawLine(960 + (x - 960) * .98, yy, 960 + (x - 960) * 1.03, yy + h, line(dark(color, .4), 3, 150))
            yy += h; k += 1
    elif kind == 'tile':
        for i in range(-22, 23): c.drawLine(960 + i * 70, y, 960 + i * 190, H, line(dark(color, .3), 3, 130))
        yy, h = y, 16
        while yy < H: c.drawLine(0, yy, W, yy, line(dark(color, .3), 3, 130)); yy += h; h *= 1.4
    c.drawRect(R(0, y, W, y + 26), fill('#1c1140', 70, blur=10))


def room(c, wall, fl, wains=None, y=800, kind='wood'):
    c.drawRect(R(0, 0, W, y), fill('#fff', shader=vgrad(0, y, dark(wall, .2), wall, light(wall, .08))))
    for i in range(0, W, 120): c.drawRect(R(i, 0, i + 60, y), fill(light(wall, .3), 22))
    c.drawRect(R(0, 0, W, 34), fill(light(wall, .5))); c.drawLine(0, 34, W, 34, line(dark(wall, .35), 4))
    if wains:
        c.drawRect(R(0, y - 210, W, y), fill('#fff', shader=vgrad(y - 210, y, wains, dark(wains, .14))))
        for i in range(0, W, 48): c.drawLine(i, y - 200, i, y - 30, line(dark(wains, .22), 3, 170))
        c.drawRect(R(0, y - 222, W, y - 200), fill(light(wains, .35))); c.drawLine(0, y - 200, W, y - 200, line(dark(wains, .4), 4)); c.drawLine(0, y - 222, W, y - 222, line(dark(wains, .4), 4))
    c.drawRect(R(0, y - 30, W, y), fill(light(wains or wall, .4))); c.drawLine(0, y - 30, W, y - 30, line(dark(wall, .4), 4)); floor(c, fl, y, kind)


SKY = {'morning': ('#7cc6ee', '#ffe3b0'), 'day': ('#4db2ef', '#c9efff'), 'evening': ('#6a4fa3', '#ff9a6b'), 'night': ('#101642', '#33428a')}


def sky(c, tm, y=800, x0=0, x1=W, y0=0, seed=3):
    a, b = SKY[tm]; c.drawRect(R(x0, y0, x1, y), fill('#fff', shader=vgrad(y0, y, a, b))); rn = random.Random(seed)
    c.save(); c.clipRect(R(x0, y0, x1, y)); w = x1 - x0; cx = x0 + w * .77
    if tm == 'night':
        for _ in range(int(w / 16)): c.drawCircle(x0 + rn.random() * w, y0 + rn.random() * (y - y0) * .75, 1 + rn.random() * 2.4, fill('#ffffff', 90 + rn.random() * 160))
        c.drawCircle(cx, y0 + 150, 130, fill('#cfd9ff', 60, blur=40)); c.drawCircle(cx, y0 + 150, min(62, w * .1), fill('#f7f3da'))
    else:
        c.drawCircle(cx, y0 + (170 if tm != 'evening' else 430), 190, fill('#fff3c4', 130, blur=60)); c.drawCircle(cx, y0 + (170 if tm != 'evening' else 430), min(64, w * .12), fill('#fff6cf'))
        for i in range(max(1, int(w / 380))): cloud(c, x0 + rn.random() * w, y0 + 70 + rn.random() * 220, .6 + rn.random() * .7, tm)
    c.restore()


def cloud(c, x, y, s, tm='day'):
    a = '#ffffff' if tm != 'evening' else '#ffd2c0'
    for dx, dy, r in ((-80, 10, 44), (-30, -20, 62), (40, -10, 54), (90, 14, 38)): c.drawCircle(x + dx * s, y + dy * s, r * s, fill(a, 215))
    c.drawPath(rrect(x - 120 * s, y + 6 * s, 246 * s, 46 * s, 23 * s), fill(a, 215))


def hills(c, y, cols, seed=5):
    rn = random.Random(seed)
    for k, q in enumerate(cols):
        pts = [(-60, y + 40)] + [(i * 260 - 60, y - 150 + k * 60 + rn.random() * 90) for i in range(9)] + [(W + 60, y + 40)]; c.drawPath(smooth(pts), fill(q))


def window(c, x, y, w, h, tm, curtain='#d9654f', frame='#f5ecd9', view='hills'):
    c.save(); c.clipRect(R(x, y, x + w, y + h)); sky(c, tm, y + h, x, x + w, y); g = {'night': '#1d3150', 'evening': '#5a4a6d'}.get(tm, '#7cbf62')
    for i in range(5): c.drawCircle(x + w * i / 4, y + h + 20, w * .2, fill(dark(g, .1 * (i % 3))))
    if view == 'city':
        for i in range(6): hh = h * (.3 + .4 * random.Random(i).random()); c.drawRect(R(x + i * w / 6, y + h - hh, x + (i + .9) * w / 6, y + h), fill({'night': '#1c2350', 'evening': '#5c4680'}.get(tm, '#8fa9c9')))
    c.drawPath(poly((x + w * .1, y), (x + w * .3, y), (x + w * .1, y + h), (x - w * .1, y + h)), fill('#ffffff', 45)); c.restore()
    for a, b, cc, d in ((x - 14, y - 14, w + 28, 16), (x - 22, y + h, w + 44, 22), (x - 14, y, 14, h), (x + w, y, 14, h), (x + w / 2 - 6, y, 12, h), (x, y + h * .45, w, 10)): box(c, a, b, cc, d, frame, 3, 3, (3, -3))
    if curtain:
        for s in (0, 1):
            X = x - 70 if not s else x + w - 24; q = smooth([(X, y - 34), (X + 94, y - 34), (X + (60 if not s else 84), y + h * .5), (X + (84 if not s else 100), y + h + 60), (X + (-6 if not s else 10), y + h + 60), (X + 8, y + h * .5)]); cel(c, q, curtain, 4)
            for i in (26, 50): c.drawLine(X + i, y - 20, X + i, y + h + 40, line(dark(curtain, .3), 3, 150))
        box(c, x - 90, y - 48, w + 180, 14, '#9b6a3d', 7, 3)


def picture(c, x, y, w, h, a='#e8915b', b='#2f7f86', fr='#b9713c'):
    box(c, x, y, w, h, fr, 4, 4); c.save(); c.clipRect(R(x + 12, y + 12, x + w - 12, y + h - 12)); c.drawPaint(fill(a)); c.drawCircle(x + w * .7, y + h * .38, h * .14, fill('#ffe4a8')); c.drawPath(smooth([(x, y + h), (x + w * .25, y + h * .5), (x + w * .55, y + h * .66), (x + w * .8, y + h * .48), (x + w, y + h)]), fill(b)); c.restore()


def plant(c, x, y, s=1, pot='#d2653f'):
    for i in range(7): a = -1.2 + i * .4; c.drawPath(smooth([(x, y - 60 * s), (x + math.sin(a) * 70 * s - 12, y - (110 + 40 * math.cos(a)) * s), (x + math.sin(a) * 104 * s, y - (110 + 96 * math.cos(a)) * s), (x + math.sin(a) * 70 * s + 14, y - (90 + 30 * math.cos(a)) * s)]), fill(['#3f8f5a', '#52a868', '#2f7a4c'][i % 3])); 
    cel(c, poly((x - 40 * s, y - 70 * s), (x + 40 * s, y - 70 * s), (x + 28 * s, y), (x - 28 * s, y)), pot, 4)


def lamp(c, x, y, on=True):
    c.drawLine(x, y - 420, x, y - 8, line(INK, 14)); c.drawLine(x, y - 420, x, y - 8, line('#c9973f', 7)); cel(c, oval(x, y - 6, 46, 12), '#c9973f', 4)
    if on: c.drawCircle(x, y - 430, 230, fill('#ffe9a0', 85, blur=80))
    cel(c, poly((x - 46, y - 520), (x + 46, y - 520), (x + 78, y - 400), (x - 78, y - 400)), '#ffeeb8', 4)


def shelf(c, x, y, w, h, wood='#8a5532', seed=2, items=True):
    box(c, x, y, w, h, wood, 5, 5); n = max(2, int(h / 120)); rn = random.Random(seed); q = h / n
    for i in range(n):
        yy = y + i * q + 10; c.drawRect(R(x + 12, yy, x + w - 12, yy + q - 18), fill(dark(wood, .5))); X = x + 20
        while items and X < x + w - 50:
            if rn.random() < .16: plant(c, X + 24, yy + q - 18, .34); X += 56; continue
            bw = 14 + rn.random() * 16; bh = q * (.5 + rn.random() * .26); c.drawRect(R(X, yy + q - 18 - bh, X + bw, yy + q - 18), fill(rn.choice(['#d8574a', '#3c7fb0', '#e9b44c', '#4f9d72', '#8b62b5', '#f0e3c8']))); c.drawRect(R(X, yy + q - 18 - bh, X + bw, yy + q - 18), line(INK, 2)); X += bw + 1


def door(c, x, y, w, h, color='#c9423a', glass=True, tm='day'):
    box(c, x - 18, y - 18, w + 36, h + 18, '#f2e6cf', 4, 4); box(c, x, y, w, h, color, 3, 5)
    if glass: c.drawPath(rrect(x + w * .2, y + h * .1, w * .6, h * .34, 5), fill('#fff', shader=vgrad(y, y + h * .4, *SKY[tm]))); c.drawPath(rrect(x + w * .2, y + h * .1, w * .6, h * .34, 5), line(INK, 4))
    c.drawPath(rrect(x + w * .2, y + h * .55, w * .6, h * .34, 5), line(dark(color, .4), 5)); cel(c, oval(x + w * .87, y + h * .52, 11, 11), '#ffd35a', 3)


def rug(c, x, y, rx, ry, a, b): c.drawPath(oval(x, y, rx, ry), fill(a)); c.drawPath(oval(x, y, rx * .86, ry * .82), line(b, 9)); c.drawPath(oval(x, y, rx, ry), line(dark(a, .5), 4))


def sofa(c, x, y, w, color='#c94f3c', pil='#1f7f78'):
    box(c, x, y - 270, w, 200, color, 46, 6, (14, 10)); box(c, x + 40, y - 150, w - 80, 90, light(color, .08), 26, 5); c.drawLine(x + w / 2, y - 146, x + w / 2, y - 64, line(dark(color, .4), 4))
    for s in (0, 1): box(c, x - 24 if not s else x + w - 66, y - 190, 90, 150, color, 36, 6)
    for a in (x + 30, x + w - 50): box(c, a, y - 44, 20, 40, '#5b3a26', 4, 4)
    c.save(); c.translate(x + w - 130, y - 190); c.rotate(12); box(c, -46, -46, 92, 92, pil, 18, 5); c.restore()


def table(c, x, y, w, h=150, color='#a66a3b'):
    for a in (x + 18, x + w - 42): box(c, a, y - h, 24, h, dark(color, .15), 4, 5)
    box(c, x - 14, y - h - 22, w + 28, 30, color, 8, 5)


def tree(c, x, y, s=1, leaf='#58a852', trunk='#7d5236'):
    cel(c, poly((x - 20 * s, y), (x - 12 * s, y - 200 * s), (x + 12 * s, y - 200 * s), (x + 22 * s, y)), trunk, 5); p = skia.Path()
    for dx, dy, r in ((-80, -230, 78), (0, -300, 100), (84, -236, 80), (-30, -200, 80), (40, -190, 76)): p = skia.Op(p, oval(x + dx * s, y + dy * s, r * s, r * s * .92), skia.PathOp.kUnion_PathOp)
    cel(c, p, leaf, 5, (16 * s, -14 * s), .22)
    for i in range(7): a = random.Random(i + int(x)); c.drawPath(smooth([(x + (a.random() - .5) * 180 * s, y - (200 + a.random() * 130) * s)] * 1 + [(x + (a.random() - .5) * 180 * s, y - (200 + a.random() * 130) * s)], False), line(light(leaf, .25), 4, 0))


def hedge(c, x, y, w, h, color='#4c9a4b'):
    p = skia.Path(); p.addRect(R(x, y - h + 20, x + w, y))
    for i in range(int(w / 44) + 1): p = skia.Op(p, oval(x + i * 44, y - h + 24, 32, 26), skia.PathOp.kUnion_PathOp)
    cel(c, p, color, 5, (8, -10))


def building(c, x, y, w, h, color, tm, seed=0, roof='#7a5b8f', shop=None):
    box(c, x, y - h, w, h, color, 3, 5, (18, 0)); rn = random.Random(seed); c.save(); c.clipRect(R(x, y - h, x + w, y))
    for _ in range(16): a, b = x + rn.random() * w, y - rn.random() * h; c.drawRect(R(a, b, a + 34, b + 13), fill(dark(color, .16), 130))
    c.restore(); box(c, x - 14, y - h - 24, w + 28, 32, roof, 4, 5); n = max(2, int(w / 130)); m = max(1, int((h - 200) / 170)); lit = tm in ('night', 'evening')
    for j in range(m):
        for i in range(n):
            X = x + (i + .5) * w / n - 34; Y = y - h + 48 + j * 170; on = rn.random() < .6; c.drawPath(rrect(X, Y, 68, 98, 4), fill('#ffd978' if lit and on else '#29335f' if lit else '#a9dcef')); c.drawPath(rrect(X, Y, 68, 98, 4), line(INK, 5)); c.drawLine(X + 34, Y, X + 34, Y + 98, line('#f5ecd9', 6)); c.drawLine(X, Y + 46, X + 68, Y + 46, line('#f5ecd9', 6))
            for s in (-1, 1): box(c, X + (-32 if s < 0 else 72), Y - 2, 28, 102, light(roof, .15), 3, 4)
    if shop:
        c.drawRect(R(x + 24, y - 170, x + w - 24, y - 8), fill('#ffe9b0' if lit else '#bfe6f0')); c.drawRect(R(x + 24, y - 170, x + w - 24, y - 8), line(INK, 5)); k = int((w - 10) / 48)
        for i in range(k): cel(c, poly((x + 5 + i * 48, y - 220), (x + 53 + i * 48, y - 220), (x + 53 + i * 48, y - 166), (x + 5 + i * 48, y - 166)), '#f7f0e0' if i % 2 else shop, 4)
    else: door(c, x + w * .5 - 44, y - 170, 88, 170, rn.choice(['#c9423a', '#2f7f86', '#e2a23b']), True, tm)


# ---------------------------------------------------------------- the sets
def bedroom(c, tm, rn):
    room(c, '#5f7fb8', '#a8683f', '#cfd8ea'); window(c, 1180, 180, 330, 330, tm, '#e9b44c'); picture(c, 640, 190, 190, 140); picture(c, 870, 240, 120, 160, '#5a4f8f', '#e9785a'); shelf(c, 1640, 330, 220, 470)
    rug(c, 1260, 1000, 480, 70, '#e9785a', '#ffe6c2'); box(c, 60, 470, 60, 400, '#8a5532', 12, 5); box(c, 60, 640, 860, 210, '#8a5532', 14, 6); box(c, 90, 590, 820, 120, '#f5ecd9', 30, 5); box(c, 420, 590, 510, 210, '#2c8f7b', 26, 6); box(c, 110, 550, 170, 90, '#ffffff', 34, 5)
    for i in range(4): c.drawLine(480 + i * 120, 610, 480 + i * 120, 780, line('#23705f', 5, 160))
    table(c, 1000, 860, 130, 130); c.drawCircle(1066, 640, 150, fill('#ffe9a0', 60, blur=50)); cel(c, poly((1030, 640), (1102, 640), (1124, 700), (1008, 700)), '#ffe08a', 4)


def living_room(c, tm, rn):
    room(c, '#4f8a78', '#b06a3b', '#ecd9ba'); window(c, 150, 170, 330, 380, tm, '#e3cfa6'); picture(c, 760, 130, 330, 220); picture(c, 1140, 200, 140, 120, '#ffe08a', '#4f9d72'); sofa(c, 620, 880, 700); lamp(c, 1420, 880); shelf(c, 1580, 300, 290, 560); rug(c, 960, 1000, 640, 70, '#1f7f86', '#f3dfb4'); plant(c, 560, 880, 1.2)


def kitchen(c, tm, rn):
    room(c, '#e8c58a', '#c9b79a', None, kind='tile'); window(c, 800, 160, 320, 270, tm, '#d9483b')
    for x in (60, 270, 480, 1240, 1450): box(c, x, 110, 196, 260, '#2f8f86', 8, 5); c.drawPath(rrect(x + 24, 134, 148, 212, 6), line('#1f6a64', 5)); cel(c, oval(x + 170, 330, 8, 8), '#ffd35a', 3)
    for i in range(0, 1660, 64): c.drawRect(R(i, 480, i + 60, 536), fill('#fff4dc' if (i // 64) % 2 else '#f0a76b')); c.drawRect(R(i, 540, i + 60, 596), fill('#f0a76b' if (i // 64) % 2 else '#fff4dc'))
    box(c, 40, 640, 1600, 230, '#2f8f86', 8, 6)
    for i in range(8): c.drawPath(rrect(62 + i * 198, 690, 172, 160, 6), line('#1f6a64', 5))
    box(c, 26, 610, 1628, 40, '#f3e8d2', 8, 5); box(c, 1200, 560, 150, 54, '#c7ccd9', 10, 4); box(c, 260, 520, 110, 92, '#d9483b', 26, 4); box(c, 1670, 250, 230, 620, '#e8ecf2', 22, 6); c.drawLine(1670, 480, 1900, 480, line(INK, 5)); c.drawLine(1700, 360, 1700, 440, line(INK, 9)); c.drawLine(1700, 520, 1700, 640, line(INK, 9)); plant(c, 700, 612, .7)


def bathroom(c, tm, rn):
    room(c, '#8fd0cf', '#dfe8ea', '#f4fbfb', kind='tile'); window(c, 1480, 150, 220, 250, tm, None); box(c, 700, 130, 420, 380, '#f3dfb4', 20, 6); c.drawPath(rrect(722, 152, 376, 336, 12), fill('#d7f3fa')); c.drawPath(poly((760, 480), (900, 160), (980, 160), (840, 480)), fill('#ffffff', 120)); box(c, 660, 640, 500, 60, '#ffffff', 20, 6); box(c, 700, 700, 420, 170, '#3f8fa0', 10, 6); box(c, 890, 560, 28, 90, '#c7ccd9', 10, 4); box(c, 60, 640, 460, 230, '#ffffff', 60, 6); box(c, 1560, 560, 60, 260, '#f2a541', 14, 5)


def hallway(c, tm, rn):
    room(c, '#6f9c86', '#a8683f', '#ecd9ba'); door(c, 830, 230, 250, 570, '#c9423a', True, tm); picture(c, 540, 220, 180, 150); picture(c, 1240, 200, 220, 170, '#5a7fb8', '#e9b44c')
    for i in range(9): box(c, 40 + i * 48, 800 - (9 - i) * 66, 58, (9 - i) * 66, '#c48a55', 2, 4); c.drawLine(66 + i * 48, 800 - (9 - i) * 66, 66 + i * 48, 690 - (9 - i) * 66, line('#f5ecd9', 9))
    c.drawLine(60, 90, 480, 670, line(INK, 26)); c.drawLine(60, 90, 480, 670, line('#8a5532', 16)); rug(c, 955, 930, 300, 50, '#c9446b', '#ffe6c2'); plant(c, 1540, 850, 1.4); box(c, 1640, 420, 180, 14, '#8a5532', 5, 4)
    for i, q in enumerate(('#d9483b', '#3c7fb0', '#e9b44c')): cel(c, smooth([(1665 + i * 60, 440), (1695 + i * 60, 440), (1706 + i * 60, 650), (1654 + i * 60, 650)]), q, 5)


def classroom(c, tm, rn):
    room(c, '#e9cf9a', '#b9824f', '#7fb0a0'); box(c, 470, 130, 900, 410, '#8a5532', 8, 6); c.drawRect(R(494, 154, 1346, 516), fill('#2f6b57')); c.drawPath(smooth([(560, 470), (760, 500), (1000, 450), (1260, 490)], False), line('#ffffff', 40, 18))
    text(c, 'E = mc²', 700, 270, 58, '#e9f5ee'); text(c, '7 × 8 = 56', 1090, 260, 50, '#ffe08a'); c.drawPath(smooth([(960, 420), (1040, 330), (1120, 430), (1220, 340)], False), line('#ffb3a8', 7)); window(c, 60, 180, 280, 340, tm, None); window(c, 1540, 180, 280, 340, tm, None); box(c, 760, 640, 400, 190, '#a66a3b', 8, 6); box(c, 730, 618, 460, 34, '#c48a55', 8, 5); box(c, 820, 580, 90, 40, '#d9483b', 4, 4); c.drawCircle(1090, 590, 28, fill('#4f9d72')); c.drawCircle(1090, 590, 28, line(INK, 5)); c.drawCircle(960, 80, 40, fill('#fff')); c.drawCircle(960, 80, 40, line(INK, 6)); c.drawLine(960, 80, 960, 54, line(INK, 5)); c.drawLine(960, 80, 980, 88, line(INK, 5))


def school_hall(c, tm, rn):
    room(c, '#f0d9a8', '#8fb6b8', '#d9785a', kind='tile')
    for i in range(12):
        if 5 <= i <= 6: continue
        x = 20 + i * 158; q = ['#3c7fb0', '#e2a23b', '#c9446b'][i % 3]; box(c, x, 250, 146, 560, q, 6, 5)
        for k in range(4): c.drawLine(x + 40, 300 + k * 18, x + 106, 300 + k * 18, line(dark(q, .4), 5))
        box(c, x + 112, 510, 14, 50, '#e8ecf2', 4, 3)
    box(c, 806, 240, 318, 570, '#8a5532', 6, 6); door(c, 826, 262, 134, 548, '#2f7f86', True, tm); door(c, 970, 262, 134, 548, '#2f7f86', True, tm); box(c, 60, 90, 1800, 90, '#c9423a', 8, 5); text(c, 'WELCOME BACK', 960, 156, 60, '#ffe9b0')


def school_yard(c, tm, rn):
    sky(c, tm); building(c, 330, 800, 1240, 560, '#e2b07a', tm, 7, '#b3503f'); box(c, 800, 160, 320, 90, '#f5ecd9', 6, 5); text(c, 'SCHOOL', 960, 226, 58, '#b3503f'); hedge(c, -20, 810, 380, 130); hedge(c, 1560, 810, 400, 130); tree(c, 170, 800, 1.35); tree(c, 1760, 800, 1.35, '#e0913f' if tm == 'evening' else '#58a852'); c.drawRect(R(0, 800, W, H), fill('#fff', shader=vgrad(800, H, '#c9b79a', '#e6d7b8')))
    for i in range(-10, 11): c.drawLine(960 + i * 110, 800, 960 + i * 260, H, line('#a8946f', 3, 110))
    c.drawPath(poly((700, H), (880, 800), (1040, 800), (1220, H)), fill('#f1e6cb'))


def street(c, tm, rn):
    sky(c, tm); hills(c, 760, ['#8fb7c9' if tm != 'night' else '#1e2a5a'])
    for i, (x, w, h, q, s) in enumerate(((-30, 380, 560, '#e9b98a', None), (360, 330, 470, '#d9e0cf', '#d9483b'), (1240, 330, 500, '#c98a86', '#2f7f86'), (1580, 380, 590, '#ecd9ba', None))): building(c, x, 800, w, h, q, tm, i + 2, ['#8a5a5a', '#5f7fb8', '#5a4f7f', '#a5583f'][i], s)
    tree(c, 800, 800, 1.1); hedge(c, 700, 806, 540, 80); c.drawRect(R(0, 800, W, 900), fill('#fff', shader=vgrad(800, 900, '#b9b3b8', '#d8d2d0')))
    for i in range(-9, 11): c.drawLine(960 + i * 130, 800, 960 + i * 156, 900, line('#8f8894', 3, 150))
    c.drawRect(R(0, 900, W, 918), fill('#f3ece0')); c.drawLine(0, 918, W, 918, line(INK, 4)); c.drawRect(R(0, 920, W, H), fill('#fff', shader=vgrad(920, H, '#5d5a74', '#767390')))
    for i in range(7): c.drawPath(poly((i * 300 + 40, 1030), (i * 300 + 200, 1030), (i * 300 + 190, 1050), (i * 300 + 24, 1050)), fill('#f6d98a'))
    x = 1130; c.drawLine(x, 330, x, 830, line(INK, 22)); c.drawLine(x, 330, x, 830, line('#3d4a6b', 12)); cel(c, oval(x, 320, 34, 40), '#ffe9a0', 5)
    if tm in ('night', 'evening'): c.drawCircle(x, 320, 200, fill('#ffe9a0', 120, blur=70))


def shop(c, tm, rn):
    room(c, '#f0b56f', '#d9cdb8', None, kind='tile')
    for k in range(3): shelf(c, 40 + k * 440, 160, 400, 500, '#2f7f86', k + 4)
    window(c, 1440, 170, 380, 380, tm, None, view='city'); box(c, 1120, 620, 760, 250, '#c9423a', 10, 6); box(c, 1090, 594, 820, 40, '#f5ecd9', 8, 5); box(c, 1560, 500, 150, 96, '#3d4a6b', 10, 5); box(c, 1576, 516, 118, 40, '#8fe6b0', 4, 3)
    for i, q in enumerate(('#e9b44c', '#8b62b5', '#4f9d72')): box(c, 1200 + i * 84, 520, 60, 76, q, 10, 4)


def cafe(c, tm, rn):
    room(c, '#b5654a', '#8a5532', '#5a3b32'); window(c, 120, 170, 420, 390, tm, None, view='city'); window(c, 660, 170, 420, 390, tm, None, view='city'); box(c, 1240, 150, 600, 260, '#33304a', 8, 6); text(c, 'COFFEE', 1540, 230, 56, '#ffe08a')
    for i in range(3): c.drawLine(1290, 280 + i * 40, 1640, 280 + i * 40, line('#f5ecd9', 6, 170)); c.drawLine(1720, 280 + i * 40, 1780, 280 + i * 40, line('#f0a76b', 6))
    box(c, 1200, 600, 700, 260, '#7d4a36', 10, 6); box(c, 1170, 574, 740, 40, '#e8c58a', 8, 5); box(c, 1500, 440, 190, 140, '#c7ccd9', 14, 5)
    for x in (330, 820): c.drawLine(x, 40, x, 110, line(INK, 6)); c.drawCircle(x, 150, 150, fill('#ffd978', 70, blur=50)); cel(c, poly((x - 30, 100), (x + 30, 100), (x + 64, 156), (x - 64, 156)), '#e9b44c', 5)
    table(c, 200, 900, 330, 170); table(c, 720, 900, 330, 170)


def office(c, tm, rn):
    room(c, '#7f93b8', '#5f6482', None); window(c, 110, 130, 760, 440, tm, None, '#dfe5f0', 'city'); picture(c, 1000, 170, 260, 190, '#e9785a', '#3d4a6b'); shelf(c, 1500, 210, 340, 600, '#6a5a78'); table(c, 980, 880, 460, 200, '#c48a55'); box(c, 1100, 510, 220, 150, '#33304a', 10, 5); box(c, 1112, 522, 196, 120, '#8fe6ff', 4, 3); box(c, 1190, 650, 40, 24, '#33304a', 3, 3); plant(c, 930, 880, 1.4)


def hospital(c, tm, rn):
    room(c, '#a9d6d2', '#d3dfe3', '#e9f4f3', kind='tile'); window(c, 1330, 160, 340, 330, tm, '#dff0ef'); box(c, 90, 560, 60, 330, '#c7ccd9', 10, 5); box(c, 90, 680, 760, 120, '#e8ecf2', 16, 6); box(c, 330, 640, 530, 130, '#6fb3d6', 22, 6); box(c, 130, 610, 190, 90, '#ffffff', 34, 5); c.drawLine(140, 800, 140, 880, line(INK, 12)); c.drawLine(800, 800, 800, 880, line(INK, 12)); box(c, 960, 380, 230, 180, '#33304a', 12, 5); c.drawPath(smooth([(980, 480), (1030, 480), (1050, 420), (1070, 530), (1090, 480), (1170, 480)], False), line('#6dfbb0', 6)); c.drawLine(1075, 560, 1075, 860, line(INK, 12)); box(c, 520, 170, 150, 150, '#ffffff', 16, 5); c.drawLine(595, 200, 595, 290, line('#e5344e', 26)); c.drawLine(550, 245, 640, 245, line('#e5344e', 26))


def park(c, tm, rn):
    sky(c, tm); n = tm == 'night'; hills(c, 780, ['#9fd0b0', '#7dbf83', '#62ad66'] if not n else ['#22356a', '#1e2f55', '#1a2947']); g = '#6fbf5b' if not n else '#264a52'
    c.drawRect(R(0, 760, W, H), fill('#fff', shader=vgrad(760, H, dark(g, .12), light(g, .12)))); c.drawPath(smooth([(820, 770), (900, 770), (1040, 900), (1500, 1100), (500, 1100), (820, 900)]), fill('#ecd6a6' if not n else '#54567a'))
    lf = {'evening': '#e0913f', 'night': '#2c5a5c'}.get(tm, '#58a852'); tree(c, 210, 830, 1.6, lf); tree(c, 1690, 830, 1.7, lf); tree(c, 560, 790, .9, dark(lf, .1)); tree(c, 1330, 790, .95, dark(lf, .1)); hedge(c, 1420, 810, 200, 70, dark(lf, .1)); box(c, 380, 640, 360, 34, '#a66a3b', 6, 5); box(c, 380, 690, 360, 34, '#a66a3b', 6, 5); box(c, 370, 760, 380, 30, '#c48a55', 6, 5)
    for x in (400, 700): box(c, x, 780, 20, 90, '#3d4a6b', 4, 4)
    for _ in range(46): x, y = rn.random() * W, 850 + rn.random() * 220; c.drawLine(x, y, x + 5, y - 15, line(dark(g, .3), 4)); 
    for _ in range(16): x, y = rn.random() * W, 860 + rn.random() * 200; c.drawCircle(x, y, 7, fill(rn.choice(['#ffffff', '#ffd35a', '#ff8fa3'])))


def rooftop(c, tm, rn):
    sky(c, tm)
    for k in range(2):
        for i in range(13): h = 160 + rn.random() * 330 - k * 60; x = i * 155 - 30; q = {'night': ['#1d2660', '#27317a'], 'evening': ['#7a558f', '#5c4680']}.get(tm, ['#a9c4dc', '#86a6c9'])[k]; c.drawRect(R(x, 800 - h, x + 135, 800), fill(q)); [c.drawRect(R(x + 18 + (j % 4) * 28, 800 - h + 22 + (j // 4) * 40, x + 32 + (j % 4) * 28, 800 - h + 42 + (j // 4) * 40), fill('#ffd978' if tm in ('night', 'evening') else '#d5e8f5', 190)) for j in range(int(h / 40) * 4 - 4) if rn.random() < .55]
    box(c, -10, 720, 1940, 90, '#b98a7a', 4, 6); box(c, -10, 700, 1940, 30, '#dcb7a2', 4, 5); floor(c, '#a59bb0', 806, 'tile'); box(c, 1450, 420, 360, 390, '#c9a48f', 4, 6); door(c, 1560, 520, 150, 290, '#3c7fb0', False); c.drawLine(180, 260, 180, 720, line(INK, 14)); c.drawLine(110, 330, 250, 330, line(INK, 9)); c.drawLine(130, 390, 230, 390, line(INK, 9))


def stage(c, tm, rn):
    c.drawRect(R(0, 0, W, H), fill('#fff', shader=vgrad(0, 800, '#2a1550', '#6a2a78')))
    for i in range(24): cel(c, smooth([(i * 84 - 20, -20), (i * 84 + 66, -20), (i * 84 + 58, 400), (i * 84 + 72, 810), (i * 84 - 26, 810), (i * 84 - 8, 400)]), '#b5283f', 3, (16, 0), .35)
    for x in (300, 960, 1620): c.drawPath(poly((x - 40, 0), (x + 40, 0), (960 + (x - 960) * .5 + 260, 960), (960 + (x - 960) * .5 - 260, 960)), fill('#fff3c4', 46, blur=14))
    floor(c, '#c98a4f', 800); c.drawPath(oval(960, 960, 620, 90), fill('#fff3c4', 90, blur=20)); box(c, -20, 1040, 1960, 60, '#5a2f2a', 2, 5)
    for i in range(20): c.drawCircle(50 + i * 98, 1060, 13, fill('#ffe08a')); c.drawCircle(50 + i * 98, 1060, 26, fill('#ffe08a', 90, blur=10))


def arena(c, tm, rn):
    c.drawRect(R(0, 0, W, H), fill('#fff', shader=vgrad(0, 760, '#1b1546', '#4a2f86')))
    for r in range(7):
        for i in range(44): x = i * 46 + (r % 2) * 23; y = 250 + r * 66 + 12 * rn.random(); q = rn.choice(['#6a4fa0', '#8a4f8f', '#4f5fa8', '#a0557a', '#3f4a8a']); c.drawCircle(x, y, 19, fill(mix(q, '#f2c7a0', .35))); c.drawPath(rrect(x - 25, y + 16, 50, 50, 20), fill(q))
    for x in (200, 720, 1200, 1720): c.drawPath(poly((x - 20, 0), (x + 20, 0), (x + 230, 900), (x - 230, 900)), fill('#ffffff', 34, blur=10)); c.drawCircle(x, 24, 40, fill('#fff', 200, blur=16))
    box(c, -10, 690, 1940, 120, '#2f3f8f', 2, 6); text(c, 'CHAMPIONSHIP   -   CHAMPIONSHIP   -   FINAL', 960, 768, 50, '#ffd35a'); floor(c, '#d9a15f', 806); c.drawPath(oval(960, 960, 560, 74), line('#ffffff', 10, 200))


def forest(c, tm, rn):
    sky(c, tm); n = tm == 'night'; a = ['#6fa889', '#4f8f6a', '#35704f'] if not n else ['#22406a', '#1b3355', '#142743']
    for k in range(3):
        for i in range(9 - k): x = i * 240 + rn.random() * 110 - 40; w = 34 + k * 22; c.drawRect(R(x, 0, x + w, 800 + k * 16), fill(dark(a[k], .25))); c.drawCircle(x + w / 2, 40 - k * 20, 190 - k * 10, fill(a[k]))
        c.drawRect(R(0, 760 + k * 20, W, H), fill(a[k])); c.drawRect(R(0, 560, W, 800), fill('#dff5d8' if not n else '#6f86c9', 26, blur=30))
    g = '#5f9f56' if not n else '#1f4048'; c.drawRect(R(0, 800, W, H), fill('#fff', shader=vgrad(800, H, dark(g, .2), g))); [hedge(c, x, 840, 220, 90, dark(g, .1)) for x in (-60, 330, 1330, 1720)]
    if not n: [c.drawPath(poly((x, 0), (x + 90, 0), (x - 160, 900), (x - 330, 900)), fill('#fff6c4', 34, blur=12)) for x in (760, 1100, 1500)]


def beach(c, tm, rn):
    sky(c, tm, 640); q = {'evening': '#7a4f9a', 'night': '#16306a'}.get(tm, '#2f9fc4'); c.drawRect(R(0, 560, W, 800), fill('#fff', shader=vgrad(560, 800, q, light(q, .35))))
    for i in range(26): x, y = rn.random() * W, 580 + rn.random() * 180; c.drawLine(x, y, x + 50 + rn.random() * 90, y, line('#ffffff', 4, 130))
    s = '#f3d79c' if tm != 'night' else '#57608f'; c.drawPath(smooth([(-60, 800), (400, 770), (960, 810), (1500, 770), (1980, 800), (1980, 1200), (-60, 1200)]), fill(s)); c.drawPath(smooth([(-60, 800), (400, 770), (960, 810), (1500, 770), (1980, 800)], False), line('#ffffff', 12, 210)); c.drawPath(smooth([(1600, 860), (1640, 600), (1700, 380)], False), line(INK, 44)); c.drawPath(smooth([(1600, 860), (1640, 600), (1700, 380)], False), line('#a66a3b', 32))
    for i in range(7): a = -math.pi * .05 - i * math.pi * .15; X, Y = 1700 + math.cos(a) * 230, 390 + math.sin(a) * 150; cel(c, smooth([(1700, 380), ((1700 + X) / 2, (380 + Y) / 2 - 60), (X, Y + 60), ((1700 + X) / 2, (380 + Y) / 2 + 6)]), '#4c9a4b', 5)


def lab(c, tm, rn):
    room(c, '#3f5f8a', '#7f8fa8', '#a9bccf', kind='tile'); box(c, 120, 140, 620, 330, '#1f2a4a', 12, 6); [c.drawLine(160, 200 + i * 36, 160 + rn.random() * 400 + 90, 200 + i * 36, line(['#6dfbb0', '#8fe6ff', '#ffd35a'][i % 3], 8)) for i in range(7)]; shelf(c, 1440, 180, 380, 320, '#6a7a98'); box(c, 60, 620, 1800, 250, '#dfe8f0', 8, 6); box(c, 40, 596, 1840, 36, '#ffffff', 8, 5)
    for i, q in enumerate(('#6dfbb0', '#ff8fa3', '#ffd35a', '#8fe6ff')): x = 860 + i * 120; c.drawCircle(x, 540, 90, fill(q, 60, blur=30)); cel(c, smooth([(x - 14, 440), (x + 14, 440), (x + 16, 500), (x + 46, 588), (x - 46, 588), (x - 16, 500)]), q, 5)


def police(c, tm, rn): office(c, tm, rn); box(c, 960, 130, 340, 90, '#2f4a8f', 8, 5); text(c, 'POLICE', 1130, 196, 58, '#ffffff')


def mountain(c, tm, rn):
    sky(c, tm); n = tm == 'night'
    for k, (q, b) in enumerate((('#8fa3cf', 380), ('#6f86b5', 300))):
        for i in range(4): x = i * 620 - 120 + k * 260; h = b + rn.random() * 170; q2 = dark(q, .55) if n else q; cel(c, poly((x - 420, 800), (x, 800 - h), (x + 420, 800)), q2, 5, (-46, 0)); c.drawPath(poly((x, 800 - h), (x + 94, 800 - h * .775), (x + 44, 800 - h * .8), (x + 8, 800 - h * .72), (x - 40, 800 - h * .8), (x - 94, 800 - h * .775)), fill('#ffffff'))
    g = '#7dbf83' if not n else '#24485a'; c.drawRect(R(0, 780, W, H), fill('#fff', shader=vgrad(780, H, dark(g, .15), g)))


def void(c, tm, rn):
    a, b = {'morning': ('#e9785a', '#ffd98a'), 'day': ('#2c8f9b', '#8fe6d0'), 'evening': ('#7a2f6a', '#f0745a'), 'night': ('#0e0b2a', '#3a2f7a')}[tm]
    c.drawPaint(fill('#fff', shader=rgrad(960, 560, 1150, b, a))); [c.drawPath(poly((960, 560), (960 + 2200 * math.cos(i * math.pi / 12), 560 + 2200 * math.sin(i * math.pi / 12)), (960 + 2200 * math.cos((i + .5) * math.pi / 12), 560 + 2200 * math.sin((i + .5) * math.pi / 12))), fill('#ffffff', 15)) for i in range(24)]; c.drawPath(oval(960, 990, 720, 60), fill('#1c1140', 60, blur=24))


SETS = {f.__name__: f for f in (bedroom, living_room, kitchen, bathroom, hallway, classroom, school_hall, school_yard, street, shop, cafe, office, police, hospital, park, rooftop, stage, arena, forest, beach, mountain, lab, void)}
OUT = {'school_yard', 'street', 'park', 'rooftop', 'forest', 'beach', 'mountain'}
_cache = {}
# per-channel multipliers (B,G,R) that light the whole frame
TINT = {'morning': (.86, .97, 1.05), 'day': (1, 1, 1), 'evening': (.80, .86, 1.04), 'night': (1.08, .82, .72), 'indoor': (.92, .83, .84)}


def paint(name, tm):
    if (name, tm) in _cache: return _cache[name, tm]
    w, h = int(W * S), int(H * S); a = np.zeros((h, w, 4), np.uint8); s = skia.Surface(a, colorType=skia.kBGRA_8888_ColorType); c = s.getCanvas(); c.scale(S, S)
    SETS[name](c, tm, random.Random(sum(map(ord, name))))
    if name not in OUT and name not in ('stage', 'arena', 'void') and tm != 'night':      # light shaft on the floor
        c.drawPath(poly((1050, 800), (1420, 800), (1240, 1080), (720, 1080)), fill('#ffe9a8', 70 if tm != 'evening' else 95, blur=16)); c.drawPath(poly((1250, 0), (1500, 0), (900, 1080), (520, 1080)), fill('#fff0bd', 20, blur=24))
    s.flushAndSubmit() if hasattr(s, 'flushAndSubmit') else None; del c, s
    img = a[:, :, :3].copy(); soft = cv2.GaussianBlur(img, (0, 0), 7); _cache.clear() if len(_cache) > 5 else None; _cache[name, tm] = (img, soft); return img, soft


_vig = {}
def vignette(w, h, tm):
    if (w, h, tm) not in _vig:
        y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = ((x / w - .5) ** 2 * 1.5 + (y / h - .48) ** 2 * 1.7); v = np.clip(1.07 - d * (.72 if tm != 'night' else .8), .4, 1.07)
        m = np.stack([v * k for k in TINT[tm]], -1); _vig[w, h, tm] = np.clip(m * 200, 0, 255).astype(np.uint8)
    return _vig[w, h, tm]
