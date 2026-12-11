"""Two new sound sets for the Stranger's Gravity Well, on the scene's beats (WELL_SCENE, ms):
toss 450, sink 1050, ripples 1500 2000 2400 2650 2850, beams 3000 (dome 4167), pushes 4900 5650 6400, squeeze 7150, fade 8167, end 9300.
A: "lightning": electric zaps, arcs and crackle, thunder on the pushes and the squeeze, a live hum under the dome.
B: "dark synth": a glassy bell, a sub boom, filtered synth plucks for the ripples, a supersaw riser into a pad, deep wubs on the pushes,
   a big impact on the squeeze, a shimmer fading out.
Usage: python3 render.py <out dir>"""
import sys, wave
import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 44100
END = 10.2
rng = np.random.default_rng(7)
N = int(SR * END)


def t_(d):
    return np.arange(int(SR * d)) / SR


def env(d, a=0.005, k=4.0):
    """Fast attack, exponential decay over d seconds."""
    t = t_(d)
    e = np.exp(-k * t / d)
    att = np.clip(t / max(a, 1e-4), 0, 1)
    return e * att


def swell(d, p=2.0):
    t = t_(d)
    return (t / d) ** p


def glide(f0, f1, d, curve="exp"):
    t = t_(d)
    if curve == "exp":
        f = f0 * (f1 / f0) ** (t / d)
    else:
        f = f0 + (f1 - f0) * (t / d)
    return 2 * np.pi * np.cumsum(f) / SR


def saw(ph):
    return 2 * ((ph / (2 * np.pi)) % 1.0) - 1


def square(ph, duty=0.5):
    return np.where(((ph / (2 * np.pi)) % 1.0) < duty, 1.0, -1.0)


def bp(x, lo, hi, order=2):
    sos = butter(order, [lo / (SR / 2), min(hi, SR / 2 - 100) / (SR / 2)], btype="band", output="sos")
    return sosfilt(sos, x)


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR / 2 - 100) / (SR / 2), output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), btype="high", output="sos"), x)


def lp_sweep(x, f0, f1, order=2, block=256, curve="exp"):
    """A lowpass whose cutoff moves from f0 to f1 over the sound (block by block, state carried)."""
    y = np.zeros_like(x)
    nb = max(1, len(x) // block + 1)
    zi = None
    for i in range(nb):
        s, e = i * block, min(len(x), (i + 1) * block)
        if s >= e:
            break
        k = i / max(1, nb - 1)
        f = f0 * (f1 / f0) ** k if curve == "exp" else f0 + (f1 - f0) * k
        b, a = butter(order, min(max(f, 30), SR / 2 - 200) / (SR / 2))
        if zi is None:
            zi = np.zeros(max(len(a), len(b)) - 1)
        y[s:e], zi = lfilter(b, a, x[s:e], zi=zi)
    return y


def lp_path(x, freqs, order=2, block=256):
    """A lowpass following a cutoff curve (one value per block)."""
    y = np.zeros_like(x)
    zi = None
    for i in range(0, len(x), block):
        f = freqs[min(len(freqs) - 1, i // block)]
        b, a = butter(order, min(max(f, 30), SR / 2 - 200) / (SR / 2))
        if zi is None:
            zi = np.zeros(max(len(a), len(b)) - 1)
        y[i:i + block], zi = lfilter(b, a, x[i:i + block], zi=zi)
    return y


def noise(d):
    return rng.standard_normal(int(SR * d))


def crackle(d, density=60, lo=1800, hi=9000, grow=0.0):
    """Electric crackle: sparse sharp clicks and tiny noise bursts, `density` a second (rising by `grow`)."""
    n = int(SR * d)
    x = np.zeros(n)
    t = 0.0
    while True:
        rate = density * (1 + grow * t / d)
        t += rng.exponential(1 / rate)
        if t >= d:
            break
        i = int(t * SR)
        L = int(SR * rng.uniform(0.001, 0.012))
        burst = rng.standard_normal(L) * np.exp(-np.arange(L) / (L / 3)) * rng.uniform(0.3, 1.0)
        x[i:i + L] += burst[: n - i]
    return bp(x, lo, hi)


def zap(f0, f1, d, jitter=0.03, duty=0.5):
    """A zap: a square gliding f0 to f1 with a jittery pitch, highpassed."""
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d) * (1 + jitter * rng.standard_normal(len(t)).cumsum() / np.sqrt(len(t) + 1) * 4)
    ph = 2 * np.pi * np.cumsum(np.abs(f)) / SR
    return hp(square(ph, duty), 250) * env(d, 0.002, 3)


def thump(f0, f1, d):
    ph = glide(f0, f1, d)
    return np.sin(ph) * env(d, 0.002, 5)


def supersaw(freqs, d, voices=7, spread=0.012):
    t = t_(d)
    out = np.zeros(len(t))
    for f in freqs:
        for v in range(voices):
            det = 1 + spread * (v - (voices - 1) / 2) / ((voices - 1) / 2)
            ph = 2 * np.pi * f * det * t + rng.uniform(0, 2 * np.pi)
            out += saw(ph)
    return out / (len(freqs) * voices) * 2.2


def bell(f, d, ratio=3.5, index=4.0):
    t = t_(d)
    mod = np.sin(2 * np.pi * f * ratio * t) * index * np.exp(-6 * t / d)
    return np.sin(2 * np.pi * f * t + mod) * env(d, 0.003, 4)


def reverb(x, wet=0.25, size=1.0):
    """A small Schroeder room: four combs and two allpasses."""
    out = np.zeros_like(x)
    for dms, g in [(29.7, 0.80), (37.1, 0.78), (41.1, 0.76), (43.7, 0.74)]:
        D = int(SR * dms * size / 1000)
        a = np.zeros(D + 1)
        a[0], a[D] = 1, -g
        out += lfilter([1], a, x)
    out /= 4
    for dms, g in [(5.0, 0.7), (1.7, 0.7)]:
        D = int(SR * dms / 1000)
        b = np.zeros(D + 1)
        a = np.zeros(D + 1)
        b[0], b[D] = -g, 1
        a[0], a[D] = 1, -g
        out = lfilter(b, a, out)
    return (1 - wet) * x + wet * lp(out, 6000)


def echo(x, ms=180, fb=0.35, n=4):
    D = int(SR * ms / 1000)
    y = np.concatenate([x, np.zeros(D * n)])
    for k in range(1, n + 1):
        y[D * k:D * k + len(x)] += x * fb ** k
    return y


class Track:
    def __init__(self):
        self.x = np.zeros(N)

    def at(self, sec, s, gain=1.0):
        i = int(sec * SR)
        e = min(N, i + len(s))
        self.x[i:e] += gain * s[: e - i]


def finish(x):
    x = x - np.mean(x)
    peak = np.max(np.abs(x)) or 1
    x = x / peak * 0.89
    # gentle soft clip so peaks sit rounded
    return np.tanh(1.3 * x) / np.tanh(1.3)


def lightning():
    T = Track()
    # Toss: a small rising zap with a crackle around the orb.
    T.at(0.45, zap(380, 1700, 0.28, 0.02, 0.3), 0.35)
    T.at(0.45, crackle(0.32, 70), 0.5)
    # Sink: a crack, a zap falling into the board, a low thump under it.
    T.at(1.05, hp(noise(0.04), 1200) * env(0.04, 0.001, 6), 0.9)
    T.at(1.05, zap(1600, 70, 0.42, 0.04, 0.4), 0.45)
    T.at(1.05, thump(95, 45, 0.45), 0.9)
    # Ripples: each an arc (crackle) with a short falling zap, softer each time.
    for k, s in enumerate([1.5, 2.0, 2.4, 2.65, 2.85]):
        g = 0.85 * 0.85 ** k
        T.at(s, crackle(0.22, 260, 1500, 8000), g)
        T.at(s, zap(900 - 60 * k, 260, 0.16, 0.05, 0.35), 0.3 * g)
    # Beams rising into the dome: two buzzing saws climbing under an opening band, crackle thickening.
    d = 1.9
    t = t_(d)
    ph1, ph2 = glide(55, 110, d), glide(55.6, 111.2, d)
    buzz = (saw(ph1) + saw(ph2)) * 0.5
    buzz = lp_sweep(buzz, 250, 3500)
    T.at(3.0, buzz * swell(d, 1.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t) ** 2), 0.55)
    T.at(3.0, crackle(d, 40, 1500, 9000, grow=6) * swell(d, 1.2), 0.55)
    # The dome up: a live electric hum (60 Hz and its odd partials), low.
    d = 8.17 - 4.17
    t = t_(d)
    hum = sum(np.sin(2 * np.pi * 60 * h * t) / h for h in (1, 3, 5, 7, 9))
    hum *= np.clip(t / 0.4, 0, 1) * np.clip((d - t) / 0.5, 0, 1)
    T.at(4.17, lp(hum, 900), 0.12)
    T.at(4.17, crackle(d, 25, 2500, 9000), 0.18)
    # Pushes: each a surge (a bass saw hit through a closing filter), a crack and thunder rolling under.
    for k, s in enumerate([4.9, 5.65, 6.4]):
        g = 0.75 + 0.12 * k
        hit = lp_sweep(saw(glide(48, 40, 0.6)), 1800, 120) * env(0.6, 0.004, 3)
        T.at(s, hit, 0.6 * g)
        T.at(s, hp(noise(0.03), 1500) * env(0.03, 0.001, 6), 0.55 * g)
        T.at(s, crackle(0.35, 180, 1800, 9000) * env(0.35, 0.002, 3), 0.6 * g)
        T.at(s + 0.02, lp(noise(0.8), 180) * env(0.8, 0.05, 3), 1.4 * g)
    # Squeeze: a thunderclap, a long rumble and the floor dropping out.
    T.at(7.15, hp(noise(0.07), 900) * env(0.07, 0.001, 5), 1.0)
    T.at(7.15, crackle(0.5, 400, 1500, 10000) * env(0.5, 0.001, 4), 0.9)
    T.at(7.16, lp(noise(1.6), 150) * env(1.6, 0.03, 3.2), 2.2)
    T.at(7.15, thump(80, 32, 1.1), 1.0)
    # Fade: the charge leaving, crackles thinning, a soft zap sinking away.
    d = 1.1
    T.at(8.17, crackle(d, 90, 2500, 9500) * np.exp(-3.5 * t_(d)), 0.5)
    T.at(8.17, zap(1200, 300, 0.9, 0.02, 0.25) * np.exp(-2 * t_(0.9)), 0.18)
    return finish(reverb(T.x, 0.22, 1.1))


def dark_synth():
    T = Track()
    A2, C3, E3, A3, C4, E4, A4 = 110.0, 130.81, 164.81, 220.0, 261.63, 329.63, 440.0
    # Toss: a glassy bell lifting off his hand.
    T.at(0.45, echo(bell(A4 * 2, 0.6, 3.5, 3.0), 150, 0.3, 3), 0.35)
    # Sink: a reversed swell into a sub boom, a low bell under.
    sw = lp(noise(0.25), 1500) * swell(0.25, 3)
    T.at(0.8, sw, 0.35)
    T.at(1.05, thump(70, 32, 0.8), 1.0)
    T.at(1.05, bell(A2, 0.9, 2.0, 2.0), 0.35)
    # Ripples: synth plucks through a closing filter, down a minor arpeggio, each with an echo.
    for k, (s, f) in enumerate(zip([1.5, 2.0, 2.4, 2.65, 2.85], [E4, C4, A3, E3, C3])):
        d = 0.4
        p = lp_sweep(supersaw([f], d, 5, 0.008), 3200, 250) * env(d, 0.003, 3.5)
        T.at(s, echo(p, 190, 0.32, 3), 0.55 * 0.9 ** k)
    # Beams: a supersaw chord rising out, its filter opening, a noise riser over it.
    d = 1.17 + 0.1
    ch = supersaw([A2, E3, A3, C4], d)
    ch = lp_sweep(ch, 180, 3800) * swell(d, 1.4)
    T.at(3.0, ch, 0.5)
    T.at(3.0, hp(noise(d), 2000) * swell(d, 2.5), 0.12)
    # Then the dome holds a dark pad: the same chord, filter low and breathing.
    d = 8.6 - 4.17
    t = t_(d)
    pad = supersaw([A2, E3, A3, C4], d, 7, 0.01)
    cut = 700 + 300 * np.sin(2 * np.pi * 0.6 * np.arange(0, d, 256 / SR))
    pad = lp_path(pad, cut)
    # ducks under each push
    duck = np.ones(len(t))
    for s in [4.9, 5.65, 6.4, 7.15]:
        i = int((s - 4.17) * SR)
        L = int(0.45 * SR)
        if i < len(duck):
            seg = 1 - 0.7 * np.exp(-np.arange(min(L, len(duck) - i)) / (0.12 * SR))
            duck[i:i + L] *= seg
    pad *= np.clip(t / 0.3, 0, 1) * np.clip((d - t) / 1.2, 0, 1) * duck
    T.at(4.17, pad, 0.28)
    # Pushes: a deep wub, sub and saw through a filter that opens and shuts, a soft kick.
    for k, s in enumerate([4.9, 5.65, 6.4]):
        d = 0.62
        tt = t_(d)
        f = A2 / 2
        src = np.sin(glide(f, f * 0.94, d)) + 0.6 * saw(glide(f, f * 0.94, d))
        shape = np.sin(np.pi * np.clip(np.arange(0, d, 256 / SR) / d, 0, 1)) ** 1.5
        w = lp_path(src, 120 + (900 + 300 * k) * shape) * env(d, 0.01, 2.2)
        T.at(s, w, 0.85 + 0.1 * k)
        T.at(s, thump(110, 45, 0.25), 0.6)
    # Squeeze: an impact, a chord stab snapping shut, the sub dropping away.
    T.at(7.15, thump(120, 40, 0.35), 1.1)
    T.at(7.15, lp(noise(0.25), 2500) * env(0.25, 0.001, 5), 0.6)
    st = lp_sweep(supersaw([A2, C3, E3, A3], 0.7), 5000, 200) * env(0.7, 0.002, 3)
    T.at(7.15, st, 0.75)
    T.at(7.15, np.sin(glide(70, 28, 1.4)) * env(1.4, 0.005, 2.5), 0.9)
    # Fade: a shimmer of high sines drifting down and away.
    d = 1.3
    tt = t_(d)
    sh = sum(np.sin(glide(fq, fq * 0.94, d)) for fq in (A4 * 2, E4 * 4, A4 * 4)) / 3
    sh *= (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt)) * np.clip(tt / 0.1, 0, 1) * np.exp(-2.2 * tt / d)
    T.at(8.17, echo(sh, 160, 0.3, 3), 0.22)
    return finish(reverb(T.x, 0.3, 1.4))


def write(path, x):
    s = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(s.tobytes())


if __name__ == "__main__":
    out = sys.argv[1]
    write(f"{out}/gravity-well-A-lightning.wav", lightning())
    write(f"{out}/gravity-well-B-dark-synth.wav", dark_synth())
    print("ok")
