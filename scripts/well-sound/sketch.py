"""The mix Eric asked for (Dec 10): A's lightning surges (from the pushes) on the first half's ripples, B's dark synth for the second half.
The game's version is stranger-sounds.ts (the Stranger's sounds are each under 1.3 s, so the dome's held pad is left out).
Usage: python3 scripts/well-sound/sketch.py <out dir> synth   (needs numpy and scipy)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import *
VAR = sys.argv[2]

def surge(T, s, g, d=0.6, thunder=0.8):
    """A's push: a bass saw hit through a closing filter, a crack, crackle, thunder rolling under."""
    hit = lp_sweep(saw(glide(48, 40, d)), 1800, 120) * env(d, 0.004, 3)
    T.at(s, hit, 0.6 * g)
    T.at(s, hp(noise(0.03), 1500) * env(0.03, 0.001, 6), 0.55 * g)
    T.at(s, crackle(0.35, 180, 1800, 9000) * env(0.35, 0.002, 3), 0.6 * g)
    T.at(s + 0.02, lp(noise(thunder), 180) * env(thunder, 0.05, 3), 1.4 * g)

def first_half():
    T = Track()
    if VAR == "synth":
        # Toss: one dark synth note swelling up as the orb leaves his hand, with a soft air under it.
        d = 0.55
        note = lp_sweep(supersaw([220.0, 110.0], d, 5, 0.01), 300, 1600) * swell(d, 1.5) * np.clip((d - t_(d)) / 0.12, 0, 1)
        T.at(0.45, note, 0.35)
        T.at(0.45, bp(noise(d), 500, 2500) * swell(d, 2) * np.clip((d - t_(d)) / 0.1, 0, 1), 0.12)
        # Sink: a swell drawn in, then a deep boom and a low chord hit closing down.
        T.at(0.85, lp(noise(0.2), 1200) * swell(0.2, 3), 0.25)
        T.at(1.05, thump(65, 38, 0.7), 0.7)
        T.at(1.05, lp_sweep(supersaw([55.0, 110.0, 164.81], 0.6), 1400, 120) * env(0.6, 0.003, 3), 0.45)
    else:
        # Toss: just air, a soft rising whoosh.
        d = 0.5
        T.at(0.45, lp_sweep(bp(noise(d), 300, 4000), 500, 2500) * swell(d, 1.3) * np.clip((d - t_(d)) / 0.08, 0, 1), 0.3)
        # Sink: a deep, muffled thud, like dropping into deep water.
        T.at(1.05, thump(58, 40, 0.6), 0.7)
        T.at(1.05, lp(noise(0.5), 300) * env(0.5, 0.004, 4), 0.6)
    # Ripples: A's surges. The first is full; the later ones come quicker, so they're shorter and a bit softer,
    # and one thunder roll carries under all five.
    for k, s in enumerate([1.5, 2.0, 2.4, 2.65, 2.85]):
        d = [0.6, 0.5, 0.4, 0.32, 0.3][k]
        surge(T, s, [1.0, 0.9, 0.8, 0.72, 0.66][k], d, [0.8, 0.6, 0.45, 0.35, 0.35][k])
    T.at(1.52, lp(noise(2.3), 160) * swell(2.3, 0.4) * np.exp(-1.4 * t_(2.3)), 0.9)
    # Into the beams: the crackle thins out as the synth comes up (the hand-off).
    d = 1.2
    T.at(3.0, crackle(d, 120, 1800, 9000) * np.exp(-3 * t_(d)), 0.5)
    return reverb(T.x, 0.22, 1.1)

def second_half():
    T = Track()
    A2, C3, E3, A3, C4, E4, A4 = 110.0, 130.81, 164.81, 220.0, 261.63, 329.63, 440.0
    d = 1.27
    ch = lp_sweep(supersaw([A2, E3, A3, C4], d), 180, 3800) * swell(d, 1.4)
    T.at(3.0, ch, 0.5)
    T.at(3.0, hp(noise(d), 2000) * swell(d, 2.5), 0.12)
    d = 9.9 - 4.17
    t = t_(d)
    tb = np.arange(0, d, 256 / SR)
    cut = (700 + 300 * np.sin(2 * np.pi * 0.6 * tb)) * np.where(tb > 4.0, np.exp(-(tb - 4.0) * 1.6), 1.0)
    pad = lp_path(supersaw([A2, E3, A3, C4], d, 7, 0.01), cut)
    duck = np.ones(len(t))
    for s in [4.9, 5.65, 6.4, 7.15]:
        i = int((s - 4.17) * SR); L = min(int(0.45 * SR), len(duck) - i)
        duck[i:i + L] *= 1 - 0.7 * np.exp(-np.arange(L) / (0.12 * SR))
    T.at(4.17, pad * np.clip(t / 0.3, 0, 1) * np.where(t > 4.0, np.exp(-(t - 4.0) * 2.2), 1.0) * np.clip((d - t) / 0.3, 0, 1) * duck, 0.28)
    for k, s in enumerate([4.9, 5.65, 6.4]):
        d = 0.62
        f = A2 / 2
        src = np.sin(glide(f, f * 0.94, d)) + 0.6 * saw(glide(f, f * 0.94, d))
        shape = np.sin(np.pi * np.clip(np.arange(0, d, 256 / SR) / d, 0, 1)) ** 1.5
        T.at(s, lp_path(src, 120 + (900 + 300 * k) * shape) * env(d, 0.01, 2.2), 0.85 + 0.1 * k)
        T.at(s, thump(110, 45, 0.25), 0.6)
    T.at(7.15, thump(120, 40, 0.35), 1.1)
    T.at(7.15, lp(noise(0.25), 2500) * env(0.25, 0.001, 5), 0.6)
    T.at(7.15, lp_sweep(supersaw([A2, C3, E3, A3], 0.7), 5000, 200) * env(0.7, 0.002, 3), 0.75)
    T.at(7.15, np.sin(glide(70, 28, 1.4)) * env(1.4, 0.005, 2.5), 0.9)
    return reverb(T.x, 0.3, 1.4)

def rms(x, a, b):
    return np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2))

a, b = first_half(), second_half()
# Match the ripples' surges to the pushes' level so neither half jumps out.
a *= rms(b, 4.9, 7.0) / rms(a, 1.5, 3.0)
write(f"{sys.argv[1]}/gravity-well-mix-{VAR}.wav", finish(a + b))
print("ok")
