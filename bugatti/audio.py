"""Bugatti episode: sneaky pizzicato music bed + sound effects under the recorded voice.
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
S1 = 5.2                                         # film time minus recording time for everything between the crane and the reveal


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


def music():
    """Tiptoeing D minor while you build; silence on "Badly."; D major once the little Fiat wakes up."""
    beat = 60 / 118
    out = np.zeros(N + 3 * SR)
    minor = [(38, (62, 65, 69)), (38, (62, 65, 69)), (43, (62, 67, 70)), (45, (61, 64, 67))]
    major = [(38, (62, 66, 69)), (43, (62, 67, 71)), (45, (61, 64, 69)), (38, (62, 66, 69))]
    tune = [74, None, 73, 74, None, 77, None, 74, 70, None, 69, 70, None, 73, None, None]
    tune2 = [74, 78, 81, 78, 79, 83, 81, None, 76, 79, 78, 76, 74, None, 86, None]
    stop, back = SC["badly"] - 0.15, SC["ending"] + 0.15
    b = 0
    while b * beat < DUR:
        t = b * beat
        happy = t >= back
        if t < stop or happy:
            n = b if not happy else b - int(np.ceil(back / beat))
            root, ch = (major if happy else minor)[(n // 4) % 4]
            add(out, pluck(root if n % 2 == 0 else root + 7, 0.4), t, 0.85)
            for c in ch:
                add(out, pluck(c, 0.16), t + beat / 2, 0.16)
            if n % 2:
                add(out, snap(), t, 0.28)
            if n >= 4 or happy:
                for h in (0, 1):
                    m = (tune2 if happy else tune)[(n * 2 + h) % 16]
                    if m:
                        add(out, reed(m), t + h * beat / 2, 0.2)
        b += 1
    out = out[:N]
    return fade(out / (np.max(np.abs(out)) + 1e-9), 0.03, 0.7)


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


def putter(sec, rate=13):                        # the small, cheerful one
    out = np.zeros(int((sec + 0.2) * SR))
    x = tt(0.07)
    p = (np.sin(2 * np.pi * 105 * x) + 0.6 * np.sin(2 * np.pi * 215 * x)) * np.exp(-x * 55) + 0.25 * band_noise(0.07, 300, 2500, 31) * np.exp(-x * 80)
    for i in range(int(sec * rate)):
        add(out, p, i / rate + 0.004 * np.sin(i * 2.3), 1 if i % 2 else 0.8)
    return fade(out, 0.05, 0.25)


def starter(sec=0.5):
    x = tt(sec)
    return fade((np.sign(np.sin(2 * np.pi * 95 * x)) * 0.3 + band_noise(sec, 300, 2500, 71) * 0.6) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * x)), 0.02, 0.04)


def toot(f=560, sec=0.13):
    x = tt(sec)
    s = sum(np.sin(2 * np.pi * f * k * x) / k for k in (1, 2, 3, 4, 5)) + 0.6 * sum(np.sin(2 * np.pi * f * 1.25 * k * x) / k for k in (1, 2, 3))
    return fade(s, 0.008, 0.03) / 2


def sfx_track():
    s, amb = np.zeros(N + 2 * SR), np.zeros(N + 2 * SR)
    ends = {q["id"]: q["end"] for q in T["scenes"]}
    for q in T["scenes"][1:]:
        if q["id"] not in ("smoke", "ending", "badly"):
            add(s, whoosh(), q["start"] - 0.16, 0.06)

    def land(at, k=1.0, f=520, seed=3):          # a part hits the pile
        add(s, clank(f, 0.45, seed), at, 0.075 * k)
        add(s, thud(95, 0.2, seed), at, 0.16 * k)
    # hook: the smallest car on the street, backfiring
    add(amb, putter(3.3, 12), 0, 0.2)
    add(s, thud(150, 0.16, 6), 2.35, 0.4); add(s, band_noise(0.18, 500, 5000, 77) * np.exp(-tt(0.18) * 30), 2.35, 0.2)
    add(s, pop(620), SC["want"] + 0.78, 0.16)    # phone out
    o = SC["order"]
    add(s, engine(1.7, 45, 80), o + 0.15, 0.03)  # the engine, through a phone speaker
    add(s, tap(), o + 1.95, 0.3); add(s, chime(((0.0, 1175), (0.09, 1568)), 0.45), o + 1.98, 0.09)
    k = SC["truck"]
    add(amb, engine(1.5, 52, 34, 0.5, 15), k - 0.1, 0.085); add(amb, engine(1.2, 34, 62, 0.5, 16), k + 2.4, 0.08)
    for i in range(3):                           # reversing beeper
        y = tt(0.2); add(s, fade(np.sin(2 * np.pi * 1180 * y), 0.01, 0.02), k + 0.1 + i * 0.4, 0.035)
    add(s, band_noise(0.35, 2500, 8000, 17) * np.exp(-tt(0.35) * 9), k + 1.32, 0.1)   # air brakes
    add(s, clank(330, 0.4, 18), k + 1.42, 0.09)
    add(s, fade(band_noise(0.65, 200, 1400, 19), 0.05, 0.1), k + 1.5, 0.12); add(s, thud(52, 0.5), k + 2.15, 0.55)
    u = SC["unbox"]
    add(s, thud(120, 0.25, 7), u + 0.6, 0.4); add(s, band_noise(0.3, 400, 3500, 14) * np.exp(-tt(0.3) * 16), u + 0.58, 0.16)
    q = SC["w16"]
    add(s, whoosh(0.5, 200, 2600, 18), q + 0.05, 0.16)
    for i in range(16):
        add(s, pop(420 + 32 * i), q + 0.5 + i * 0.045, 0.13)
    for i in range(4):
        y = tt(0.4)
        add(s, fade(np.sin(2 * np.pi * (700 + 160 * i + 1500 * y) * y), 0.05, 0.12) + 0.6 * whoosh(0.4, 1500, 7000, 40 + i), q + 1.65 + i * 0.1, 0.05)
    add(s, clank(420, 0.5, 9), q + 2.85, 0.1)
    for at in (3.05, 3.6):
        add(s, tap(), q + at, 0.1)
    f = SC["front"] + 0.6
    add(s, fade(band_noise(0.6, 300, 1500, 20), 0.1, 0.1), f - 0.6, 0.06); add(s, clank(1250, 0.25, 8), f - 0.1, 0.03)
    add(s, clank(300, 0.6, 21), f + 0.62, 0.2); add(s, thud(62, 0.4), f + 0.62, 0.45)
    b = SC["boot"]
    add(s, clank(260, 0.6, 22), b + 0.55, 0.2); add(s, thud(56, 0.45), b + 0.55, 0.5)
    y = tt(0.35)
    add(s, fade(np.sin(2 * np.pi * (240 * y + 700 * y * y)), 0.03, 0.1), b + 0.6, 0.06)
    # every part that reaches the pile, a little louder each time
    for i, at in enumerate((13.42, 17.55, 19.9, 21.35, 22.3, 22.36, 22.42, 22.48, 23.45, 23.6, 25.15, 25.4, 25.6, 25.8, 32.82, 32.9, 32.98, 33.06, 33.92, 34.0, 34.05, 34.12, 34.2)):
        land(at + S1 + 0.75, 0.6 + 0.035 * i, 380 + 70 * ((i * 5) % 9), 50 + i)
    e = SC["seats"]
    add(s, whoosh(0.6, 250, 2500, 19), e + 0.85, 0.16); add(s, thud(66, 0.35), e + 1.55, 0.4)
    r = SC["radiators"]
    for i in range(10):
        add(s, clank(700 + 45 * i, 0.22, 80 + i), r + 0.24 + i * 0.115, 0.06); add(s, pop(520 + 40 * i), r + 0.2 + i * 0.115, 0.1)
    for at in (21.75, 22.6, 22.7, 22.8, 22.9, 23.8, 24.0):
        add(s, clank(240, 0.35, int(at * 10)), at + S1, 0.12); add(s, thud(80, 0.2), at + S1, 0.22)
    for i in range(6):                           # ratchet
        add(s, tap(), S1 + 24.38 + i * 0.05, 0.12)
    v = SC["everything"]
    for i in range(9):
        add(s, clank(500 + 90 * ((i * 4) % 7), 0.2, 130 + i), v + 0.15 + i * 0.15, 0.05)
    add(s, thud(50, 0.5), v + 1.9, 0.5)
    # test hall
    h = SC["launch"]
    add(amb, engine(1.0, 40, 48), h, 0.13)
    add(s, engine(ends["smoke"] - h - 0.8, 60, 150, 0.45), h + 0.85, 0.07)
    L = ends["smoke"] - h - 0.95
    y = tt(L)
    sk = 0.45 * np.sin(2 * np.pi * np.cumsum(1050 + 60 * np.sin(2 * np.pi * 6 * y)) / SR) + 0.7 * band_noise(L, 800, 4200, 23)
    add(s, fade(sk, 0.08, 0.5), h + 0.95, 0.055)
    # wider, longer, lower
    add(s, thud(58, 0.4), S1 + 33.46, 0.5)
    for at, a, c in ((34.0, 180, 900), (35.4, 220, 700), (35.98, 620, -900)):
        y = tt(0.45)
        add(s, fade(np.sin(2 * np.pi * (a * y + c * y * y) + 2.5 * np.sin(2 * np.pi * 17 * y)), 0.03, 0.1), S1 + at, 0.085)
    u = SC["tunnel"]
    add(amb, wind(ends["tunnel"] - u), u, 0.24)
    g = SC["stepback"]
    for i in range(4):
        add(s, tap(), g + 0.45 + i * 0.3, 0.12)
    p = SC["cruise"]
    add(amb, engine(2.9, 52, 60, 0.4, 24), p, 0.07)
    add(s, chime(((0.0, 784), (0.1, 988), (0.2, 1175), (0.32, 1568)), 0.8, 5), p + 0.95, 0.09)
    add(s, band_noise(0.25, 500, 9000, 91) * np.exp(-tt(0.25) * 22), p + 0.95, 0.2)
    g = SC["signal"]
    add(amb, engine(1.0, 58, 34, 0.4, 25), g, 0.07); add(amb, engine(ends["badly"] - g - 1.0, 34, 34, 0.5, 26), g + 0.95, 0.035)
    add(s, engine(1.7, 105, 48, 0.2, 27), g + 1.1, 0.075)          # the real one arrives
    d = SC["badly"]                              # music has stopped
    y = tt(0.5); add(s, fade(np.sin(2 * np.pi * (330 * y - 190 * y * y)), 0.03, 0.15), d + 0.85, 0.05)
    add(s, tap(), d + 2.05, 0.16)
    add(s, engine(1.0, 90, 260, 0.35, 28) * np.linspace(1, 0.2, int(1.0 * SR)), d + 2.17, 0.14); add(s, whoosh(0.7, 300, 5000, 34), d + 2.2, 0.16)
    add(s, band_noise(0.6, 1500, 6000, 35) * np.exp(-tt(0.6) * 5), d + 2.5, 0.07)     # ours, letting out steam
    # the pile wakes up
    z = SC["ending"]
    for i in range(29):
        add(s, clank(600 + 60 * (i % 8), 0.14, 160 + i), z + 0.12 + i * 0.05 + 0.24, 0.045); add(s, tap(), z + 0.36 + i * 0.05, 0.07)
    add(s, starter(0.35), z + 2.15, 0.16)
    add(s, chime(((0.0, 1047), (0.08, 1319)), 0.4), z + 2.5, 0.05)
    add(amb, putter(1.5, 13), z + 2.5, 0.3)
    add(s, toot(), z + 3.68, 0.11); add(s, toot(), z + 3.84, 0.11)
    add(amb, putter(1.2, 17), z + 4.0, 0.26)
    v = SC["overtake"]
    add(amb, putter(DUR - v, 17) * np.interp(np.arange(int((DUR - v + 0.2) * SR)) / SR, [0, 1.9, 3.4], [0.25, 1, 0.35]), v, 0.34)
    add(s, toot(), v + 1.15, 0.12); add(s, toot(), v + 1.35, 0.12)
    add(amb, fade(band_noise(DUR - v, 1500, 6000, 36), 0.2, 0.5), v, 0.02)
    for sid in ("tiny", "order", "unbox", "front", "radiators", "stepback", "pile", "ending"):
        for i, at in enumerate(np.arange(0.3, ends[sid] - SC[sid] - 0.4, 1.4)):
            add(amb, bird(160 + i + len(sid)), SC[sid] + at, 0.016)
    return s[:N], amb[:N]


def main():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "voice.mp3"), "-af", "loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", str(SR), os.path.join(BUILD, "voice.wav")], check=True)
    v = read_wav(os.path.join(BUILD, "voice.wav")).astype(np.float64)
    x = np.arange(len(v)) / SR                      # "Badly." is spoken softly; it is the punchline, so lift it
    v *= np.interp(x, [41.9, 42.0, 42.55, 42.65], [1, 1.9, 1.9, 1])
    out, last = [], 0                               # open up the pauses so the pictures have room
    for at, sec in T["pauses"]:
        c = int(at * SR)
        out += [fade(v[last:c], 0.01, 0.01), np.zeros(int(sec * SR))]
        last = c
    v = np.concatenate(out + [fade(v[last:], 0.01, 0.01)])
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    env = smooth_env(np.abs(v), int(0.05 * SR))
    duck = smooth_env(1 - 0.6 * np.clip(env / 0.04, 0, 1), int(0.25 * SR))
    sfx, amb = sfx_track()
    mix = v + music() * 0.21 * duck + sfx * (0.55 + 0.45 * duck) + amb * (0.5 + 0.5 * duck)
    mix = np.tanh(mix * 1.5) * 0.92                 # gentle limiting so the master can sit near -14 LUFS
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
