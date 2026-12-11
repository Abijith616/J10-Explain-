"""Original procedural music bed + sound effects, synced to build/timing.json.

Everything is synthesised here from sine/saw/noise, so there are no licensing issues.
Writes build/music.wav and build/sfx.wav (mono, 44.1 kHz).
"""
import json
import wave

import numpy as np

SR = 44100
T = json.load(open("build/timing.json"))
A = T["anim"]
DUR = T["duration"]
N = int(DUR * SR)
SC = {s["id"]: s for s in T["scenes"]}
rng = np.random.default_rng(7)


def write(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(p, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def tt(d):
    return np.arange(int(d * SR)) / SR


def add(buf, t0, x, g=1.0):
    k = int(t0 * SR)
    if k >= len(buf):
        return
    x = x[: len(buf) - k]
    buf[k:k + len(x)] += g * x


def lp(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


# ---------------------------------------------------------------- music
def pluck(f, d=0.5):
    t = tt(d)
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t)
            + 0.12 * np.sin(6 * np.pi * f * t)) * np.exp(-t * 7) * np.minimum(1, t * 400)


def bass(f, d):
    t = tt(d)
    env = np.minimum(1, t * 60) * np.exp(-t * 1.2)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * env


def kick():
    t = tt(0.35)
    f = 45 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)


def hat():
    t = tt(0.06)
    n = rng.standard_normal(len(t))
    return np.diff(n, prepend=0) * np.exp(-t * 70) * 0.5


def clap():
    t = tt(0.2)
    return lp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 22)


BPM = 104
beat = 60 / BPM
bar = 4 * beat
CH = [  # root (bass), arpeggio notes
    (110.00, [220.00, 261.63, 329.63, 440.00]),   # Am
    (87.31, [174.61, 220.00, 261.63, 349.23]),    # F
    (130.81, [261.63, 329.63, 392.00, 523.25]),   # C
    (98.00, [196.00, 246.94, 293.66, 392.00]),    # G
]
PAT = [0, 1, 2, 3, 2, 1, 2, 1]

music = np.zeros(N + SR * 2, np.float32)
b = 0
while b * bar < DUR:
    root, notes = CH[b % 4]
    t0 = b * bar
    add(music, t0, bass(root, bar), 0.32)
    for k, idx in enumerate(PAT):
        add(music, t0 + k * beat / 2, pluck(notes[idx]), 0.16)
    for k in range(4):
        add(music, t0 + k * beat, kick(), 0.5 if k in (0, 2) else 0.0)
        add(music, t0 + k * beat + beat / 2, hat(), 0.18)
        if k in (1, 3) and b > 0:
            add(music, t0 + k * beat, clap(), 0.12)
    b += 1
music = music[:N]

# sudden silence when the front wing hits the bump
cl = SC["clearance"]
contact = cl["start"] + A["contact_frac"] * (cl["end"] - cl["start"])
gain = np.ones(N, np.float32)
k0, k1, k2 = int(contact * SR), int((contact + 0.9) * SR), int((contact + 1.6) * SR)
gain[k0:k1] = 0.0
gain[k1:k2] = np.linspace(0, 1, len(gain[k1:k2]))
music *= gain
fade = int(0.8 * SR)
music[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
music[-fade:] *= np.linspace(1, 0, fade)
music /= max(1e-6, np.abs(music).max()) / 0.9
write("build/music.wav", music)

# ---------------------------------------------------------------- sfx
sfx = np.zeros(N + SR * 2, np.float32)


def engine(d, fcurve, vol=1.0):
    t = tt(d)
    f = fcurve(t)
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    sq = np.sign(np.sin(2 * np.pi * ph * 0.5))
    x = lp(0.7 * saw + 0.3 * sq, 1800)
    env = np.minimum(1, t * 20) * np.minimum(1, (d - t) * 10)
    return x * env * vol


def whoosh(d=0.35):
    t = tt(d)
    n = rng.standard_normal(len(t))
    env = np.sin(np.pi * t / d) ** 2
    return (lp(n, 900) + 0.3 * lp(n, 3000)) * env


hk = SC["hook"]
# idle while rolling up, then a throttle blip
add(sfx, hk["start"], engine(hk["end"] - hk["start"], lambda t: 95 + 6 * np.sin(t * 9), 0.18))
add(sfx, hk["start"] + 0.25, engine(1.1, lambda t: 110 + 380 * np.exp(-((t - 0.35) / 0.18) ** 2)), 0.45)

# clearance: idle until contact, then scrape + clank, then nothing
add(sfx, cl["start"], engine(contact - cl["start"], lambda t: 100 + 0 * t, 0.15))
tt_ = tt(0.6)
scrape = lp(rng.standard_normal(len(tt_)), 3500) - lp(rng.standard_normal(len(tt_)), 400)
add(sfx, contact, scrape * np.exp(-tt_ * 6), 0.7)
clank = sum(np.sin(2 * np.pi * f * tt(0.8)) * np.exp(-tt(0.8) * r) for f, r in
            [(523, 6), (1187, 9), (1789, 12), (2411, 15)])
add(sfx, contact, clank, 0.18)

# traffic: rising sizzle and two warning beeps
tr = SC["traffic"]
d = tr["end"] - tr["start"]
t = tt(d)
add(sfx, tr["start"], lp(rng.standard_normal(len(t)), 5000) * (t / d) ** 2 * 0.12)
for fr in (0.45, 0.62):
    bt = tt(0.13)
    add(sfx, tr["start"] + fr * d, np.sign(np.sin(2 * np.pi * 880 * bt)) * np.minimum(1, (0.13 - bt) * 60), 0.08)

# rain bed
rn = SC["rain"]
d = rn["end"] - rn["start"]
t = tt(d)
rain = lp(rng.standard_normal(len(t)), 2200) + 0.4 * lp(rng.standard_normal(len(t)), 7000)
rain *= np.minimum(1, t * 4) * np.minimum(1, (d - t) * 4)
add(sfx, rn["start"], rain, 0.35)

# passenger: pop when the "?!" bubble appears
ps = SC["passenger"]
bt = tt(0.15)
add(sfx, ps["start"] + A["bubble_frac"] * (ps["end"] - ps["start"]),
    np.sin(2 * np.pi * np.cumsum(400 + 3000 * bt) / SR) * np.exp(-bt * 18), 0.35)

# verdict: hatchback thuds over the bump, F1 idles
vd = SC["verdict"]
d = vd["end"] - vd["start"]
span = A["hatch_to"] - A["hatch_from"]
for axle in (1.25, -1.25):
    fr = (A["bump_y"] - axle - A["hatch_from"]) / span
    th = tt(0.3)
    add(sfx, vd["start"] + fr * d, np.sin(2 * np.pi * 62 * th) * np.exp(-th * 14), 0.6)
add(sfx, vd["start"], engine(d, lambda t: 95 + 5 * np.sin(t * 7), 0.12))

# whoosh on every cut
for s in T["scenes"][1:]:
    add(sfx, s["start"] - 0.17, whoosh(), 0.12)

sfx = sfx[:N]
sfx /= max(1e-6, np.abs(sfx).max()) / 0.9
write("build/sfx.wav", sfx)
print("music + sfx written")
