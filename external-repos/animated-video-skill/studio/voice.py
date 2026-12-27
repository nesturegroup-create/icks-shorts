"""Free neural voices through edge-tts, one per character, cached line by line."""
import asyncio, hashlib, subprocess, wave, os
import numpy as np
import edge_tts, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe(); SR = 44100
# name: (voice, rate %, pitch Hz)
VOICES = {
    'narrator': ('en-US-AndrewNeural', 16, 0), 'boy': ('en-US-BrianNeural', 14, 22), 'girl': ('en-US-EmmaNeural', 12, 18), 'kid': ('en-US-AnaNeural', 8, 0),
    'man': ('en-US-GuyNeural', 12, 0), 'man2': ('en-US-RogerNeural', 12, 0), 'man3': ('en-US-EricNeural', 14, 0), 'deep': ('en-US-ChristopherNeural', 10, -18), 'posh': ('en-GB-OliverNeural', 8, 0), 'irish': ('en-IE-ConnorNeural', 10, 0), 'indian': ('en-IN-PrabhatNeural', 10, 0),
    'woman': ('en-US-AriaNeural', 12, 0), 'woman2': ('en-US-JennyNeural', 12, 0), 'woman3': ('en-US-MichelleNeural', 12, 0), 'british': ('en-GB-HollieNeural', 8, 0), 'indianf': ('en-IN-NeerjaNeural', 10, 0),
    'granny': ('en-IE-EmilyNeural', -2, -14), 'grandpa': ('en-US-SteffanNeural', 0, -22), 'squeaky': ('en-US-AnaNeural', 22, 38), 'robot': ('en-US-SteffanNeural', 8, -40), 'evil': ('en-US-ChristopherNeural', -4, -34),
}
ALT = {'ur': ('ur-PK-AsadNeural', 'ur-PK-UzmaNeural'), 'hi': ('hi-IN-MadhurNeural', 'hi-IN-SwaraNeural')}
FEMALE = {'girl', 'kid', 'woman', 'woman2', 'woman3', 'british', 'indianf', 'granny', 'squeaky'}
SHIFT = {'boy': 24, 'girl': 24, 'kid': 48, 'squeaky': 70, 'deep': -18, 'man2': 10, 'man3': -8, 'woman2': 12, 'woman3': -10, 'granny': -16, 'grandpa': -22, 'evil': -34, 'robot': -40}


def spec(name, lang):
    if 'Neural' in name: return name, 10, 0
    v, r, p = VOICES.get(name, VOICES['man'])
    if lang in ALT: return ALT[lang][name in FEMALE], r, SHIFT.get(name, 0)
    return v, r, p


def run(lines, lang, cache, log=print):
    """lines: [(voice name, text)] -> list of mp3 paths."""
    os.makedirs(cache, exist_ok=True); out = []; todo = {}
    for v, t in lines:
        s = spec(v, lang); p = os.path.join(cache, hashlib.md5(repr((s, t)).encode()).hexdigest()[:16] + '.mp3'); out.append(p)
        if t and not (os.path.exists(p) and os.path.getsize(p) > 500): todo[p] = (s, t)
    done = [0]
    async def one(p, s, t, sem):
        async with sem:
            for k in range(6):
                try:
                    await edge_tts.Communicate(t, s[0], rate='%+d%%' % s[1], pitch='%+dHz' % s[2]).save(p + '.part'); os.replace(p + '.part', p); done[0] += 1
                    if done[0] % 50 == 0: log(f'  voices {done[0]}/{len(todo)}')
                    return
                except Exception as e:
                    err = e; await asyncio.sleep(1.5 * (k + 1))
            raise SystemExit(f'Voice failed for "{t[:60]}": {err}\nCheck your internet connection and run the same command again: finished lines are kept.')
    async def main():
        sem = asyncio.Semaphore(12); await asyncio.gather(*[one(p, s, t, sem) for p, (s, t) in todo.items()])
    if todo: asyncio.run(main())
    return out


def load(path, tempo=1.0):
    af = [] if abs(tempo - 1) < .004 else ['-af', f'atempo={tempo:.4f}']
    raw = subprocess.run([FF, '-v', 'error', '-i', path, *af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy(); q = np.abs(a) > .012; i = np.flatnonzero(q)
    if len(i): a = a[max(0, i[0] - 900):i[-1] + 2600]
    r = np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)) if (np.abs(a) > .02).any() else 1
    return np.clip(a * (.13 / r), -.98, .98)


def mouth(a, fps):
    """Lip-flap curve: how open the mouth is on each frame."""
    h = SR // fps; n = len(a) // h + 1; e = np.array([np.sqrt(np.mean(a[i * h:(i + 1) * h] ** 2)) if (i + 1) * h <= len(a) else 0 for i in range(n)])
    p = np.percentile(e, 92) or 1; m = np.clip((e / p - .16) * 1.12, 0, 1); d = np.r_[0, np.diff(m)]; m = np.clip(m + d * .45, 0, 1)
    return np.repeat(m[::2], 2)[:n].round(2)          # flaps on twos, like hand animation
