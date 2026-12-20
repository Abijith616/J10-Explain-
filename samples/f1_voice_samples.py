"""Deep-voice samples for the F1 episode: the locked F1 script read by the
deepest Kokoro male voices, each with a bass treatment (slight pitch-down,
low-end boost, gentle compression). Writes samples/out-f1/*.mp3.
"""
import os
import subprocess
import wave

import numpy as np
from kokoro import KPipeline

SR = 24000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out-f1")
os.makedirs(OUT, exist_ok=True)

# (text, speed, pause after in ms). Quick Zack D. Films pace, slower on punchlines.
LINES = [
    ("You just bought a Formula One car.", 1.08, 250),
    ("There's just one problem.", 1.02, 450),
    ("Actually, make that six.", 0.92, 650),
    ("It sits so low, a speed bump is basically a wall.", 1.1, 300),
    ("So you avoid every road with speed bumps.", 1.12, 200),
    ("But potholes still scrape the carbon-fibre floor, and one kerb can crack the front wing.", 1.15, 350),
    ("A new front wing costs more than most family cars.", 0.95, 650),
    ("Then traffic.", 1.05, 200),
    ("F one cars need fast-moving air to stay cool.", 1.12, 200),
    ("In a jam, there's none, so it overheats.", 1.1, 400),
    ("And then, a cyclist overtakes you.", 0.92, 650),
    ("Now it's raining.", 1.05, 200),
    ("Race tyres and brakes work best when they're hot.", 1.12, 300),
    ("Cold and wet?", 1.0, 250),
    ("Hockey pucks.", 0.88, 650),
    ("You pick up your mate.", 1.08, 200),
    ("There's one seat.", 1.0, 350),
    ("They walk.", 0.88, 550),
    ("No boot.", 1.0, 250),
    ("And the drive-through window is way above your head.", 1.05, 550),
    ("Meanwhile, your neighbour's hatchback rolls over the bump, with a dog and the weekly shop.", 1.1, 450),
    ("Would you still want one?", 0.95, 300),
]

pipes = {
    "b": KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M"),
    "a": KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M"),
}


def say(text, voice, speed):
    pipe = pipes[voice[0]]
    parts = []
    for r in pipe(text, voice=voice, speed=speed, split_pattern=None):
        a = r.audio if hasattr(r, "audio") else r[2]
        parts.append(a.detach().cpu().numpy().astype(np.float32).reshape(-1))
    x = np.concatenate(parts)
    idx = np.where(np.abs(x) > 0.01)[0]
    return x[max(0, idx[0] - 480): idx[-1] + 1440] if len(idx) else x


def read(voice):
    out = [np.zeros(int(0.3 * SR), np.float32)]
    for text, speed, pause in LINES:
        out += [say(text, voice, speed), np.zeros(int(pause / 1000 * SR), np.float32)]
    return np.concatenate(out)


def deep_filter(pitch):
    # Lower pitch by `pitch` (e.g. 0.92 = 8% lower) without changing tempo,
    # then boost the low end and even the level out.
    return (f"asetrate={int(SR * pitch)},aresample={SR},atempo={1 / pitch:.4f},"
            "bass=g=6:f=110:w=0.7,"
            "equalizer=f=250:t=q:w=1:g=2,"
            "equalizer=f=3500:t=q:w=1.2:g=-1.5,"
            "acompressor=threshold=-20dB:ratio=3:attack=5:release=120,"
            "loudnorm=I=-16:TP=-1.5")


def save(name, x, pitch):
    x = x / (np.max(np.abs(x)) or 1.0) * 0.9
    wav = os.path.join(OUT, name + ".wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    mp3 = os.path.join(OUT, name + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav,
                    "-af", deep_filter(pitch), "-ar", "44100", "-b:a", "160k", mp3],
                   check=True)
    os.remove(wav)
    print(f"{name}: {len(x) / SR:.1f}s")


onyx = read("am_onyx")
save("1_onyx_deep_US", onyx, 0.94)
save("2_lewis_deep_UK", read("bm_lewis"), 0.92)
save("3_fenrir_deep_US", read("am_fenrir"), 0.93)
save("4_george_deep_UK", read("bm_george"), 0.90)
save("5_onyx_extra_deep_US", onyx, 0.87)
