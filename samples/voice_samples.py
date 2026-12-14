"""Voice samples for the Defender episode: the same locked script read by
several Kokoro voices, once with the "Unbothered Bloke" delivery (per-line
speed, pauses before punchlines, stressed words) and once flat for comparison.
Writes samples/out/*.mp3.
"""
import os
import re
import subprocess
import wave

import numpy as np
import torch
from kokoro import KPipeline

SR = 24000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)

# (text, speed, pause after in ms)
LINES = [
    ("Overnight, every car on Earth became a Land Rover Defender.", 1.08, 300),
    ("Yes.", 1.0, 220),
    ("Even yours.", 0.95, 350),
    ("How bad could it get?", 1.0, 500),
    ("Problem one: parking.", 1.05, 200),
    ("The cars changed overnight.", 1.05, 300),
    ("The car parks didn't.", 0.9, 500),
    ("Problem two: fuel. Heavier cars need more energy to move.", 1.08, 250),
    ("The petrol station?", 1.0, 400),
    ("It knows your name now.", 0.88, 600),
    ("But wait!", 1.1, 150),
    ("The countryside just got an [upgrade](+1).", 1.08, 200),
    ("Mud, ruts, steep hills?", 1.05, 200),
    ("That's exactly what a Defender is built for.", 1.05, 500),
    ("The catch?", 1.0, 300),
    ("Four-wheel drive won't fix a traffic jam.", 1.05, 300),
    ("It just makes a [taller](+1) one.", 0.88, 600),
    ("So. Brilliant on a farm.", 1.0, 200),
    ("Rubbish in a city.", 0.92, 400),
    ("Which car should we turn the whole planet into next?", 1.02, 300),
]

pipe = KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M")


def say(text, voice, speed):
    parts = []
    for r in pipe(text, voice=voice, speed=speed, split_pattern=None):
        a = r.audio if hasattr(r, "audio") else r[2]
        parts.append(a.detach().cpu().numpy().astype(np.float32).reshape(-1))
    x = np.concatenate(parts)
    idx = np.where(np.abs(x) > 0.01)[0]  # trim edge silence so our pauses rule
    return x[max(0, idx[0] - 480): idx[-1] + 1440] if len(idx) else x


def save(name, x):
    x = x / (np.max(np.abs(x)) or 1.0) * 0.9
    wav = os.path.join(OUT, name + ".wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav,
                    "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100",
                    "-b:a", "128k", os.path.join(OUT, name + ".mp3")], check=True)
    os.remove(wav)
    print(f"{name}: {len(x) / SR:.1f}s")


def styled(voice):
    out = [np.zeros(int(0.3 * SR), np.float32)]
    for text, speed, pause in LINES:
        out += [say(text, voice, speed), np.zeros(int(pause / 1000 * SR), np.float32)]
    return np.concatenate(out)


def flat(voice):
    text = " ".join(re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t) for t, _, _ in LINES)
    return say(text, voice, 1.0)


george = pipe.load_voice("bm_george")
lewis = pipe.load_voice("bm_lewis")
blend = 0.7 * george + 0.3 * lewis

save("1_george_personality", styled("bm_george"))
save("2_lewis_personality", styled("bm_lewis"))
save("3_daniel_personality", styled("bm_daniel"))
save("4_george-lewis-blend_personality", styled(blend))
save("5_george_FLAT_for_comparison", flat("bm_george"))
