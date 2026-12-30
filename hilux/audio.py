"""Hilux episode: lonesome guitar + sound effects under the recorded voice.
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


def music():
    """Lonesome E minor guitar; it stops for the tower and for the key; G major once the engine is running."""
    beat = 60 / 92
    out = np.zeros(N + 4 * SR)
    minor = [(40, (52, 55, 59, 64)), (36, (52, 55, 60, 64)), (43, (50, 55, 59, 62)), (38, (50, 54, 57, 62))]
    major = [(43, (55, 59, 62, 67)), (38, (54, 57, 62, 66)), (36, (55, 60, 64, 67)), (43, (55, 59, 62, 67))]
    lead = {0: 71, 3: 74, 6: 76, 10: 74, 12: 71, 15: 67, 18: 69, 22: 71, 24: 66, 27: 69, 30: 71}
    lift = {0: 74, 2: 79, 5: 78, 7: 74, 8: 76, 11: 74, 13: 71, 16: 72, 18: 76, 21: 74, 24: 79}
    blocks = [(0.0, SC["tower"] + 0.45, 0, 0), (SC["alive"] + 0.75, SC["drop"], 0, 1), (SC["quit"], SC["years"], 0, 0), (SC["years"], SC["key"], 1, 0), (C["starts"] - 0.02, DUR, 1, 1)]
    for a, b, maj, drums in blocks:
        n = 0
        while a + n * beat / 2 < b - 0.05:
            t = a + n * beat / 2
            root, ch = (major if maj else minor)[(n // 8) % 4]
            tail = min(1.6, b - t + 0.25)
            if n % 8 == 0:
                add(out, string(root, max(0.5, min(2.4, tail)), 0.35), t, 0.75)
                add(out, pad([c for c in ch], min(4 * beat + 0.4, b - t + 0.3)), t, 0.13)
            elif n % 8 == 5:
                add(out, string(root + 7, tail, 0.35), t, 0.4)
            add(out, string(ch[(0, 2, 1, 3, 2, 1, 3, 2)[n % 8]], tail, 0.55, n), t, 0.27 if n % 2 else 0.36)
            m = (lift if maj else lead).get(n % 32)
            if m:
                add(out, string(m, min(2.0, b - t + 0.3), 0.75), t, 0.42)
                add(out, string(m, min(1.6, b - t + 0.3), 0.6, 3), t + 0.19, 0.12)
            if drums:
                if n % 4 == 0:
                    add(out, kick(), t, 0.7)
                if n % 2:
                    add(out, shaker(), t, 0.13)
            n += 1
    for k, m in enumerate((43, 50, 55, 59, 62, 67)):                 # last chord
        add(out, string(m, 2.4, 0.6), DUR - 1.75 + k * 0.025, 0.35)
    out = out[:N]
    return fade(out / (np.max(np.abs(out)) + 1e-9), 0.02, 0.9)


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


def sfx_track():
    s, amb = np.zeros(N + 3 * SR), np.zeros(N + 3 * SR)
    L = lambda k: END[k] - SC[k]
    for q in T["scenes"][1:]:
        if q["id"] not in ("choose", "burn", "tower", "alive", "drop", "key", "start", "toyota", "discuss", "quit"):
            add(s, whoosh(), q["start"] - 0.16, 0.05)
    # empty city wind, a creaking sign
    for k in ("end", "choose", "fuel", "drop", "quit", "years"):
        add(amb, wind(L(k) + 0.2), SC[k] - 0.05, 0.11 if k != "quit" else 0.2)
    y = tt(0.7)
    add(s, fade(np.sin(2 * np.pi * (520 + 90 * np.sin(2 * np.pi * 1.6 * y)) * y), 0.1, 0.2), 0.7, 0.018)
    for i in range(int(L("end") / 0.42)):
        add(s, tap(), SC["end"] + 0.15 + i * 0.42, 0.09)
    k = SC["tv"]
    add(amb, diesel(L("tv"), 22, 26), k, 0.035); add(amb, band_noise(L("tv"), 2500, 7000, 44), k, 0.012)
    for i in range(int(max(1, (L("choose") - 0.7) / 0.21))):
        add(s, tap(), SC["choose"] + 0.05 + i * 0.21, 0.12)
    for i in range(2):
        add(s, clank(300, 0.2, 6), END["choose"] - 0.42 + i * 0.27, 0.05); add(s, thud(130, 0.14), END["choose"] - 0.42 + i * 0.27, 0.22)
    # the legend
    add(s, splash(L("drown") + 0.25), SC["drown"] - 0.05, 0.2)
    for i in range(7):
        add(s, pop(260 + 60 * (i % 4)), SC["drown"] + 0.45 + i * 0.09, 0.1)
    n = L("burn") + 0.2
    add(s, fade(band_noise(n, 60, 900, 45) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * tt(n))), 0.05, 0.15), SC["burn"] - 0.03, 0.26)
    for i in range(12):
        add(s, band_noise(0.03, 1500, 8000, 90 + i) * np.exp(-tt(0.03) * 120), SC["burn"] + (i * 0.37) % max(0.3, L("burn")), 0.12)
    b = SC["tower"] + 0.42
    for i in range(5):
        add(s, thud(75, 0.25, i), b + i * 0.045, 0.45)
    add(s, boom(), b + 0.1, 0.62)
    for i in range(16):
        add(s, clank(150 + 23 * ((i * 5) % 7), 0.35, 200 + i), b + 0.4 + i * 0.12, 0.05)
    a = SC["alive"]
    add(s, clank(900, 0.4, 12), a + 0.1, 0.07); add(s, starter(0.4), a + 0.12, 0.12)
    add(amb, diesel(L("alive") - 0.3, 17, 34), a + 0.45, 0.2)
    for i in range(6):
        add(s, thud(105, 0.18, 70 + i), a + 0.85 + i * 0.27, 0.22); add(s, clank(260 + 50 * i, 0.22, 74 + i), a + 0.87 + i * 0.27, 0.035)
    # four-wheel drive, a tonne, supplies
    add(amb, diesel(L("rough") + 0.1, 24, 31), SC["rough"], 0.17); add(amb, band_noise(L("rough"), 300, 2600, 46), SC["rough"], 0.05)
    for i in range(int(L("rough") / 0.36)):
        add(s, thud(90, 0.18, 80 + i), SC["rough"] + 0.15 + i * 0.36, 0.2)
    add(s, thud(46, 0.6), C["tonne"] - 0.12, 0.85); add(s, clank(170, 0.6, 21), C["tonne"] - 0.12, 0.16)
    y = tt(0.5); add(s, fade(np.sin(2 * np.pi * (300 * y + 40 * np.sin(2 * np.pi * 7 * y))), 0.02, 0.2), C["tonne"], 0.03)
    for key, f, g in (("food", 170, 0.3), ("water", 110, 0.4), ("tools", 200, 0.22)):
        for d in (0, 0.15):
            add(s, thud(f, 0.2, int(f)), C[key] + d, g)
    add(s, clank(760, 0.4, 23), C["tools"], 0.1); add(s, clank(1300, 0.4, 24), C["tools"] + 0.15, 0.08)
    # what every truck needs
    add(s, whoosh(0.5, 200, 2400, 18), C["legend"] - 0.1, 0.12)
    for i, key in enumerate(("oil", "filters", "coolant", "tyres")):
        add(s, pop(460 + 110 * i), C[key] - 0.08, 0.2)
    for i in range(4):
        add(s, clank(520 + 60 * i, 0.2, 30 + i), C["tyres"] - 0.05 + i * 0.05, 0.05)
    add(s, whoosh(0.4, 200, 2600, 19), END["service"] - 0.4, 0.12); add(s, thud(70, 0.3), END["service"] - 0.05, 0.4)
    # three failures, then ours
    add(s, fade(band_noise(0.7, 1800, 9000, 50) * np.exp(-tt(0.7) * 4), 0.01, 0.2), C["puncture"], 0.2)
    for i in range(4):
        add(s, tap(), C["battery1"] + 0.05 + i * 0.09, 0.2)
    y = tt(0.5); add(s, fade(np.sin(2 * np.pi * (260 * y - 210 * y * y)), 0.01, 0.2), C["battery1"] + 0.3, 0.09)
    add(s, clank(420, 0.5, 51), C["part"], 0.16); add(s, fade(band_noise(1.0, 2500, 9000, 52), 0.05, 0.5), C["part"] + 0.05, 0.08)
    add(s, fade(band_noise(0.6, 1800, 8000, 53) * np.exp(-tt(0.6) * 5), 0.01, 0.1), END["anycar"] - 0.75, 0.15); add(amb, diesel(1.0, 26, 14), END["anycar"] - 1.45, 0.14)
    for i in range(int(L("care") / 0.35)):                             # sponge
        add(s, fade(band_noise(0.22, 700, 3800, 100 + i), 0.05, 0.1), SC["care"] + 0.1 + i * 0.35, 0.06)
    add(s, chime(((0.0, 1568), (0.08, 2093)), 0.6), SC["care"] + 1.1, 0.035)
    add(amb, crickets(L("night")), SC["night"], 0.02); add(amb, band_noise(L("night"), 60, 800, 54), SC["night"], 0.03)
    c = C["after2"] - 0.15
    add(s, tap(), c, 0.35)
    for i in range(3):
        y = tt(0.16); add(s, fade(np.sin(2 * np.pi * (900 * y - 1800 * y * y)), 0.01, 0.05), c + 0.14 + i * 0.1, 0.06)
    # out of fuel
    f = SC["fuel"]; n = L("fuel") - 0.5
    add(amb, diesel(n, 24, 7) * np.linspace(1, 0.35, int(n * SR)), f, 0.17); add(s, chime(((0.0, 988), (0.16, 988)), 0.35), f + 0.35, 0.05)
    add(s, thud(80, 0.3), f + n - 0.05, 0.3)
    d = SC["drop"]
    for i in range(3):
        add(s, clank(210, 0.18, 55 + i), d + 0.05 + i * 0.09, 0.06)
    y = tt(0.2); add(s, np.sin(2 * np.pi * (800 * y + 2600 * y * y)) * np.exp(-y * 22), d + 0.62, 0.2)
    add(s, boom(2.2, 56), C["world"] + 0.15, 0.13)
    # the horse
    h = SC["horse"]
    for i in range(5):
        add(s, chew(), h + 0.15 + i * 0.27, 0.1)
    add(s, snort(), C["horse"] + 0.5, 0.17)
    for k in ("tow", "discuss"):
        i = 0
        while i * 0.267 < L(k):
            add(s, hoof(i), SC[k] + i * 0.267, 0.2 if i % 2 else 0.26); i += 1
        add(amb, band_noise(L(k), 200, 1400, 57), SC[k], 0.03)
    add(s, snort(), SC["discuss"] + 0.55, 0.15)
    for k in ("horse", "tow", "discuss", "care", "charge", "years", "toyota"):
        for i, at in enumerate(np.arange(0.3, L(k) - 0.3, 1.1)):
            add(amb, bird(160 + i + len(k)), SC[k] + at, 0.016)
    # diesel again
    z = C["diesel"]
    for i in range(4):
        add(s, tap(), z - 0.22 + i * 0.08, 0.22)
    add(amb, fade(np.sin(2 * np.pi * 100 * tt(END["charge"] - z)) + 0.4 * np.sin(2 * np.pi * 300 * tt(END["charge"] - z)), 0.05, 0.1), z, 0.012)
    add(s, chime(((0.0, 784), (0.12, 988), (0.24, 1175)), 0.8, 5), z + 0.12, 0.08)
    for i in range(3):
        add(s, pop(620 + 140 * i), SC["charge"] + 0.15 + i * L("charge") * 0.24, 0.17)
    add(s, clank(1500, 0.2, 58), C["key"], 0.14); add(s, tap(), C["key"] + 0.16, 0.4); add(s, tap(), C["key"] + 0.22, 0.2)
    g = C["starts"] - 0.1
    add(s, starter(0.32), g - 0.3, 0.17); add(s, thud(60, 0.4), g, 0.55)
    add(amb, diesel(END["start"] - g, 30, 20), g, 0.24)
    for i in range(6):
        y = tt(0.3); f0 = 330 + 60 * i; add(s, fade(np.sin(2 * np.pi * (f0 * y + 260 * y * y)) + 0.3 * np.sin(4 * np.pi * (f0 * y + 260 * y * y)), 0.05, 0.1), g + 0.45 + 0.06 * i, 0.02)
    w = SC["toyota"]; n = DUR - w
    add(amb, diesel(n, 22, 38) * np.interp(tt(n), [0, 0.6, n], [1, 1, 0.08]), w, 0.24); add(amb, band_noise(n, 300, 2200, 59) * np.interp(tt(n), [0, 0.6, n], [1, 1, 0.1]), w, 0.05)
    for i in range(3):
        add(s, chew(), DUR - 1.3 + i * 0.3, 0.12)
    return s[:N], amb[:N]


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    out, last = [], 0                                                  # open up the pauses so the pictures have room
    for at, sec in T["pauses"]:
        c = int(at * SR)
        out += [fade(v[last:c], 0.01, 0.01), np.zeros(int(sec * SR))]
        last = c
    v = np.concatenate(out + [fade(v[last:], 0.01, 0.01)])
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    env = smooth_env(np.abs(v), int(0.05 * SR))
    duck = smooth_env(1 - 0.62 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    sfx, amb = sfx_track()
    mix = v + music() * 0.3 * duck + sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)
    mix = np.tanh(mix * 1.5) * 0.92                                    # gentle limiting so the master can sit near -14 LUFS
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
