"""Insert shots ({show ...}) and screen effects ({fx ...})."""
import skia, math, random
from .draw import *
from . import rig

SHOW = ('phone', 'letter', 'sign', 'tv', 'photo', 'clock', 'number', 'card', 'book', 'calendar', 'door', 'key', 'box', 'money', 'trophy', 'heart', 'food', 'ring', 'computer', 'bill')
FX = ('shake', 'impact', 'speed', 'flash', 'dark', 'confetti', 'sparkle', 'question', 'exclaim', 'glow', 'red')
BG = [('#2c8f9b', '#8fe6d0'), ('#e9785a', '#ffd98a'), ('#5a4f9f', '#c9a4f0'), ('#c9446b', '#ffb3a8'), ('#3c7fb0', '#bfe9ff')]


def rays(c, t, a, b):
    c.drawPaint(fill('#fff', shader=rgrad(960, 540, 1150, b, a))); c.save(); c.translate(960, 540); c.rotate(t * 9)
    for i in range(14): c.save(); c.rotate(i * 360 / 14); c.drawPath(poly((0, 0), (1500, -160), (1500, 160)), fill('#ffffff', 26)); c.restore()
    c.restore()


def lines_in(c, s, x, y, w, size, color, n, lh=1.3):
    L = wrap(s, n); size = min(size, 9 * size / max(1, len(L)) if len(L) > 7 else size); y -= (len(L) - 1) * size * lh / 2
    for q in L: text(c, q, x, y + size * .35, size, color, maxw=w); y += size * lh


def insert(c, kind, s, t, u, cast, seed=0):
    """t: seconds since the insert began, u: 0..1 progress."""
    a, b = BG[seed % len(BG)]
    if kind == 'card': c.drawPaint(fill('#120c2b')); g = min(1, t * 4); L = wrap(s.upper(), 20); [text(c, q, 960, 540 + (i - (len(L) - 1) / 2) * 150 + 45, 124, '#ffffff', maxw=1640) for i, q in enumerate(L)]; c.drawRect(skia.Rect.MakeLTRB(960 - 330 * g, 640 + 75 * (len(L) - 1), 960 + 330 * g, 650 + 75 * (len(L) - 1)), fill('#ffcf4a')); return
    rays(c, t, a, b); k = min(1, t / .26); k = 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2; z = k * (1 + .06 * u)
    c.save(); c.translate(960, 548); c.scale(z, z); c.rotate(2.2 * math.sin(t * 1.6)); c.drawPath(oval(24, 40, 400, 330), fill('#1c1140', 60, blur=40)) if kind in ('phone', 'letter', 'bill', 'photo', 'book', 'calendar', 'door', 'clock', 'tv', 'computer') else None
    P = lambda *q: poly(*q)
    if kind == 'phone':
        cel(c, rrect(-215, -430, 430, 860, 54), '#2d2b45', 9); c.drawPath(rrect(-188, -396, 376, 792, 30), fill('#fff', shader=vgrad(-396, 396, '#eaf6ff', '#cfe3ff'))); text(c, '9:41', 0, -345, 34, '#3a3560')
        L = wrap(s or '...', 15); h = 60 + len(L) * 50; cel(c, rrect(-168, -270, 336, h, 28), '#ffffff', 5, (0, 0)); [text(c, q, 0, -270 + 62 + i * 50, 38, '#2b2545', maxw=304) for i, q in enumerate(L)]
        cel(c, rrect(-60, 340, 120, 14, 7), '#8c93b8', 0, (0, 0))
    elif kind in ('letter', 'bill'): cel(c, rrect(-330, -400, 660, 800, 10), '#fbf3df', 8, (0, 0)); text(c, 'BILL' if kind == 'bill' else '', 0, -290, 80, '#c9423a') if kind == 'bill' else None; [c.drawLine(-260, 230 + i * 44, 260 - 120 * (i == 2), 230 + i * 44, line('#c9b994', 6)) for i in range(3)]; lines_in(c, s, 0, -40, 580, 66, '#3a2f55', 16)
    elif kind == 'sign': [cel(c, rrect(x, 60, 34, 420, 6), '#8a5532', 7) for x in (-260, 226)]; cel(c, rrect(-460, -300, 920, 480, 26), '#f7e3b0', 10, (12, -12)); c.drawPath(rrect(-430, -270, 860, 420, 16), line('#c9423a', 10)); lines_in(c, s, 0, -60, 780, 100, '#c9423a', 14)
    elif kind in ('tv', 'computer'):
        cel(c, rrect(-560, -370, 1120, 660, 30), '#33304a', 10); c.drawPath(rrect(-524, -334, 1048, 588, 14), fill('#fff', shader=vgrad(-334, 254, '#274a9f', '#4db2ef') if kind == 'tv' else vgrad(-334, 254, '#f4f8ff', '#d7e4f8')))
        if kind == 'tv': rig_look = dict(sex='f', hair='bob', outfit='suit', color='#c9446b', color2='#f5ecd9'); c.save(); c.clipRect(skia.Rect.MakeLTRB(-524, -334, 524, 130)); c.translate(-250, 470); rig.actor(c, rig_look, dict(ek=1, pk=1, t=t, ph=0, mouth=abs(math.sin(t * 11)) * .7, walk=0, blink=1, look=(0, 0), sq=0, back=0, pose0='stand', pose1='stand', emo0='neutral', emo1='scared', face=.2)); c.restore(); cel(c, rrect(10, -290, 250, 80, 10), '#e5344e', 6, (0, 0)); text(c, 'LIVE', 135, -230, 58); c.drawRect(skia.Rect.MakeLTRB(-524, 120, 524, 254), fill('#ffffff')); text(c, s, 0, 212, 70, '#c9233a', maxw=1000)
        else: c.drawRect(skia.Rect.MakeLTRB(-524, -334, 524, -280), fill('#c3cfe6')); [c.drawCircle(-490 + i * 38, -307, 12, fill(q)) for i, q in enumerate(('#e5344e', '#ffcf4a', '#4f9d72'))]; lines_in(c, s, 0, -20, 960, 92, '#2b2545', 20)
        cel(c, P((-70, 290), (70, 290), (100, 400), (-100, 400)), '#4a4668', 8)
    elif kind == 'photo':
        cel(c, rrect(-430, -390, 860, 800, 14), '#ffffff', 9, (0, 0)); c.save(); c.clipRect(skia.Rect.MakeLTRB(-390, -350, 390, 270)); c.drawPaint(fill('#fff', shader=vgrad(-350, 270, '#7cc6ee', '#fff0bd'))); c.drawPath(oval(0, 330, 700, 160), fill('#7cbf62')); ids = [w.lower() for w in s.replace(',', ' ').split() if w.lower() in cast]
        for i, q in enumerate(ids): c.save(); c.translate((i - (len(ids) - 1) / 2) * 260, 470); c.scale(.98, .98); rig.actor(c, cast[q], dict(ek=1, pk=1, t=t, ph=i, mouth=0, walk=0, blink=1, look=(0, 0), sq=0, back=0, pose0='stand', pose1='stand', emo0='happy', emo1='happy', face=.25 * (1 if i < len(ids) / 2 else -1))); c.restore()
        c.restore(); c.drawRect(skia.Rect.MakeLTRB(-390, -350, 390, 270), line(INK, 7)); cap = ' '.join(w for w in s.replace(',', ' ').split() if w.lower() not in cast); text(c, cap, 0, 355, 58, '#3a2f55', maxw=780)
    elif kind == 'clock':
        cel(c, oval(0, 0, 390, 390), '#c9423a', 11); c.drawCircle(0, 0, 330, fill('#fffaf0')); c.drawCircle(0, 0, 330, line(INK, 8)); [c.drawLine(290 * math.sin(i * math.pi / 6), -290 * math.cos(i * math.pi / 6), 254 * math.sin(i * math.pi / 6), -254 * math.cos(i * math.pi / 6), line(INK, 12)) for i in range(12)]
        try: hh, mm = [int(x) for x in s.split()[0].split(':')[:2]]
        except Exception: hh, mm = 7, 0
        for an, L, w in (((hh % 12 + mm / 60) * 30, 160, 24), (mm * 6 + min(6, t * 2), 240, 16)): r = math.radians(an); c.drawLine(0, 0, L * math.sin(r), -L * math.cos(r), line(INK, w))
        c.drawCircle(0, 0, 22, fill('#c9423a')); text(c, s, 0, 180, 80, '#c9423a')
    elif kind == 'number':
        m = ''.join(ch for ch in s if ch.isdigit()); g = 1 - (1 - min(1, t / .8)) ** 3
        q = s if not m or ',' not in s and len(m) != len(s.strip()) else s.replace(''.join(ch for ch in s if ch.isdigit() or ch == ','), f'{int(int(m) * g):,}'); text(c, q, 0, 170, 500, '#ffffff', INK, 64, maxw=1500); text(c, q, 0, 170, 500, '#ffe08a', maxw=1500)
    elif kind == 'book': cel(c, rrect(-310, -400, 640, 800, 18), '#8b3a4f', 10); c.drawPath(rrect(-270, -360, 570, 720, 8), line('#ffcf4a', 8)); lines_in(c, s, 10, -40, 500, 92, '#ffe9b0', 11)
    elif kind == 'calendar': cel(c, rrect(-360, -360, 720, 760, 24), '#ffffff', 10, (0, 0)); cel(c, rrect(-360, -360, 720, 190, 24), '#e5344e', 10, (0, 0)); [cel(c, rrect(x, -420, 30, 110, 14), '#c7ccd9', 7) for x in (-200, 170)]; lines_in(c, s, 0, 110, 620, 150, '#2b2545', 9)
    elif kind == 'door': cel(c, rrect(-260, -430, 520, 880, 6), '#f2e6cf', 9, (0, 0)); cel(c, rrect(-220, -390, 440, 840, 6), '#c9423a', 9); [c.drawPath(rrect(-160, y, 320, 300, 10), line('#7f2333', 10)) for y in (-330, 40)]; cel(c, oval(160, 30, 26, 26), '#ffd35a', 7)
    elif kind == 'key': c.rotate(-35); c.drawLine(-60, 0, 340, 0, line(INK, 62)); [c.drawLine(x, 0, x, 100, line(INK, 52)) for x in (260, 330)]; c.drawLine(-60, 0, 340, 0, line('#ffcf4a', 40)); [c.drawLine(x, 0, x, 100, line('#ffcf4a', 30)) for x in (260, 330)]; c.drawCircle(-190, 0, 130, line(INK, 84)); c.drawCircle(-190, 0, 130, line('#ffcf4a', 62))
    elif kind == 'box': cel(c, P((-330, -90), (330, -90), (300, 340), (-300, 340)), '#c98f52', 10); cel(c, P((-380, -190), (380, -190), (350, -70), (-350, -70)), '#dba768', 10); c.drawRect(skia.Rect.MakeLTRB(-50, -186, 50, 336), fill('#f0dfb4', 200)); text(c, s, 0, 180, 80, '#5a3b26', maxw=520)
    elif kind == 'money':
        for i in range(6): c.save(); c.translate(0, 210 - i * 70); c.rotate((-1) ** i * 4); cel(c, rrect(-330, -90, 660, 180, 14), '#6fb872', 8); c.drawPath(rrect(-300, -62, 600, 124, 8), line('#3f7f4c', 6)); c.drawCircle(0, 0, 44, fill('#cfeec0')); c.restore()
        text(c, s or '$', 0, 40, 210, '#ffffff', INK, 36, maxw=1200)
    elif kind == 'trophy':
        for q in (-1, 1): c.drawPath(smooth([(q * 200, -290), (q * 340, -260), (q * 300, -80), (q * 150, -30)], False), line(INK, 58)); c.drawPath(smooth([(q * 200, -290), (q * 340, -260), (q * 300, -80), (q * 150, -30)], False), line('#f0b43c', 34))
        cel(c, smooth([(-230, -340), (230, -340), (210, -120), (90, 60), (-90, 60), (-210, -120)]), '#ffcf4a', 10, (26, -10)); cel(c, rrect(-34, 40, 68, 150, 8), '#f0b43c', 9); cel(c, rrect(-190, 180, 380, 160, 16), '#6a4a3a', 10); text(c, s or '#1', 0, 285, 76, '#ffe9b0', maxw=350)
    elif kind == 'heart': c.scale(*(2 * [1 + .07 * math.sin(t * 8)])); p = skia.Path(); r = 230; p.moveTo(0, r * 1.4); p.cubicTo(-r * 2.3, 0, -r * 1.2, -r * 1.7, 0, -r * .55); p.cubicTo(r * 1.2, -r * 1.7, r * 2.3, 0, 0, r * 1.4); cel(c, p, '#ff4d6d', 11, (28, -18), hi=True); text(c, s, 0, 40, 110, '#ffffff', maxw=520)
    elif kind == 'food': cel(c, oval(0, 200, 430, 100), '#ffffff', 10, (0, -14)); cel(c, smooth([(-290, 190), (-260, -20), (0, -140), (260, -20), (290, 190), (0, 236)]), '#e9a24c', 10, (30, -20)); [c.drawPath(smooth([(x, -190), (x + 26 * math.sin(t * 3 + x), -250), (x, -320)], False), line('#ffffff', 16, 190)) for x in (-120, 0, 120)]; text(c, s, 0, 80, 90, '#ffffff', INK, 18, maxw=480)
    elif kind == 'ring': c.drawCircle(0, 90, 210, line(INK, 90)); c.drawCircle(0, 90, 210, line('#ffcf4a', 62)); cel(c, P((-130, -210), (-70, -300), (70, -300), (130, -210), (0, -80)), '#bff4ff', 10, (26, 0))
    c.restore()


def overlay(c, fx, t, u, tm):
    if 'speed' in fx or 'impact' in fx:
        rn = random.Random(int(t * 12)); q = '#ffffff' if 'speed' in fx else INK
        for i in range(46): a = rn.random() * math.tau; r = 640 + rn.random() * 260; w = .012 + rn.random() * .02; c.drawPath(poly((960 + r * 1.25 * math.cos(a), 540 + r * .78 * math.sin(a)), (960 + 2200 * math.cos(a - w), 540 + 2200 * math.sin(a - w)), (960 + 2200 * math.cos(a + w), 540 + 2200 * math.sin(a + w))), fill(q, 190))
    if 'dark' in fx: c.drawPaint(fill('#fff', shader=rgrad(960, 520, 1100, ('#0a0620', 0), ('#0a0620', 225))))
    if 'red' in fx: c.drawPaint(fill('#fff', shader=rgrad(960, 540, 1150, ('#ff2a3f', 10), ('#c2122f', 170))))
    if 'glow' in fx: c.drawPaint(fill('#fff', shader=rgrad(960, 440, 900, ('#fff1b8', 130), ('#ffd98a', 0))))
    if 'flash' in fx and t < .3: c.drawPaint(fill('#ffffff', 255 * (1 - t / .3)))
    if 'confetti' in fx or 'sparkle' in fx:
        rn = random.Random(4)
        for i in range(90 if 'confetti' in fx else 34):
            x, y, s = rn.random() * 1920, rn.random() * 1200, rn.random()
            if 'confetti' in fx: c.save(); c.translate(x + 40 * math.sin(t * 2 + i), (y + t * (320 + 260 * s)) % 1200 - 60); c.rotate(t * 260 * (s - .5) + i * 40); c.drawRect(skia.Rect.MakeXYWH(-11, -7, 22, 14), fill(['#ff4d6d', '#ffcf4a', '#4db2ef', '#6fd08c', '#c08bf0'][i % 5])); c.restore()
            else: k = abs(math.sin(t * 3 + i)); r = 8 + 24 * s * k; c.drawPath(poly((x, y - r), (x + r * .22, y - r * .22), (x + r, y), (x + r * .22, y + r * .22), (x, y + r), (x - r * .22, y + r * .22), (x - r, y), (x - r * .22, y - r * .22)), fill('#fff6c4', 240 * k))


def mark(c, x, y, ch, t):
    k = min(1, t / .18); c.save(); c.translate(x, y); c.scale(k * (1 + .06 * math.sin(t * 9)), k * (1 + .06 * math.sin(t * 9))); c.rotate(8); text(c, ch, 0, 0, 170, '#ffcf4a' if ch == '?' else '#ff4d5e', INK, 30); text(c, ch, 0, 0, 170, '#ffcf4a' if ch == '?' else '#ff4d5e'); c.restore()


def weather(c, kind, t, inside):
    rn = random.Random(9)
    if inside: return
    for i in range(150):
        x, y, s = rn.random() * 2100, rn.random() * 1200, .6 + rn.random()
        if kind == 'rain': yy = (y + t * 1700 * s) % 1200 - 60; xx = x - yy * .16; c.drawLine(xx, yy, xx - 8 * s, yy + 50 * s, line('#cfe6ff', 3, 130))
        else: c.drawCircle(x - 90 + 50 * math.sin(t + i), (y + t * 130 * s) % 1200 - 60, 4 + 5 * s, fill('#ffffff', 220))
