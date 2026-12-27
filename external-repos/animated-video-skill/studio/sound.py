"""Music and sound effects, synthesised here: nothing to license, nothing to download."""
import numpy as np
SR = 44100
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
f0 = lambda m: 440 * 2 ** ((m - 69) / 12)


def env(n, a=.005, r=.1):
    e = np.ones(n); k = min(n, int(a * SR)); e[:k] = np.linspace(0, 1, k); k = min(n, int(r * SR)); e[-k:] *= np.linspace(1, 0, k); return e


def lp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def bp(x, a, b):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * ((f > a) & (f < b)), len(x))


def noise(d): return rng.standard_normal(int(d * SR))
def marimba(m, d=.7): t = T(d); f = f0(m); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + .35 * np.sin(2 * np.pi * f * 3.9 * t) * np.exp(-t * 18)) * env(len(t), .002)
def pluck(m, d=.9): t = T(d); f = f0(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (3 + k * 2.2)) / k for k in range(1, 7)) * env(len(t), .002) * .6
def piano(m, d=2.4): t = T(d); f = f0(m); return sum(np.sin(2 * np.pi * f * k * (1 + .0004 * k * k) * t) * np.exp(-t * (1.1 + k * .7)) / k ** 1.5 for k in range(1, 8)) * env(len(t), .003, .3) * .6
def pad(m, d): t = T(d); f = f0(m); return sum(np.sin(2 * np.pi * f * q * t + p) for q, p in ((1, 0), (1.004, 1), (.996, 2), (2.003, .5))) * env(len(t), min(.8, d / 3), min(1, d / 3)) * .22
def strings(m, d): t = T(d); f = f0(m); return lp(sum(np.sin(2 * np.pi * f * k * (1 + .0015 * np.sin(2 * np.pi * 5.2 * t)) * t) / k for k in range(1, 12)), 1500) * env(len(t), min(.25, d / 3), min(.35, d / 3)) * .4
def kick(): t = T(.32); return np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
def hat(): x = noise(.05); return bp(x, 6000, 14000) * np.exp(-T(.05) * 70) * .5
def snap(): x = noise(.12); return bp(x, 1200, 5200) * np.exp(-T(.12) * 34) * .6


def loop(mood):
    """One seamless loop per mood, stereo float32."""
    bpm = {'playful': 112, 'calm': 76, 'tense': 96, 'sad': 64, 'epic': 104, 'mystery': 80}[mood]; b = 60 / bpm; bars = 8; L = int(bars * 4 * b * SR); o = np.zeros((L, 2))
    def put(x, beat, g=1, p=0):
        i = int(beat * b * SR) % L; k = np.arange(i, i + len(x)) % L; np.add.at(o, (k, 0), x * g * (1 - max(0, p))); np.add.at(o, (k, 1), x * g * (1 + min(0, p)))
    C = {'playful': [(60, 64, 67), (57, 60, 64), (65, 69, 72), (67, 71, 74)], 'calm': [(60, 64, 67), (65, 69, 72), (57, 60, 64), (67, 71, 74)], 'tense': [(57, 60, 64), (57, 60, 65), (56, 59, 64), (57, 60, 64)], 'sad': [(57, 60, 64), (65, 69, 72), (60, 64, 67), (55, 59, 62)], 'epic': [(57, 60, 64), (53, 57, 60), (60, 64, 67), (55, 59, 62)], 'mystery': [(57, 60, 64), (58, 62, 65), (57, 60, 63), (56, 60, 63)]}[mood]
    for bar in range(bars):
        ch = C[bar % 4]; B = bar * 4
        if mood == 'playful':
            for k, n in enumerate((0, 2, 1, 2, 0, 2, 1, 2)): put(marimba(ch[n] + 12 * (k in (3, 6))), B + k * .5, .30, .3 * (-1) ** k)
            for k in (0, 2): put(pluck(ch[0] - 24, .5), B + k, .5)
            for k in (1, 3): put(snap(), B + k, .3)
            for k in range(8): put(hat(), B + k * .5, .1, .4)
            if bar % 2: put(marimba(ch[1] + 24, .5), B + 3.5, .22); put(marimba(ch[2] + 24, .5), B + 3.75, .2)
        elif mood == 'calm':
            for n in ch: put(pad(n, 4 * b), B, .35)
            for k, n in enumerate((0, 1, 2, 1)): put(pluck(ch[n] + 12), B + k, .25, .3 * (-1) ** k)
            put(pluck(ch[0] - 24, 1.6), B, .4)
        elif mood == 'tense':
            for k in range(8): put(strings(ch[0] - 24, b * .42), B + k * .5, .5)
            put(strings(ch[1], 4 * b), B, .16); put(strings(ch[2] + 12, 4 * b), B, .07, .4)
            for k in (0, 1.5, 3): put(kick(), B + k, .55)
            for k in range(8): put(hat(), B + k * .5 + .25, .1, -.4)
        elif mood == 'sad':
            for k, n in enumerate((0, 1, 2, 1)): put(piano(ch[n]), B + k, .42)
            put(piano(ch[0] - 24, 4), B, .5); put(strings(ch[2], 4 * b), B, .13); put(piano(ch[(bar * 2) % 3] + 12), B + (2.5 if bar % 2 else 0), .4)
        elif mood == 'epic':
            for n in ch: put(strings(n, 4 * b), B, .22); put(strings(n - 12, 4 * b), B, .22)
            for k in range(8): put(strings(ch[k % 3] + 12, b * .4), B + k * .5, .16, .3 * (-1) ** k)
            for k in (0, 1, 2, 2.5, 3): put(kick(), B + k, .8)
            for k in (1, 3): put(snap(), B + k, .5)
        else:
            for n in ch: put(pad(n - 12, 4 * b), B, .4)
            for k, n in ((0, 2), (1.5, 1), (3, 0)): put(marimba(ch[n] + 12, 1), B + k, .25, .4 * (-1) ** int(k))
            put(kick(), B, .35)
    ir = noise(1.6) * np.exp(-T(1.6) * 3.6); IR = np.fft.rfft(ir / np.sqrt((ir ** 2).sum()), L)
    for ch_ in (0, 1): o[:, ch_] += .24 * np.fft.irfft(np.fft.rfft(o[:, ch_]) * IR, L)
    return (o * .11 / np.sqrt((o ** 2).mean())).astype(np.float32)


def sfx(n):
    if n == 'whoosh': t = T(.42); x = bp(noise(.42), 300, 4200) * np.sin(np.pi * t / .42) ** 2 * .7
    elif n == 'pop': t = T(.1); x = np.sin(2 * np.pi * (380 * t + 1900 * t * t)) * np.exp(-t * 34)
    elif n == 'boom': t = T(1.3); x = np.sin(2 * np.pi * (38 * t + 14 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3.4) * 1.4 + lp(noise(1.3), 400) * np.exp(-t * 7)
    elif n == 'ding': t = T(1.2); x = sum(np.sin(2 * np.pi * 1318 * k * t) * np.exp(-t * (3.4 + k)) / k for k in (1, 2.76, 5.4)) * .6
    elif n == 'buzz': t = T(.5); x = np.sign(np.sin(2 * np.pi * 140 * t)) * env(len(t)) * .32
    elif n == 'heartbeat': x = np.zeros(int(1.7 * SR)); k = kick(); [x.__setitem__(slice(int(a * SR), int(a * SR) + len(k)), x[int(a * SR):int(a * SR) + len(k)] + k * g) for a, g in ((0, 1.2), (.26, .9), (.9, 1.2), (1.16, .9))]
    elif n == 'knock': x = np.zeros(int(.75 * SR)); h = bp(noise(.09), 120, 1400) * np.exp(-T(.09) * 55); [x.__setitem__(slice(int(a * SR), int(a * SR) + len(h)), h * 1.6) for a in (0, .2, .4)]
    elif n == 'step': x = lp(noise(.1), 700) * np.exp(-T(.1) * 45)
    elif n == 'slap': x = bp(noise(.16), 700, 7000) * np.exp(-T(.16) * 36)
    elif n == 'glass': t = T(.8); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (6 + f / 900)) for f in (2300, 3170, 4120, 5230, 6100)) * .25 + bp(noise(.8), 3000, 12000) * np.exp(-t * 12) * .5
    elif n == 'door': t = T(.5); x = lp(noise(.5), 500) * np.exp(-t * 13) * 1.3; x[int(.02 * SR):int(.02 * SR) + 4000] += bp(noise(1), 900, 2600)[:4000] * .3
    elif n == 'sparkle': x = np.zeros(int(1.3 * SR)); [x.__setitem__(slice(int(i * .07 * SR), int(i * .07 * SR) + int(.6 * SR)), x[int(i * .07 * SR):int(i * .07 * SR) + int(.6 * SR)] + marimba(84 + q, .6) * .4) for i, q in enumerate((0, 4, 7, 12, 16, 19, 24))]
    elif n == 'fail': x = np.concatenate([strings(q, d) for q, d in ((62, .3), (61, .3), (60, .3), (59, .9))]) * 1.1
    elif n == 'alarm': t = T(1.1); x = np.sign(np.sin(2 * np.pi * 980 * t)) * (np.sin(2 * np.pi * 7 * t) > 0) * .2
    elif n == 'crowd': t = T(2.2); x = bp(noise(2.2), 250, 2200) * (1 + .5 * lp(noise(2.2), 6) * 20) * np.sin(np.pi * t / 2.2) * .5
    elif n == 'applause': t = T(2.4); x = bp(noise(2.4), 900, 6000) * (rng.random(len(t)) > .6) * np.sin(np.pi * t / 2.4) * .6
    elif n == 'bark': t = T(.2); q = np.sign(np.sin(2 * np.pi * (330 * t - 420 * t * t))) * np.exp(-t * 15) * env(len(t)); x = np.r_[lp(q, 1700), np.zeros(4000), lp(q, 1700)]
    elif n == 'meow': t = T(.7); x = lp(sum(np.sin(2 * np.pi * k * (520 * t + 160 * np.sin(np.pi * t / .7) * .2)) / k for k in range(1, 7)), 2600) * np.sin(np.pi * t / .7) * .5
    elif n == 'thunder': t = T(2.6); x = lp(noise(2.6), 260) * np.exp(-t * 1.6) * 2.4
    elif n == 'ring': t = T(1.3); x = (np.sin(2 * np.pi * 880 * t) + np.sin(2 * np.pi * 1108 * t)) * ((t % .1) < .06) * ((t % .65) < .42) * .28
    elif n == 'type': x = np.zeros(int(.9 * SR)); h = bp(noise(.02), 1800, 7000) * np.exp(-T(.02) * 180); [x.__setitem__(slice(int(a * SR), int(a * SR) + len(h)), h) for a in np.cumsum(rng.uniform(.06, .12, 8))]
    elif n == 'riser': t = T(1.2); x = bp(noise(1.2), 400, 6000) * (t / 1.2) ** 3 * .6 + np.sin(2 * np.pi * (200 * t + 300 * t * t)) * (t / 1.2) ** 2 * .2
    else: x = np.zeros(10)
    x = np.asarray(x, dtype=np.float64); p = np.abs(x).max() or 1; return (x / p * .5).astype(np.float32)


def ambience(kind, n):
    if kind == 'rain': return (bp(noise(8), 700, 9000) * .02).astype(np.float32)[np.arange(n) % (8 * SR)]
    return (bp(noise(8), 200, 700) * .016).astype(np.float32)[np.arange(n) % (8 * SR)]
