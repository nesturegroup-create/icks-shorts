# SKETCH: a soft pop on every caption or bubble cut. Add one sound per visible event (SKILL.md step 9).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
from sfx_lib import *
from timing import load
T = load(__file__)
S = Track(T.duration)
for c in T.cuts[1:-1]: S.add(c, puff(0.25), 0.12)
S.write(sys.argv[1])
