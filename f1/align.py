"""Voice-over from a supplied recording (v2): instead of synthesising with Kokoro,
take the recorded voice file named in script.json ("voice_file"), find where
each scripted word is spoken (faster-whisper word timestamps, matched back to
the script text), and write the same build/voice.wav + build/timings.json that
tts.py writes, so scene.js and audio.py work unchanged.
"""
import difflib
import json
import os
import re
import subprocess
from types import SimpleNamespace

import numpy as np
from faster_whisper import WhisperModel

ROOT = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(ROOT, "build")
os.makedirs(BUILD, exist_ok=True)
SCRIPT = json.load(open(os.path.join(ROOT, "script.json"), encoding="utf-8"))
SRC = os.path.join(ROOT, SCRIPT["voice_file"])
TAIL = float(SCRIPT["tail_seconds"])
CUT_EARLY = 0.12
SR = 16000

NUM = {"one": "1", "six": "6", "formula": "formula"}
UK = {"fiber": "fibre", "curb": "kerb", "tires": "tyres", "tire": "tyre", "neighbor": "neighbour",
      "neighbors": "neighbours", "trunk": "boot", "thru": "through", "f": "f"}


def norm_tokens(word):
    """One spoken/written word -> list of comparable tokens."""
    w = word.lower().replace("’", "'")
    out = []
    for p in re.split(r"[\s\-]+", w):
        p = re.sub(r"[^a-z0-9']", "", p)
        if not p:
            continue
        m = re.fullmatch(r"([a-z]+)(\d+)", p)          # "f1" -> "f", "1"
        parts = [m.group(1), m.group(2)] if m else [p]
        for q in parts:
            q = NUM.get(q, q)
            q = UK.get(q, q)
            out.append(q)
    return out


def decode(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def silences(x, thresh_db=-38, min_len=0.12):
    hop = int(0.01 * SR)
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms / (rms.max() + 1e-12))
    quiet = db < thresh_db
    out, i = [], 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) * 0.01 >= min_len:
                out.append((i * 0.01, j * 0.01))
            i = j
        else:
            i += 1
    return out


def main():
    x = decode(SRC)
    audio_len = len(x) / SR
    print(f"source {SCRIPT['voice_file']}: {audio_len:.2f}s")

    # script words, each with the line/segment it belongs to
    swords = []        # {"w", "toks", "seg", "line"}
    lines = []         # {"seg", "text"}
    for seg in SCRIPT["segments"]:
        for text, *_ in seg["lines"]:
            li = len(lines)
            lines.append({"seg": seg["id"], "text": text})
            for w in re.findall(r"[\w'’\-]+", text):
                swords.append({"w": w, "toks": norm_tokens(w), "seg": seg["id"], "line": li})

    prompt = " ".join(l["text"] for l in lines)
    model = WhisperModel(SCRIPT.get("align_model", "small.en"), device="cpu", compute_type="int8")
    segs, _ = model.transcribe(SRC, language="en", word_timestamps=True, initial_prompt=prompt,
                               beam_size=5, vad_filter=False, condition_on_previous_text=True)
    heard = [SimpleNamespace(word=wd.word, start=wd.start, end=wd.end) for s in segs for wd in s.words]
    # Whisper sometimes stops early in the second 30 s window: transcribe what is left on its own
    for _ in range(3):
        last = heard[-1].end if heard else 0.0
        if last > audio_len - 1.0:
            break
        cut = max(0.0, last - 0.05)
        tail = os.path.join(BUILD, "tail.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{cut:.3f}", "-i", SRC, "-ac", "1", "-ar", str(SR), tail], check=True)
        done = len(heard)
        rest = " ".join(prompt.split()[max(0, done - 3):])
        more, _ = model.transcribe(tail, language="en", word_timestamps=True, initial_prompt=rest, beam_size=5,
                                   vad_filter=False, condition_on_previous_text=False)
        more = [SimpleNamespace(word=wd.word, start=wd.start + cut, end=wd.end + cut) for s in more for wd in s.words]
        print(f"tail pass from {cut:.2f}s: {len(more)} more words")
        if not more:
            break
        heard += more
    print("heard:", " ".join(f"{w.word.strip()}@{w.start:.2f}" for w in heard))

    # flatten to tokens and match
    stoks, sidx = [], []
    for i, w in enumerate(swords):
        for t in w["toks"]:
            stoks.append(t); sidx.append(i)
    htoks, htime = [], []
    for w in heard:
        tk = norm_tokens(w.word)
        for k, t in enumerate(tk):
            # split a multi-token word's span evenly
            a = w.start + (w.end - w.start) * k / len(tk)
            b = w.start + (w.end - w.start) * (k + 1) / len(tk)
            htoks.append(t); htime.append((a, b))
    sm = difflib.SequenceMatcher(a=stoks, b=htoks, autojunk=False)
    t0 = [None] * len(swords); t1 = [None] * len(swords)
    matched = 0
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            i = sidx[a + k]
            ta, tb = htime[b + k]
            t0[i] = ta if t0[i] is None else min(t0[i], ta)
            t1[i] = tb if t1[i] is None else max(t1[i], tb)
            matched += 1
    print(f"matched {matched}/{len(stoks)} script tokens")
    if matched < 0.6 * len(stoks):
        raise SystemExit("voice file does not match the script well enough")

    # interpolate words that were not heard (by character count between known neighbours)
    known = [i for i in range(len(swords)) if t0[i] is not None]
    for i in range(len(swords)):
        if t0[i] is not None:
            continue
        prv = max([k for k in known if k < i], default=None)
        nxt = min([k for k in known if k > i], default=None)
        a = t1[prv] if prv is not None else 0.0
        b = t0[nxt] if nxt is not None else audio_len
        lo = prv + 1 if prv is not None else 0
        hi = nxt if nxt is not None else len(swords)
        span = swords[lo:hi]
        tot = sum(len(w["w"]) for w in span) or 1
        acc = sum(len(w["w"]) for w in swords[lo:i])
        t0[i] = a + (b - a) * acc / tot
        t1[i] = a + (b - a) * (acc + len(swords[i]["w"])) / tot

    # line boundaries, snapped to the real pauses in the recording
    sil = silences(x)
    for li, l in enumerate(lines):
        ws = [k for k, w in enumerate(swords) if w["line"] == li]
        s, e = t0[ws[0]], t1[ws[-1]]
        ends = [b for a, b in sil if s - 0.35 <= b <= s + 0.12]
        starts = [a for a, b in sil if e - 0.12 <= a <= e + 0.35]
        if ends:
            s = min(ends, key=lambda v: abs(v - s))
        if starts:
            e = min(starts, key=lambda v: abs(v - e))
        l["start"], l["end"] = max(0.0, s - 0.03), min(audio_len, e)
        fixed = SCRIPT.get("line_times", {}).get(l["text"])
        if fixed:                       # measured by hand: spread the words over it by length
            l["start"], l["end"] = fixed
            tot = sum(len(swords[k]["w"]) + 1 for k in ws)
            acc = 0
            for k in ws:
                t0[k] = fixed[0] + (fixed[1] - fixed[0]) * acc / tot
                acc += len(swords[k]["w"]) + 1
                t1[k] = fixed[0] + (fixed[1] - fixed[0]) * acc / tot
        l["words"] = [{"w": swords[k]["w"], "t0": round(t0[k], 4), "t1": round(t1[k], 4)} for k in ws]
        print(f"  {l['start']:6.2f}-{l['end']:6.2f}  {l['text']}")

    duration = max(audio_len, lines[-1]["end"] + TAIL)
    segs_out = {}
    for l in lines:
        s = segs_out.setdefault(l["seg"], {"start": l["start"], "words": [], "lines": []})
        s["end"] = l["end"]
        s["words"] += l["words"]
        s["lines"].append({"text": l["text"], "start": round(l["start"], 4), "end": round(l["end"], 4)})
    out_segs = [{"id": seg["id"], **segs_out[seg["id"]]} for seg in SCRIPT["segments"]]
    scenes = []
    for k, s in enumerate(out_segs):
        start = 0.0 if k == 0 else s["start"] - CUT_EARLY
        end = out_segs[k + 1]["start"] - CUT_EARLY if k + 1 < len(out_segs) else duration
        scenes.append({"id": s["id"], "start": round(start, 4), "end": round(end, 4)})
    SC = {s["id"]: s for s in scenes}
    SG = {s["id"]: s for s in out_segs}

    def w(seg, pat, frac=0.5):
        for q in SG[seg]["words"]:
            if re.search(pat, q["w"], re.I):
                return q["t0"]
        print(f"   word /{pat}/ not found in {seg}, using {frac:.0%} of the scene")
        return SC[seg]["start"] + frac * (SC[seg]["end"] - SC[seg]["start"])

    def ln(seg, i):
        return SG[seg]["lines"][i]["start"]

    nb = SC["neighbour"]
    nb_v = 11.0 / (nb["end"] - nb["start"])     # scene.js: hatch drives from x = 5.5 to -5.5
    nb_front = nb["start"] + (5.5 - 1.15) / nb_v
    # events for the v2 wording (see script.json); scene.js reads these names
    def lend(seg, i):
        return SG[seg]["lines"][i]["end"]

    E = {
        "bought": w("hook", r"^bought", 0.1), "problem": w("hook", r"^problem", 0.4), "six": w("hook", r"^six", 0.8),
        "bumpStop": SC["bump"]["start"] + 1.15, "wall": w("bump", r"^walls?$", 0.8),
        "but": SC["pothole"]["start"] + 0.7, "pot1": w("pothole", r"^potholes", 0.2) + 0.3,
        "pot2": w("pothole", r"^floor", 0.4) + 0.05, "kerb": w("pothole", r"^destroy", 0.85) - 0.05,
        "air": ln("traffic", 1) - 0.1, "jam": ln("traffic", 2) - 0.1, "overheat": w("traffic", r"^overheat", 0.85),
        "bell": SC["cyclist"]["start"] + 0.75,
        "hot": ln("rain", 1) - 0.1, "cold": ln("rain", 1) - 0.1, "puck": ln("rain", 2) - 0.1,
        "seat": ln("mate", 1) - 0.1, "walk": lend("mate", 1) + 0.15,
        "drive": ln("shop", 2) - 0.1,
        "nbFront": nb_front, "nbRear": nb_front + 2.3 / nb_v,
        "outroWide": w("outro", r"^car$", 0.5),
    }
    if "cost" in SC:
        E.update({"coinA0": SC["cost"]["start"] + 0.2, "coinA1": SC["cost"]["start"] + 1.1,
                  "coinB0": SC["cost"]["start"] + 0.55, "coinB1": w("cost", r"^cars", 0.85) + 0.15})
    E = {k: round(v, 4) for k, v in E.items()}

    # the recording as the voice track: as recorded, padded to the video length, gently levelled
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", SRC, "-af",
                    f"apad=whole_dur={duration:.3f},loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "48000",
                    "-t", f"{duration:.3f}", os.path.join(BUILD, "voice.wav")], check=True)

    json.dump({"duration": round(duration, 4), "fps": 30, "segments": out_segs, "scenes": scenes, "events": E},
              open(os.path.join(BUILD, "timings.json"), "w"), indent=1)
    print(f"Video duration {duration:.2f}s")
    for sc in scenes:
        print(f"  {sc['id']:<10} {sc['start']:6.2f} -> {sc['end']:6.2f}")
    print("events:", E)


if __name__ == "__main__":
    main()
