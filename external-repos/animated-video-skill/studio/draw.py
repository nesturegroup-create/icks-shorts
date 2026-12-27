"""Small drawing helpers on top of Skia. Everything on screen is drawn by code."""
import skia, math

INK = '#231a3d'


def col(c, a=255):
    if isinstance(c, int):
        return c
    c = c.lstrip('#')
    if len(c) == 3: c = ''.join(x * 2 for x in c)
    return skia.Color(int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), int(a))


def mix(a, b, t):
    a, b = a.lstrip('#'), b.lstrip('#')
    return '#' + ''.join('%02x' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (0, 2, 4))


def dark(c, t=.25): return mix(c, '#1c1140', t)
def light(c, t=.25): return mix(c, '#fff6e0', t)


def fill(c, a=255, blur=0, shader=None):
    p = skia.Paint(AntiAlias=True, Color=col(c, a))
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if shader: p.setShader(shader)
    return p


def line(c=INK, w=6, a=255, blur=0):
    p = skia.Paint(AntiAlias=True, Color=col(c, a), Style=skia.Paint.kStroke_Style, StrokeWidth=w,
                   StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    return p


def vgrad(y0, y1, *cs):
    return skia.GradientShader.MakeLinear([skia.Point(0, y0), skia.Point(0, y1)], [col(c) for c in cs])


def rgrad(x, y, r, *cs):
    return skia.GradientShader.MakeRadial(skia.Point(x, y), r, [col(*c) if isinstance(c, tuple) else col(c) for c in cs])


def poly(*pts, close=True):
    p = skia.Path(); p.moveTo(*pts[0])
    for q in pts[1:]: p.lineTo(*q)
    if close: p.close()
    return p


def smooth(pts, close=True):
    """Catmull-Rom curve through points."""
    p = skia.Path(); n = len(pts); p.moveTo(*pts[0])
    for i in range(n if close else n - 1):
        g = (lambda k: pts[k % n]) if close else (lambda k: pts[max(0, min(n - 1, k))])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        p.cubicTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1])
    if close: p.close()
    return p


def oval(x, y, rx, ry):
    p = skia.Path(); p.addOval(skia.Rect.MakeLTRB(x - rx, y - ry, x + rx, y + ry)); return p


def rrect(x, y, w, h, r):
    p = skia.Path(); p.addRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r); return p


def cel(c, path, color, w=6, sh=(12, -8), amt=.22, ink=INK, hi=False):
    """Flat fill + one hard shadow edge + bold outline: the core of the look."""
    c.save(); c.clipPath(path, doAntiAlias=True)
    c.drawPaint(fill(dark(color, amt)))
    q = skia.Path(path); q.offset(*sh); c.drawPath(q, fill(color))
    if hi:
        b = path.getBounds()
        c.drawPaint(fill('#ffffff', 255, shader=rgrad(b.centerX() + b.width() * .18, b.centerY() - b.height() * .28, b.width() * .55, ('#ffffff', 95), ('#ffffff', 0))))
    c.restore()
    if w: c.drawPath(path, line(ink, w))


def limb(c, pts, w, color, ol=6, amt=.2):
    p = smooth(pts, False)
    c.drawPath(p, line(INK, w + ol * 2)); c.drawPath(p, line(dark(color, amt), w))
    c.save(); c.translate(w * .1, -w * .1); c.drawPath(p, line(color, w * .74)); c.restore()


_faces = {}
def font(size, urdu=False):
    k = 'u' if urdu else 'l'
    if k not in _faces:
        names = ['Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Noto Sans Arabic', 'Segoe UI', 'Arial'] if urdu else \
                ['Arial Black', 'Impact', 'Arial Rounded MT Bold', 'Helvetica Neue', 'DejaVu Sans', 'Arial']
        have = set(skia.FontMgr())
        nm = next((n for n in names if n in have), None)
        _faces[k] = skia.Typeface(nm, skia.FontStyle.Bold()) if nm else skia.Typeface('', skia.FontStyle.Bold())
    return skia.Font(_faces[k], size)


def text(c, s, x, y, size, color='#ffffff', outline=None, ow=0, align='c', maxw=None):
    f = font(size, any('\u0600' <= ch <= '\u06ff' for ch in s)); w = f.measureText(s)
    if maxw and w > maxw:
        size *= maxw / w; f.setSize(size); w = f.measureText(s)
    x -= {'c': w / 2, 'l': 0, 'r': w}[align]
    if outline: c.drawString(s, x, y, f, line(outline, ow or size * .16))
    c.drawString(s, x, y, f, fill(color)); return w, size


def wrap(s, n):
    out, cur = [], ''
    for w in s.split():
        if cur and len(cur) + 1 + len(w) > n: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + ([cur] if cur else [])
