"""Draws every frame. Shots are shared between worker processes, then joined without re-encoding."""
import os, math, subprocess, random, time, json, tempfile, shutil
import numpy as np, cv2, skia
from concurrent.futures import ProcessPoolExecutor, as_completed
from . import rig, sets, props
from .draw import *
from .voice import FF

W, H = 1920, 1080
CROWD = [dict(sex=s, hair=h, haircolor=q, outfit=o, color=k, skin=z) for s, h, q, o, k, z in (('m', 'short', '#2b2238', 'shirt', '#4f7fae', 'tan'), ('f', 'long', '#6b3a26', 'dress', '#c96a7a', 'light'), ('m', 'curly', '#2b2238', 'hoodie', '#8b62b5', 'dark'), ('f', 'bob', '#c98a3a', 'shirt', '#4f9d72', 'pale'), ('m', 'side', '#7a4a2a', 'suit', '#5a5f7a', 'light'), ('f', 'hijab', '#d9a05a', 'dress', '#5f7fb8', 'tan'), ('m', 'cap', '#2b2238', 'tee', '#e0a33f', 'brown'), ('f', 'bun', '#2b2238', 'coat', '#e8ecf2', 'brown'))]
ease = lambda u: u * u * (3 - 2 * u)
def back_out(u): u = min(1, max(0, u)); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2


class Film:
    def __init__(s, tl):
        s.tl = tl; s.m = {}; n = int(tl['dur'] * tl['fps']) + 60
        for i, L in tl['mouths'].items():
            a = np.zeros(n, np.float32)
            for t, v in L: k = round(t * tl['fps']); v = v[:n - k]; a[k:k + len(v)] = v
            s.m[i] = a
        s.ph = {i: j * 1.7 for j, i in enumerate(tl['cast'])}

    def state(s, S, i, t):
        tr = S['tracks'].get(i)
        if not tr or tr[0]['t'] > t + 1e-6: return None
        k = max(j for j, e in enumerate(tr) if e['t'] <= t + 1e-6); e = tr[k]; p = tr[k - 1] if k else e
        if not e['on']: return None
        u = (t - e['t']) / .24; q = back_out(u) if k else 1; f1 = e['face']; f0 = p['face']; b = f1 == 'back'; f0 = 0 if f0 == 'back' else f0; f1 = 0 if b else f1
        x, walk = e['x'], False
        if e['move']: v = min(1, (t - e['t']) / e['dur']); x = e['frm'] + (e['to'] - e['frm']) * (v if e['move'] == 'run' else ease(v) * .5 + v * .5); walk = v < 1
        elif k and p['x'] != e['x'] and not p['move']: x = p['x'] + (e['x'] - p['x']) * ease(min(1, u))
        ph = s.ph[i]; bl = (t + ph * 1.3) % 3.4; blink = max(.05, abs(bl - .07) / .07) if bl < .14 else 1; mo = float(s.m[i][min(len(s.m[i]) - 1, int(t * s.tl['fps']))])
        rn = random.Random(int((t + ph) / 1.3) * 31 + int(ph * 7)); lk = (rn.choice((-.5, 0, 0, 0, .6)) + .7 * f1, rn.choice((0, 0, 0, -.5, .4)))
        turn = .16 * math.sin(t * .8 + ph * 2) + .1 * lk[0]
        return dict(pose0=p['pose'], pose1=e['pose'], pk=q, bed=e.get('bed'), seat=(lambda a, b: a + (b - a) * min(1, max(0, q)))(float(bool(p.get('seat'))), float(bool(e.get('seat')))), emo0=p['emo'], emo1=e['emo'], ek=min(1, max(0, u * 1.5)) if k else 1, face=max(-.85, min(.85, f0 + (f1 - f0) * min(1, max(0, q)) + turn)), back=b, t=t, ph=ph, mouth=mo, walk=walk, blink=blink, look=lk, sq=math.exp(-u * 1.6) * math.sin(u * 7) if k and u < 4 else 0, x=x, y=e['y'])

    def cam(s, sh, S, t):
        """camera centre, zoom, roll at time t"""
        d = sh['t1'] - sh['t0']; u = (t - sh['t0']) / max(.1, d); P = []
        for i in sh['foc']:
            q = s.state(S, i, max(t if S['tracks'].get(i) and any(e['move'] for e in S['tracks'][i]) else sh['t0'] + .05, S['t0']))
            if not q: continue
            hy, r = rig.height(s.tl['cast'][i]); dr = rig.POSE[q['pose1']][4] * r / 125; f = 1 if q['face'] >= 0 else -1; x, y = q['x'], sets.FLOOR + q['y'] - hy + dr
            if q['pose1'] == 'lie' and s.tl['cast'][i].get('species', 'human') == 'human': x += f * -250 * r / 125 * 1.0; y = sets.FLOOR + q['y'] - 95 * r / 125; 
            P.append((x, y, r, f))
        k = sh['kind']; rot = 0
        if not P or k == 'wide': z = 1.04; cx, cy = 960, 540
        else:
            x, y, r, f = P[0]; z, dy = {'close': (232 / r, .42), 'xclose': (320 / r, .1), 'medium': (138 / r, 1.45), 'low': (138 / r, 1.2), 'high': (96 / r, 1.7), 'tilt': (165 / r, .8), 'two': (0, 1.5)}[k]
            cx, cy = x + f * r * .5, y + r * dy; rot = {'low': 2.4, 'tilt': 7, 'high': -2}.get(k, 0) * sh['dir']
            if k == 'two':
                xs = [p[0] for p in P]; ys = [p[1] - p[2] * 1.5 for p in P]; w = max(xs) - min(xs) + 620; z = min(1.75, W / w); cx = sum(xs) / len(xs); cy = min(ys) + H / z * .46
            z = max(1.04, min(z, 3.6))
        a = .045 * sh['dir']; z *= 1 + a * (u - .5) + .03; cx += 15 * sh['dir'] * (u - .5) + 3 * math.sin(t * .9); cy += 3 * math.sin(t * 1.3)
        if 'impact' in sh['fx']: z *= 1 + .16 * back_out((t - sh['t0']) / .2)
        if 'shake' in sh['fx']: q = math.exp(-(t - sh['t0']) * 3.4); cx += 34 * q * math.sin(t * 71) / z ** .5; cy += 28 * q * math.sin(t * 83) / z ** .5
        hw, hh = W / 2 / z, H / 2 / z; m = abs(math.sin(math.radians(rot))) * hw * 1.05
        cx = min(max(cx, hw + m * .6), W - hw - m * .6) if 2 * hw + 1.2 * m < W else W / 2; cy = min(max(cy, hh + m), H - hh - m) if 2 * hh + 2 * m < H else H / 2
        if m and (hh + m) * 2 > H: rot = 0
        return cx, cy, z, rot

    def frame(s, n, sh):
        t = n / s.tl['fps']; S = s.tl['scenes'][sh['s']]; tm = S['time']; T = t - sh['t0']; u = T / max(.1, sh['t1'] - sh['t0']); a = np.zeros((H, W, 4), np.uint8)
        if sh.get('show'):
            sf = skia.Surface(a, colorType=skia.kBGRA_8888_ColorType); c = sf.getCanvas(); props.insert(c, sh['show'][0], sh['show'][1], T, u, s.tl['cast'], sh['seed']); props.overlay(c, sh['fx'], T, u, 'day'); del c, sf; return a
        cx, cy, z, rot = s.cam(sh, S, t); img, soft = sets.paint(S['set'], tm); src = soft if z > 1.45 else img
        zb = 1 + (z - 1) * .9                                                    # slight parallax: background moves less than people
        bx, by = 960 + (cx - 960) * .96, 540 + (cy - 540) * .96; hw, hh = W / 2 / zb, H / 2 / zb; bx = min(max(bx, hw), W - hw); by = min(max(by, hh), H - hh)
        M = cv2.getRotationMatrix2D((bx * sets.S, by * sets.S), rot, zb / sets.S); M[0, 2] += W / 2 - bx * sets.S; M[1, 2] += H / 2 - by * sets.S
        a[:, :, :3] = cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); a[:, :, 3] = 255
        sf = skia.Surface(a, colorType=skia.kBGRA_8888_ColorType); c = sf.getCanvas(); c.save(); c.translate(W / 2, H / 2); c.rotate(-rot); c.scale(z, z); c.translate(-cx, -cy)
        if S['crowd']:
            ct = [e for e in S['crowdtrack'] if e['t'] <= t + 1e-6][-1]; n_ = S['crowd']
            for i in range(n_):
                x = 130 + 1660 * (i + .5) / n_ + 40 * math.sin(i * 9); c.save(); c.translate(x, sets.FLOOR - 118 + 14 * (i % 2)); c.scale(.74, .74); p = i * 1.9; ta = t + p
                rig.actor(c, CROWD[(i + sh['s']) % len(CROWD)], dict(pose0='stand', pose1=ct['pose'], pk=1, emo0='neutral', emo1=ct['emo'], ek=1, face=.5 if x < 960 else -.5, back=False, t=ta, ph=p, mouth=.5 * abs(math.sin(ta * 9)) if ct['emo'] in ('laugh',) else 0, walk=False, blink=1 if ta % 3 > .12 else .05, look=(0, 0), sq=0)); c.restore()
            c.drawRect(skia.Rect.MakeLTRB(-200, -200, 2200, 1300), fill('#2a2050', 70))
        A = [(i, s.state(S, i, t)) for i in S['tracks']]; A = [q for q in A if q[1]]; spk = [i for i, q in A if q['mouth'] > 0]
        for i, q in sorted(A, key=lambda q: (q[1]['y'], q[0] in spk, q[0] in sh['foc'])):
            lk = s.tl['cast'][i]; r = rig.height(lk)[1] / 125; y = sets.FLOOR + q['y']
            if q['y'] > -200 and not q['bed']: c.drawPath(oval(q['x'], y + 2, (120 if q['pose1'] != 'lie' else 330) * r, 20 * r), fill('#1c1140', 95, blur=9))
            c.save(); c.translate(q['x'], y); rig.actor(c, lk, q); c.restore()
            if q['bed']: B = math.sin(t * 1.9) * 5; b = smooth([(500, 590 - B), (640, 548 - B), (800, 552 - B), (915, 590), (945, 700), (940, 852), (478, 852), (484, 720)]); cel(c, b, '#2c8f7b', 6, (10, -14)); [c.drawLine(570 + k * 100, 590, 562 + k * 100, 836, line('#23705f', 5, 160)) for k in range(4)]
            for f, ch in (('question', '?'), ('exclaim', '!')):
                if f in sh['fx'] and i == (sh['foc'] or [i])[0]: hy, rr = rig.height(lk); props.mark(c, q['x'] + rr * 1.25, y - hy - rr * .9, ch, T)
        c.restore(); del c, sf
        a[:, :, :3] = cv2.multiply(a[:, :, :3], sets.vignette(W, H, 'indoor' if tm == 'night' and S['set'] not in sets.OUT else tm), scale=1 / 200)
        if S['weather'] or sh['fx']:
            sf = skia.Surface(a, colorType=skia.kBGRA_8888_ColorType); c = sf.getCanvas()
            if S['weather']: props.weather(c, S['weather'], t, S['set'] not in sets.OUT)
            props.overlay(c, sh['fx'], T, u, tm); del c, sf
        return a


def part(args):
    path, a, b, out = args; cv2.setNumThreads(1); F = Film(json.load(open(path, encoding='utf8'))); sh = F.tl['shots']; fps = F.tl['fps']; j = 0
    p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-g', '48', '-threads', '1', out], stdin=subprocess.PIPE)
    for n in range(a, b):
        while j + 1 < len(sh) and sh[j + 1]['t0'] * fps <= n + 1e-6: j += 1
        p.stdin.write(F.frame(n, sh[j]).tobytes())
    p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg failed on ' + out)
    return b - a


def video(tl_path, audio, out, workers=None, a=None, b=None, log=print):
    tl = json.load(open(tl_path, encoding='utf8')); n = round(tl['dur'] * tl['fps']); a = a or 0; b = min(n, b or n); workers = workers or max(1, min(8, (os.cpu_count() or 4) * 2 // 3)); step = max(48, min(480, math.ceil((b - a) / workers)))
    tmp = out + '.parts'; os.makedirs(tmp, exist_ok=True); J = [(tl_path, i, min(b, i + step), os.path.join(tmp, f'{i:07d}.mp4')) for i in range(a, b, step)]; t0 = time.time(); done = 0
    with ProcessPoolExecutor(workers) as ex:
        for f in as_completed([ex.submit(part, j) for j in J]):
            done += f.result(); el = time.time() - t0; log(f'  frames {done}/{b - a}  {done / el:.0f} fps, about {(b - a - done) / max(1, done / el) / 60:.1f} min left')
    ls = os.path.join(tmp, 'list.txt'); open(ls, 'w').write(''.join(f"file '{os.path.basename(j[3])}'\n" for j in J))
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', ls, '-ss', f'{a / tl["fps"]:.4f}', '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', f'{(b - a) / tl["fps"]:.4f}', '-movflags', '+faststart', out], check=True)
    shutil.rmtree(tmp); return out
