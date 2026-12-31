"""Transcribe the recorded voice-over with word timestamps (two models, to cross-check wording)."""
import json, os, sys
from faster_whisper import WhisperModel
name = sys.argv[1]
root = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(root, "..", "output", "bugatti24s", "transcript")
os.makedirs(out, exist_ok=True)
m = WhisperModel(name, device="cpu", compute_type="int8")
segs, _ = m.transcribe(os.path.join(root, "voice.mp3"), language="en", word_timestamps=True, beam_size=5,
                       condition_on_previous_text=False)
words = [{"w": w.word.strip(), "t0": round(w.start, 3), "t1": round(w.end, 3), "p": round(w.probability, 2)} for s in segs for w in s.words]
json.dump(words, open(os.path.join(out, name + ".json"), "w"), indent=0)
print(" ".join(w["w"] for w in words))
