"""Voice-over for the F1 episode: Kokoro am_fenrir with the deep treatment the
user picked (pitch x0.93 with tempo kept, low-end boost, gentle compression).

Every line is synthesised on its own (speed + pause per line), then pauses and
speed are tightened together until the video fits max_video_seconds.
Writes build/voice.wav (48 kHz) and build/timings.json (scenes, word timings
and the event times that scene.js and audio.py both use).
"""
import json
import os
import re
import subprocess
import wave

import numpy as np
from kokoro import KPipeline

KSR = 24000
ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
os.makedirs(BUILD, exist_ok=True)

SCRIPT = json.load(open(os.path.join(ROOT, "script.json"), encoding="utf-8"))
MAX_VIDEO = float(SCRIPT["max_video_seconds"])
TAIL = float(SCRIPT["tail_seconds"])
PITCH = float(SCRIPT["pitch"])
LEAD = 0.30
PRE_PAD = 0.06
POST_PAD = 0.09
CUT_EARLY = 0.12
MIN_PAUSE_K = 0.55
MAX_SPEED_K = 1.15

pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
VOICE = SCRIPT["voice"]


def synth(text, speed):
    chunks, words, off = [], [], 0.0
    for r in pipe(text, voice=VOICE, speed=speed, split_pattern=None):
        a = r.audio.detach().cpu().numpy().astype(np.float32).reshape(-1)
        for tk in (r.tokens or []):
            if tk.start_ts is None or tk.end_ts is None or not re.search(r"\w", tk.text):
                continue
            words.append({"w": tk.text, "t0": off + tk.start_ts, "t1": off + tk.end_ts})
        off += len(a) / KSR
        chunks.append(a)
    x = np.concatenate(chunks)
    env = np.convolve(np.abs(x), np.ones(240) / 240, mode="same")
    idx = np.where(env > 0.012 * env.max())[0]
    a = max(0, idx[0] - int(PRE_PAD * KSR))
    b = min(len(x), idx[-1] + int(POST_PAD * KSR))
    x = x[a:b].copy()
    fi, fo = int(0.006 * KSR), int(0.03 * KSR)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo)
    lead, dur = a / KSR, len(x) / KSR
    words = [{"w": w["w"], "t0": max(0.0, w["t0"] - lead), "t1": min(dur, max(0.0, w["t1"] - lead))} for w in words]
    return x, words


def build(speed_k, pause_k):
    lines = []
    for seg in SCRIPT["segments"]:
        for text, speed, pause in seg["lines"]:
            x, words = synth(text, speed * speed_k)
            lines.append({"seg": seg["id"], "text": text, "x": x, "words": words,
                          "pause": pause / 1000.0 * pause_k})
    return lines


def total(lines):
    return LEAD + sum(len(l["x"]) / KSR + l["pause"] for l in lines) + TAIL


def deep(raw, out):
    af = (f"asetrate={int(KSR * PITCH)},aresample={KSR},atempo={1 / PITCH:.5f},"
          "bass=g=6:f=110:w=0.7,equalizer=f=250:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1.2:g=-1.5,"
          "acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-16:TP=-1.5")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", af, "-ar", "48000", out], check=True)


def main():
    speed_k, pause_k = 1.0, 1.0
    lines = build(speed_k, pause_k)
    for _ in range(4):
        tot = total(lines)
        print(f"== length {tot:.2f}s (speed x{speed_k:.3f}, pauses x{pause_k:.2f})")
        if tot <= MAX_VIDEO:
            break
        speech = sum(len(l["x"]) / KSR for l in lines)
        pauses = sum(l["pause"] for l in lines) / pause_k
        pause_k = max(MIN_PAUSE_K, pause_k * 0.8)
        room = MAX_VIDEO - 0.1 - LEAD - TAIL - pauses * pause_k
        speed_k = min(MAX_SPEED_K, speed_k * speech / room) if room > 0 else MAX_SPEED_K
        lines = build(speed_k, pause_k)
    print(f"== final length {total(lines):.2f}s (speed x{speed_k:.3f}, pauses x{pause_k:.2f})")

    t, segs = LEAD, {}
    for l in lines:
        d = len(l["x"]) / KSR
        l["start"], l["end"] = t, t + d
        s = segs.setdefault(l["seg"], {"start": t, "words": [], "lines": []})
        s["end"] = t + d
        s["words"] += [{"w": w["w"], "t0": round(t + w["t0"], 4), "t1": round(t + w["t1"], 4)} for w in l["words"]]
        s["lines"].append({"text": l["text"], "start": round(t, 4), "end": round(t + d, 4)})
        t += d + l["pause"]
    duration = lines[-1]["end"] + TAIL

    out_segs = [{"id": seg["id"], **segs[seg["id"]]} for seg in SCRIPT["segments"]]
    scenes = []
    for k, s in enumerate(out_segs):
        start = 0.0 if k == 0 else s["start"] - CUT_EARLY
        end = out_segs[k + 1]["start"] - CUT_EARLY if k + 1 < len(out_segs) else duration
        scenes.append({"id": s["id"], "start": round(start, 4), "end": round(end, 4)})
    SC = {s["id"]: s for s in scenes}
    SG = {s["id"]: s for s in out_segs}

    def w(seg, pat, frac=0.5):
        for x in SG[seg]["words"]:
            if re.search(pat, x["w"], re.I):
                return x["t0"]
        print(f"   word /{pat}/ not found in {seg}, using {frac:.0%} of the scene")
        return SC[seg]["start"] + frac * (SC[seg]["end"] - SC[seg]["start"])

    def ln(seg, i):
        return SG[seg]["lines"][i]["start"]

    nb = SC["neighbour"]
    nbd = nb["end"] - nb["start"]
    nb_v = 11.0 / nbd                     # scene.js: hatch drives from x = 5.5 to -5.5
    nb_front = nb["start"] + (5.5 - 1.15) / nb_v
    E = {
        "bought": w("hook", r"^bought", 0.1), "problem": w("hook", r"^problem", 0.4), "six": w("hook", r"^six", 0.8),
        "bumpStop": SC["bump"]["start"] + 1.15, "wall": w("bump", r"^wall", 0.8),
        "but": ln("pothole", 1) - 0.1, "pot1": w("pothole", r"^potholes", 0.55) + 0.25,
        "pot2": w("pothole", r"^scrape", 0.65) + 0.1, "kerb": w("pothole", r"^crack", 0.85) - 0.05,
        "coinA0": SC["cost"]["start"] + 0.2, "coinA1": SC["cost"]["start"] + 1.1,
        "coinB0": SC["cost"]["start"] + 0.55, "coinB1": w("cost", r"^cars", 0.85) + 0.15,
        "air": ln("traffic", 1) - 0.1, "jam": ln("traffic", 2) - 0.1, "overheat": w("traffic", r"^overheat", 0.85),
        "bell": SC["cyclist"]["start"] + 0.75,
        "hot": ln("rain", 1) - 0.1, "cold": ln("rain", 2) - 0.1, "puck": ln("rain", 3) - 0.1,
        "seat": ln("mate", 1) - 0.1, "walk": ln("mate", 2) - 0.1,
        "drive": ln("shop", 1) - 0.1,
        "nbFront": nb_front, "nbRear": nb_front + 2.3 / nb_v,
    }
    E = {k: round(v, 4) for k, v in E.items()}

    voice = np.zeros(int(duration * KSR) + KSR, dtype=np.float32)
    for l in lines:
        i = int(l["start"] * KSR)
        voice[i:i + len(l["x"])] += l["x"]
    voice = voice[: int(duration * KSR)]
    voice *= 0.89 / (np.max(np.abs(voice)) or 1.0)
    raw = os.path.join(BUILD, "voice24.wav")
    with wave.open(raw, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(KSR)
        f.writeframes((voice * 32767).astype(np.int16).tobytes())
    deep(raw, os.path.join(BUILD, "voice.wav"))

    json.dump({"duration": round(duration, 4), "fps": 30, "segments": out_segs, "scenes": scenes, "events": E},
              open(os.path.join(BUILD, "timings.json"), "w"), indent=1)
    print(f"Video duration {duration:.2f}s")
    for sc in scenes:
        print(f"  {sc['id']:<10} {sc['start']:6.2f} -> {sc['end']:6.2f}")
    print("events:", E)


if __name__ == "__main__":
    main()
