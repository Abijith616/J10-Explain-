"""Voice-over + timing + captions.

Generates one TTS clip per scene (edge-tts, British voice; espeak-ng fallback),
lays the scenes out on a frame grid, and writes:
  build/voice.wav      full-length narration track
  build/timing.json    scene frame ranges (drives the Blender animation)
  build/captions.ass   word-by-word captions + scene title cards
"""
import asyncio
import json
import math
import os
import subprocess
import wave

import numpy as np

SR = 44100
S = json.load(open("script.json"))
FPS = S["fps"]
os.makedirs("build/vo", exist_ok=True)


def to_wav(src, dst):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR),
                    "-sample_fmt", "s16", dst], check=True)


def read_wav(p):
    with wave.open(p) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0


def write_wav(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(p, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


async def edge(text, mp3):
    import edge_tts
    try:
        comm = edge_tts.Communicate(text, S["voice"], rate=S["rate"], boundary="WordBoundary")
    except TypeError:  # older edge-tts: word boundaries are the default
        comm = edge_tts.Communicate(text, S["voice"], rate=S["rate"])
    words = []
    with open(mp3, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                a = ch["offset"] / 1e7
                words.append([a, a + ch["duration"] / 1e7, ch["text"]])
    if not words:
        raise RuntimeError("no word boundaries returned")
    return words


def espeak(text, wav):
    subprocess.run(["espeak-ng", "-v", "en-gb", "-s", "165", "-w", wav, text], check=True)
    dur = len(read_wav_any(wav)) / SR
    toks = text.split()
    weights = [len(t) + 2 for t in toks]
    tot = sum(weights)
    words, t = [], 0.05
    for tok, wgt in zip(toks, weights):
        d = (dur - 0.1) * wgt / tot
        words.append([t, t + d * 0.9, tok.strip(".,?!")])
        t += d
    return words


def read_wav_any(p):
    tmp = p + ".norm.wav"
    to_wav(p, tmp)
    return read_wav(tmp)


def synth(i, text):
    mp3 = f"build/vo/{i}.mp3"
    wav = f"build/vo/{i}.wav"
    try:
        words = asyncio.run(edge(text, mp3))
        to_wav(mp3, wav)
        engine = "edge-tts"
    except Exception as e:  # network / service failure
        print(f"edge-tts failed for scene {i}: {e!r}; falling back to espeak-ng")
        raw = f"build/vo/{i}.raw.wav"
        words = espeak(text, raw)
        to_wav(raw, wav)
        engine = "espeak-ng"
    return read_wav(wav), words, engine


def ass_time(t):
    t = max(0.0, t)
    h = int(t // 3600)
    m = int(t % 3600 // 60)
    s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def main():
    lead, tail = S["lead"], S["tail"]
    hl = {w.lower() for w in S["highlight"]}
    scenes, events, clips = [], [], []
    frame = 1
    n = len(S["scenes"])
    for i, sc in enumerate(S["scenes"]):
        clip, words, engine = synth(i, sc["vo"])
        # trim the service's leading/trailing silence so scenes stay tight
        a0 = max(0.0, words[0][0] - 0.06)
        a1 = min(len(clip) / SR, words[-1][1] + 0.2)
        clip = clip[int(a0 * SR):int(a1 * SR)]
        words = [[w0 - a0, w1 - a0, txt] for w0, w1, txt in words]
        print(f"scene {sc['id']}: {len(clip)/SR:.2f}s via {engine}")
        dur = lead + len(clip) / SR + 0.2
        nfr = math.ceil(dur * FPS) + (math.ceil(tail * FPS) if i == n - 1 else 0)
        f0, f1 = frame, frame + nfr
        start, end = (f0 - 1) / FPS, (f1 - 1) / FPS
        scenes.append({"id": sc["id"], "title": sc["title"], "f0": f0, "f1": f1,
                       "start": start, "end": end})
        clips.append((start + lead, clip))
        for j, (a, b, txt) in enumerate(words):
            ws = start + lead + a
            nxt = start + lead + words[j + 1][0] if j + 1 < len(words) else end - 0.05
            we = min(nxt, start + lead + b + 0.35) if j + 1 == len(words) else nxt
            events.append((ws, max(we, ws + 0.12), txt))
        frame = f1
    total = frame - 1
    duration = total / FPS

    voice = np.zeros(int(duration * SR) + SR, np.float32)
    for t0, c in clips:
        k = int(t0 * SR)
        voice[k:k + len(c)] += c
    write_wav("build/voice.wav", voice[:int(duration * SR)])

    json.dump({"fps": FPS, "total_frames": total, "duration": duration, "scenes": scenes,
               "anim": S["anim"]}, open("build/timing.json", "w"), indent=2)

    lines = [
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 720", "PlayResY: 1280",
        "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, "
        "Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: Word,Liberation Sans,68,&H00FFFFFF,&H00FFFFFF,&H00151515,&H64000000,-1,0,0,0,100,100,0,0,1,5,3,5,40,40,0,1",
        "Style: Title,Liberation Sans,72,&H00FFFFFF,&H00FFFFFF,&H00151515,&H64000000,-1,0,0,0,100,100,0,0,1,5,4,8,50,50,150,1",
        "Style: Hook,Liberation Sans,58,&H00FFFFFF,&H00FFFFFF,&H00151515,&H64000000,-1,0,0,0,100,100,0,0,1,5,4,8,60,60,140,1",
        "Style: Tag,Liberation Sans,24,&H40FFFFFF,&H00FFFFFF,&H80151515,&H00000000,-1,0,0,0,100,100,2,0,1,2,0,2,40,40,70,1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    for k, sc in enumerate(scenes):
        style = "Hook" if k == 0 else "Title"
        pop = r"{\fad(80,0)\fscx85\fscy85\t(0,120,\fscx100\fscy100)}"
        lines.append(f"Dialogue: 1,{ass_time(sc['start'])},{ass_time(sc['end'])},{style},,0,0,0,,{pop}{sc['title']}")
    lines.append(f"Dialogue: 0,{ass_time(0)},{ass_time(scenes[0]['end'])},Tag,,0,0,0,,FICTIONAL SCENARIO • ILLUSTRATION ONLY")
    for ws, we, txt in events:
        col = r"\c&H000C59E8&" if txt.strip(".,?!'").lower() in hl else ""
        tag = r"{\pos(360,830)\fscx80\fscy80\t(0,90,\fscx100\fscy100)" + col + "}"
        lines.append(f"Dialogue: 2,{ass_time(ws)},{ass_time(we)},Word,,0,0,0,,{tag}{txt}")
    open("build/captions.ass", "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(f"total {total} frames = {duration:.2f}s")


if __name__ == "__main__":
    main()
