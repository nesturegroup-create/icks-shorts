# SKETCH ONLY: a soft pad and bass that change chord on every cut, so the animatic is not silent.
# Replace with a composed cue for this film (SKILL.md step 9: theme, band, arranged per section, -26 LUFS bed).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
from timing import load
T = load(__file__); F = I.m2f; R = rng(11); DUR = T.duration
tr = {k: np.zeros((2, ns(DUR + 3))) for k in ('pad', 'bass')}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)
PROG = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]       # C Am F G
for i in range(len(T.cuts) - 1):
    a, b = T.cuts[i], T.cuts[i + 1]; ch = PROG[i % 4]
    add('pad', I.pad([F(m - 12) for m in ch], b - a + 0.4, 0.3, R, att=0.3, rel=0.6, warm=700), a)
    add('bass', lp(I.pluck(F(ch[0] - 24), 0.7, R, dur=min(1.2, b - a), bright=0.3), 1200), a, -0.05)
dry = tr['pad'] * 0.5 + tr['bass']
out = 0.85 * dry + 0.15 * convolve_st(dry, make_ir(1.2, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music sketch', round(integrated(out), 1), 'LUFS')
