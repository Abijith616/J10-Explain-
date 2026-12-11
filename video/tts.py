"""Voice-over: synthesise each script segment, lay them on a timeline, and
write build/voice.wav + build/timings.json (scene cuts and word timings).

Primary engine: Kokoro-82M (natural British male voice, token timestamps).
Fallbacks: edge-tts, then Piper.
"""
import asyncio
import json
import math
import os
import re
import subprocess
import urllib.request
import wave

import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
os.makedirs(BUILD, exist_ok=True)

SCRIPT = json.load(open(os.path.join(ROOT, "script.json"), encoding="utf-8"))
VOICE = SCRIPT.get("voice", "en-GB-RyanNeural")
TARGET = float(SCRIPT.get("target_voice_seconds", 28.8))
MIN_DUR = float(SCRIPT.get("min_duration", 30.0))
LEAD = 0.35   # silence before first line
GAP = 0.22    # pause between lines
CUT_EARLY = 0.12  # cut to the next scene slightly before its line starts


def to_wav(src, dst):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
                    "-ac", "1", "-ar", str(SR), dst], check=True)


def read_wav(path):
    with wave.open(path) as w:
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return data.astype(np.float32) / 32768.0


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def trim(x):
    idx = np.where(np.abs(x) > 0.01)[0]
    if len(idx) == 0:
        return x, 0.0
    a = max(0, idx[0] - int(0.02 * SR))
    b = min(len(x), idx[-1] + int(0.06 * SR))
    return x[a:b], a / SR


def estimate_words(text, dur):
    toks = text.split()
    weights = [len(re.sub(r"[^\w]", "", t)) + 2 for t in toks]
    total = sum(weights)
    t, out = 0.0, []
    for tok, w in zip(toks, weights):
        d = dur * w / total
        out.append({"w": re.sub(r"[^\w'\-]", "", tok), "t0": t, "t1": t + d * 0.9})
        t += d
    return out


# ---------------------------------------------------------------- kokoro
KOKORO_VOICE = SCRIPT.get("kokoro_voice", "bm_george")
_kp = None


def synth_kokoro(i, text, rate_pct):
    global _kp
    from kokoro import KPipeline
    if _kp is None:
        _kp = KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M")
    speed = 1.0 + rate_pct / 100.0
    chunks, words, off = [], [], 0.0
    for r in _kp(text, voice=KOKORO_VOICE, speed=speed, split_pattern=r"\n+"):
        audio = r.audio if hasattr(r, "audio") else r[2]
        audio = audio.detach().cpu().numpy() if hasattr(audio, "detach") else np.asarray(audio)
        audio = audio.astype(np.float32).reshape(-1)
        for tk in (getattr(r, "tokens", None) or []):
            if tk.start_ts is None or tk.end_ts is None or not re.search(r"\w", tk.text):
                continue
            words.append({"w": tk.text, "t0": off + tk.start_ts, "t1": off + tk.end_ts})
        off += len(audio) / 24000
        chunks.append(audio)
    raw = os.path.join(BUILD, f"seg{i}_k.wav")
    x = np.concatenate(chunks)
    x = x / (np.max(np.abs(x)) or 1.0) * 0.9
    with wave.open(raw, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    wav = os.path.join(BUILD, f"seg{i}.wav")
    to_wav(raw, wav)
    return read_wav(wav), words


# ---------------------------------------------------------------- edge-tts
async def _edge(text, rate, mp3):
    import edge_tts
    try:
        com = edge_tts.Communicate(text, VOICE, rate=rate, boundary="WordBoundary")
    except TypeError:
        com = edge_tts.Communicate(text, VOICE, rate=rate)
    words = []
    with open(mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"w": ch["text"], "t0": ch["offset"] / 1e7,
                              "t1": (ch["offset"] + ch["duration"]) / 1e7})
    return words


def synth_edge(i, text, rate_pct):
    mp3 = os.path.join(BUILD, f"seg{i}.mp3")
    wav = os.path.join(BUILD, f"seg{i}.wav")
    words = asyncio.run(_edge(text, f"{rate_pct:+d}%", mp3))
    to_wav(mp3, wav)
    return read_wav(wav), words


# ---------------------------------------------------------------- piper
PIPER_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/"


def synth_piper(i, text, rate_pct):
    model = os.path.join(BUILD, "en_GB-alan-medium.onnx")
    for name in ("en_GB-alan-medium.onnx", "en_GB-alan-medium.onnx.json"):
        p = os.path.join(BUILD, name)
        if not os.path.exists(p):
            urllib.request.urlretrieve(PIPER_BASE + name, p)
    from piper import PiperVoice
    voice = PiperVoice.load(model)
    raw = os.path.join(BUILD, f"seg{i}_raw.wav")
    scale = 1.0 / (1.0 + rate_pct / 100.0)
    with wave.open(raw, "wb") as wf:
        try:
            from piper import SynthesisConfig
            voice.synthesize_wav(text, wf, syn_config=SynthesisConfig(length_scale=scale))
        except ImportError:
            voice.synthesize(text, wf, length_scale=scale)
    wav = os.path.join(BUILD, f"seg{i}.wav")
    to_wav(raw, wav)
    return read_wav(wav), []


def synth_all(engine, rate_pct):
    out = []
    for i, seg in enumerate(SCRIPT["segments"]):
        x, words = engine(i, seg["text"], rate_pct)
        x, lead = trim(x)
        dur = len(x) / SR
        if words:
            words = [{"w": w["w"], "t0": max(0.0, w["t0"] - lead),
                      "t1": min(dur, max(0.0, w["t1"] - lead))} for w in words]
        else:
            words = estimate_words(seg["text"], dur)
        out.append((x, words))
    return out


def total_len(parts):
    return LEAD + sum(len(x) / SR for x, _ in parts) + GAP * (len(parts) - 1)


def main():
    engines = [("kokoro", synth_kokoro), ("edge-tts", synth_edge), ("piper", synth_piper)]
    parts = None
    for name, engine in engines:
        try:
            rate = 0 if name == "kokoro" else 6
            parts = synth_all(engine, rate)
            for _ in range(3):
                tot = total_len(parts)
                print(f"[{name}] rate {rate:+d}% -> voice length {tot:.2f}s")
                if tot > TARGET:
                    rate += int(math.ceil((tot / TARGET - 1) * 100)) + 2
                elif tot < TARGET - 3.5 and rate > -4:
                    rate = max(-4, rate - int((TARGET - tot) / TARGET * 100))
                else:
                    break
                parts = synth_all(engine, rate)
            print(f"Using {name} at {rate:+d}%  ({total_len(parts):.2f}s)")
            break
        except Exception as e:  # noqa: BLE001
            print(f"[{name}] failed: {e!r}")
            if name == "kokoro" and os.environ.get("REQUIRE_KOKORO"):
                raise
            parts = None
    if parts is None:
        raise SystemExit("No TTS engine worked")

    segs, t = [], LEAD
    for seg, (x, words) in zip(SCRIPT["segments"], parts):
        dur = len(x) / SR
        segs.append({
            "id": seg["id"], "header": seg["header"], "header2": seg.get("header2"),
            "text": seg["text"], "start": t, "end": t + dur,
            "words": [{"w": w["w"], "t0": t + w["t0"], "t1": t + w["t1"]} for w in words],
        })
        t += dur + GAP
    duration = max(MIN_DUR, segs[-1]["end"] + 0.9)

    scenes = []
    for k, s in enumerate(segs):
        start = 0.0 if k == 0 else s["start"] - CUT_EARLY
        end = segs[k + 1]["start"] - CUT_EARLY if k + 1 < len(segs) else duration
        scenes.append({"id": s["id"], "start": round(start, 4), "end": round(end, 4)})

    voice = np.zeros(int(duration * SR) + SR, dtype=np.float32)
    for s, (x, _) in zip(segs, parts):
        i = int(s["start"] * SR)
        voice[i:i + len(x)] += x
    voice = voice[: int(duration * SR)]
    peak = np.max(np.abs(voice)) or 1.0
    write_wav(os.path.join(BUILD, "voice.wav"), voice * (0.89 / peak))

    json.dump({"duration": duration, "fps": 30, "segments": segs, "scenes": scenes},
              open(os.path.join(BUILD, "timings.json"), "w"), indent=1)
    print(f"Video duration {duration:.2f}s")
    for sc in scenes:
        print(f"  {sc['id']:<10} {sc['start']:6.2f} -> {sc['end']:6.2f}")


if __name__ == "__main__":
    main()
