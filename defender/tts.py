"""Voice-over for the Defender episode.

Kokoro-82M with a 70/30 bm_george + bm_lewis blend. Every line is synthesised
on its own so the narrator's delivery is controlled per line: speed, the pause
after it, and stressed words. Lines are trimmed with generous padding and short
fades so no word loses its first or last sound (no clipped "Yes").

Writes build/voice.wav (48 kHz) and build/timings.json (scenes + word timings).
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
LEAD = 0.30       # silence before the first word
PRE_PAD = 0.07    # kept before each line's first sound
POST_PAD = 0.10   # kept after each line's last sound
CUT_EARLY = 0.12  # cut to the next scene just before its first line

pipe = KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M")
VOICE = sum(w * pipe.load_voice(name) for name, w in SCRIPT["voice_blend"].items())


def plain(text):
    return re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)


def synth(text, speed):
    """Return (audio, words) for one line, trimmed with padding and fades."""
    chunks, words, off = [], [], 0.0
    for r in pipe(text, voice=VOICE, speed=speed, split_pattern=None):
        a = r.audio.detach().cpu().numpy().astype(np.float32).reshape(-1)
        print(f"   phonemes: {r.phonemes}")
        for tk in (r.tokens or []):
            if tk.start_ts is None or tk.end_ts is None or not re.search(r"\w", tk.text):
                continue
            words.append({"w": tk.text, "t0": off + tk.start_ts, "t1": off + tk.end_ts})
        off += len(a) / KSR
        chunks.append(a)
    x = np.concatenate(chunks)
    # Trim on a level relative to the line's own peak, so quiet onsets like the
    # "y" in "Yes" count as sound, then keep padding either side.
    level = np.abs(x)
    env = np.convolve(level, np.ones(240) / 240, mode="same")
    idx = np.where(env > 0.012 * env.max())[0]
    a = max(0, idx[0] - int(PRE_PAD * KSR))
    b = min(len(x), idx[-1] + int(POST_PAD * KSR))
    x = x[a:b].copy()
    fi, fo = int(0.006 * KSR), int(0.03 * KSR)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo)
    lead = a / KSR
    dur = len(x) / KSR
    words = [{"w": w["w"], "t0": max(0.0, w["t0"] - lead), "t1": min(dur, max(0.0, w["t1"] - lead))}
             for w in words]
    return x, words


def build(speed_k, pause_k):
    lines = []
    for seg in SCRIPT["segments"]:
        for text, speed, pause in seg["lines"]:
            sp = speed * speed_k
            print(f"[{seg['id']}] speed {sp:.2f}: {text}")
            x, words = synth(text, sp)
            lines.append({"seg": seg["id"], "text": plain(text), "x": x, "words": words,
                          "pause": pause / 1000.0 * pause_k})
    return lines


def total(lines):
    return LEAD + sum(len(l["x"]) / KSR + l["pause"] for l in lines) + TAIL


def main():
    speed_k, pause_k = 1.0, 1.0
    lines = build(speed_k, pause_k)
    for _ in range(3):
        tot = total(lines)
        print(f"== video length {tot:.2f}s (speed x{speed_k:.3f}, pauses x{pause_k:.2f})")
        if tot <= MAX_VIDEO:
            break
        over = tot / (MAX_VIDEO - 0.3)
        pause_k = max(0.75, pause_k / over)        # keep the punchline beats
        speed_k = min(1.12, speed_k * over ** 0.85)
        lines = build(speed_k, pause_k)
    print(f"== final video length {total(lines):.2f}s")

    # lay lines on the timeline
    t = LEAD
    segs = {}
    for l in lines:
        d = len(l["x"]) / KSR
        l["start"], l["end"] = t, t + d
        s = segs.setdefault(l["seg"], {"start": t, "words": [], "lines": []})
        s["end"] = t + d
        s["words"] += [{"w": w["w"], "t0": round(t + w["t0"], 4), "t1": round(t + w["t1"], 4)} for w in l["words"]]
        s["lines"].append({"text": l["text"], "start": round(t, 4), "end": round(t + d, 4)})
        t += d + l["pause"]
    duration = lines[-1]["end"] + TAIL

    out_segs = []
    for seg in SCRIPT["segments"]:
        s = segs[seg["id"]]
        out_segs.append({"id": seg["id"], "header": seg["header"], "header2": seg.get("header2"),
                         "h2word": seg.get("h2word"), "start": round(s["start"], 4), "end": round(s["end"], 4),
                         "lines": s["lines"], "words": s["words"]})
    scenes = []
    for k, s in enumerate(out_segs):
        start = 0.0 if k == 0 else s["start"] - CUT_EARLY
        end = out_segs[k + 1]["start"] - CUT_EARLY if k + 1 < len(out_segs) else duration
        scenes.append({"id": s["id"], "start": round(start, 4), "end": round(end, 4)})

    voice = np.zeros(int(duration * KSR) + KSR, dtype=np.float32)
    for l in lines:
        i = int(l["start"] * KSR)
        voice[i:i + len(l["x"])] += l["x"]
    voice = voice[: int(duration * KSR)]
    voice *= 0.89 / (np.max(np.abs(voice)) or 1.0)
    raw = os.path.join(BUILD, "voice24.wav")
    with wave.open(raw, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(KSR)
        w.writeframes((voice * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-ar", "48000",
                    os.path.join(BUILD, "voice.wav")], check=True)

    json.dump({"duration": round(duration, 4), "fps": 30, "segments": out_segs, "scenes": scenes},
              open(os.path.join(BUILD, "timings.json"), "w"), indent=1)
    print(f"Video duration {duration:.2f}s")
    for sc in scenes:
        print(f"  {sc['id']:<8} {sc['start']:6.2f} -> {sc['end']:6.2f}")


if __name__ == "__main__":
    main()
