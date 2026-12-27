"""Turns a parsed story into a timeline: who speaks when, who does what, and where the camera cuts."""
import math, random
import numpy as np
from . import rig, voice, sound

FPS = 24; SHOT = 1.55            # target shot length in seconds
HOLD = {'stand': 0, 'sit': 0, 'lie': 0, 'crouch': 0, 'cross': 0, 'hips': 0, 'phone': 0, 'fly': 0, 'walk': 0, 'run': 0, 'slump': 4, 'hold': 4}      # lines a pose lasts (0 = until changed, default 2)
FADE = {'shocked': (3, 'neutral'), 'laugh': (2, 'happy'), 'embarrassed': (3, 'neutral'), 'confused': (3, 'neutral'), 'love': (3, 'happy'), 'crying': (4, 'sad'), 'scared': (5, 'neutral'), 'angry': (4, 'annoyed'), 'annoyed': (6, 'neutral')}
QUICK = ('.', '!', '?', '\u06d4', '\u061f')


def build(st, target=None, cache='cache', log=print):
    allL = [(s, l) for s in st['scenes'] for l in s['lines']]
    L = [(st['cast'][l['who']]['voice'] if l['who'] else 'narrator', l['text']) for _, l in allL]
    log(f'  {len([1 for x in L if x[1]])} spoken lines'); paths = voice.run(L, st['lang'], cache, log)
    from concurrent.futures import ThreadPoolExecutor
    def pull(k):
        with ThreadPoolExecutor(6) as ex: return list(ex.map(lambda a: voice.load(a[0], k) if a[1][1] else np.zeros(0, np.float32), zip(paths, L)))
    wav = pull(1.0)
    def gap(l, nx): return (.10 if l['text'] else 0) + l['pause'] + (.12 if l['text'].endswith('...') or l['text'].endswith('\u2026') else 0) + (.05 if nx and nx['who'] != l['who'] else 0)
    def hold(l, a): return len(a) / voice.SR if l['text'] else (1.5 if l['show'] else 0)
    NX = [allL[i + 1][1] if i + 1 < len(allL) else None for i in range(len(allL))]
    speech = sum(hold(l, a) for (_, l), a in zip(allL, wav)); gaps = sum(gap(l, n) for (_, l), n in zip(allL, NX)) + len(st['scenes']) * .45 + 1.2; g = 1.0; tempo = 1.0
    if target:
        g = max(.55, min(1.9, (target - speech) / gaps)); left = target - gaps * g
        if abs(left / speech - 1) > .004: tempo = max(.93, min(1.09, speech / left)); wav = pull(tempo); speech = sum(hold(l, a) for (_, l), a in zip(allL, wav)); g = max(.55, min(1.9, (target - speech) / gaps))
    t = 0; k = 0; tl = dict(fps=FPS, cast=st['cast'], scenes=[], shots=[], subs=[]); mouths = {i: [] for i in st['cast']}; cues = []; voices = []
    rn = random.Random(11); last = [None, None]
    for si, s in enumerate(st['scenes']):
        S = dict(set=s['set'], time=s['time'], weather=s['weather'], mood=s['mood'], crowd=s['crowd'], t0=t, tracks={}); cur = {}
        ids = [a['id'] for a in s['stage']]; n = len(ids); slots = {1: [960], 2: [650, 1270], 3: [480, 960, 1440], 4: [360, 760, 1160, 1560]}.get(n, [260 + 1400 * i / max(1, n - 1) for i in range(n)])
        def enter(i, a, tt):
            y = a.get('y', 0)
            if a.get('pose') == 'sit' and s['set'] == 'living_room' and 'y' not in a: y = -52
            c = dict(t=tt, x=a.get('x'), y=y, pose=a.get('pose', 'stand'), emo=a.get('emo', 'neutral'), face=a.get('face'), move=None, to=None, on=True, seat=a.get('pose') == 'sit', lp=0, le=0, bed=bool(a.get('bed'))); return c
        for j, a in enumerate(s['stage']):
            c = enter(a['id'], a, t); c['x'] = c['x'] if c['x'] is not None else slots[j]; cur[a['id']] = c; S['tracks'][a['id']] = [dict(c)]
        def faces(spk=None):
            xs = {i: c['x'] for i, c in cur.items() if c['on']}
            for i, c in cur.items():
                if c.get('fixed') is not None: c['face'] = c['fixed']; continue
                o = xs.get(spk) if spk and spk != i else (sum(v for q, v in xs.items() if q != i) / (len(xs) - 1) if len(xs) > 1 and i in xs else None)
                c['face'] = (.6 if o > c['x'] else -.6) if o is not None else (.35 if c['x'] <= 960 else -.35)
        for a in s['stage']: cur[a['id']]['fixed'] = a.get('face')
        faces()
        for i, c in cur.items(): S['tracks'][i][0]['face'] = c['face']
        crowd = [dict(t=t, emo='neutral', pose='stand')]
        if si: cues.append((max(0, t - .16), 'whoosh', .32))
        t += .22 * g
        for li, l in enumerate(s['lines']):
            a = wav[k]; d = hold(l, a); t0 = t; ch = set()
            for i, c in cur.items():         # gestures and strong feelings wear off by themselves
                ac = l['acts'].get(i, {})
                if c['bed'] or not c['on']: continue
                h = HOLD.get(c['pose'], 2)
                if h and li - c['lp'] >= h and 'pose' not in ac: c['pose'] = 'sit' if c['seat'] else 'stand'; ch.add(i)
                if c['emo'] in FADE and li - c['le'] >= FADE[c['emo']][0] and 'emo' not in ac: c['emo'] = FADE[c['emo']][1]; c['le'] = li; ch.add(i)
            for i, ac in l['acts'].items():
                if i == 'crowd': crowd.append(dict(t=t0, emo=ac.get('emo', crowd[-1]['emo']), pose=ac.get('pose', crowd[-1]['pose']))); continue
                if i not in cur: c = cur[i] = enter(i, ac, t0); c['x'] = c['x'] if c['x'] is not None else free(cur, i); c['fixed'] = None; S['tracks'][i] = []
                c = cur[i]; ch.add(i); c['on'] = True; c['move'] = None
                for q in ('pose', 'emo', 'y'): c[q] = ac.get(q, c[q])
                if 'pose' in ac: c['lp'] = li; c['seat'] = ac['pose'] == 'sit' or c['seat'] and ac['pose'] not in ('stand', 'crouch', 'walk', 'run', 'lie', 'fly') and 'x' not in ac
                if 'emo' in ac: c['le'] = li
                if 'pose' in ac or 'y' in ac or 'x' in ac: c['bed'] = bool(ac.get('bed'))
                if ac.get('pose') == 'stand' and 'y' not in ac: c['y'] = 0
                if ac.get('pose') == 'sit' and s['set'] == 'living_room': c['y'] = -52
                if 'x' in ac: c['x'] = ac['x'] if not (ac.get('move') == 'enter' and min([abs(ac['x'] - q['x']) for z, q in cur.items() if z != i and q['on']] + [999]) < 300) else free(cur, i)
                if 'face' in ac: c['fixed'] = ac['face']
                if ac.get('move'):
                    m = ac['move']; side = 1 if c['x'] >= 960 else -1
                    if m == 'enter': c['frm'] = 960 + ac.get('side', side) * 1250; c['to'] = c['x']
                    elif m == 'exit': c['frm'] = c['x']; c['to'] = 960 + (1 if ac.get('to', 960 + side) >= 960 else -1) * 1300
                    else: c['frm'] = c['x']; c['to'] = ac.get('to', 1920 - c['x'])
                    c['move'] = 'run' if c['pose'] == 'run' or m == 'run' else 'walk'; c['dur'] = max(.7, min(d or 1, abs(c['to'] - c['frm']) / (1000 if c['move'] == 'run' else 620))); c['pose'] = c['move']; c['after'] = ac.get('after', 'stand'); c['x'] = c['to']; c['gone'] = m == 'exit'
            if l['who'] and l['who'] in cur:
                w = cur[l['who']]
                if w['pose'] in ('walk', 'run') and l['who'] not in ch: w['pose'] = 'stand'; ch.add(l['who'])
            old = {i: c['face'] for i, c in cur.items()}; faces(l['who'])
            for i, c in cur.items():
                if i in ch or c['face'] != old[i]:
                    S['tracks'][i].append(dict(c, t=t0)); 
                    if c['move']:
                        S['tracks'][i][-1]['face'] = .8 if c['to'] > c['frm'] else -.8; e = t0 + c['dur']; c['pose'] = c.pop('after', 'stand'); c['move'] = None; c['on'] = not c.pop('gone', False); S['tracks'][i].append(dict(c, t=e))
            if d:
                if len(a):
                    voices.append((t0, k)); tl['subs'].append((t0, t0 + d, l['text']))
                    if l['who']: mouths[l['who']].append((t0, voice.mouth(a, FPS).tolist()))
                for x in l['sfx']: cues.append((t0 + (.04 if len(a) else 0), x, .75))
                if l['show']: cues.append((t0, 'whoosh' if l['show'][0] == 'card' else 'pop', .5))
                if 'shake' in l['fx'] and 'boom' not in l['sfx']: cues.append((t0, 'boom', .6))
            gp = gap(l, NX[k]) * g; t = t0 + d + gp
            shots(tl, S, si, l, li, t0, t, d, cur, rn, last, t0 - S['t0'] if li == 0 else 0); k += 1
        S['t1'] = t = t + .23 * g; S['crowdtrack'] = crowd
        if tl['shots'] and tl['shots'][-1]['s'] == si: tl['shots'][-1]['t1'] = t
        tl['scenes'].append(S)
    t += .9; tl['scenes'][-1]['t1'] = tl['shots'][-1]['t1'] = t; tl['dur'] = round(t * FPS) / FPS; tl['tempo'] = tempo; tl['gap'] = g; tl['words'] = sum(len(x[1].split()) for x in L)
    tl['mouths'] = mouths; return tl, (voices, wav, cues)


def free(cur, me):
    """Emptiest standing spot on the floor."""
    xs = [c['x'] for i, c in cur.items() if i != me and c['on'] and c['x'] is not None]
    return max((960, 1360, 560, 1620, 300), key=lambda x: min([abs(x - q) for q in xs] + [400]))


def shots(tl, S, si, l, li, t0, t1, d, cur, rn, last, lead):
    """Cut one spoken line into shots of about SHOT seconds, changing size and subject each time."""
    on = [i for i, c in cur.items() if c['on'] or l['acts'].get(i)]; spk = l['who'] if l['who'] in on else None; tagged = [i for i in l['acts'] if i in on]
    full = t1 - t0; n = max(1, round(full / SHOT)); n = min(n, 5)
    if n == 1 or not l['text']: cuts = [0, full]
    else:       # prefer cutting on punctuation
        w = l['text']; P = [i / len(w) for i, ch in enumerate(w) if ch in ',.!?;:\u2026\u060c\u06d4\u061f' and .12 < i / len(w) < .9]; cuts = [0]
        for q in range(1, n):
            u = q / n; b = min(P, key=lambda p: abs(p - u), default=u); u = b + .01 if abs(b - u) < .45 / n else u; v = u * d + .03
            if v - cuts[-1] > .55 and full - v > .5: cuts.append(v)
        cuts.append(full)
    for q in range(len(cuts) - 1):
        a, b = t0 + cuts[q], t0 + cuts[q + 1]
        if q == 0 and lead: a -= lead
        sh = dict(t0=a, t1=b, s=si, fx=l['fx'] if q == 0 or 'dark' in l['fx'] or 'red' in l['fx'] or 'confetti' in l['fx'] or 'glow' in l['fx'] else [], dir=rn.choice((-1, 1)), seed=len(tl['shots']))
        if l['show'] and (q == 0 and (len(cuts) > 2 or not l['text']) or q == 1 and len(cuts) > 2 and not l['who'] and False or len(cuts) == 2): sh['show'] = l['show']; tl['shots'].append(sh); last[:] = ['show', None]; continue
        kind = foc = None
        if l['cam'] and q == 0: kind = next((x for x in l['cam'] if x in ('close', 'xclose', 'medium', 'wide', 'two', 'low', 'high', 'tilt')), None); foc = [x for x in l['cam'] if x in cur] or None
        mv = any(l['acts'].get(i, {}).get('move') for i in on)
        if not kind:
            if mv and q == 0: kind = 'wide'
            elif li == 0 and q == 0 and not spk: kind = 'wide'
            elif spk: kind = rn.choice(['close', 'close', 'medium', 'medium', 'two' if len(on) > 1 else 'close', 'low'])
            else: kind = rn.choice(['medium', 'close', 'medium', 'two' if len(on) > 1 else 'medium', 'close', 'close', 'high'])
        if not foc:
            if spk and not (q % 3 == 2 and len(on) > 1): foc = [spk]
            elif spk: foc = [rn.choice([i for i in on if i != spk])]; kind = 'close'
            elif tagged: foc = [tagged[q % len(tagged)]]
            else: foc = [('you' if 'you' in on and (q or rn.random() < .7) else rn.choice(on))] if on else []
        if kind == 'two' and len(foc) < 2 and len(on) > 1: x0 = cur[foc[0]]['x']; foc = foc + [min((i for i in on if i != foc[0]), key=lambda i: abs(cur[i]['x'] - x0))]
        if (kind, foc[:1]) == (last[0], last[1]) and not (l['cam'] and q == 0): kind = {'close': 'medium', 'medium': 'close', 'wide': 'medium', 'two': 'medium', 'low': 'close', 'high': 'medium', 'xclose': 'medium', 'tilt': 'medium'}[kind]
        if not foc: kind = 'wide'
        last[:] = [kind, foc[:1]]; sh.update(kind=kind, foc=foc); tl['shots'].append(sh)


def mix(tl, data):
    voices, wav, cues = data; SR = voice.SR; N = int(tl['dur'] * SR) + SR // 10; v = np.zeros(N, np.float32)
    for t, k in voices:
        i = int(t * SR); a = wav[k][:N - i]; v[i:i + len(a)] += a
    h = 2205; e = np.sqrt(np.add.reduceat(v ** 2, np.arange(0, N, h)) / h); act = (e > .012).astype(float); ker = np.ones(9) / 9; act = np.convolve(act, ker, 'same'); duck = np.interp(np.arange(N), np.arange(len(act)) * h, 1 - .55 * act).astype(np.float32)
    out = np.zeros((N, 2), np.float32); loops = {}; f = int(.5 * SR); S = tl['scenes']; j = 0
    while j < len(S):                       # the same mood in neighbouring scenes keeps playing
        e_ = j
        while e_ + 1 < len(S) and S[e_ + 1]['mood'] == S[j]['mood']: e_ += 1
        m = S[j]['mood']; a, b = int(S[j]['t0'] * SR), min(N, int(S[e_]['t1'] * SR) + f)
        if m != 'none' and b > a + 2 * f:
            if m not in loops: loops[m] = sound.loop(m)
            x = loops[m][np.arange(b - a) % len(loops[m])].copy(); r = np.linspace(0, 1, f, dtype=np.float32)[:, None]; x[:f] *= r; x[-f:] *= r[::-1]; out[a:b] += x * .40
        j = e_ + 1
    out *= duck[:, None]
    for s in S:
        if s['weather']: a, b = int(s['t0'] * SR), min(N, int(s['t1'] * SR)); out[a:b] += sound.ambience(s['weather'], b - a)[:, None]
    fx = {}
    for t, n, g in cues:
        x = fx.setdefault(n, sound.sfx(n)); i = int(t * SR); x = x[:N - i]; out[i:i + len(x)] += (x * g * .42)[:, None]
    out += v[:, None]; return np.tanh(out * 1.05) * .97
