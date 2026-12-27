"""Reads a story file (see references/story-format.md) into plain data, and checks it."""
import re, shlex
from . import rig, sets, props
from .voice import VOICES

TIMES = ('morning', 'day', 'evening', 'night'); MOODS = ('playful', 'calm', 'tense', 'sad', 'epic', 'mystery', 'none'); WEATHER = ('rain', 'snow')
CAMS = ('close', 'xclose', 'medium', 'wide', 'two', 'low', 'high', 'tilt'); FACE = {'left': -.62, 'right': .62, 'front': 0, 'back': 'back'}
POS = {'farleft': 300, 'left': 560, 'center': 960, 'right': 1360, 'farright': 1620}
SFX = ('whoosh', 'pop', 'boom', 'ding', 'buzz', 'heartbeat', 'knock', 'step', 'slap', 'glass', 'door', 'sparkle', 'fail', 'alarm', 'crowd', 'bark', 'meow', 'thunder', 'ring', 'type', 'riser', 'applause')


def words(s):
    try: return shlex.split(s.replace("'", "\u2019"))
    except ValueError: return s.replace('"', '').split()


def parse(txt):
    st = dict(title='', alt=[], thumb=None, lang='en', cast={}, scenes=[], warn=[]); mode = None; sc = None
    W = lambda n, m: st['warn'].append(f'line {n}: {m}')
    for n, raw in enumerate(txt.splitlines(), 1):
        s = raw.strip()
        if not s or s.startswith('//') or s.startswith('```'): continue
        if s.startswith('##'):
            mode = 'scene'; tk = s.lstrip('# ').lower().replace(',', ' ').split(); sc = dict(set='void', time='day', mood='playful', weather=None, crowd=0, stage=[], lines=[], n=n)
            i = 0
            while i < len(tk):
                q = tk[i]
                if q in sets.SETS: sc['set'] = q
                elif q in TIMES: sc['time'] = q
                elif q in MOODS: sc['mood'] = q
                elif q in WEATHER: sc['weather'] = q
                elif q == 'crowd': sc['crowd'] = int(tk[i + 1]) if i + 1 < len(tk) and tk[i + 1].isdigit() else 5; i += tk[i + 1:i + 2] != [] and tk[i + 1].isdigit()
                else: W(n, f'unknown scene word "{q}" (sets: {", ".join(sets.SETS)})')
                i += 1
            st['scenes'].append(sc); continue
        if s.startswith('#'): continue
        if mode != 'scene':
            m = re.match(r'(title|alt|thumb|lang)\s*:\s*(.*)', s, re.I)
            if m:
                k, v = m[1].lower(), m[2].strip()
                if k == 'alt': st['alt'] = [x.strip() for x in v.split('|')]
                else: st[k] = v
                continue
            if re.match(r'cast\s*:', s, re.I): continue
            m = re.match(r'(\w+)\s*=\s*(.*)', s)
            if m: st['cast'][m[1].lower()] = look(m[2], n, W)
            else: W(n, f'cannot read "{s[:50]}"')
            continue
        if s.startswith('@'):
            for part in s[1:].split('|'):
                tk = words(part)
                if not tk: continue
                if tk[0].lower() not in st['cast']: W(n, f'"{tk[0]}" is not in the cast'); continue
                sc['stage'].append(dict(id=tk[0].lower(), **acts(tk[1:], n, W)))
            continue
        tags = re.findall(r'\{([^}]*)\}', s); body = re.sub(r'\s*\{[^}]*\}\s*', ' ', s).strip(); who = None
        if body.startswith('>'): body = body[1:].strip()
        else:
            m = re.match(r'([\w]+)\s*:\s*(.*)', body)
            if m and m[1].lower() in st['cast']: who, body = m[1].lower(), m[2].strip()
            elif m and m[1].lower() in ('narrator', 'n'): body = m[2].strip()
            elif m and len(m[1]) < 14 and m[1].islower(): W(n, f'speaker "{m[1]}" is not in the cast'); body = m[2].strip()
        L = dict(who=who, text=body, acts={}, cam=None, sfx=[], show=None, fx=[], pause=0, n=n)
        for tg in tags:
            for t in tg.split(';'):
                tk = words(t)
                if not tk: continue
                h = tk[0].lower()
                if h == 'cam': L['cam'] = [x.lower() for x in tk[1:]]; [W(n, f'unknown camera "{x}"') for x in L['cam'] if x not in CAMS and x not in st['cast']]
                elif h == 'sfx':
                    for x in tk[1:]: L['sfx'].append(x.lower()) if x.lower() in SFX else W(n, f'unknown sfx "{x}"')
                elif h == 'show':
                    if len(tk) > 1 and tk[1].lower() in props.SHOW: L['show'] = [tk[1].lower(), ' '.join(tk[2:])]
                    else: W(n, f'unknown prop in {{show}}: {tk[1:]} (props: {", ".join(props.SHOW)})')
                elif h == 'fx':
                    for x in tk[1:]: L['fx'].append(x.lower()) if x.lower() in props.FX else W(n, f'unknown fx "{x}"')
                elif h == 'pause': L['pause'] = float(tk[1]) if len(tk) > 1 else .6
                elif h in st['cast'] or h == 'crowd': L['acts'][h] = acts(tk[1:], n, W)
                elif who: L['acts'][who] = acts(tk, n, W)
                else: W(n, f'tag {{{t}}} needs a cast name first')
        if not (body or L['show'] or L['pause']): continue
        sc['lines'].append(L)
    if not st['scenes']: st['warn'].append('no scenes found (a scene starts with "## set time mood")')
    return st


def look(s, n, W):
    d = {}; tk = words(s.replace(',', ' '))
    for q in tk:
        l = q.lower()
        if '=' in q:
            k, v = q.split('=', 1); d[k.lower()] = v
            if k.lower() == 'voice' and v not in VOICES and 'Neural' not in v: W(n, f'unknown voice "{v}" (voices: {", ".join(VOICES)})')
        elif l in rig.SIZE: d['age'] = l
        elif l in ('woman', 'girl', 'f'): d['sex'] = 'f'; d.setdefault('age', 'teen' if l == 'girl' else 'adult')
        elif l in ('man', 'boy', 'm'): d['sex'] = 'm'; d.setdefault('age', 'teen' if l == 'boy' else 'adult')
        elif l in ('dog', 'cat', 'bird'): d['species'] = l
        elif l in ('glasses', 'beard', 'backpack'): d[l] = True if l != 'beard' else 'full'
        else: W(n, f'unknown look word "{q}"')
    f = d.get('sex') == 'f'; a = d.get('age', 'adult')
    if 'voice' not in d: d['voice'] = {'dog': 'deep', 'cat': 'posh', 'bird': 'squeaky'}.get(d.get('species')) or ('kid' if a in ('kid', 'baby') else 'granny' if a == 'old' and f else 'grandpa' if a == 'old' else 'girl' if a == 'teen' and f else 'boy' if a == 'teen' else 'woman' if f else 'man')
    if 'scale' in d: d['scale'] = float(d['scale'])
    d.setdefault('hair', 'long' if f else 'short'); return d


def acts(tk, n, W):
    d = {}; i = 0
    while i < len(tk):
        q = tk[i].lower(); q = rig.ALIAS.get(q, q); nx = tk[i + 1].lower() if i + 1 < len(tk) else ''
        if q in ('walk', 'run', 'enter', 'exit'):
            d['move'] = q if d.get('move') not in ('enter', 'exit') else d['move']; d['pose'] = 'run' if q == 'run' or d.get('pose') == 'run' else 'walk'
            if nx in POS and q == 'enter': d['x'] = POS[nx]; d['side'] = 1 if POS[nx] >= 960 else -1; i += 1
            elif nx in POS or nx.lstrip('-').isdigit(): d['to'] = POS.get(nx) if nx in POS else int(nx); i += 1
        elif q == 'bed': d.update(bed=True, pose='lie', emo='sleep', x=560, y=-300)
        elif q in rig.EMO: d['emo'] = q
        elif q in rig.POSE: d['pose' if 'move' not in d else 'after'] = q
        elif q == 'faces' and nx in FACE: d['face'] = FACE[nx]; i += 1
        elif q in ('back', 'front'): d['face'] = FACE[q]
        elif q in POS: d['x'] = POS[q]
        elif re.fullmatch(r'x=-?\d+', q): d['x'] = int(q[2:])
        elif re.fullmatch(r'y=-?\d+', q): d['y'] = int(q[2:])
        else: W(n, f'unknown acting word "{tk[i]}"')
        i += 1
    return d


def count(st): return sum(len(l['text'].split()) for s in st['scenes'] for l in s['lines'])
