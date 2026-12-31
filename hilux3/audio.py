"""Hilux v3: soft kalimba and bass + sound effects under the recorded voice. No explosions, no guitar.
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


def music():
    """One calm, slightly curious groove from start to end, so it never jumps in or out. It only rests after "Forever" and brightens at "Absolutely"."""
    beat = 60 / 104
    out = np.zeros(N + 4 * SR)
    calm = [(38, (62, 65, 69, 72)), (34, (62, 65, 70, 74)), (41, (60, 65, 69, 72)), (36, (60, 64, 67, 72))]
    glad = [(41, (65, 69, 72, 77)), (36, (64, 67, 72, 76)), (38, (65, 69, 74, 77)), (34, (65, 70, 74, 77))]
    pat, step, n = (0, 2, None, 1, 3, None, 2, 1), beat / 2, 0
    bright = SC["yes"]
    while n * step < DUR - 1.5:
        t = n * step
        root, ch = (glad if t >= bright - 0.1 else calm)[(n // 8) % 4]
        rest = C["forever"] - 0.1 < t < SC["problem"] + 0.1
        if n % 8 == 0:
            add(out, pad(list(ch), 4 * beat + 0.8), t, 0.16)
        if not rest:
            k = pat[n % 8]
            if k is not None:
                add(out, kalimba(ch[k]), t, 0.34 if n % 2 == 0 else 0.24)
            if n % 32 in (12, 28):
                add(out, kalimba(ch[3] + 12, 0.9), t, 0.1)
            if n % 8 in (0, 3, 6):
                add(out, bass(root + (7 if n % 8 == 6 else 0)), t, 0.42)
            if n % 2 and t > SC["wheel"]:
                add(out, shaker(), t, 0.035)
        n += 1
    for k, m in enumerate((53, 60, 65, 69, 72, 77)):
        add(out, kalimba(m, 2.0), DUR - 1.6 + k * 0.05, 0.3)
    out = out[:N]
    return fade(out / (np.max(np.abs(out)) + 1e-9), 0.4, 0.9)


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
        if q["id"] not in ("smart", "stranded", "yes", "which"):
            add(s, whoosh(), q["start"] - 0.16, 0.045)
    for k, g in (("begun", 0.15), ("anycar", 0.07), ("which", 0.07), ("garage", 0.1), ("problem", 0.13), ("deliver", 0.12), ("choose", 0.07)):
        add(amb, wind(L(k) + 0.2), SC[k] - 0.05, g)
    b = C["begun"]                                                     # tubes buzzing, then off
    add(amb, fade(np.sin(2 * np.pi * 100 * tt(b)) + 0.4 * np.sin(2 * np.pi * 300 * tt(b)), 0.1, 0.05), 0.0, 0.02)
    for d in (-0.5, -0.33, -0.18, 0.08):
        add(s, tap(), b + d, 0.2)
    for k, gap in (("anycar", 0.4),):                                  # footsteps
        for i in range(int(L(k) / gap)):
            add(s, tap(), SC[k] + 0.1 + i * gap, 0.1)
    for k in ("anycar", "which", "hilux", "heavy", "best", "yes", "running", "choose"):
        for i, at in enumerate(np.arange(0.3, L(k) - 0.3, 1.2)):
            add(amb, bird(210 + i + len(k)), SC[k] + at, 0.013)
    add(s, chime(((0.0, 784), (0.1, 1175)), 0.8, 5), SC["hilux"] + 0.3, 0.05)
    for d in (0.1, 0.42):
        add(s, tap(), C["smart"] + d, 0.25); add(s, honk(420)[: int(0.09 * SR)] * np.linspace(1, 0, int(0.09 * SR)), C["smart"] + d + 0.02, 0.035)
    for k, r0, r1, g in (("wheel", 17, 20, 0.15), ("rough", 24, 30, 0.14), ("heavy", 27, 31, 0.13), ("best", 29, 35, 0.13), ("yes", 35, 37, 0.13), ("toughest", 26, 31, 0.12)):
        add(amb, diesel(L(k) + 0.1, r0, r1), SC[k], g); add(amb, band_noise(L(k), 300, 2600, 46), SC[k], 0.035)
    for k in ("wheel", "rough"):
        for i in range(int(L(k) / 0.38)):
            add(s, thud(95, 0.16, 80 + i), SC[k] + 0.12 + i * 0.38, 0.15)
    for i in range(5):                                                 # luggage rattling
        add(s, clank(480 + 90 * (i % 3), 0.16, 60 + i), SC["heavy"] + 0.25 + i * 0.38, 0.03)
    add(s, chime(((0.0, 988), (0.2, 988)), 0.4), C["catch"] - 0.7, 0.07); add(s, chime(((0.0, 988),), 0.5), C["catch"] + 0.35, 0.06)
    add(s, whoosh(0.5, 200, 2400, 18), C["legend"] - 0.1, 0.09)
    for i, key in enumerate(("oil", "filters", "tyres", "coolant")):
        add(s, pop(460 + 110 * i), C[key] - 0.08, 0.17)
    for i in range(4):
        add(s, clank(520 + 60 * i, 0.2, 30 + i), C["tyres"] - 0.05 + i * 0.05, 0.035)
    add(s, thud(70, 0.3), END["service"] - 0.05, 0.25)
    for d in (0.45, 0.87, 1.29):                                       # knock, knock, knock
        if SC["garage"] + d < C["gone"] - 0.15:
            add(s, thud(190, 0.12), SC["garage"] + d, 0.32); add(s, tap(), SC["garage"] + d, 0.2)
    g = C["gone"] - 0.12                                               # a long creak and a flat wooden slap
    y = tt(0.75); add(s, fade(np.sign(np.sin(2 * np.pi * (70 * y + 45 * y * y))) * band_noise(0.75, 300, 1800, 91), 0.1, 0.1), g, 0.09)
    add(s, thud(82, 0.35), g + 0.8, 0.42); add(s, fade(band_noise(0.7, 200, 2200, 92) * np.exp(-tt(0.7) * 7), 0.005, 0.2), g + 0.8, 0.16)
    y = tt(0.45); add(s, fade(np.sin(2 * np.pi * (640 + 60 * np.sin(2 * np.pi * 2.2 * y)) * y), 0.1, 0.15), C["forever"] + 0.55, 0.016)
    p = SC["problem"]; n = C["fuel"] - p                               # the needle ticking down
    for i in range(9):
        add(s, tap(), p + 0.35 + (n - 0.45) * (i / 9) ** 0.75, 0.1)
    add(s, thud(66, 0.4), C["fuel"] - 0.08, 0.38); add(s, chime(((0.0, 740), (0.17, 587)), 0.5), C["fuel"] + 0.1, 0.06)
    for i in range(9):                                                 # bubbles in the tank
        add(s, pop(170 + 45 * (i % 4)), SC["diesel"] + 0.45 + i * 0.16, 0.07)
    add(s, clank(240, 0.5, 93), SC["deliver"] + 1.0, 0.02)
    add(s, fade(band_noise(0.8, 1800, 9000, 50) * np.exp(-tt(0.8) * 3.5), 0.01, 0.2), C["flat"] - 0.2, 0.17); add(s, thud(90, 0.25), C["flat"] + 0.08, 0.2)
    for i in range(4):
        add(s, tap(), C["battery"] + 0.1 + i * 0.12, 0.16)
    y = tt(0.5); add(s, fade(np.sin(2 * np.pi * (240 * y - 190 * y * y)), 0.01, 0.2), C["battery"] + 0.4, 0.06)
    add(amb, crickets(L("stranded")), SC["stranded"], 0.018)
    for i in range(6):
        add(s, pop(880 + 60 * (i % 3)), C["stranded"] - 0.15 + i * 0.13, 0.05)
    for i in range(2):
        add(s, honk(392), C["yes"] + 0.32 + i * 0.28, 0.035)
    add(s, fade(band_noise(1.6, 1500, 7000, 94) * np.exp(-tt(1.6) * 1.5), 0.05, 0.4), SC["toughest"] + 0.1, 0.05); add(s, clank(330, 0.5, 95), SC["toughest"] + 0.25, 0.05)
    for i in range(int((C["run"] - SC["running"]) / 0.35)):
        add(s, fade(band_noise(0.22, 700, 3800, 100 + i), 0.05, 0.1), SC["running"] + 0.1 + i * 0.35, 0.05)
    r = C["run"]
    add(s, starter(0.3), r - 0.32, 0.12); add(amb, diesel(END["running"] - r, 28, 20), r, 0.17)
    for d in (1.0, 1.36):
        add(s, tap(), C["ask"] + d, 0.22)
    return s[:N], amb[:N]


MUSIC = float(os.environ.get("MUSIC", 0.05))              # background music level; keep it quiet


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
    mix = v + music() * MUSIC * duck + sfx * (0.5 + 0.5 * duck) + amb * (0.4 + 0.6 * duck)
    mix = np.tanh(mix * 1.5) * 0.92                                    # gentle limiting so the master can sit near -14 LUFS
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
