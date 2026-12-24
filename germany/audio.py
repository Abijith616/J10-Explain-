"""Germany episode: oompah-flavoured music bed + sound effects under the recorded voice.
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



def tuba(m, sec):
    x = tt(sec)
    f = midi(m)
    s = np.sin(2 * np.pi * f * x) + 0.45 * np.sin(4 * np.pi * f * x) + 0.2 * np.sin(6 * np.pi * f * x)
    return s * np.minimum(1, x / 0.015) * np.exp(-x * 5)


def squeeze(ms, sec=0.13):                      # accordion-like off-beat chord
    x = tt(sec)
    s = sum(sum(np.sin(2 * np.pi * midi(m) * d * k * x) / k for k in (1, 2, 3, 4)) for m in ms for d in (1, 1.006))
    return fade(s, 0.008, 0.06) / 6


def music():
    beat = 60 / 116
    out = np.zeros(N + 3 * SR)
    prog = [(48, (60, 64, 67)), (55, (59, 62, 67)), (55, (59, 65, 67)), (48, (60, 64, 67)),
            (53, (60, 65, 69)), (48, (60, 64, 67)), (55, (59, 62, 67)), (48, (60, 64, 67))]
    tune = [76, None, 79, 76, 74, None, 71, None, 74, None, 77, 74, 72, None, None, None,
            81, None, 77, 81, 79, None, 76, None, 74, 76, 74, 71, 72, None, None, None]
    tick = band_noise(0.04, 6000, 13000, 4) * np.exp(-tt(0.04) * 90)
    for b in range(int(DUR / beat) + 1):
        root, ch = prog[(b // 2) % 8]
        add(out, tuba(root - 12 if b % 2 == 0 else root - 5 - 12, beat * 0.8), b * beat, 0.55)
        add(out, squeeze(ch), (b + 0.5) * beat, 0.5)
        add(out, tick, (b + 0.5) * beat, 0.12)
        n = tune[b % 32]
        if n and b >= 8:
            x = tt(0.45)
            add(out, (np.sin(2 * np.pi * midi(n) * x) + 0.25 * np.sin(6 * np.pi * midi(n) * x) * np.exp(-x * 20)) * np.exp(-x * 7) * np.minimum(1, x / 0.004), b * beat, 0.2)
    out = out[:N]
    return fade(out / (np.max(np.abs(out)) + 1e-9), 0.05, 0.9)


def pop(f=700):
    x = tt(0.09)
    return np.sin(2 * np.pi * (f * x + 2600 * x * x)) * np.exp(-x * 38)


def putt(sec, rate=7.5):                        # tractor
    out = np.zeros(int((sec + 0.3) * SR))
    x = tt(0.12)
    p = (np.sin(2 * np.pi * 62 * x) + 0.6 * np.sin(2 * np.pi * 118 * x)) * np.exp(-x * 34) + 0.35 * band_noise(0.12, 150, 1300, 77) * np.exp(-x * 45)
    for i in range(int(sec * rate)):
        add(out, p, i / rate + 0.008 * np.sin(i * 1.7), 1 if i % 2 else 0.75)
    return fade(out, 0.12, 0.3)


def squeal(sec):
    x = tt(sec)
    f = 1450 - 380 * x / sec
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.01 * np.sin(2 * np.pi * 31 * x))) / SR
    return fade(0.5 * np.sin(ph) + 0.25 * np.sin(1.51 * ph) + 0.5 * band_noise(sec, 900, 4500, 22), 0.03, 0.12) * np.linspace(1, 0.55, len(x))


def passby(sec=1.2, seed=5):                     # tyres and wind, no revving
    x = band_noise(sec, 120, 1500, seed)
    return x * np.exp(-((np.linspace(0, 1, len(x)) - 0.5) / 0.2) ** 2)


def sfx_track():
    s, amb = np.zeros(N + 2 * SR), np.zeros(N + 2 * SR)
    ends = {q["id"]: q["end"] for q in T["scenes"]}
    for q in T["scenes"][1:]:
        add(s, whoosh(), q["start"] - 0.16, 0.07)
    w = SC["wake"]
    for i in range(8):
        add(s, pop(620 + 40 * i), w + 1.5 + 0.1 * i, 0.2 - 0.012 * i)
    for i in range(30):
        add(s, pop(600 + 25 * (i % 12)), SC["map"] + 0.3 + i * 0.045, 0.12)
    g = SC["go"]
    add(s, passby(2.6, 8), g + 0.2, 0.22)
    add(s, chime(((0.0, 1319), (0.08, 1760)), 0.4), g + 0.1, 0.07)
    r = SC["tractor"]
    add(s, squeal(0.95), r + 0.08, 0.13)
    add(s, thud(75, 0.25), r + 1.05, 0.25)
    add(amb, putt(ends["tractor"] - r), r, 0.24)
    add(s, honk(370), r + 2.6, 0.045); add(s, honk(330), r + 3.1, 0.04)
    x = tt(0.75)                                   # truck horn: the overtake that nearly happened
    horn = sum(np.sin(2 * np.pi * f * k * x) / k for f in (185, 233) for k in range(1, 6))
    add(s, fade(horn, 0.03, 0.2), r + 1.7, 0.05)
    add(s, passby(0.8, 61), r + 2.05, 0.2)
    add(s, squeal(0.3), r + 1.86, 0.07)
    for i in range(5):
        add(s, passby(0.6, 70 + i), r + 0.2 + i * 0.75, 0.08)
    c = SC["town"]
    for i in range(6):
        add(s, squeal(0.4), c + 0.4 + i * 0.45, 0.035)
    add(amb, putt(ends["town"] - c, 6), c, 0.09)
    for i, (at, f) in enumerate(((0.9, 370), (1.7, 310), (2.1, 415), (2.8, 350), (3.1, 294))):
        add(s, honk(f), c + at, 0.045)
    a = SC["average"]
    add(amb, putt(ends["average"] - a, 9), a, 0.17)
    for k in range(3):
        at = a + 0.25 + k * 1.6
        add(s, bell()[: int(0.2 * SR)], at - 0.05, 0.05)
        add(s, passby(0.7, 30 + k), at, 0.2)
        add(s, squeal(0.28), at + 0.36, 0.09)
    h = SC["hand"]
    add(s, whoosh(1.2, 120, 1400, 9), h + 0.1, 0.22)
    add(s, thud(58, 0.45), h + 1.35, 0.5)
    add(s, whoosh(0.7, 200, 2200, 11), h + 1.6, 0.14)
    b = SC["brake"]
    add(s, passby(1.3, 13), b + 0.1, 0.22)
    add(s, squeal(1.05), b + 1.0, 0.08); add(s, squeal(2.05), b + 1.0, 0.11)
    for i, at in enumerate((0.0, 0.28, 0.63, 1.08)):   # one thud per 9 m tile
        add(s, thud(66 + 7 * i, 0.3), b + 1.0 + at, 0.3)
    e = SC["react"]
    for k in range(6):
        add(s, chime(((0.0, 988),), 0.12, 24), e + 0.45 + k * 0.28, 0.09)
    add(s, squeal(0.65), e + 1.4, 0.1)
    n = SC["energy"]
    add(s, pop(420), n + 0.35, 0.3)
    for i in range(4):
        add(s, pop(470 + 60 * i), n + 1.35 + 0.11 * i, 0.26)
    for i in range(9):
        add(s, pop(560 + 70 * i), n + 2.15 + 0.085 * i, 0.26)
    add(s, thud(52, 0.5), n + 3.0, 0.4)
    q = SC["air"]
    L = ends["air"] - q
    add(amb, wind(L) * np.linspace(0.3, 1, int(L * SR)), q, 0.2)
    for i in range(7):
        add(s, pop(900 - 80 * i), q + 0.9 + i * 0.42, 0.08)
    u = SC["autobahn"]
    for i in range(6):
        add(s, passby(1.3, 40 + i), u + i * 0.8, 0.12)
    add(s, thud(60, 0.4), u + 3.32, 0.4); add(s, chime(((0.0, 784), (0.1, 1047)), 0.5), u + 3.35, 0.08)
    p = SC["physics"]
    add(s, whoosh(0.4, 150, 1500, 15), p, 0.16)
    add(s, chime(((0.0, 660), (0.1, 880), (0.2, 1175)), 0.3, 9), p + 0.6, 0.07)
    x = tt(0.9)
    add(s, fade(np.sin(2 * np.pi * (1500 * x - 560 * x * x)), 0.05, 0.05), p + 1.92, 0.045)   # falling whistle
    add(s, thud(46, 0.6), p + 2.85, 0.7)
    for i in range(1, 6):
        add(s, thud(80 + 6 * i, 0.2), p + 2.85 + 0.1 * i, 0.2 - 0.02 * i)
    z = SC["ending"]
    add(amb, putt(DUR - z), z, 0.26)
    add(s, honk(370), z + 2.95, 0.05); add(s, honk(311), z + 3.2, 0.045)
    for sid in ("wake", "map", "tractor", "physics", "ending"):
        for i, at in enumerate(np.arange(0.4, ends[sid] - SC[sid] - 0.4, 1.3)):
            add(amb, bird(160 + i + len(sid)), SC[sid] + at, 0.02)
    return s[:N], amb[:N]


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    env = smooth_env(np.abs(v), int(0.05 * SR))
    duck = smooth_env(1 - 0.6 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    sfx, amb = sfx_track()
    mix = v + music() * 0.2 * duck + sfx * (0.55 + 0.45 * duck) + amb * (0.5 + 0.5 * duck)
    mix = np.tanh(mix * 1.5) * 0.92                 # gentle limiting so the master can sit near -14 LUFS
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
