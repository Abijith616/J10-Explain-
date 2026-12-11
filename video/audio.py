"""Original procedural music bed + sound effects, mixed under the voice-over.
Writes build/music.wav and build/mix.wav. Everything here is synthesised, so
there are no third-party assets to clear."""
import json
import os
import wave

import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
T = json.load(open(os.path.join(BUILD, "timings.json")))
DUR = T["duration"]
N = int(DUR * SR)
SC = {s["id"]: s for s in T["scenes"]}
rng = np.random.default_rng(7)


def read_wav(path):
    with wave.open(path) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return d.astype(np.float32) / 32768.0


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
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


def lowpass(x, a):
    """one-pole low-pass, a in (0,1): smaller = darker"""
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):  # short signals only
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def smooth_env(x, win):
    c = np.cumsum(np.concatenate([[0.0], x]))
    out = (c[win:] - c[:-win]) / win
    return np.concatenate([np.full(win - 1, out[0]), out])


# ------------------------------------------------------------------ music
def music():
    bpm = 112
    beat = 60 / bpm
    out = np.zeros(N + SR, dtype=np.float64)
    prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G

    k = tt(0.32)
    kick = np.sin(2 * np.pi * (48 * k + 2.6 * (1 - np.exp(-34 * k)))) * np.exp(-k * 10)
    h = tt(0.06)
    hat = np.diff(rng.standard_normal(len(h) + 1)) * np.exp(-h * 70) * 0.5
    s = tt(0.22)
    snare = (rng.standard_normal(len(s)) * 0.6 + np.sin(2 * np.pi * 185 * s)) * np.exp(-s * 20)

    nbeats = int(DUR / beat) + 2
    for b in range(nbeats):
        t0 = b * beat
        add(out, kick, t0, 0.85)
        if b % 2 == 1:
            add(out, snare, t0, 0.32)
        add(out, hat, t0 + beat / 2, 0.22)
        if b % 4 == 3:
            add(out, hat, t0 + beat * 0.75, 0.12)

    eighth = beat / 2
    for e in range(int(DUR / eighth) + 2):
        bar = int(e // 8)
        chord = prog[bar % 4]
        # bass: root, octave bounce on off-beats
        root = chord[0] - 24 + (12 if e % 2 else 0)
        bt = tt(eighth * 0.95)
        f = midi(root)
        sq = np.tanh(2.5 * np.sin(2 * np.pi * f * bt))
        env = np.minimum(1, bt / 0.004) * np.exp(-bt * 6)
        add(out, sq * env, e * eighth, 0.22)
    sixteenth = beat / 4
    pattern = [0, 1, 2, 1, 0, 2, 1, 2]
    for q in range(int(DUR / sixteenth) + 2):
        bar = int(q // 16)
        chord = prog[bar % 4]
        note = chord[pattern[q % 8]] + 12
        at = tt(sixteenth * 1.6)
        ph = (midi(note) * at) % 1.0
        tri = 4 * np.abs(ph - 0.5) - 1
        add(out, tri * np.exp(-at * 14), q * sixteenth, 0.07)
    barlen = 4 * beat
    for bi in range(int(DUR / barlen) + 2):
        chord = prog[bi % 4]
        pt = tt(barlen)
        pad = sum(np.sin(2 * np.pi * midi(m) * pt) for m in chord) / 3
        env = np.minimum(1, pt / 0.4) * np.minimum(1, (barlen - pt) / 0.3)
        add(out, pad * env, bi * barlen, 0.07)

    out = out[:N]
    out /= np.max(np.abs(out)) + 1e-9
    fade = np.ones(N)
    fi, fo = int(0.05 * SR), int(1.3 * SR)
    fade[:fi] = np.linspace(0, 1, fi)
    fade[-fo:] = np.linspace(1, 0, fo)
    return out * fade


# ------------------------------------------------------------------ sfx
def engine_blip():
    x = tt(1.1)
    rpm = 95 + 260 * np.exp(-((x - 0.28) / 0.17) ** 2) + 30 * np.exp(-x * 3)
    ph = 2 * np.pi * np.cumsum(rpm) / SR
    sig = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph) + 0.25 * np.sign(np.sin(ph * 0.5)))
    sig += 0.15 * rng.standard_normal(len(x))
    sig = np.tanh(1.8 * sig)
    env = np.minimum(1, x / 0.03) * np.clip((1.1 - x) / 0.5, 0, 1)
    return sig * env


def buzzer():
    x = tt(0.42)
    sig = np.sign(np.sin(2 * np.pi * 130 * x)) * 0.6 + np.sign(np.sin(2 * np.pi * 137 * x)) * 0.4
    return sig * np.minimum(1, x / 0.01) * np.clip((0.42 - x) / 0.05, 0, 1)


def scrape():
    x = tt(0.35)
    return lowpass(rng.standard_normal(len(x)), 0.35) * np.exp(-x * 9)


def horn():
    x = tt(0.32)
    s = np.sign(np.sin(2 * np.pi * 415 * x)) + np.sign(np.sin(2 * np.pi * 523 * x))
    return lowpass(s * 0.5, 0.25) * np.minimum(1, x / 0.01) * np.clip((0.32 - x) / 0.04, 0, 1)


def chime():
    out = np.zeros(int(1.4 * SR))
    for at, f in ((0.0, 988), (0.28, 784)):
        x = tt(1.0)
        tone = (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(2 * np.pi * 2 * f * x)) * np.exp(-x * 4)
        add(out, tone, at)
    return out


def pop():
    x = tt(0.12)
    return np.sin(2 * np.pi * (300 * x + 2500 * x * x)) * np.exp(-x * 30)


def whoosh():
    x = tt(0.35)
    env = np.sin(np.pi * x / 0.35) ** 2
    return lowpass(rng.standard_normal(len(x)), 0.12) * env


def thunk():
    x = tt(0.25)
    return np.sin(2 * np.pi * (70 * x + 40 * (1 - np.exp(-20 * x)) / 20)) * np.exp(-x * 18)


def rain(sec):
    x = tt(sec)
    noise = rng.standard_normal(len(x))
    c = np.cumsum(noise)
    lp = c - np.concatenate([np.zeros(12), c[:-12]])  # crude band-limit
    hiss = noise - lp / 12
    env = np.minimum(1, x / 0.3) * np.clip((sec - x) / 0.3, 0, 1)
    return hiss * env * 0.5


def sfx_track():
    s = np.zeros(N + 2 * SR)
    add(s, engine_blip(), 0.12, 0.42)
    for sc in T["scenes"][1:]:
        add(s, whoosh(), sc["start"] - 0.12, 0.10)
    c = SC["clearance"]
    freeze = c["start"] + 0.55 * (c["end"] - c["start"])
    add(s, scrape(), freeze - 0.04, 0.25)
    add(s, buzzer(), freeze + 0.05, 0.13)
    tr = SC["traffic"]
    add(s, horn(), tr["start"] + 0.25 * (tr["end"] - tr["start"]), 0.12)
    r = SC["rain"]
    add(s, rain(r["end"] - r["start"]), r["start"], 0.10)
    m = SC["mate"]
    add(s, pop(), m["start"] + 0.42 * (m["end"] - m["start"]), 0.25)
    d = SC["drive"]
    add(s, chime(), d["start"] + 0.3 * (d["end"] - d["start"]), 0.22)
    o = SC["outro"]
    od = o["end"] - o["start"]
    add(s, thunk(), o["start"] + 0.441 * od, 0.35)
    add(s, thunk(), o["start"] + 0.559 * od, 0.3)
    return s[:N], freeze


def main():
    voice = read_wav(os.path.join(BUILD, "voice.wav"))
    voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
    m = music()
    write_wav(os.path.join(BUILD, "music.wav"), m * 0.8)
    sfx, freeze = sfx_track()

    # sidechain duck the music under the voice
    env = smooth_env(np.abs(voice), int(0.05 * SR))
    duck = 1 - 0.55 * np.clip(env / 0.04, 0, 1)
    duck = smooth_env(duck, int(0.2 * SR))
    gain = 0.30 * duck
    # "sudden silence" when the F1 car stops at the speed bump
    a, b = int((freeze - 0.02) * SR), int((freeze + 0.75) * SR)
    gain[a:b] *= np.linspace(0, 1, b - a) ** 3

    mix = voice + m * gain + sfx
    mix /= max(1.0, np.max(np.abs(mix)) / 0.95)
    write_wav(os.path.join(BUILD, "mix.wav"), mix)
    print(f"mix written: {DUR:.2f}s")


if __name__ == "__main__":
    main()
