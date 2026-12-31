"""Bugatti 24h episode: quiet clockwork music bed + sound effects under the recorded voice.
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


def marimba(m, sec=0.7):
    x = tt(sec)
    f = midi(m)
    return (np.sin(2 * np.pi * f * x) * np.exp(-x * 6) + 0.28 * np.sin(2 * np.pi * 4 * f * x) * np.exp(-x * 22) + 0.08 * np.sin(2 * np.pi * 9.8 * f * x) * np.exp(-x * 45)) * np.minimum(1, x / 0.003)


def pad(ch, sec):
    x = tt(sec)
    s = sum(np.sin(2 * np.pi * midi(m) * d * x + m) for m in ch for d in (0.997, 1.003))
    return fade(s / len(ch), 0.6, 0.8)


def bass(m, sec=0.5):
    x = tt(sec)
    return fade(np.sin(2 * np.pi * midi(m) * x) + 0.25 * np.sin(4 * np.pi * midi(m) * x), 0.01, 0.2) * np.exp(-x * 3)


def tick(hi=True):
    x = tt(0.05)
    f = 2400 if hi else 1750
    return (np.sin(2 * np.pi * f * x) + 0.5 * band_noise(0.05, 2000, 8000, 5 + hi)) * np.exp(-x * 110)


def music():
    """Clockwork: a soft tick-tock, marimba and warm pads. It stops when the tank runs dry and when the eyes close, and ends on one bright chord."""
    beat = 60 / 112
    out = np.zeros(N + 4 * SR)
    prog = [(45, (64, 69, 72, 76)), (41, (65, 69, 72, 77)), (48, (64, 67, 72, 76)), (43, (62, 67, 71, 74))]
    pat = (0, 2, 3, None, 1, 3, 2, None, 0, 1, 3, 2, None, 3, 1, None)
    quiet = [(W["empty"], SC["tanker"] - 0.1), (SC["blink"] + 0.3, SC["back"] - 0.1), (W["biggest"] + 0.75, SC["youare"] + 0.55)]
    step, n = beat / 2, 0
    while n * step < DUR - 1.4:
        t = n * step
        root, ch = prog[(n // 16) % 4]
        rest = any(a <= t < b for a, b in quiet)
        if not rest:
            if n % 16 == 0:
                add(out, pad(ch[:3], 8 * beat + 0.6), t, 0.10)
            k = pat[n % 16]
            if k is not None:
                add(out, marimba(ch[k]), t, 0.32 if n % 4 == 0 else 0.22)
            if n % 8 in (0, 5):
                add(out, bass(root), t, 0.4)
        if n % 2 == 0:
            add(out, tick(n % 4 == 0), t, 0.05)
        n += 1
    for k, m in enumerate((48, 60, 64, 67, 72, 76)):
        add(out, marimba(m, 1.8), DUR - 1.45 + k * 0.045, 0.32)
    out = out[:N]
    for a, b in quiet:                                               # let held pads die away instead of ringing through the silence
        i, j = int(a * SR), int(b * SR)
        r = int(0.35 * SR)
        g = np.ones(N); g[i:j] = 0.25; g[max(0, i - r):i] = np.linspace(1, 0.25, i - max(0, i - r)); out *= g
    return fade(out / (np.max(np.abs(out)) + 1e-9), 0.3, 0.8)


def moo():
    x = tt(1.0)
    f = 150 + 45 * np.sin(np.pi * np.clip(x / 0.9, 0, 1)) - 25 * x
    ph = 2 * np.pi * np.cumsum(f) / SR
    return fade(sum(np.sin(ph * k) * a for k, a in ((1, .6), (2, 1), (3, .7), (4, .45), (5, .3))), 0.12, 0.3) / 2


def sizzle(sec, seed):
    return fade(band_noise(sec, 2500, 9500, seed), 0.1, 0.3)


def sfx_track():
    s, amb = np.zeros(N + 2 * SR), np.zeros(N + 2 * SR)
    E = {q["id"]: q["end"] for q in T["scenes"]}
    run = lambda i, f=95, g=0.05, seed=4: (add(amb, engine(E[i] - SC[i] + 0.1, f, f * 1.03, 0.4, seed), SC[i], g), add(amb, wind(E[i] - SC[i] + 0.1), SC[i], 0.05))
    birds = lambda i, g=0.02: [add(amb, bird(160 + k + len(i)), SC[i] + at, g) for k, at in enumerate(np.arange(0.3, E[i] - SC[i] - 0.4, 1.3))]
    # the clock, the start
    birds("stand")
    for k in range(3):
        add(s, clank(210, 0.7, 90 + k), 0.2 + k * 1.0, 0.035)
    g = SC["launch"]; go = g + 1.25
    add(s, engine(0.75, 48, 105, 0.4, 14), g + 0.05, 0.10); add(s, engine(0.5, 60, 120, 0.4, 15), g + 0.72, 0.10)
    add(s, squeal(0.8), go - 0.05, 0.06); add(s, engine(1.8, 70, 190, 0.4, 16) * np.linspace(1, 0.12, int(1.8 * SR)), go, 0.19); add(s, whoosh(0.9, 200, 4000, 17), go + 0.35, 0.18)
    run("cruise", 100, 0.06, 18)
    # a day in three seconds
    c0, c1 = W["insane"] - 0.15, W["km"]
    for k in range(46):
        u = k / 45
        add(s, tick(k % 2 == 0), c0 + (c1 - c0) * (0.5 - np.arcsin(1 - 2 * u) / np.pi if 0 < u < 1 else u), 0.10)
    y = tt(c1 - c0); add(s, fade(np.sin(2 * np.pi * (220 * y + 90 * y * y)), 0.2, 0.1), c0, 0.022)
    add(s, chime(((0.0, 1047), (0.08, 1319), (0.16, 1568)), 0.8, 5), c1 + 0.02, 0.09)
    q = SC["globe"]
    y = tt(1.8); add(s, fade(np.sin(2 * np.pi * (330 * y + 120 * y * y)) + 0.5 * np.sin(2 * np.pi * (495 * y + 180 * y * y)), 0.2, 0.3), q + 0.15, 0.035); add(s, whoosh(0.8, 150, 1500, 19), q - 0.25, 0.16)
    # cough, cough
    p = SC["problem"]; a = W["problem"]
    add(amb, engine(a - p + 0.8, 100, 60, 0.5, 20), p, 0.07)
    for k, d in enumerate((-0.3, 0.1, 0.45)):
        add(s, thud(130 - 15 * k, 0.2, 60 + k), a + d, 0.36); add(s, band_noise(0.2, 300, 3500, 77 + k) * np.exp(-tt(0.2) * 24), a + d, 0.16)
    # the bath empties
    f = SC["fuel"]
    for k in range(24):
        u = k / 24; add(s, pop(300 + 260 * hash_(k) + 200 * u), f + 0.15 + 2.0 * u, 0.09)
    y = tt(2.1); add(s, fade(band_noise(2.1, 200, 1100, 21) * (0.6 + 0.4 * np.sin(2 * np.pi * (4 + 3 * y) * y)), 0.1, 0.1), f + 0.1, 0.06)
    y = tt(0.45); add(s, fade(np.sin(2 * np.pi * (260 * y + 420 * y * y)) * (0.6 + 0.4 * np.sin(2 * np.pi * 19 * y)), 0.03, 0.1), f + 2.15, 0.07)
    add(amb, engine(2.4, 58, 26, 0.5, 22) * np.linspace(1, 0, int(2.4 * SR)), f, 0.06)
    birds("stranded", 0.03); add(s, clank(210, 0.9, 93), SC["stranded"] + 1.1, 0.07); add(s, sizzle(1.6, 23), SC["stranded"], 0.015)
    # wishful thinking
    k0 = SC["tanker"]; run("tanker", 98, 0.045, 24)
    add(s, chime(((0.0, 784), (0.07, 988), (0.14, 1175), (0.21, 1568)), 0.9, 4), k0 + 0.42, 0.10); add(s, tap(), k0 + 0.86, 0.25)
    for k in range(8):
        add(s, pop(420 + 30 * (k % 3)), k0 + 0.95 + k * 0.2, 0.07)
    # heat, part by part
    run("xray", 104, 0.045, 25); run("heat", 118, 0.06, 26)
    for w, fr in (("tires", 330), ("engine", 392), ("brakes", 494)):
        add(s, sizzle(0.8, int(fr)), W[w], 0.06); add(s, chime(((0.0, fr),), 0.7, 5), W[w], 0.08)
    add(s, sizzle(E["heat"] - SC["heat"], 27), SC["heat"], 0.05)
    # the wall
    w = SC["wall"]; h = W["indestructible"] + 0.25
    add(amb, engine(h - w + 1.4, 88, 104, 0.4, 28), w, 0.06)
    add(s, thud(48, 0.6, 29), h, 0.75); add(s, band_noise(0.7, 150, 5000, 30) * np.exp(-tt(0.7) * 7), h, 0.34)
    for k in range(22):
        add(s, thud(170 + 120 * hash_(k), 0.12, 200 + k), h + 0.25 + 1.2 * hash_(k + 50), 0.10); add(s, clank(900 + 700 * hash_(k + 9), 0.12, 230 + k), h + 0.25 + 1.2 * hash_(k + 50), 0.02)
    # the end of the road
    r = SC["runout"]; y = E["runout"] - r
    add(amb, engine(y, 70, 100, 0.4, 31) * np.linspace(0.3, 1, int(y * SR)), r, 0.05); birds("runout")
    c = SC["cow"]; add(s, squeal(1.1), c + 0.02, 0.085); add(s, thud(70, 0.3, 32), c + 1.15, 0.25); add(s, moo(), c + 1.72, 0.13); birds("cow")
    # the track in the clouds
    k0 = SC["sky"]; add(s, chime(((0.0, 659), (0.12, 880), (0.24, 1109)), 1.2, 3), k0 + 0.02, 0.06); run("sky", 96, 0.035, 33); run("couldyou", 96, 0.03, 34)
    run("night", 92, 0.045, 35)
    b = SC["blink"]; y = E["blink"] - b
    add(amb, engine(y, 92, 88, 0.4, 36) * np.linspace(1, 0.05, int(y * SR)), b, 0.045)
    for k in range(3):                                                # a heartbeat as the lids come down
        add(s, thud(52, 0.22, 37), b + 0.45 + 0.6 * k, 0.4); add(s, thud(46, 0.2, 38), b + 0.62 + 0.6 * k, 0.26)
    # one second, one pitch
    p = SC["pitch"]; e = W["entire"]
    birds("pitch", 0.02); add(amb, fade(band_noise(E["pitch"] - p, 300, 1500, 39), 0.3, 0.3), p, 0.02); add(s, tap(), p + 0.4, 0.15)
    x = tt(1.9); env = np.exp(-((x - 0.95) / 0.28) ** 2); f = 175 - 65 / (1 + np.exp(-(x - 0.95) * 12))
    ph = 2 * np.pi * np.cumsum(f) / SR
    add(s, np.tanh(sum(np.sin(ph * k) / k for k in (0.5, 1, 2, 3))) * env, e + 0.43 - 0.95, 0.24); add(s, band_noise(1.9, 300, 5000, 40) * env, e + 0.43 - 0.95, 0.2)
    o = SC["open"]; add(s, fade(band_noise(0.35, 900, 5000, 41) * np.linspace(0.2, 1, int(0.35 * SR)), 0.05, 0.05), o + 0.1, 0.14); run("open", 100, 0.05, 42)
    # you
    k0 = SC["back"]; birds("back", 0.025); add(s, clank(210, 0.9, 94), k0 + 0.2, 0.06); add(s, chime(((0.0, 2093), (0.05, 2637)), 0.6, 6), k0 + 0.85, 0.05)
    y = SC["youare"]; add(s, thud(60, 0.4, 43), y + 0.35, 0.3)
    for k in range(4):
        add(s, tap(), y + 0.86 + k * 0.21, 0.12)
    l = SC["toilet"]
    for k in range(9):
        add(s, tap(), l + 0.05 + k * 0.135, 0.22)
    add(s, clank(300, 0.3, 44), l + 0.8, 0.06); add(s, thud(105, 0.3, 45), l + 1.39, 0.7); add(s, clank(240, 0.4, 46), l + 1.39, 0.12); add(s, tap(), l + 1.62, 0.3); birds("toilet", 0.03)
    return s[:N], amb[:N]


def hash_(n):
    v = np.sin(n * 127.1 + 311.7) * 43758.5453
    return v - np.floor(v)


MUSIC = float(os.environ.get("MUSIC", 0.05))                     # background music level; keep it quiet


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    out, last = [], 0                                                # open up the pauses so the pictures have room
    for at, sec in T["pauses"]:
        c = int(at * SR)
        out += [fade(v[last:c], 0.01, 0.01), np.zeros(int(sec * SR))]
        last = c
    v = np.concatenate(out + [fade(v[last:], 0.01, 0.01)])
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
