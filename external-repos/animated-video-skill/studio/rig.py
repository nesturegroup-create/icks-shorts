"""The puppet rig: people and animals with poses, emotions, blinking and lip flaps.

Local space: feet at (0,0), up is negative y, an adult is about 735 units tall."""
import skia, math
from .draw import *

# inner-brow lift, brow height, eye openness, pupil scale, mouth curve, mouth width, extras
EMO = {
    'neutral':    (0, 0, 1, 1, .15, 1, ''),
    'happy':      (.1, 6, 1, 1.05, .9, 1.25, 'blush'),
    'laugh':      (.1, 10, 0, 1, 1, 1.5, 'arc blush open'),
    'sad':        (.8, 0, .8, 1, -.7, .9, ''),
    'crying':     (1, 2, .7, 1, -1, 1.1, 'tears'),
    'angry':      (-1, -8, .75, .9, -.6, 1.1, 'vein'),
    'annoyed':    (-.35, -6, .5, 1, -.25, .9, ''),
    'shocked':    (.3, 20, 1.28, .62, 0, .7, 'open'),
    'scared':     (.9, 12, 1.2, .6, -.6, 1.1, 'sweat wobble'),
    'smug':       (-.25, 2, .52, 1, .65, .9, 'tilt'),
    'confused':   (.35, 6, 1, .9, -.2, .6, 'uneven'),
    'tired':      (.4, -4, .4, 1, -.25, .8, 'bags'),
    'love':       (.3, 10, 1.1, 1.3, .9, 1.1, 'blush hearts'),
    'determined': (-.7, -5, .85, 1, .1, .9, ''),
    'embarrassed': (.7, 6, .85, .85, -.15, .7, 'blush sweat'),
    'proud':      (0, 8, 0, 1, .7, 1, 'arc'),
    'sleep':      (.1, 0, 0, 1, .1, .5, 'closed'),
    'dead':       (.2, 0, .55, .7, 0, .8, 'bags'),
}

# left hand, right hand, lean, head tilt, hip drop
POSE = {
    'stand':    ((-122, -226), (122, -226), 0, 0, 0),
    'point':    ((-118, -230), (232, -462), 3, 2, 0),
    'pointself': ((-122, -226), (30, -385), 0, 3, 0),
    'up':       ((-168, -650), (168, -650), 0, 0, 0),
    'cheer':    ((-150, -690), (150, -690), 0, 0, 0),
    'shrug':    ((-192, -415), (192, -415), 0, 6, 0),
    'think':    ((-40, -335), (52, -497), 0, 5, 0),
    'cross':    ((58, -352), (-58, -340), 0, 0, 0),
    'hips':     ((-88, -268), (88, -268), 0, 0, 0),
    'cover':    ((-58, -520), (58, -520), -2, 0, 8),
    'phone':    ((-122, -226), (62, -420), 0, 5, 0),
    'call':     ((-122, -226), (128, -575), 0, 5, 0),
    'wave':     ((-122, -226), (182, -640), 0, 3, 0),
    'fist':     ((-105, -300), (150, -585), 2, 0, 0),
    'facepalm': ((-122, -226), (22, -590), 3, 8, 0),
    'reach':    ((178, -440), (208, -392), 6, 0, 0),
    'hold':     ((-44, -320), (50, -315), 0, 0, 0),
    'pray':     ((-14, -405), (14, -405), 0, 5, 0),
    'slump':    ((-100, -208), (100, -208), 5, 11, 10),
    'fight':    ((-60, -480), (120, -500), 4, 0, 14),
    'sit':      ((-60, -165), (60, -165), 0, 0, 105),
    'crouch':   ((-84, -170), (84, -170), 4, 0, 130),
    'run':      ((-100, -350), (100, -350), 9, 0, 6),
    'walk':     ((-120, -240), (120, -240), 2, 0, 0),
    'lie':      ((-60, -300), (70, -330), 0, 0, 0),
    'fly':      ((-190, -560), (190, -560), 14, 0, 0),
}
ALIAS = {'arms_crossed': 'cross', 'hands_up': 'up', 'jump': 'cheer', 'lying': 'lie', 'sleeping': 'lie', 'sitting': 'sit', 'kneel': 'crouch', 'hug': 'reach', 'surprised': 'shocked'}
SKIN = {'light': '#ffd9bd', 'tan': '#eeb588', 'brown': '#b97a4f', 'dark': '#7c4a30', 'pale': '#f6e4dc', 'grey': '#c3c7d6', 'green': '#93cf84', 'blue': '#8fb8f0'}
SIZE = {'baby': .5, 'kid': .74, 'teen': .92, 'adult': 1, 'old': .95, 'giant': 1.35}


def lerp(a, b, t): return a + (b - a) * t
def lp(a, b, t): return (lerp(a[0], b[0], t), lerp(a[1], b[1], t))


def ik(s, h, l1, l2, bend):
    dx, dy = h[0] - s[0], h[1] - s[1]; d = math.hypot(dx, dy) or 1; D = min(d, l1 + l2 - 1)
    if d > D: h = (s[0] + dx / d * D, s[1] + dy / d * D)
    a = math.atan2(dy, dx); k = max(-1, min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)))
    b = a + bend * math.acos(k)
    return (s[0] + math.cos(b) * l1, s[1] + math.sin(b) * l1), h


def person(c, look, st):
    """look: dict from the cast list. st: animated state (see director.state)."""
    g = look.get; sk = SKIN.get(g('skin', 'tan'), g('skin', 'tan')); age = g('age', 'adult')
    sc = SIZE.get(age, 1); hs = {'baby': 1.5, 'kid': 1.22, 'teen': 1.07}.get(age, 1)
    A, B = POSE[st['pose0']], POSE[st['pose1']]; k = st['pk']; t = st['t']; f = st['face']
    LH, RH = lp(A[0], B[0], k), lp(A[1], B[1], k)
    lean, tilt, drop = (lerp(A[i], B[i], k) for i in (2, 3, 4))
    seat = st.get('seat', 0) if st['pose1'] != 'sit' else 0
    if seat: q = 105 * seat; LH, RH, drop = (LH[0], LH[1] + q * (st['pose0'] != 'sit' or k)), (RH[0], RH[1] + q * (st['pose0'] != 'sit' or k)), max(drop, q)
    br = math.sin(t * 2.3 + st['ph']); talk = st['mouth']; pose = st['pose1']
    if pose == 'wave' and k > .5: RH = (RH[0] + 34 * math.sin(t * 13), RH[1])
    if pose == 'cheer' and k > .5: LH = (LH[0], LH[1] + 26 * math.sin(t * 12)); RH = (RH[0], RH[1] + 26 * math.sin(t * 12 + .6))
    if pose in ('stand', 'point', 'shrug', 'hips', 'sit') and talk > .02:      # small gestures while speaking
        RH = (RH[0] + 9 * math.sin(t * 6.1 + st['ph']), RH[1] - 16 * abs(math.sin(t * 4.3)) * min(1, talk * 2.4))
    if f < 0: LH, RH = (-RH[0], RH[1]), (-LH[0], LH[1])
    p_ = st['ph']      # idle life: weight shifts, head drifts, hands never freeze
    if pose not in ('lie',):
        lean += 1.5 * math.sin(t * 1.25 + p_ * 2.1) + (1.6 * math.sin(t * 3.7 + p_) if talk > .02 else 0); tilt += 3.2 * math.sin(t * .95 + p_ * 1.4)
        LH = (LH[0] + 5 * math.sin(t * 1.5 + p_), LH[1] + 6 * math.sin(t * 2.1 + p_)); RH = (RH[0] + 5 * math.sin(t * 1.4 + p_ + 2), RH[1] + 6 * math.sin(t * 2 + p_ + 1))
    mv = st['walk']; w = t * (13 if pose == 'run' else 9)
    c.save(); c.scale(sc, sc)
    if pose == 'lie' or st['pose0'] == 'lie':
        q = k if pose == 'lie' else 1 - k
        c.translate(0, -70 * q); c.rotate(-84 * q * (1 if f >= 0 else -1)); c.translate(0, 330 * q)
    if pose == 'cheer': c.translate(0, -abs(math.sin(t * 7)) * 34 * k)
    if mv: c.translate(0, -abs(math.sin(w)) * (20 if pose == 'run' else 9))
    lean = lean * (1 if f >= 0 else -1); tilt = tilt * (1 if f >= 0 else -1) + (3 * math.sin(t * 5.2) * min(1, talk * 2) if talk else 0)
    hip = -238 + drop; out = g('outfit', 'hoodie'); C1, C2 = g('color', '#2c8f7b'), g('color2', '#f4ead2'); P = g('pants', '#39406b'); sh = g('shoes', '#f2efe9')
    dress = out in ('dress', 'kurta', 'coat')
    # legs
    for s in (-1, 1):
        fx, fy = s * 38, 0
        if mv:
            fx += 58 * math.sin(w + (0 if s > 0 else math.pi)) * (1 if f >= 0 else -1); fy = -max(0, math.cos(w + (0 if s > 0 else math.pi))) * 34
        if pose == 'sit' or seat > .5: kn, fo = (s * 62, hip + 22), (s * 66, -4)
        elif drop > 60: kn, fo = (s * 96, hip + 40), (s * 58, -4)
        else: kn, fo = (((s * 34 + fx) / 2 + s * 3, hip / 2 - 6), (fx, -14)) if not mv else ik((s * 34, hip), (fx, fy - 14), 122, 118, -1 if f >= 0 else 1)
        limb(c, [(s * 33, hip), kn, (fo[0], fo[1] - 34)], 50, P)
        ft = 1 if f > .15 else -1 if f < -.15 else s
        cel(c, smooth([(fo[0] - 28, fo[1] - 22), (fo[0] + 28, fo[1] - 24), (fo[0] + 34 + ft * 14, fo[1] - 2), (fo[0] - 30 + ft * 14, fo[1])]), sh, 6)
    c.save(); c.translate(0, hip); c.rotate(lean); c.translate(0, -hip)
    ty = -455 + drop + br * 2.4
    # far-side things behind the torso
    S = 72; sl, sr = (-S + f * 8, ty + 32), (S + f * 8, ty + 32)
    back = st['back']; hx, hy = f * 16, ty - 128 * hs - 4 + (-talk * 6)
    head_back(c, look, sk, hx, hy, hs, f, tilt, t, back)
    behind = pose in ('hips',)
    sleeve = C2 if out == 'jacket' else sk if out in ('tee', 'dress') and False else C1
    bare = out in ('tee', 'dress')
    def arm(s, h, bend):
        side = bend
        if h[1] < s[1] + 34 and pose not in ('cross', 'think', 'facepalm', 'call', 'phone', 'pray'): bend = -bend
        e, h2 = ik(s, h, 112, 108, bend)
        if bare: limb(c, [s, e, h2], 36, sk); limb(c, [s, lp(s, e, .62)], 48, C1)
        else: limb(c, [s, e, h2], 46, sleeve)
        a = math.atan2(h2[1] - e[1], h2[0] - e[0]); hand(c, sk, h2, a, pose, side)
        if not bare: c.save(); c.translate(*lp(e, h2, .86)); c.rotate(math.degrees(a)); cel(c, rrect(-9, -27, 19, 54, 8), C1 if out == 'jacket' else dark(sleeve, .1), 5); c.restore()
    front_first = f >= 0
    far = (sl, LH, 1) if front_first else (sr, RH, -1); near = (sr, RH, -1) if front_first else (sl, LH, 1)
    crossb = pose in ('cross', 'hold', 'pray', 'phone', 'think', 'pointself', 'cover', 'sit', 'crouch', 'facepalm')
    if not crossb and not behind: arm(*far)
    if behind: arm(*far); arm(*near)
    # torso
    hw = 88 if dress else 72; by = hip + (118 if out == 'dress' else 100 if dress else 26)
    if drop > 60: by = min(by, hip + 44)
    tor = smooth([(-58, ty + 2), (0, ty - 8), (58, ty + 2), (86, ty + 40), (78, (ty + hip) / 2), (hw, by - 14), (hw - 18, by + 2), (0, by + 6), (-hw + 18, by + 2), (-hw, by - 14), (-78, (ty + hip) / 2), (-86, ty + 40)])
    cel(c, tor, C1, 6, (14 if f >= 0 else -14, -4)); outfit(c, out, tor, C1, C2, f, ty, by, hip, back, sk)
    if g('backpack') and pose != 'lie':
        for s in (-1, 1): c.drawPath(smooth([(s * 50 + f * 8, ty + 2), (s * 58 + f * 6, ty + 60), (s * 66, ty + 120)], False), line(INK, 26)); c.drawPath(smooth([(s * 50 + f * 8, ty + 2), (s * 58 + f * 6, ty + 60), (s * 66, ty + 120)], False), line(g('backpack') if str(g('backpack')).startswith('#') else '#d9653b', 14))
    late = pose in ('cover', 'facepalm', 'think', 'call', 'cheer', 'up', 'wave', 'fist', 'fight')
    if crossb and not late: arm(*far)
    if not behind and not late: arm(*near)
    neck = rrect(hx - 25, ty - 32, 50, 46, 14); cel(c, neck, sk, 6, (0, 14))
    head(c, look, sk, hx, hy, hs, f, tilt, st)
    if late:
        if crossb: arm(*far)
        arm(*near)
    if pose in ('phone', 'call') and k > .4:
        hd = RH if f >= 0 else LH; c.save(); c.translate(hd[0], hd[1] - 14); c.rotate(-12 if pose == 'phone' else 8); cel(c, rrect(-20, -40, 40, 70, 9), '#2d2b45', 5); c.drawPath(rrect(-13, -32, 26, 50, 4), fill('#8fe6ff')); c.restore()
    c.restore(); c.restore()


def hand(c, sk, p, a, pose, side):
    c.save(); c.translate(*p); c.rotate(math.degrees(a))
    if pose in ('point', 'pointself') and side == -1:
        cel(c, rrect(8, -12, 52, 21, 10), sk, 5)
    elif pose not in ('fist', 'fight', 'hold', 'phone', 'call', 'run'):
        for q in (-24, 0, 24):
            c.save(); c.rotate(q); cel(c, rrect(12, -10, 36, 20, 10), sk, 5); c.restore()
    c.save(); c.rotate(-62 * side); cel(c, rrect(4, -9, 34, 18, 9), sk, 5); c.restore()
    cel(c, oval(10, 0, 27, 24), sk, 5); c.drawPath(oval(14, 0, 20, 17), fill(sk)); c.restore()


def outfit(c, o, tor, C1, C2, f, ty, by, hip, back, sk):
    c.save(); c.clipPath(tor, doAntiAlias=True); m = f * 26; D = dark(C1, .35)
    if back:
        c.drawPath(smooth([(-60, ty), (0, ty + 74), (60, ty)], False), line(D, 7)); c.restore(); c.drawPath(tor, line(INK, 6)); return
    if o == 'jacket':
        c.drawPath(poly((m - 26, ty - 10), (m + 26, ty - 10), (m + 30, by + 9), (m - 30, by + 9)), fill(C2))
        for s in (-1, 1): c.drawLine(m + s * 27, ty - 10, m + s * 31, by + 9, line(INK, 5))
        for s in (-1, 1): c.drawLine(m + s * 58, hip - 40, m + s * 52, hip - 4, line(D, 6))
        c.drawRect(skia.Rect.MakeLTRB(-120, by - 18, m - 32, by + 12), fill(C2)); c.drawRect(skia.Rect.MakeLTRB(m + 32, by - 18, 120, by + 12), fill(C2))
        text(c, 'M', m + 58, ty + 92, 38, C2)
    elif o == 'hoodie':
        c.drawPath(smooth([(m * .4 - 62, hip - 4), (m * .4 - 44, hip - 72), (m * .4 + 44, hip - 72), (m * .4 + 62, hip - 4)], False), line(D, 5))
        c.drawPath(smooth([(-62, ty - 4), (m * .5, ty + 34), (62, ty - 4)], False), line(D, 24))
        for s in (-1, 1): c.drawLine(m * .7 + s * 17, ty + 34, m * .7 + s * 20, ty + 88, line(C2, 7))
    elif o in ('shirt', 'uniform'):
        c.drawLine(m, ty, m, by + 9, line(D, 5))
        for i in range(4): c.drawCircle(m + 9, ty + 52 + i * 44, 5, fill(D))
        for s in (-1, 1): c.drawPath(poly((m, ty + 22), (m + s * 48, ty - 6), (m + s * 40, ty + 38)), fill(C2)); c.drawPath(poly((m, ty + 22), (m + s * 48, ty - 6), (m + s * 40, ty + 38)), line(INK, 4))
        if o == 'uniform': c.drawPath(rrect(m + 30, ty + 62, 38, 28, 5), fill('#ffd35a')); c.drawPath(rrect(m + 30, ty + 62, 38, 28, 5), line(INK, 4))
    elif o == 'suit':
        c.drawPath(poly((m - 34, ty - 10), (m + 34, ty - 10), (m, ty + 128)), fill('#f7f4ee')); c.drawPath(poly((m - 11, ty + 6), (m + 11, ty + 6), (m + 14, ty + 84), (m, ty + 108), (m - 14, ty + 84)), fill(C2)); c.drawPath(poly((m - 11, ty + 6), (m + 11, ty + 6), (m + 14, ty + 84), (m, ty + 108), (m - 14, ty + 84)), line(INK, 4))
        for s in (-1, 1): c.drawPath(poly((m + s * 34, ty - 10), (m, ty + 130), (m + s * 58, ty + 62)), fill(light(C1, .14))); c.drawPath(poly((m + s * 34, ty - 10), (m, ty + 130), (m + s * 58, ty + 62)), line(INK, 4))
        c.drawLine(m, ty + 130, m, by + 9, line(INK, 4))
    elif o == 'coat':
        c.drawPath(poly((m - 30, ty - 10), (m + 30, ty - 10), (m, ty + 104)), fill(C2)); c.drawLine(m, ty + 104, m, by + 9, line(D, 5))
        for s in (-1, 1): c.drawLine(m + s * 30, ty - 10, m, ty + 104, line(INK, 4)); c.drawPath(rrect(m + s * 48 - 20, hip - 10, 40, 44, 6), line(D, 5))
    elif o == 'kurta':
        c.drawLine(m, ty, m, ty + 110, line(D, 5)); c.drawPath(smooth([(m - 32, ty - 6), (m, ty + 18), (m + 32, ty - 6)], False), line(C2, 13))
        for i in range(3): c.drawCircle(m, ty + 40 + i * 30, 5, fill(C2))
        c.drawRect(skia.Rect.MakeLTRB(-130, by - 14, 130, by + 12), fill(C2))
    elif o == 'dress':
        c.drawRect(skia.Rect.MakeLTRB(-130, hip - 34, 130, hip - 12), fill(C2))
        for x in (-46, -4, 40): c.drawLine(x + m * .3, hip + 8, x * 1.3 + m * .3, by + 9, line(D, 4))
        c.drawPath(smooth([(m - 40, ty - 6), (m, ty + 26), (m + 40, ty - 6)], False), line(C2, 10))
    else:
        c.drawPath(smooth([(m - 36, ty - 8), (m, ty + 16), (m + 36, ty - 8)], False), line(D, 9))
        for i in range(3): c.drawRect(skia.Rect.MakeLTRB(-130, ty + 62 + i * 46, 130, ty + 82 + i * 46), fill(C2, 235))
    c.restore(); c.drawPath(tor, line(INK, 6))


def head_shape(hs): return smooth([(0, -121), (74, -110), (118, -56), (122, 14), (92, 82), (38, 112), (-38, 112), (-92, 82), (-122, 14), (-118, -56), (-74, -110)])


def head_back(c, look, sk, x, y, hs, f, tilt, t, back):
    h, hc = look.get('hair', 'short'), look.get('haircolor', '#2b2238')
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(hs, hs); sw = 5 * math.sin(t * 2)
    if h == 'long': cel(c, smooth([(-60, -120), (60, -120), (142, -20), (146, 120), (112 + sw, 224), (0, 196), (-112 + sw, 224), (-146, 120), (-142, -20)]), dark(hc, .12), 6)
    elif h == 'bob': cel(c, smooth([(-60, -120), (60, -120), (144, -10), (138, 104), (70, 120), (-70, 120), (-138, 104), (-144, -10)]), dark(hc, .12), 6)
    elif h == 'ponytail': cel(c, smooth([(-f * 60, -96), (-f * 150 - 20, -90), (-f * 178 + sw - 16, 40), (-f * 150 + sw, 130), (-f * 118, 20)]), hc, 6)
    elif h == 'bun': cel(c, oval(-f * 10, -150, 48, 44), hc, 6)
    elif h == 'afro': cel(c, smooth([(0, -188), (110, -160), (170, -70), (160, 30), (100, 80), (-100, 80), (-160, 30), (-170, -70), (-110, -160)]), hc, 6)
    elif h == 'hijab': cel(c, smooth([(0, -146), (100, -124), (146, -30), (138, 90), (104, 190), (0, 214), (-104, 190), (-138, 90), (-146, -30), (-100, -124)]), hc, 6)
    c.restore()


def head(c, look, sk, x, y, hs, f, tilt, st):
    h, hc = look.get('hair', 'short'), look.get('haircolor', '#2b2238'); t = st['t']; old = look.get('age') == 'old'
    E0, E1, q = EMO[st['emo0']], EMO[st['emo1']], st['ek']; ex = E1[6]
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(hs * (1 + st['sq'] * .06), hs * (1 - st['sq'] * .07))
    if 'wobble' in ex: c.translate(2.5 * math.sin(t * 38), 0)
    H = head_shape(hs); hj = h == 'hijab'
    if not hj:
        for s in (-1, 1):
            if s * f < .55: cel(c, oval(s * 118 - f * 12, 16, 22, 29), sk, 6)
    cel(c, H, sk, 6.5, (15 if f >= 0 else -15, -9), .16, hi=True)
    if st['back']:
        if h != 'bald': cel(c, H, hc if not hj else hc, 6.5)
        c.restore(); return
    # face
    ox = f * 40; b_in, b_h, eo, ps, mc, mw = (lerp(E0[i], E1[i], q) for i in range(6)); eo *= st['blink']; lx, ly = st['look']
    er = look.get('eyes', '#231a3d'); brows = []
    for s in (-1, 1):
        ex_ = ox + s * 44 * (1 - abs(f) * .16) ; W = 17.5 * (1 - abs(f) * .28 * (1 if s * f > 0 else 0)); Hh = 29
        ey = 6
        if 'arc' in ex and q > .5: c.drawPath(smooth([(ex_ - 21, ey + 8), (ex_, ey - 13), (ex_ + 21, ey + 8)], False), line(INK, 9))
        elif 'closed' in ex or eo < .14: c.drawPath(smooth([(ex_ - 20, ey), (ex_, ey + 10), (ex_ + 20, ey)], False), line(INK, 8))
        else:
            R = Hh * min(1.3, .55 + eo * .45); big = eo > 1.05
            if big: c.drawPath(oval(ex_, ey, W * 1.72, R * 1.22), fill('#ffffff')); c.drawPath(oval(ex_, ey, W * 1.72, R * 1.22), line(INK, 6)); W2, R2 = W * ps * 1.15, R * ps * .95
            else: W2, R2 = W, R
            c.save(); c.clipRect(skia.Rect.MakeLTRB(ex_ - 60, ey - R + 2 * R * (1 - min(1, eo)) * .95, ex_ + 60, ey + 60), doAntiAlias=True) if eo < .97 else None
            px, py = ex_ + lx * 7, ey + ly * 5
            c.drawPath(oval(px, py, W2, R2), fill(er)); c.drawPath(oval(px, py + R2 * .52, W2 * .62, R2 * .3), fill(mix(er, '#7f6bd8', .55)))
            c.drawPath(oval(px + W2 * .3, py - R2 * .42, W2 * .36, R2 * .26), fill('#ffffff')); c.drawPath(oval(px - W2 * .34, py + R2 * .3, W2 * .17, R2 * .12), fill('#ffffff')); c.restore()
            if eo < .85: yy = ey - R + 2 * R * (1 - eo) * .95; c.drawLine(ex_ - s * 23, yy - b_in * 8, ex_ + s * 23, yy + b_in * 8, line(INK, 8))
            if look.get('sex') == 'f': c.drawPath(smooth([(ex_ + s * 14, ey - R * .78), (ex_ + s * 30, ey - R * 1.06)], False), line(INK, 6))
        if 'bags' in ex: c.drawPath(smooth([(ex_ - 17, ey + 37), (ex_, ey + 42), (ex_ + 17, ey + 37)], False), line(dark(sk, .3), 5))
        un = 15 if 'uneven' in ex and s > 0 else 0
        by = -47 - b_h - un - 3 * st['mouth']; bw = 27
        brows.append(lambda ex_=ex_, by=by, bw=bw, s=s: c.drawPath(smooth([(ex_ + s * bw, by + b_in * 9), (ex_, by - 5 - abs(b_in) * 1), (ex_ - s * bw, by - b_in * 14)], False), line(mix(hc, INK, .4) if not old else '#d9d5e2', 11 if look.get('sex') != 'f' else 8)))
        if 'blush' in ex:
            c.drawPath(oval(ex_ + s * 17, 46, 22, 12), fill('#ff6f7d', 105 * q))
        if old: c.drawPath(smooth([(ex_ + s * 28, 14), (ex_ + s * 38, 22)], False), line(dark(sk, .3), 4))
        if 'tears' in ex:
            yy = (t * 1.5 + (s > 0) * .5) % 1; c.drawPath(smooth([(ex_ - 11, 34), (ex_ + 11, 34), (ex_ + 13, 96), (ex_ - 13, 96)]), fill('#8fdcff', 150)); cel(c, oval(ex_ + s * 5, 40 + yy * 66, 8, 11), '#a9e6ff', 3)
    c.drawPath(smooth([(ox + f * 14 - 6, 29), (ox + f * 22 + 4, 40), (ox + f * 12 - 4, 45)], False), line(dark(sk, .42), 5))
    m = max(st['mouth'], .75 * q if 'open' in ex and st['mouth'] < .1 else 0); mx, my = ox * 1.04, 68; w = 25 * mw
    if m > .07:
        hgt = 9 + 31 * m; W = w * (1 - .22 * m) if mc < .5 else w
        pts = [(mx - W, my - 4 - mc * 6), (mx, my - 6 + (4 if mc > 0 else -8)), (mx + W, my - 4 - mc * 6), (mx + W * .72, my + hgt * (.62 + .1 * mc)), (mx, my + hgt), (mx - W * .72, my + hgt * (.62 + .1 * mc))]
        p = smooth(pts); c.save(); c.clipPath(p, doAntiAlias=True); c.drawPaint(fill('#4a1535')); c.drawPath(oval(mx + f * 4, my + hgt + 3, W * .7, hgt * .42), fill('#f0737c'))
        if mc > -.3 and m > .25: c.drawPath(rrect(mx - W, my - 16, W * 2, 16 + hgt * .13, 5), fill('#ffffff'))
        c.restore(); c.drawPath(p, line(INK, 5.5))
    else: c.drawPath(smooth([(mx - w, my + 4 - mc * 11), (mx, my + 4 + mc * 7), (mx + w, my + 4 - mc * (11 if 'tilt' not in ex else 20))], False), line(INK, 7))
    if look.get('beard') and look['beard'] != 'none':
        bc = hc if not old else '#e9e5ef'
        if look['beard'] == 'mustache': cel(c, smooth([(mx - 38, my - 2), (mx, my - 22), (mx + 38, my - 2), (mx, my - 8)]), bc, 5)
        else:
            c.save(); c.clipPath(H, doAntiAlias=True); B = smooth([(-130, 18), (-88 + ox * .3, 50), (mx - 48, 40), (mx, 50), (mx + 48, 40), (88 + ox * .3, 50), (130, 18), (120, 140), (-120, 140)])
            hole = oval(mx, my + 7 + 14 * m, 36, 17 + 15 * m); BB = skia.Path(B); BB.addPath(hole); BB.setFillType(skia.PathFillType.kEvenOdd); c.drawPath(BB, fill(bc)); c.drawPath(BB, line(INK, 4)); c.restore(); c.drawPath(H, line(INK, 6.5))
    hair(c, h, hc if not old or h == 'hijab' else look.get('haircolor', '#e9e5ef'), f, H, t, look)
    for q_ in brows: q_()
    if look.get('glasses'):
        for s in (-1, 1): c.drawPath(oval(ox + s * 44, 6, 38, 38), fill('#dff4ff', 60)); c.drawPath(oval(ox + s * 44, 6, 38, 38), line(INK, 6))
        c.drawLine(ox - 7, 4, ox + 7, 4, line(INK, 6))
    if 'sweat' in ex: yy = (t * .8) % 1; cel(c, smooth([(96 - ox * .2, -72 + yy * 34), (108 - ox * .2, -44 + yy * 34), (96 - ox * .2, -34 + yy * 34), (84 - ox * .2, -44 + yy * 34)]), '#9fe2ff', 4)
    if 'vein' in ex:
        c.save(); c.translate(-78 + f * 20, -92); s = 1 + .12 * math.sin(t * 11); c.scale(s, s)
        for r in range(4): c.save(); c.rotate(r * 90); c.drawPath(smooth([(5, -20), (7, -7), (20, -5)], False), line('#e5344e', 8)); c.restore()
        c.restore()
    if 'hearts' in ex:
        for i in range(3):
            u = (t * .6 + i / 3) % 1; heart(c, -130 + i * 130 + 14 * math.sin(t * 3 + i), -110 - u * 110, 21 * (1 - abs(u - .5)), 255 * (1 - u))
    c.restore()


def heart(c, x, y, r, a=255):
    p = skia.Path(); p.moveTo(x, y + r); p.cubicTo(x - r * 2, y - r * .3, x - r, y - r * 1.5, x, y - r * .45); p.cubicTo(x + r, y - r * 1.5, x + r * 2, y - r * .3, x, y + r)
    c.drawPath(p, fill('#ff4d6d', a)); c.drawPath(p, line(INK, 4, a))


def hair(c, h, hc, f, H, t, look):
    s = f * 16
    if h == 'bald':
        return
    if h == 'hijab':
        r = skia.Path(H); ring = smooth([(s, -78), (74 + s, -60), (98 + s, 10), (74 + s, 74), (s, 98), (-74 + s, 74), (-98 + s, 10), (-74 + s, -60)])
        o = smooth([(0, -134), (92, -116), (134, -30), (124, 74), (70, 132), (0, 146), (-70, 132), (-124, 74), (-134, -30), (-92, -116)]); o.addPath(ring); o.setFillType(skia.PathFillType.kEvenOdd)
        c.drawPath(o, fill(hc)); c.drawPath(o, line(INK, 6)); c.drawPath(smooth([(-96, 88), (0, 128), (96, 88)], False), line(dark(hc, .3), 5)); return
    if h == 'cap':
        cc = look.get('cap', '#d9483b'); cel(c, smooth([(-124, -36), (-110, -104), (0, -146), (110, -104), (124, -36), (0, -58)]), cc, 6); d = 1 if f >= 0 else -1
        cel(c, smooth([(d * 6, -62), (d * 100, -66), (d * 186, -40), (d * 176, -26), (d * 92, -40), (d * 10, -40)]), dark(cc, .15), 6); return
    if h == 'curly' or h == 'afro':
        pts = [(-122, -8), (-134, -66), (-88, -116), (-30, -142), (34, -142), (92, -116), (134, -64), (122, -8)]
        q = skia.Path()
        for x, y in pts: q = skia.Op(q, oval(x * .96, y, 38, 36), skia.PathOp.kUnion_PathOp)
        q = skia.Op(q, smooth([(-116, -20), (-90, -108), (0, -138), (90, -108), (116, -20), (60 + s, -62), (s, -70), (-60 + s, -62)]), skia.PathOp.kUnion_PathOp); cel(c, q, hc, 6); return
    P = {
        'short':  [(-126, 6), (-128, -70), (-80, -128), (0, -146), (82, -128), (128, -70), (126, 6), (108, -34), (80 + s, -66), (20 + s, -58), (-50 + s, -72), (-104, -36)],
        'messy':  [(-128, 14), (-150, -44), (-122, -62), (-128, -118), (-78, -120), (-48, -166), (-6, -136), (44, -172), (66, -130), (118, -128), (116, -74), (150, -50), (128, 14), (106, -34), (74 + s, -46), (44 + s, -82), (10 + s, -40), (-28 + s, -80), (-62 + s, -42), (-104, -34)],
        'spiky':  [(-126, 4), (-160, -60), (-112, -70), (-134, -140), (-66, -120), (-50, -190), (0, -132), (50, -192), (66, -120), (136, -140), (112, -70), (160, -60), (126, 4), (104, -44), (50 + s, -70), (s, -56), (-50 + s, -70), (-104, -44)],
        'long':   [(-132, 60), (-138, -40), (-92, -126), (0, -148), (92, -126), (138, -40), (132, 60), (112, -10), (70 + s, -72), (10 + s, -86), (-40 + s, -44), (-104, 0)],
        'bob':    [(-134, 80), (-138, -40), (-92, -126), (0, -148), (92, -126), (138, -40), (134, 80), (110, -4), (104, -46), (40 + s, -52), (-40 + s, -52), (-104, -46), (-110, -4)],
        'bun':    [(-126, 14), (-130, -60), (-84, -126), (0, -142), (84, -126), (130, -60), (126, 14), (106, -40), (54 + s, -84), (s - 10, -96), (-60 + s, -76), (-106, -36)],
        'ponytail': [(-126, 14), (-130, -60), (-84, -126), (0, -144), (84, -126), (130, -60), (126, 14), (108, -40), (66 + s, -60), (20 + s, -92), (-50 + s, -58), (-106, -36)],
        'side':   [(-126, 6), (-128, -70), (-80, -134), (10, -160), (100, -136), (130, -70), (126, 6), (110, -40), (70 + s, -84), (0 + s, -88), (-70 + s, -56), (-108, -30)],
    }.get(h) or None
    if P is None: return hair(c, 'short', hc, f, H, t, look)
    cel(c, smooth(P), hc, 6, (10, -6), .25)
    c.drawPath(smooth([(-58 + s, -112), (-14 + s, -124), (40 + s, -116)], False), line(light(hc, .28), 8, 150))


# ---------------------------------------------------------------- animals
def animal(c, look, st):
    k = look.get('species', 'dog'); base = look.get('color', {'dog': '#d98f45', 'cat': '#8d8fa5', 'bird': '#8b93b5'}.get(k, '#d98f45')); lt = look.get('color2', '#fbeed8')
    t = st['t']; f = 1 if st['face'] >= 0 else -1; sc = {'dog': .92, 'cat': .74, 'bird': .5}.get(k, .9) * look.get('scale', 1); m = st['mouth']
    c.save(); c.scale(f * sc, sc); mv = st['walk']; w = t * 11
    if mv: c.translate(0, -abs(math.sin(w)) * 26); c.rotate(4 * math.sin(w))
    if st['pose1'] in ('cheer', 'up'): c.translate(0, -abs(math.sin(t * 8)) * 60)
    br = math.sin(t * 2.6 + st['ph']) * 3
    if k == 'bird':
        flap = st['pose1'] in ('fly', 'cheer', 'up')
        for x in (-10, 24): c.drawLine(x, -50, x + 4, -4, line('#e58a4a', 10)); c.drawLine(x - 10, -2, x + 22, -2, line('#e58a4a', 9))
        cel(c, smooth([(-150, -90), (-210, -76), (-120, -140), (-20, -230), (70, -300), (110, -200), (60, -70), (-60, -44)]), base, 7)
        c.save(); c.translate(-10, -170); c.rotate(-60 * abs(math.sin(t * 16)) if flap else br); cel(c, smooth([(50, -10), (0, -46), (-120, 20), (-160, 60), (-40, 60)]), dark(base, .25), 7); c.restore()
        hx, hy = 78, -318 + br; cel(c, oval(hx, hy, 76, 72), mix(base, '#4fae9a', .45), 7, hi=True)
        c.save(); c.translate(hx + 66, hy + 8); cel(c, poly((-6, -18), (62, 2), (-6, 14)), '#f2b14c', 6); c.rotate(26 * m); cel(c, poly((-6, 8), (46, 12), (-6, 26)), '#dd9436', 6); c.restore(); eyes = [(hx - 4, hy - 8), (hx + 42, hy - 12)]; er = 15; bw = 20
    else:
        dog = k == 'dog'; wag = math.sin(t * (15 if st['emo1'] in ('happy', 'love', 'laugh') else 4)) * 16
        c.save(); c.translate(-120, -70); c.rotate(wag)
        tail = [(0, 0), (-60, -30), (-96, -96)] if dog else [(0, 30), (-90, 26), (-130, -50), (-110, -130)]
        limb(c, tail, 30 if dog else 24, base, 6); c.restore()
        cel(c, smooth([(-150, -20), (-150, -110), (-90, -210), (-20, -330), (70, -320), (92, -180), (90, -20), (0, 4)]), base, 7)
        cel(c, smooth([(-150, -8), (-150, -90), (-90, -130), (-24, -90), (-14, -8)]), base, 6)
        c.drawPath(smooth([(20, -310), (76, -300), (86, -170), (50, -120), (18, -200)]), fill(lt))
        for x in (10, 66): limb(c, [(x, -170), (x + 2, -80), (x + 4, -26)], 42, base); cel(c, oval(x + 16, -16, 34, 20), lt, 6)
        hx, hy = 40, -420 + br - m * 6; c.save(); c.translate(hx, hy); c.rotate(4 * math.sin(t * 1.7 + st['ph']) + (-8 if st['emo1'] == 'confused' else 0)); c.translate(-hx, -hy)
        if dog:
            cel(c, smooth([(hx - 118, hy - 30), (hx - 90, hy - 110), (hx, hy - 128), (hx + 92, hy - 104), (hx + 116, hy - 10), (hx + 100, hy + 70), (hx, hy + 106), (hx - 92, hy + 70)]), base, 7, hi=True)
            c.drawPath(smooth([(hx + 8, hy - 122), (hx + 44, hy - 116), (hx + 48, hy - 10), (hx + 104, hy + 44), (hx + 70, hy + 86), (hx, hy + 102), (hx - 58, hy + 76), (hx - 34, hy + 10), (hx + 12, hy - 20)]), fill(lt))
            ear = 1 + .25 * (st['emo1'] in ('sad', 'scared', 'crying'))
            cel(c, smooth([(hx - 74, hy - 102), (hx - 140, hy - 122), (hx - 172, hy - 20 * ear), (hx - 126, hy + 34 * ear), (hx - 96, hy - 30)]), dark(base, .3), 7); cel(c, smooth([(hx + 76, hy - 104), (hx + 128, hy - 126), (hx + 158, hy - 30 * ear), (hx + 124, hy + 12), (hx + 100, hy - 40)]), dark(base, .3), 7)
        else:
            for s in (-1, 1): cel(c, poly((hx + s * 104, hy - 40), (hx + s * 100, hy - 160), (hx + s * 22, hy - 104)), base, 7); c.drawPath(poly((hx + s * 88, hy - 70), (hx + s * 88, hy - 130), (hx + s * 46, hy - 98)), fill('#f2a5a9'))
            cel(c, smooth([(hx - 122, hy - 10), (hx - 88, hy - 96), (hx, hy - 116), (hx + 88, hy - 96), (hx + 122, hy - 10), (hx + 84, hy + 70), (hx, hy + 94), (hx - 84, hy + 70)]), base, 7, hi=True); c.drawPath(smooth([(hx + 18, hy + 6), (hx + 76, hy + 36), (hx + 62, hy + 72), (hx + 14, hy + 88), (hx - 40, hy + 70), (hx - 42, hy + 34)]), fill(lt))
            for i in (-1, 0, 1): c.drawLine(hx + i * 24, hy - 108, hx + i * 18, hy - 72, line(dark(base, .4), 9))
            for s in (-1, 1):
                for i in (0, 1): c.drawLine(hx + 14 + s * 52, hy + 42 + i * 14, hx + 14 + s * 142, hy + 32 + i * 28, line(INK, 3))
        mx, my = hx + 22, hy + 54; nr = 27 if dog else 13
        if m > .08: p = smooth([(mx - 30, my), (mx, my + 8), (mx + 34, my), (mx + 20, my + 34 * m), (mx, my + 14 + 38 * m), (mx - 18, my + 34 * m)]); c.drawPath(p, fill('#4a1535')); c.drawPath(oval(mx + 2, my + 8 + 24 * m, 15, 12 * m + 2), fill('#f0737c')); c.drawPath(p, line(INK, 5))
        else:
            cu = EMO[st['emo1']][4]; c.drawPath(smooth([(mx - 34, my + 6 - cu * 8), (mx - 14, my + 16), (mx, my + 4), (mx + 16, my + 16), (mx + 38, my + 6 - cu * 8)], False), line(INK, 6))
        cel(c, oval(mx + 2, my - 22, nr, nr * .72), '#33233f' if dog else '#ef8a93', 5); c.drawPath(oval(mx + 8, my - 30, nr * .3, nr * .18), fill('#ffffff', 200))
        eyes = [(hx - 24, hy - 14), (hx + 62, hy - 18)]; er = 27; bw = 24
    E = EMO[st['emo1']]; eo = min(1.2, E[2]) * st['blink']
    for i, (x, y) in enumerate(eyes):
        s = -1 if i == 0 else 1
        if 'arc' in E[6]: c.drawPath(smooth([(x - er * .8, y + 6), (x, y - 11), (x + er * .8, y + 6)], False), line(INK, 8))
        elif eo < .16: c.drawPath(smooth([(x - er * .8, y), (x, y + 8), (x + er * .8, y)], False), line(INK, 7))
        else:
            c.save(); c.clipRect(skia.Rect.MakeLTRB(x - 60, y - er * 1.2 + 2.4 * er * (1 - min(1, eo)), x + 60, y + 60), doAntiAlias=True); c.drawPath(oval(x, y, er, er * 1.12), fill('#ffffff')); c.drawPath(oval(x, y, er, er * 1.12), line(INK, 6)); r = er * .74 * E[3]; c.drawPath(oval(x + 4 + st['look'][0] * 4, y + 2, r, r * 1.1), fill(INK)); c.drawPath(oval(x + 10, y - 7, r * .33, r * .33), fill('#ffffff')); c.restore()
            if eo < .9: yy = y - er * 1.2 + 2.4 * er * (1 - eo); c.drawLine(x - er, yy, x + er, yy, line(INK, 7))
        by = y - er * 1.5 - E[1] * .6; c.drawPath(smooth([(x + s * bw, by + E[0] * 7), (x - s * bw, by - E[0] * 11)], False), line(dark(base, .55), 8))
        if 'tears' in E[6]: cel(c, oval(x, y + 34 + (t * 60 + i * 30) % 50, 7, 11), '#a9e6ff', 3)
    if k != 'bird':
        c.restore(); cel(c, smooth([(-22, -322), (40, -300), (90, -318), (92, -296), (40, -276), (-24, -300)]), look.get('collar', '#e0433f'), 5); cel(c, oval(52, -270, 15, 15), '#ffcf4a', 5)
    c.restore()


def height(look):
    if look.get('species', 'human') == 'human':
        a = look.get('age', 'adult'); s = SIZE.get(a, 1); hs = {'baby': 1.5, 'kid': 1.22, 'teen': 1.07}.get(a, 1)
        return (587 + (hs - 1) * 128) * s, 125 * hs * s        # head centre above ground, head radius
    k = look['species']; s = {'dog': .92, 'cat': .74, 'bird': .5}.get(k, .9) * look.get('scale', 1)
    return ((318 if k == 'bird' else 420) * s, (90 if k == 'bird' else 125) * s)


def actor(c, look, st):
    (person if look.get('species', 'human') == 'human' else animal)(c, look, st)
