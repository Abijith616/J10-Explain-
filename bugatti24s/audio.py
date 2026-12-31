"""Bugatti 24h short: quiet lazy-swing music bed + sound effects under the recorded voice.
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
W = T["words"]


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


def ep(m, sec=1.4, amp=1.0):                                         # soft electric piano
    x = tt(sec)
    f = midi(m)
    mod = np.sin(2 * np.pi * f * 2 * x) * np.exp(-x * 5) * 0.9
    return amp * np.sin(2 * np.pi * f * x + mod) * np.exp(-x * 2.6) * np.minimum(1, x / 0.006) * (1 + 0.12 * np.sin(2 * np.pi * 4.6 * x))


def upright(m, sec=0.55):
    x = tt(sec)
    f = midi(m)
    return fade((np.sin(2 * np.pi * f * x) + 0.4 * np.sin(4 * np.pi * f * x) * np.exp(-x * 9)) * np.exp(-x * 4.5), 0.006, 0.15)


def brush(seed, sec=0.09):
    return band_noise(sec, 3500, 9000, seed) * np.exp(-tt(sec) * 42)


def music():
    """A lazy walking bass, electric piano and brushes: lounge music for a man with no plan. It drops out for the empty tank, and for the plane."""
    beat = 60 / 104
    out = np.zeros(N + 4 * SR)
    prog = [(38, (53, 57, 60, 64)), (43, (53, 57, 59, 64)), (36, (52, 55, 59, 62)), (45, (52, 55, 60, 61))]
    walk = [(0, 3, 7, 9), (0, 4, 7, 10), (0, 4, 7, 9), (0, 4, 7, 2)]
    quiet = [(W["out"] - 0.1, W["pretend"] + 0.45), (W["realize"] - 0.3, W["serve"] - 0.4)]
    n = 0
    while n * beat < DUR - 0.9:
        t = n * beat
        root, ch = prog[(n // 4) % 4]
        if not any(a <= t < b for a, b in quiet):
            add(out, upright(root + walk[(n // 4) % 4][n % 4]), t, 0.5)
            if n % 4 in (0, 2):
                off = 0 if n % 4 == 0 else beat * 0.66
                for k, q in enumerate(ch):
                    add(out, ep(q, 1.5 if n % 4 == 0 else 0.7), t + off + 0.008 * k, 0.15)
            add(out, brush(500 + n), t, 0.10 if n % 2 else 0.05)
            add(out, brush(700 + n), t + beat * 0.66, 0.05)
        n += 1
    for k, q in enumerate((36, 52, 55, 59, 64)):
        add(out, ep(q, 0.75), DUR - 0.8 + k * 0.02, 0.28)
    return fade(out[:N] / (np.max(np.abs(out)) + 1e-9), 0.2, 0.25)


def ring(sec=0.36):
    x = tt(sec)
    return fade((np.sin(2 * np.pi * 1320 * x) + np.sin(2 * np.pi * 1056 * x)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 22 * x))), 0.01, 0.05) * 0.5


def sizzle(sec, seed):
    return fade(band_noise(sec, 2500, 9500, seed), 0.1, 0.3)


def jet(sec, peak, seed):
    x = tt(sec)
    e = np.exp(-((x - peak) / (sec * 0.28)) ** 2)
    return fade((band_noise(sec, 80, 900, seed) + 0.35 * band_noise(sec, 900, 4500, seed + 1)) * e, 0.15, 0.2)


def sfx_track():
    s, amb = np.zeros(N + 2 * SR), np.zeros(N + 2 * SR)
    E = {q["id"]: q["end"] for q in T["scenes"]}
    run = lambda i, f=95, g=0.05, seed=4: (add(amb, engine(E[i] - SC[i] + 0.1, f, f * 1.03, 0.4, seed), SC[i], g), add(amb, wind(E[i] - SC[i] + 0.1), SC[i], 0.05))
    birds = lambda i, g=0.02: [add(amb, bird(160 + k + len(i)), SC[i] + at, g) for k, at in enumerate(np.arange(0.3, E[i] - SC[i] - 0.4, 1.3))]
    run("sunrise", 102, 0.065, 11); run("day", 106, 0.05, 12); add(s, whoosh(0.8, 200, 3500, 13), 0.05, 0.12)
    y = tt(2.0); add(s, fade(np.sin(2 * np.pi * (240 * y + 70 * y * y)), 0.3, 0.3), SC["day"] + 0.1, 0.018)
    e = SC["empty"]                                                  # coughs, rolls, stops. wind
    add(amb, engine(1.75, 70, 22, 0.5, 14) * np.linspace(1, 0, int(1.75 * SR)), e, 0.08)
    for k, d in enumerate((0.25, 0.62, 1.1)):
        add(s, thud(125 - 15 * k, 0.2, 60 + k), e + d, 0.28)
    add(s, squeal(0.3), e + 1.5, 0.015); add(amb, wind(2.2), e + 1.0, 0.09)
    for k in range(5):
        add(s, brush(90 + k), e + 1.6 + k * 0.28, 0.05)
    a = W["pretend"] - 0.18                                          # tap, tap, full
    for k in (0, 0.3):
        add(s, tap(), a + k, 0.5); add(s, thud(210, 0.08, 15), a + k, 0.16)
    y = tt(0.4); add(s, fade(np.sin(2 * np.pi * (300 * y + 900 * y * y)), 0.02, 0.1), a + 0.34, 0.05); add(s, chime(((0.0, 1047), (0.07, 1568)), 0.6, 6), a + 0.72, 0.08)
    add(s, engine(0.8, 45, 120, 0.4, 16), a + 0.85, 0.12)
    run("one", 100, 0.06, 44); f = W["flash"] + 0.1
    add(amb, engine(1.1, 100, 104, 0.4, 17) * np.linspace(0, 1, int(1.1 * SR)) ** 2, f - 1.1, 0.07)
    add(s, whoosh(1.1, 250, 5000, 18), f - 0.45, 0.32); y = tt(1.0); add(s, engine(1.0, 150, 80, 0.4, 19) * np.exp(-y * 3.2), f, 0.13)
    for k in (-1, 0, 1):
        add(s, clank(1500, 0.08, 95 + k), f + k * 0.13, 0.09); add(s, band_noise(0.12, 3000, 9000, 120 + k) * np.exp(-tt(0.12) * 30), f + k * 0.13, 0.14)
    for q in (W["three"], W["three"] + 0.45, W["nothing"] + 0.3):    # three photos
        y = tt(0.22); add(s, fade(band_noise(0.22, 700, 2600, int(q * 10)) * (0.5 + 0.5 * np.sin(2 * np.pi * 45 * y)), 0.02, 0.05), q, 0.11); add(s, tap(), q + 0.24, 0.16)
    birds("photos", 0.02)
    b = W["crossed"] - 0.3
    y = tt(b + 1.0 - SC["border"]); add(s, fade(np.sin(2 * np.pi * np.cumsum(780 + 190 * np.sign(np.sin(2 * np.pi * 2.6 * y))) / SR), 0.3, 0.25), SC["border"], 0.028)
    add(s, whoosh(1.0, 250, 5000, 21), b - 0.45, 0.3); y = tt(1.0); add(s, engine(1.0, 150, 78, 0.4, 22) * np.exp(-y * 3), b, 0.12)
    add(s, clank(1500, 0.08, 99), b + 0.09, 0.09); add(s, squeal(0.85), b + 0.12, 0.06)
    run("ring", 94, 0.035, 23)                                       # brr-brr
    for q in (0.02, 0.42):
        add(s, ring(), SC["ring"] + q, 0.045)
    add(s, tap(), SC["ring"] + 0.82, 0.12)
    y = tt(1.8); add(amb, fade(band_noise(1.8, 200, 700, 24) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * y)), 0.1, 0.1), SC["mum"], 0.02)
    run("answer", 96, 0.04, 25)
    for q in (W["crossed2"] - 0.12, W["crossed2"] + 0.83):
        add(s, whoosh(0.5, 300, 6000, int(q * 7)), q - 0.25, 0.3); add(s, thud(80, 0.2, 26), q, 0.2)
    run("last", 98, 0.055, 27)
    g = SC["globe"]; y = tt(3.6); add(s, fade(np.sin(2 * np.pi * (260 * y + 45 * y * y)) + 0.5 * np.sin(2 * np.pi * (390 * y + 67 * y * y)), 0.3, 0.3), g + 0.1, 0.025); add(s, whoosh(0.9, 150, 1500, 28), g - 0.25, 0.14)
    add(s, chime(((0.0, 1047), (0.08, 1319), (0.16, 1568)), 0.8, 5), W["earth"] - 0.05, 0.06)
    l = SC["legend"]; birds("legend", 0.02); add(s, chime(((0.0, 784), (0.07, 988), (0.14, 1175), (0.21, 1568)), 1.0, 4), l + 0.4, 0.09); add(s, whoosh(0.3, 400, 3000, 29), l + 0.22, 0.12)
    p = SC["plane"]; add(s, jet(3.2, 2.1, 30), p, 0.42); add(amb, jet(2.8, 1.0, 32), SC["above"], 0.22)
    y = tt(0.5); add(s, fade(np.sin(2 * np.pi * (330 * y - 170 * y * y)), 0.05, 0.15), p + 1.3, 0.04)
    c = SC["lunch"]; add(amb, fade(band_noise(DUR - c, 90, 600, 34), 0.05, 0.1), c, 0.03)
    add(s, chime(((0.0, 1175), (0.28, 880)), 0.8, 4), c + 0.02, 0.07); add(s, clank(2400, 0.18, 35), c + 0.42, 0.035)
    for k in range(3):
        add(s, tap(), c + 0.95 + k * 0.2, 0.05)
    return s[:N], amb[:N]


def hash_(n):
    v = np.sin(n * 127.1 + 311.7) * 43758.5453
    return v - np.floor(v)


MUSIC = float(os.environ.get("MUSIC", 0.05))                     # background music level; keep it quiet


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    env = smooth_env(np.abs(v), int(0.05 * SR))
    duck = smooth_env(1 - 0.62 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    sfx, amb = sfx_track()
    m = music() * MUSIC * duck
    talk = env > 0.04
    db = lambda x: 20 * np.log10(np.sqrt(np.mean(x[talk] ** 2)) + 1e-9)
    print(f"under speech: voice {db(v):.1f} dB, music {db(m) - db(v):.1f}, effects {db(sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)) - db(v):.1f}")
    mix = v + m + sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)
    mix = np.tanh(mix * 1.5) * 0.92                                  # gentle limiting so the master can sit near -14 LUFS
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
