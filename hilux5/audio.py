"""Hilux v5: a lazy whistled tune over upright bass and brushes, and sound effects, under the recorded voice.
Everything except the voice is synthesised here. Writes build/mix.wav."""
import json
import os
import subprocess
import wave

import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
os.makedirs(BUILD, exist_ok=True)
T = json.load(open(os.path.join(ROOT, "timings.json")))
DUR = T["duration"]
N = int(DUR * SR)
SC = {s["id"]: s["start"] for s in T["scenes"]}
C = T["cues"]
END = {s["id"]: s["end"] for s in T["scenes"]}


def read_wav(path):
    with wave.open(path) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        ch = w.getnchannels()
    d = d.astype(np.float32) / 32768.0
    return d.reshape(-1, ch).mean(axis=1) if ch > 1 else d


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def add(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i < 0:
        sig, i = sig[-i:], 0
    j = min(len(buf), i + len(sig))
    if j > i:
        buf[i:j] += sig[: j - i] * gain


def tt(sec):
    return np.arange(int(sec * SR)) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def band_noise(sec, lo, hi, seed=0):
    n = int(sec * SR)
    r = np.random.default_rng(seed)
    f = np.fft.rfft(r.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    f[(fr < lo) | (fr > hi)] = 0
    x = np.fft.irfft(f, n)
    return x / (np.max(np.abs(x)) + 1e-9)


def fade(x, a=0.05, b=0.05):
    x = x.copy()
    na, nb = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if na: x[:na] *= np.linspace(0, 1, na)
    if nb: x[-nb:] *= np.linspace(1, 0, nb)
    return x


def smooth_env(x, win):
    return np.convolve(x, np.ones(win) / win, mode="same")


def whoosh(sec=0.35, lo=300, hi=3500, seed=6):
    x = band_noise(sec, lo, hi, seed)
    return x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2


def chime(notes, sec=0.6, decay=6):
    out = np.zeros(int((notes[-1][0] + sec) * SR))
    for at, f in notes:
        x = tt(sec)
        s = (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(2 * np.pi * 2.76 * f * x) * np.exp(-x * 14)) * np.exp(-x * decay)
        add(out, s * np.minimum(1, x / 0.002), at)
    return out


def thud(f=70, sec=0.3, seed=1):
    x = tt(sec)
    s = np.sin(2 * np.pi * f * x * (1 + 0.6 * np.exp(-x * 25))) * np.exp(-x * 14)
    return s + 0.25 * band_noise(sec, 80, 900, seed) * np.exp(-x * 30)


def tap():
    x = tt(0.12)
    return np.sin(2 * np.pi * 180 * x) * np.exp(-x * 40) + 0.3 * band_noise(0.12, 500, 3000, 9) * np.exp(-x * 60)


def honk(f=370):
    x = tt(0.22)
    s = np.sign(np.sin(2 * np.pi * f * x)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * x)) * 0.5
    sm = np.convolve(s, np.ones(24) / 24, mode="same")
    return fade(sm, 0.01, 0.04)


def wind(sec):
    x = tt(sec)
    s = band_noise(sec, 250, 2200, 60) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.3 * x))
    return fade(s, 0.15, 0.2)


def bell():
    x = tt(0.5)
    s = sum(a * np.sin(2 * np.pi * f * x) for f, a in ((2350, 1.0), (3290, 0.5), (5470, 0.25)))
    return s * np.exp(-x * 9) * (0.7 + 0.3 * np.sin(2 * np.pi * 28 * x))


def bird(seed):
    r = np.random.default_rng(seed)
    out = np.zeros(int(0.5 * SR))
    for i in range(r.integers(2, 4)):
        x = tt(0.08)
        f = r.uniform(2800, 4200)
        add(out, np.sin(2 * np.pi * (f + 1800 * x / 0.08) * x) * np.sin(np.pi * x / 0.08), i * 0.11)
    return out



def pop(f=700):
    x = tt(0.09)
    return np.sin(2 * np.pi * (f * x + 2600 * x * x)) * np.exp(-x * 38)


def squeal(sec):
    x = tt(sec)
    f = 1450 - 380 * x / sec
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.01 * np.sin(2 * np.pi * 31 * x))) / SR
    return fade(0.5 * np.sin(ph) + 0.25 * np.sin(1.51 * ph) + 0.5 * band_noise(sec, 900, 4500, 22), 0.03, 0.12) * np.linspace(1, 0.55, len(x))


def pluck(m, sec=0.32, bright=1.0):              # pizzicato string
    x = tt(sec)
    f = midi(m)
    s = sum(np.sin(2 * np.pi * f * k * x) * np.exp(-x * (9 + 5 * k)) / k ** (1.3 / bright) for k in range(1, 7))
    return s * np.minimum(1, x / 0.002)


def reed(m, sec=0.16):                           # short, dry woodwind note
    x = tt(sec)
    f = midi(m)
    s = np.sin(2 * np.pi * f * x) + 0.4 * np.sin(6 * np.pi * f * x) + 0.18 * np.sin(10 * np.pi * f * x)
    return fade(s, 0.008, 0.07)


def snap():
    return band_noise(0.07, 1500, 6500, 12) * np.exp(-tt(0.07) * 70)


def clank(f=520, sec=0.5, seed=3):               # metal on metal
    x = tt(sec)
    s = sum(a * np.sin(2 * np.pi * f * r * x) * np.exp(-x * d) for r, a, d in ((1, 1, 9), (1.47, 0.7, 12), (2.09, 0.55, 15), (2.76, 0.4, 20), (3.9, 0.25, 26)))
    return s + 0.5 * band_noise(sec, 900, 7000, seed) * np.exp(-x * 45)


def engine(sec, f0, f1, rough=0.35, seed=4):     # low, many-cylindered rumble; f = firing pitch
    x = tt(sec)
    f = f0 + (f1 - f0) * (x / sec) ** 1.4
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.012 * np.sin(2 * np.pi * 7 * x))) / SR
    s = sum(np.sin(ph * k + k) / k ** 0.9 for k in (0.5, 1, 1.5, 2, 3, 4)) + rough * band_noise(sec, 60, 900, seed) * (1 + np.sin(ph))
    return fade(np.tanh(s * 0.7), 0.06, 0.15)


def starter(sec=0.5):
    x = tt(sec)
    return fade((np.sign(np.sin(2 * np.pi * 95 * x)) * 0.3 + band_noise(sec, 300, 2500, 71) * 0.6) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * x)), 0.02, 0.04)


def string(m, sec=1.6, bright=0.5, seed=0):        # plucked steel string (Karplus-Strong, one period at a time)
    p = int(round(SR / midi(m)))
    b = np.random.default_rng(int(m * 7 + seed)).uniform(-1, 1, p)
    for _ in range(int(3 - 2 * bright)):
        b = 0.5 * (b + np.roll(b, 1))
    out = []
    for _ in range(int(sec * SR / p) + 1):
        out.append(b)
        b = 0.996 * (0.5 * (b + np.roll(b, 1)) * bright + b * (1 - bright) * 0.5 + 0.5 * (1 - bright) * np.roll(b, 1))
    x = np.concatenate(out)[:int(sec * SR)]
    return fade(x / (np.max(np.abs(x)) + 1e-9), 0.001, 0.25)


def pad(notes, sec):
    x = tt(sec)
    s = sum(np.sin(2 * np.pi * midi(n) * x * d + k) for k, n in enumerate(notes) for d in (0.997, 1.003))
    return fade(s / len(notes) / 2, min(1.2, sec / 3), min(1.2, sec / 3))


def kick():
    x = tt(0.3)
    return np.sin(2 * np.pi * (48 * x + 2.4 * (1 - np.exp(-x * 30)))) * np.exp(-x * 13)


def shaker():
    return band_noise(0.08, 4000, 11000, 41) * np.exp(-tt(0.08) * 45)


def kalimba(m, sec=1.1):                             # soft wooden thumb piano
    x = tt(sec)
    f = midi(m)
    return (np.sin(2 * np.pi * f * x) * np.exp(-x * 4.2) + 0.22 * np.sin(2 * np.pi * f * 2.0 * x) * np.exp(-x * 8) + 0.10 * np.sin(2 * np.pi * f * 5.4 * x) * np.exp(-x * 26)) * np.minimum(1, x / 0.003)


def bass(m, sec=0.7):
    x = tt(sec)
    f = midi(m)
    return fade((np.sin(2 * np.pi * f * x) + 0.25 * np.sin(4 * np.pi * f * x)) * np.exp(-x * 2.6), 0.008, 0.12)


def whistle(m, sec):
    x = tt(sec)
    f = midi(m) * (1 + 0.006 * np.sin(2 * np.pi * 5.3 * x) * np.minimum(1, x / 0.25)) * (1 - 0.03 * np.exp(-x * 30))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return fade(np.sin(ph) + 0.05 * np.sin(2 * ph) + 0.03 * band_noise(sec, 1500, 5000, 31), 0.04, 0.12)


def brush(seed=41):
    return fade(band_noise(0.16, 2500, 9000, seed), 0.03, 0.1)


def music():
    """Unbothered little western stroll. Rests on the tower, drops to bass alone for the cloud, and resolves on the last word."""
    beat = 60 / 96
    out = np.zeros(N + 4 * SR)
    ch = [(38, (57, 62, 65)), (38, (57, 62, 65)), (43, (58, 62, 67)), (38, (57, 62, 65)), (34, (58, 62, 65)), (41, (57, 60, 65)), (36, (55, 60, 64)), (38, (57, 62, 65))]
    tune = {0: [(0, 74, 1.4), (1.5, 77, .45), (2, 76, .9), (3, 74, .9)], 2: [(0, 79, 1.4), (1.5, 77, .45), (2, 74, 1.8)], 4: [(0, 77, 1.4), (1.5, 76, .45), (2, 74, .9), (3, 70, .9)], 6: [(0, 72, .9), (1, 76, .9), (2, 74, 1.8)]}
    bar = 0
    while bar * 4 * beat < DUR - 1.2:
        t0 = bar * 4 * beat
        root, notes = ch[bar % 8]
        for k in range(4):
            t = t0 + k * beat
            if t > DUR - 1.2 or SC["blew"] - 0.2 < t < SC["tools"]:
                continue
            thin = SC["nuke"] - 0.1 < t < SC["outlive"]
            if k in (0, 2):
                add(out, bass(root + (7 if k == 2 else 0), 0.6), t, 0.5)
            elif not thin:
                for j, n in enumerate(notes):
                    add(out, pluck(n, 0.3), t + j * 0.012, 0.12)
                add(out, brush(41 + k), t, 0.05)
        for at, n, l in tune.get(bar % 8, []):
            t = t0 + at * beat
            if t < DUR - 1.6 and not (SC["roof"] < t < SC["tools"] or SC["nuke"] - 0.3 < t < SC["outlive"]):
                add(out, whistle(n, l * beat), t, 0.13)
        bar += 1
    for k, n in enumerate((38, 57, 62, 66)):                            # lands on the last word
        add(out, (bass if k == 0 else pluck)(n, 0.6), C["end"] + 0.02, 0.4 if k == 0 else 0.15)
    return fade(out[:N], 0.3, 0.15)


def diesel(sec, r0, r1, seed=5):                                     # clattery four-cylinder; r = firings per second
    x = tt(sec)
    ph = np.cumsum(r0 + (r1 - r0) * x / sec) / SR
    k = ph % 1.0
    s = np.exp(-k * 7) * np.sin(2 * np.pi * 85 * k / r0 * 2.2) + 0.5 * np.sin(2 * np.pi * ph) + 0.35 * np.sin(np.pi * ph)
    s = s + 0.5 * band_noise(sec, 700, 3200, seed) * np.exp(-k * 12) + 0.18 * band_noise(sec, 80, 500, seed + 1)
    return fade(np.tanh(s), 0.05, 0.18)


def boom(sec=2.6, seed=8):
    x = tt(sec)
    return np.sin(2 * np.pi * (34 * x + 3 * (1 - np.exp(-x * 14)))) * np.exp(-x * 2.6) + 0.9 * band_noise(sec, 30, 700, seed) * np.exp(-x * 2.2) + 0.4 * band_noise(sec, 700, 6000, seed + 1) * np.exp(-x * 9)


def hoof(seed):
    x = tt(0.11)
    f = 620 + 90 * (seed % 3)
    return (np.sin(2 * np.pi * f * x) * np.exp(-x * 60) + 0.5 * np.sin(2 * np.pi * f * 1.9 * x) * np.exp(-x * 85)) + 0.25 * band_noise(0.11, 300, 2500, seed) * np.exp(-x * 70)


def snort():
    x = tt(0.55)
    return fade(band_noise(0.55, 250, 2600, 61) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 27 * x))) * np.exp(-x * 4), 0.02, 0.2)


def chew():
    return band_noise(0.12, 500, 3000, 62) * np.sin(np.pi * tt(0.12) / 0.12) ** 2


def crickets(sec):
    x = tt(sec)
    return fade(np.sin(2 * np.pi * 4300 * x) * (np.sin(2 * np.pi * 21 * x) > 0) * (np.sin(2 * np.pi * 1.7 * x) > -0.2), 0.1, 0.1)


def splash(sec, seed=63):
    return fade(band_noise(sec, 200, 4500, seed), 0.15, 0.25)


def rumble(sec, lo=28, hi=240, seed=8, attack=0.25):                 # long soft roll, no bang
    return fade(band_noise(sec, lo, hi, seed) * (0.7 + 0.3 * smooth_env(np.abs(band_noise(sec, 1, 9, seed + 1)), 2000)), attack, sec * 0.5)


def debris(sec, seed=70, n=26):                                       # concrete clattering down
    out, r = np.zeros(int((sec + 0.4) * SR)), np.random.default_rng(seed)
    for i in range(n):
        add(out, thud(r.uniform(85, 210), 0.2, seed + i), r.uniform(0, sec), r.uniform(0.2, 0.7))
    return out


def scream(f=620, sec=0.7, seed=0):                                   # cartoon crowd voice
    x = tt(sec)
    p = 2 * np.pi * np.cumsum(f * (1 + 0.25 * np.sin(np.pi * x / sec)) * (1 + 0.03 * np.sin(2 * np.pi * (7 + seed) * x))) / SR
    return fade(np.sin(p) + 0.5 * np.sin(2 * p) + 0.3 * np.sin(3 * p), 0.04, 0.25)


def moan(f=105, sec=1.0, seed=0):
    x = tt(sec)
    p = 2 * np.pi * np.cumsum(f * (1 + 0.12 * np.sin(2 * np.pi * 1.1 * x + seed))) / SR
    return fade(sum(np.sin(p * k) / k for k in (1, 2, 3, 5)) * (0.7 + 0.3 * np.sin(2 * np.pi * 23 * x)), 0.2, 0.3)


def gull():
    out = np.zeros(int(0.7 * SR))
    for i in range(3):
        x = tt(0.17); add(out, fade(np.sin(2 * np.pi * (1500 * x - 1700 * x * x)) + 0.4 * np.sin(2 * np.pi * (3000 * x - 3400 * x * x)), 0.01, 0.06), i * 0.21)
    return out


def fire(sec):
    r = np.random.default_rng(12); s = band_noise(sec, 120, 1800, 13) * 0.6
    for _ in range(int(sec * 22)):
        add(s, band_noise(0.03, 1200, 7000, int(r.integers(999))) * np.exp(-tt(0.03) * 120), r.uniform(0, sec), r.uniform(0.3, 1))
    return fade(s, 0.15, 0.2)


def sfx_track():
    s, amb = np.zeros(N + 3 * SR), np.zeros(N + 3 * SR)
    L = lambda k: END[k] - SC[k]
    for q in T["scenes"][1:]:
        if q["id"] not in ("hilux", "blew", "again", "carried", "outlive"):
            add(s, whoosh(), q["start"] - 0.16, 0.04)
    add(amb, rumble(1.9, 40, 400, 20), 0.3, 0.16)                       # meteors, and everybody's opinion of them
    for i, at in enumerate((0.9, 1.25, 1.65)):
        add(s, whoosh(0.6, 200, 1800, 50 + i), at - 0.55, 0.1); add(s, thud(58, 0.5, 51 + i), at, 0.22)
    for i in range(5):
        add(s, scream(480 + 90 * i, 0.8, i), 0.55 + i * 0.13, 0.014)
    for k, g in (("any", 0.07), ("walkby", 0.07), ("sheet", 0.06), ("farm", 0.05), ("murder", 0.05), ("roof", 0.13), ("nuke", 0.1), ("carried", 0.08), ("driving", 0.07)):
        add(amb, wind(L(k) + 0.2), SC[k] - 0.05, g)
    for k, gap in (("any", 0.42), ("walkby", 0.28)):
        for i in range(int(L(k) / gap)):
            add(s, tap(), SC[k] + 0.1 + i * gap, 0.1)
    add(s, whoosh(0.9, 250, 3800, 19), SC["sheet"] + 0.45, 0.16)
    add(s, tap(), C["hilux"] - 0.04, 0.3); add(s, chime(((0.0, 587), (0.09, 880)), 0.8, 5), C["hilux"], 0.05)
    for k in ("farm", "murder", "driving"):
        for i, at in enumerate(np.arange(0.3, L(k) - 0.3, 0.9)):
            add(amb, bird(210 + i + len(k)), SC[k] + at, 0.014)
    add(s, chime(((0.0, 1319), (0.08, 1760)), 0.7, 6), C["pounds"] - 0.3, 0.06)
    add(amb, diesel(L("murder"), 15, 12, 6), SC["murder"], 0.1)
    for i in range(3):
        add(s, clank(300 + 70 * i, 0.3, 35 + i), SC["murder"] + 0.2 + i * 0.42, 0.04)
    t = C["treehit"]
    add(amb, diesel(t - SC["tree"], 26, 38), SC["tree"], 0.16); add(s, thud(75, 0.35), t, 0.5); add(s, clank(410, 0.35, 40), t, 0.1)
    y = tt(0.6); add(s, fade(np.sign(np.sin(2 * np.pi * (60 * y + 60 * y * y))) * band_noise(0.6, 300, 1800, 91), 0.08, 0.08), t + 0.05, 0.08); add(s, thud(60, 0.4, 42), min(t + 0.68, END["tree"] - 0.05), 0.32)
    add(amb, splash(L("sea") + 0.1), SC["sea"], 0.13); add(s, gull(), SC["sea"] + 0.45, 0.05)
    for i in range(6):
        add(s, pop(190 + 40 * (i % 4)), SC["sea"] + 0.65 + i * 0.11, 0.08)
    t = C["drop"]
    add(s, whoosh(0.5, 200, 1600, 24), t - 0.45, 0.12); add(s, thud(66, 0.4), t, 0.5); add(s, debris(0.6, 72, 16), t + 0.02, 0.22)
    for i in range(4):
        add(s, clank(360 + 130 * i, 0.3, 44 + i), t + 0.05 + i * 0.09, 0.05)
    t = C["ballhit"]
    add(s, whoosh(0.8, 120, 900, 25), t - 0.65, 0.16); add(s, clank(170, 0.7, 48), t, 0.22); add(s, thud(62, 0.4), t, 0.5); add(s, fade(band_noise(0.35, 500, 3000, 49), 0.02, 0.2), t + 0.05, 0.08)
    add(amb, fire(SC["ran"] + 0.3 - SC["fire"]), SC["fire"], 0.26); add(s, whoosh(0.5, 100, 1500, 26), C["fire"] - 0.15, 0.2)
    t = SC["ran"]
    add(s, tap(), t + 0.42, 0.3); add(s, tap(), t + 0.58, 0.3); add(s, starter(0.35), t + 0.3, 0.1); add(amb, diesel(END["ran"] - t - 0.62, 17, 32), t + 0.62, 0.2)
    t = C["blew"]                                                        # quick soft pops up the building, then a long roll of concrete
    for i in range(4):
        add(s, thud(64 + 6 * i, 0.3, 60 + i), t - 0.08 + i * 0.07, 0.3)
    add(amb, rumble(2.6, 30, 260, 64, 0.2), t, 0.42); add(amb, debris(1.2, 74, 30), t + 0.3, 0.13); add(amb, fade(band_noise(2.0, 300, 2400, 66), 0.5, 1.2), t + 0.2, 0.06)
    for i in range(6):
        add(s, clank(900 + 60 * (i % 2), 0.09, 30 + i), SC["tools"] + 0.12 + i * 0.29, 0.045)
    r = C["running"] - 0.18
    add(s, starter(0.4), r - 0.4, 0.13); add(amb, diesel(END["again"] - r, 14, 31), r, 0.22); add(s, clank(1250, 0.4, 37), C["running"] + 0.5, 0.06)
    z, f = SC["zombies"], C["feel"] - 0.2
    add(amb, crickets(L("zombies")), z, 0.012); add(amb, diesel(f - 0.3 - z, 24, 15), z, 0.13); add(amb, diesel(END["zombies"] - f, 16, 33), f, 0.17); add(s, squeal(0.3), f - 0.38, 0.035)
    for i in range(5):
        add(s, moan(88 + 13 * i, 1.0, i), z + 0.05 + i * 0.12, 0.03); add(s, scream(400 + 80 * i, 0.9, i), f + 0.32 + i * 0.1, 0.016)
    for i in range(3):
        add(s, fade(np.sin(2 * np.pi * 1000 * tt(0.2)), 0.01, 0.02), f + 0.12 + i * 0.42, 0.035)
    add(amb, rumble(L("collapse"), 30, 260, 78), SC["collapse"], 0.26); add(amb, debris(L("collapse") - 0.4, 79, 34), SC["collapse"] + 0.3, 0.09); add(amb, diesel(L("collapse"), 30, 33), SC["collapse"], 0.1)
    add(s, fade(band_noise(0.45, 1800, 5200, 80), 0.1, 0.06), SC["collapse"] + 1.15, 0.07)      # a calm sip
    t = C["nuke"]
    add(amb, diesel(t - SC["nuke"] + 0.2, 26, 13), SC["nuke"], 0.12); add(s, squeal(0.3), SC["nuke"] + 0.15, 0.03); add(amb, rumble(3.2, 24, 150, 82, 0.9), t, 0.34)
    t = SC["carried"] + 0.82
    add(s, clank(300, 0.15, 84), t - 0.15, 0.06); add(amb, diesel(END["carried"] - t, 14, 30), t, 0.13)
    for i in range(3):
        add(s, fade(np.sin(2 * np.pi * 1000 * tt(0.2)), 0.01, 0.02), t + 0.05 + i * 0.4, 0.04)
    add(amb, diesel(L("outlive"), 15, 14), SC["outlive"], 0.15)
    for i in range(5):                                                   # mornings going by
        add(amb, bird(300 + i), SC["outlive"] + 0.15 + i * 0.42, 0.018)
    add(amb, diesel(L("roaches"), 24, 28), SC["roaches"], 0.12)
    for i in range(12):
        add(s, pop(1500 + 300 * (i % 3)), SC["roaches"] + 0.1 + i * 0.16, 0.022)
    for i in range(2):
        add(s, honk(440), C["lift"] + i * 0.2, 0.035)
    add(s, whoosh(0.6, 150, 1400, 88), DUR - 0.6, 0.08)
    return s[:N], amb[:N]


UNDER = float(os.environ.get("UNDER", 31))                 # music sits this many dB under the voice


def level(x):                                              # loudness of the parts where something is playing
    b = x[: len(x) // 4800 * 4800].reshape(-1, 4800)
    r = np.sqrt((b ** 2).mean(axis=1))
    return np.sqrt((r[r > r.max() * 0.1] ** 2).mean())


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    v = np.pad(v, (0, max(0, N - len(v))))[:N]                          # the recording as it is: nothing added, nothing stretched
    env = smooth_env(np.abs(v), int(0.05 * SR))
    duck = smooth_env(1 - 0.62 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    m = music() * duck
    m *= level(v) * 10 ** (-UNDER / 20) / level(m)
    sfx, amb = sfx_track()
    mix = v + m + sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)
    fx = sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)
    print("dB against the voice: music %.1f, effects %.1f" % tuple(20 * np.log10(level(q) / level(v)) for q in (m, fx)))
    for q in T["scenes"]:
        a, b = int(q["start"] * SR), int(q["end"] * SR); print("%-9s effects %.1f" % (q["id"], 20 * np.log10(np.sqrt((fx[a:b] ** 2).mean()) / level(v) + 1e-9)))
    mix = np.tanh(mix * 1.5) * 0.92
    write_wav(os.path.join(BUILD, "mix.wav"), fade(mix, 0.0, 0.03))
    print(f"mix written: {len(mix) / SR:.3f}s")


if __name__ == "__main__":
    main()
