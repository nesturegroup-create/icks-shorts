"""1280x720 thumbnail: one huge face, one huge emotion, two to four huge words."""
import numpy as np, cv2, skia, math
from . import rig, sets, story, props
from .draw import *


def make(st, out):
    """thumb: BIG WORDS | you shocked cover | street night | mom smug point"""
    p = [x.strip() for x in (st['thumb'] or st['title']).split('|')]; words_ = p[0].upper(); W = lambda *a: None
    A = []
    for q in p[1:2] + p[3:]:
        tk = q.split()
        if tk and tk[0].lower() in st['cast']: A.append((tk[0].lower(), story.acts(tk[1:], 0, W)))
    if not A and st['cast']: A = [('you' if 'you' in st['cast'] else next(iter(st['cast'])), {'emo': 'shocked'})]
    bg = (p[2].split() if len(p) > 2 else [st['scenes'][0]['set'], 'day']) + ['day']; nm = bg[0] if bg[0] in sets.SETS else 'void'; tm = next((x for x in bg[1:] if x in story.TIMES), 'day')
    img = cv2.GaussianBlur(cv2.resize(sets.paint(nm, tm)[0][250:1500, 300:2520], (1280, 720)), (0, 0), 3); a = np.zeros((720, 1280, 4), np.uint8); a[:, :, :3] = cv2.convertScaleAbs(img, alpha=1.08, beta=6); a[:, :, 3] = 255
    s = skia.Surface(a, colorType=skia.kBGRA_8888_ColorType); c = s.getCanvas(); c.drawPaint(fill('#fff', shader=rgrad(860, 330, 760, ('#fff3c4', 120), ('#1c1140', 120))))
    for j, (i, ac) in enumerate(reversed(A[:3])):
        main = j == len(A[:3]) - 1; hy, r = rig.height(st['cast'][i]); z = (2.02 if main else 1.12) * 125 / r; x = 930 if main else (480 if j == len(A[:3]) - 2 else 220); y = 330 if main else 250
        c.save(); c.translate(x, y); c.scale(z, z); c.translate(0, hy); rig.actor(c, st['cast'][i], dict(pose0='stand', pose1=ac.get('pose', 'stand'), pk=1, emo0='neutral', emo1=ac.get('emo', 'neutral'), ek=1, face=-.45 if main and len(A) > 1 else -.3 if main else .5, back=ac.get('face') == 'back', t=.4, ph=0, mouth=0, walk=False, blink=1, look=(0, 0), sq=0)); c.restore()
    L = wrap(words_, 11); size = 150 if len(L) < 3 else 122
    for k, q in enumerate(L):
        y = 700 - (len(L) - 1 - k) * size * .98 - 26; f = font(size); w = f.measureText(q); sz = min(size, size * 700 / w) if w > 700 else size
        for col_, o in ((INK, 40), ('#ffffff' if k % 2 else '#ffd93b', 0)): text(c, q, 36, y, sz, col_, INK if o else None, o, 'l')
    del c, s; cv2.imwrite(out, a[:, :, :3], [cv2.IMWRITE_JPEG_QUALITY, 94])
