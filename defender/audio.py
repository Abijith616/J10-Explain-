"""Music bed, ambience and sound effects for the Defender episode, mixed under
the voice-over. Everything is synthesised here, so there are no third-party
assets to clear. No engine or revving sounds anywhere.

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
SEG = {s["id"]: s for s in T["segments"]}
rng = np.random.default_rng(11)
WAVE_T0, WAVE_T1, WAVE_N = 0.9, 2.6, 17   # keep in sync with scene.js (hook morph wave)


def read_wav(path):
    with wave.open(path) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return d.astype(np.float32) / 32768.0


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def add(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf) or i + len(sig) <= 0:
        return
    s0 = max(0, -i)
    j = min(len(buf), i + len(sig))
    buf[max(i, 0):j] += gain * sig[s0:s0 + j - max(i, 0)]


def tt(sec):
    return np.arange(int(sec * SR)) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def band_noise(sec, lo, hi, seed=0):
    """noise shaped in the frequency domain (fast for long beds)"""
    n = int(sec * SR)
    x = np.random.default_rng(seed).standard_normal(n)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    shape = np.exp(-((np.log((f + 1) / np.sqrt(lo * hi))) / np.log(hi / lo) * 2) ** 2)
    y = np.fft.irfft(X * shape, n)
    return y / (np.max(np.abs(y)) + 1e-9)


def fade(x, a=0.05, b=0.05):
    n = len(x)
    e = np.ones(n)
    ia, ib = min(n, int(a * SR)), min(n, int(b * SR))
    if ia: e[:ia] = np.linspace(0, 1, ia)
    if ib: e[-ib:] = np.linspace(1, 0, ib)
    return x * e


def word_t(seg_id, pattern, default):
    for w in SEG[seg_id]["words"]:
        if re.search(pattern, w["w"], re.I):
            return w["t0"]
    return default


def smooth_env(x, win):
    c = np.cumsum(np.concatenate([[0.0], x]))
    out = (c[win:] - c[:-win]) / win
    return np.concatenate([np.full(win - 1, out[0]), out])


# ------------------------------------------------------------------ music
def pluck(f, sec=0.5, bright=1.0):
    x = tt(sec)
    s = np.sin(2 * np.pi * f * x) + 0.35 * bright * np.sin(2 * np.pi * 4 * f * x) * np.exp(-x * 30)
    return s * np.minimum(1, x / 0.003) * np.exp(-x * 7)


def music():
    bpm = 104
    beat = 60 / bpm
    out = np.zeros(N + 2 * SR)
    prog = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]   # C Am F G
    k = tt(0.25)
    kick = np.sin(2 * np.pi * (52 * k + 2.0 * (1 - np.exp(-30 * k)))) * np.exp(-k * 14)
    s = tt(0.12)
    snap = band_noise(0.12, 1500, 6000, 3) * np.exp(-s * 45)
    h = tt(0.05)
    shaker = band_noise(0.05, 5000, 12000, 4) * np.sin(np.pi * h / 0.05)
    nb = int(DUR / beat) + 2
    for b in range(nb):
        t0 = b * beat
        if b % 2 == 0:
            add(out, kick, t0, 0.55)
        else:
            add(out, snap, t0, 0.22)
        for q in range(4):
            add(out, shaker, t0 + q * beat / 4, 0.06 if q % 2 else 0.1)
    # marimba-ish arpeggio in eighths, bass on each beat
    patt = [0, 1, 2, 1, 2, 0, 1, 2]
    for e in range(int(DUR / (beat / 2)) + 2):
        bar = e // 8
        chord = prog[bar % 4]
        add(out, pluck(midi(chord[patt[e % 8]] + 12), 0.45), e * beat / 2, 0.16)
    for b in range(nb):
        chord = prog[(b // 4) % 4]
        x = tt(beat * 0.9)
        bass = np.sin(2 * np.pi * midi(chord[0] - 24) * x) * np.minimum(1, x / 0.01) * np.exp(-x * 3)
        add(out, bass, b * beat, 0.35)
    out = out[:N]
    out /= np.max(np.abs(out)) + 1e-9
    return fade(out, 0.05, 1.2)


# ------------------------------------------------------------------ sfx
def pop():
    x = tt(0.14)
    return np.sin(2 * np.pi * (260 * x + 2400 * x * x)) * np.exp(-x * 28)


def clunk():
    x = tt(0.22)
    body = np.sin(2 * np.pi * (95 * x + 30 * (1 - np.exp(-25 * x)) / 25)) * np.exp(-x * 20)
    return body + 0.4 * band_noise(0.22, 200, 1500, 5) * np.exp(-x * 40)


def morph_sfx():
    s = np.zeros(int(0.4 * SR))
    add(s, clunk(), 0.0, 0.8)
    add(s, pop(), 0.08, 0.7)
    return s


def whoosh(sec=0.4, lo=300, hi=3000, seed=6):
    x = tt(sec)
    return band_noise(sec, lo, hi, seed) * np.sin(np.pi * x / sec) ** 2


def beep(f=2600, sec=0.07):
    x = tt(sec)
    return np.sin(2 * np.pi * f * x) * np.minimum(1, x / 0.004) * np.minimum(1, (sec - x) / 0.01)


def sensor(t_start, t_stop):
    """parking sensor: beeps get faster, then one long tone"""
    s = np.zeros(int((t_stop - t_start + 0.8) * SR))
    t, k = 0.0, 0.0
    total = t_stop - t_start
    while t < total:
        add(s, beep(), t)
        k = t / max(total, 0.1)
        t += lerp(0.42, 0.09, k)
    add(s, beep(sec=0.7), total)
    return s


def lerp(a, b, t):
    return a + (b - a) * t


def chime(notes=((0.0, 988), (0.22, 784))):
    out = np.zeros(int(1.4 * SR))
    for at, f in notes:
        x = tt(1.0)
        tone = (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(2 * np.pi * 2 * f * x)) * np.exp(-x * 4)
        add(out, tone, at)
    return out


def tick():
    x = tt(0.03)
    return band_noise(0.03, 2000, 8000, 9) * np.exp(-x * 150)


def honk():
    x = tt(0.3)
    s = np.sin(2 * np.pi * 392 * x) + 0.7 * np.sin(2 * np.pi * 494 * x) + 0.3 * np.sin(2 * np.pi * 784 * x)
    return np.tanh(1.5 * s) * np.minimum(1, x / 0.01) * np.minimum(1, (0.3 - x) / 0.04) * 0.6


def bird(seed):
    r = np.random.default_rng(seed)
    out = np.zeros(int(0.8 * SR))
    for k in range(r.integers(2, 5)):
        sec = 0.06 + r.random() * 0.05
        x = tt(sec)
        f0, f1 = 2800 + r.random() * 1200, 3800 + r.random() * 1600
        ph = 2 * np.pi * np.cumsum(np.linspace(f0, f1, len(x))) / SR
        add(out, np.sin(ph) * np.sin(np.pi * x / sec), k * (sec + 0.04))
    return out


def squelch(seed):
    x = tt(0.45)
    n = band_noise(0.45, 150, 900, seed)
    wob = 0.5 + 0.5 * np.sin(2 * np.pi * (18 + 30 * x) * x)
    return n * wob * np.minimum(1, x / 0.02) * np.exp(-x * 7)


def sting():
    """bright rising arpeggio for 'But wait!'"""
    out = np.zeros(int(0.9 * SR))
    for i, m in enumerate([72, 76, 79, 84]):
        add(out, pluck(midi(m), 0.6, 1.4), i * 0.06, 0.6)
    return out


def boing():
    x = tt(0.35)
    f = 180 + 120 * np.exp(-x * 10) * np.sin(2 * np.pi * 9 * x)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 9)


def sfx_track():
    s = np.zeros(N + 2 * SR)
    amb = np.zeros(N + 2 * SR)
    for sc in T["scenes"][1:]:
        add(s, whoosh(), sc["start"] - 0.15, 0.10)

    # hook: hero pops first frame, then a ripple across town, then "yours"
    hk = SC["hook"]
    add(s, morph_sfx(), 0.02, 0.5)
    for k in range(WAVE_N):
        add(s, morph_sfx(), WAVE_T0 + (WAVE_T1 - WAVE_T0) * k / (WAVE_N - 1), 0.32 * (1 - 0.4 * k / WAVE_N))
    t_yours = word_t("hook", r"^yours$", 3.6)
    add(s, morph_sfx(), t_yours, 0.6)
    add(s, chime(((0.0, 1319),)), t_yours + 0.05, 0.10)

    # parking: sensor speeds up, long tone, then the lines flash
    pk = SC["parking"]
    t_didnt = word_t("parking", r"^didn", pk["start"] + 0.7 * (pk["end"] - pk["start"]))
    stop_t = pk["start"] + max(1.2, (t_didnt - pk["start"]) - 0.15)
    add(s, sensor(pk["start"] + 0.2, stop_t), pk["start"] + 0.2, 0.12)
    x = tt(0.35)
    add(s, np.sin(2 * np.pi * 110 * x) * np.exp(-x * 9), t_didnt, 0.35)   # "nope" thud

    # fuel: gauge ticks down, then the shop bell when the cashier waves
    fu = SC["fuel"]
    t_station = word_t("fuel", r"^petrol$", fu["start"] + 2)
    t_knows = word_t("fuel", r"^knows$", fu["start"] + 3)
    t = fu["start"] + 0.3
    while t < t_station - 0.3:
        add(s, tick(), t, 0.12)
        t += 0.22
    add(s, chime(), t_knows - 0.05, 0.20)

    # country: twist sting, wind, birds, mud
    co = SC["country"]
    cd = co["end"] - co["start"]
    add(s, whoosh(0.45, 400, 5000, 12), co["start"] - 0.05, 0.18)
    add(s, sting(), co["start"] + 0.02, 0.22)
    add(amb, fade(band_noise(cd, 150, 900, 13), 0.4, 0.3), co["start"], 0.05)
    for i, at in enumerate(np.arange(0.4, cd, 0.9)):
        add(amb, bird(20 + i), co["start"] + at + 0.2 * np.sin(i * 2.1), 0.05)
    speed = 35 / (cd + 0.6)             # scene.js: z = lerp(9, -26, lt / (d + 0.6))
    for i, pz in enumerate((-3.5, -11.5)):
        th = (9 - (pz + 1.5)) / speed
        if th < cd:
            add(s, squelch(30 + i), co["start"] + th + 0.1, 0.35)

    # traffic: horns, the little ramp hop, a sad boing on "taller"
    tr = SC["traffic"]
    add(s, honk(), tr["start"] + 0.45, 0.10)
    add(s, honk(), tr["start"] + 0.75, 0.08)
    add(s, clunk(), tr["start"] + 1.9, 0.5)
    t_taller = word_t("traffic", r"^taller$", tr["start"] + 3)
    add(s, boing(), t_taller + 0.25, 0.18)
    add(s, honk(), t_taller + 1.0, 0.07)

    # verdict: airy swell around the globe, pops for the two badges
    ve = SC["verdict"]
    add(s, whoosh(1.6, 200, 2500, 14), ve["start"], 0.12)
    add(s, pop(), word_t("verdict", r"^farm$", ve["start"] + 1), 0.30)
    add(s, pop(), word_t("verdict", r"^city$", ve["start"] + 2), 0.30)

    # next: Defender pops back into the small car; it fits
    nx = SC["next"]
    add(s, morph_sfx(), nx["start"] + 0.45, 0.55)
    add(s, chime(((0.0, 1047), (0.12, 1568))), nx["start"] + 0.95, 0.12)

    # town ambience (very soft) everywhere outside the countryside and space
    for sid in ("hook", "parking", "fuel", "traffic", "next"):
        sc = SC[sid]
        d = sc["end"] - sc["start"]
        add(amb, fade(band_noise(d, 120, 600, 40 + len(sid)), 0.2, 0.2), sc["start"], 0.025)
        for i, at in enumerate(np.arange(0.7, d, 1.9)):
            add(amb, bird(60 + i + len(sid)), sc["start"] + at, 0.025)
    return s[:N], amb[:N], ve["start"]


def main():
    voice = read_wav(os.path.join(BUILD, "voice.wav"))
    voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
    m = music()
    sfx, amb, verdict_t = sfx_track()

    # duck the music under the voice
    env = smooth_env(np.abs(voice), int(0.05 * SR))
    duck = 1 - 0.6 * np.clip(env / 0.04, 0, 1)
    duck = smooth_env(duck, int(0.25 * SR))
    gain = 0.26 * duck
    # a beat of near-silence in the music before "So."
    a, b = int((verdict_t - 0.1) * SR), int((verdict_t + 0.9) * SR)
    gain[a:b] *= np.concatenate([np.full(int(0.5 * SR), 0.15), np.linspace(0.15, 1, b - a - int(0.5 * SR))])

    mix = voice + m * gain + sfx + amb
    mix /= max(1.0, np.max(np.abs(mix)) / 0.95)
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
