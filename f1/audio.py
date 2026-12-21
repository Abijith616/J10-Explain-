"""Music bed + light comic sound effects for the F1 episode, mixed under the
voice. Everything is synthesised here. No engine or revving sounds anywhere.

Reads build/voice.wav + build/timings.json, writes build/mix.wav.
"""
import json
import os
import re
import wave

import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
T = json.load(open(os.path.join(BUILD, "timings.json")))
DUR = T["duration"]
N = int(DUR * SR)
SC = {s["id"]: s for s in T["scenes"]}
E = T["events"]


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


# ------------------------------------------------------------------ music: playful D-minor groove, 96 bpm
def pluck(f, sec=0.4):
    x = tt(sec)
    s = np.sin(2 * np.pi * f * x) + 0.3 * np.sin(2 * np.pi * 2 * f * x) * np.exp(-x * 18)
    return s * np.minimum(1, x / 0.004) * np.exp(-x * 9)


def music():
    bpm = 96
    beat = 60 / bpm
    out = np.zeros(N + 2 * SR)
    prog = [[62, 65, 69], [58, 62, 65], [53, 57, 60], [60, 64, 67]]   # Dm Bb F C
    k = tt(0.3)
    kick = np.sin(2 * np.pi * (48 * k + 2.4 * (1 - np.exp(-28 * k)))) * np.exp(-k * 12)
    clap = band_noise(0.16, 900, 5000, 3) * np.exp(-tt(0.16) * 30)
    hat = band_noise(0.04, 6000, 14000, 4) * np.exp(-tt(0.04) * 90)
    nb = int(DUR / beat) + 2
    for b in range(nb):
        t0 = b * beat
        if b % 4 in (0, 2):
            add(out, kick, t0, 0.5)
        if b % 4 == 2:
            add(out, kick, t0 + beat * 0.5, 0.25)
        if b % 2 == 1:
            add(out, clap, t0, 0.2)
        add(out, hat, t0 + beat / 2, 0.08)
    # bass: root on the beat, octave pop on the off-beat
    for b in range(nb):
        root = prog[(b // 4) % 4][0] - 24
        for off, m, g in ((0.0, root, 0.4), (0.5, root + 12, 0.18)):
            x = tt(beat * 0.45)
            s = np.sin(2 * np.pi * midi(m) * x) + 0.25 * np.sin(4 * np.pi * midi(m) * x)
            add(out, s * np.minimum(1, x / 0.006) * np.exp(-x * 6), (b + off) * beat, g)
    # sparse plucked motif
    motif = [0, None, 2, 1, None, 2, None, 0]
    for e in range(int(DUR / (beat / 2)) + 2):
        n = motif[e % 8]
        if n is None:
            continue
        chord = prog[(e // 8) % 4]
        add(out, pluck(midi(chord[n] + 12)), e * beat / 2, 0.13)
    out = out[:N]
    out /= np.max(np.abs(out)) + 1e-9
    return fade(out, 0.05, 1.3)


# ------------------------------------------------------------------ sfx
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


def grind(sec=0.5):
    x = tt(sec)
    s = band_noise(sec, 60, 500, 12) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * x) ** 2)
    return fade(s * np.linspace(0.4, 1, len(x)), 0.03, 0.08)


def scrape(sec=0.4, seed=21):
    x = tt(sec)
    s = band_noise(sec, 1800, 7000, seed) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 37 * x)))
    return fade(s, 0.01, 0.15) * np.exp(-x * 2)


def crack():
    x = tt(0.35)
    s = band_noise(0.35, 1200, 9000, 31) * np.exp(-x * 30)
    s += np.sin(2 * np.pi * 140 * x) * np.exp(-x * 25) * 0.6
    return s


def tinkle(seed=40):
    r = np.random.default_rng(seed)
    out = np.zeros(int(0.7 * SR))
    for i in range(6):
        f = r.uniform(2500, 5200)
        x = tt(0.08)
        add(out, np.sin(2 * np.pi * f * x) * np.exp(-x * 60), 0.08 + i * 0.09 + r.uniform(0, 0.04), r.uniform(0.3, 0.7))
    return out


def coin(f):
    x = tt(0.12)
    return (np.sin(2 * np.pi * f * x) + 0.5 * np.sin(2 * np.pi * f * 1.5 * x)) * np.exp(-x * 35)


def cha_ching():
    out = chime(((0.0, 1568), (0.09, 2093)), 0.7, 5)
    add(out, band_noise(0.25, 3000, 9000, 50) * np.exp(-tt(0.25) * 14), 0.0, 0.25)
    return out


def honk(f=370):
    x = tt(0.22)
    s = np.sign(np.sin(2 * np.pi * f * x)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * x)) * 0.5
    sm = np.convolve(s, np.ones(24) / 24, mode="same")
    return fade(sm, 0.01, 0.04)


def wind(sec):
    x = tt(sec)
    s = band_noise(sec, 250, 2200, 60) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.3 * x))
    return fade(s, 0.15, 0.2)


def hiss(sec, seed=70):
    return fade(band_noise(sec, 3500, 11000, seed) * np.linspace(0.3, 1, int(sec * SR)), 0.2, 0.2)


def pff():
    x = tt(0.6)
    return band_noise(0.6, 1500, 9000, 72) * np.minimum(1, x / 0.02) * np.exp(-x * 5)


def bell():
    x = tt(0.5)
    s = sum(a * np.sin(2 * np.pi * f * x) for f, a in ((2350, 1.0), (3290, 0.5), (5470, 0.25)))
    return s * np.exp(-x * 9) * (0.7 + 0.3 * np.sin(2 * np.pi * 28 * x))


def rain(sec):
    x = band_noise(sec, 900, 9000, 80) * 0.6 + band_noise(sec, 150, 900, 81) * 0.4
    r = np.random.default_rng(82)
    drops = np.zeros(len(x))
    for t in r.uniform(0, sec, int(sec * 25)):
        add(drops, np.sin(2 * np.pi * r.uniform(1800, 4000) * tt(0.02)) * np.exp(-tt(0.02) * 200), t, 0.3)
    return fade(x + drops, 0.3, 0.3)


def warm():
    x = tt(0.7)
    return np.sin(2 * np.pi * (90 + 60 * x) * x) * np.sin(np.pi * x / 0.7) ** 2


def ice():
    return chime(((0.0, 2637), (0.08, 2093), (0.16, 1760), (0.24, 1319)), 0.5, 8)


def clack():
    x = tt(0.18)
    return band_noise(0.18, 1500, 6000, 90) * np.exp(-x * 70) + np.sin(2 * np.pi * 420 * x) * np.exp(-x * 45) * 0.6


def slide(sec):
    x = tt(sec)
    return band_noise(sec, 400, 4000, 91) * np.exp(-x * 1.6) * np.minimum(1, x / 0.05)


def step(seed):
    x = tt(0.09)
    return band_noise(0.09, 150, 1200, seed) * np.exp(-x * 60)


def rustle(sec=0.5, seed=100):
    x = band_noise(sec, 2000, 8000, seed)
    env = np.abs(np.sin(2 * np.pi * 9 * tt(sec))) ** 3
    return fade(x * env, 0.02, 0.1)


def bark(seed=0):
    x = tt(0.16)
    f0 = 520 * np.exp(-x * 2.5)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    s = sum(np.sin(k * ph) / k for k in range(1, 8))
    s = s / 2 + 0.5 * band_noise(0.16, 500, 2500, 110 + seed)
    return s * np.minimum(1, x / 0.008) * np.exp(-x * 16)


def womp():
    out = np.zeros(int(1.4 * SR))
    for i, m in enumerate((58, 57, 56)):
        x = tt(0.42 if i < 2 else 0.8)
        f = midi(m) * (1 + 0.012 * np.sin(2 * np.pi * 5 * x) * (i == 2))
        s = sum(np.sin(2 * np.pi * f * k * x) / k for k in range(1, 6))
        add(out, s * np.minimum(1, x / 0.02) * np.exp(-x * (3 if i == 2 else 5)), i * 0.36)
    return out


def bird(seed):
    r = np.random.default_rng(seed)
    out = np.zeros(int(0.5 * SR))
    for i in range(r.integers(2, 4)):
        x = tt(0.08)
        f = r.uniform(2800, 4200)
        add(out, np.sin(2 * np.pi * (f + 1800 * x / 0.08) * x) * np.sin(np.pi * x / 0.08), i * 0.11)
    return out


def sfx_track():
    s = np.zeros(N + 2 * SR)
    amb = np.zeros(N + 2 * SR)
    for sc in T["scenes"][1:]:
        add(s, whoosh(), sc["start"] - 0.15, 0.08)

    # hook
    add(s, chime(((0.0, 1047), (0.08, 1319), (0.16, 1568), (0.24, 2093)), 0.5), E["bought"] + 0.1, 0.13)
    add(s, thud(55, 0.4), E["problem"] + 0.05, 0.25)
    add(s, womp(), E["six"] + 0.35, 0.12)

    # bump: nose taps the bump, bump grinds up into a wall
    add(s, tap(), E["bumpStop"], 0.35)
    add(s, grind(0.4), E["wall"] - 0.05, 0.35)
    add(s, thud(60), E["wall"] + 0.32, 0.4)

    # potholes + kerb
    add(s, thud(80, 0.2), E["pot1"] - 0.03, 0.3)
    add(s, scrape(0.45, 21), E["pot1"], 0.22)
    add(s, thud(80, 0.2), E["pot2"] - 0.03, 0.3)
    add(s, scrape(0.5, 22), E["pot2"], 0.24)
    add(s, crack(), E["kerb"], 0.45)
    add(s, tinkle(), E["kerb"] + 0.05, 0.18)

    # cost: coins stack up, then a cha-ching
    if "coinA0" in E:
        for (a, b, n, f0) in ((E["coinA0"], E["coinA1"], 18, 2400), (E["coinB0"], E["coinB1"], 46, 2600)):
            for i in range(n):
                add(s, coin(f0 + 900 * i / n + 120 * ((i * 7) % 3)), a + (b - a) * i / n, 0.05)
        add(s, cha_ching(), E["coinB1"] + 0.02, 0.2)

    # traffic
    tr = SC["traffic"]
    add(s, honk(370), tr["start"] + 0.35, 0.07)
    add(s, honk(330), tr["start"] + 0.7, 0.06)
    add(amb, wind(E["jam"] - E["air"]), E["air"], 0.13)
    add(amb, hiss(tr["end"] - E["jam"] + SC["cyclist"]["end"] - SC["cyclist"]["start"] - 0.2), E["jam"], 0.05)
    add(s, pff(), E["overheat"] + 0.1, 0.22)
    add(s, honk(350), E["jam"] + 0.2, 0.04)

    # cyclist
    add(s, bell(), E["bell"], 0.16)
    add(s, bell(), E["bell"] + 0.22, 0.14)

    # rain
    ra = SC["rain"]
    add(amb, rain(ra["end"] - ra["start"] + 0.2), ra["start"] - 0.1, 0.09)
    if E["cold"] - E["hot"] > 0.3:
        add(s, warm(), E["hot"] + 0.15, 0.2)
    add(s, ice(), E["cold"] + 0.1, 0.1)
    add(s, clack(), E["puck"] + 0.05, 0.4)
    add(s, slide(ra["end"] - E["puck"]), E["puck"] + 0.08, 0.12)

    # mate: a pop on the single seat, then sad footsteps
    add(s, chime(((0.0, 880),), 0.3), E["seat"] + 0.15, 0.1)
    t, i = E["walk"] + 0.25, 0
    while t < SC["mate"]["end"] - 0.1:
        add(s, step(120 + i), t, 0.18)
        t += 0.42; i += 1

    # shop
    sh = SC["shop"]
    add(s, rustle(0.5), sh["start"] + 0.25, 0.1)
    add(s, chime(((0.0, 1319), (0.18, 1047)), 0.6), E["drive"] + 0.55, 0.11)

    # neighbour: two soft bumps, dog barks
    add(s, thud(90, 0.25), E["nbFront"], 0.22)
    add(s, thud(90, 0.25), E["nbRear"], 0.2)
    add(s, bark(0), E["nbFront"] - 0.7, 0.16)
    add(s, bark(1), E["nbFront"] - 0.5, 0.14)
    add(s, bark(2), E["nbRear"] + 0.5, 0.14)

    # outro
    add(s, chime(((0.0, 784), (0.15, 1175)), 0.8, 4), SC["outro"]["start"] + 0.1, 0.08)

    # soft town ambience outside the rain
    for sid in ("hook", "bump", "pothole", "mate", "shop", "neighbour", "outro"):
        sc = SC[sid]
        d = sc["end"] - sc["start"]
        add(amb, fade(band_noise(d, 120, 600, 140 + len(sid)), 0.2, 0.2), sc["start"], 0.02)
        for i, at in enumerate(np.arange(0.6, d, 1.7)):
            add(amb, bird(160 + i + len(sid)), sc["start"] + at, 0.02)
    return s[:N], amb[:N]


def main():
    voice = read_wav(os.path.join(BUILD, "voice.wav"))
    voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
    m = music()
    sfx, amb = sfx_track()
    env = smooth_env(np.abs(voice), int(0.05 * SR))
    duck = smooth_env(1 - 0.6 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    mix = voice + m * 0.24 * duck + sfx + amb
    mix /= max(1.0, np.max(np.abs(mix)) / 0.95)
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
