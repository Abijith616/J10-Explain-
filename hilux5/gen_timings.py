"""Shot cuts and cues, read off the recording (word times checked against its real silences).
The film is never longer than the voice: 1522 frames = 50.733 s, recording = 50.756 s. No pauses are added."""
import json, os, subprocess
ROOT = os.path.dirname(os.path.abspath(__file__))
FPS, FRAMES = 30, 1522
ST = [("begun", 0), ("any", 1.95), ("walkby", 4.0), ("sheet", 6.15), ("hilux", 7.9), ("farm", 9.12), ("murder", 13.05), ("tree", 14.85), ("sea", 16.38), ("caravan", 17.7), ("ball", 19.15), ("fire", 20.6), ("ran", 21.95),
      ("roof", 24.3), ("blew", 27.1), ("tools", 28.85), ("again", 31.25), ("zombies", 33.6), ("collapse", 36.5), ("nuke", 39.2), ("carried", 40.8), ("outlive", 42.85), ("roaches", 45.2), ("driving", 47.38)]
CUES = {"begun": 1.14, "hilux": 8.34, "pounds": 12.62, "treehit": 15.72, "drop": 18.35, "ballhit": 20.18, "fire": 20.75, "still": 22.44, "ran": 23.26, "blew": 27.46, "running": 31.88, "again": 32.62, "feel": 35.08, "city": 37.18, "nuke": 39.5, "okay": 41.06, "lift": 46.82, "you": 49.52, "end": 50.06}
END = FRAMES / FPS
json.dump({"fps": FPS, "duration": END, "scenes": [{"id": n, "start": s, "end": ST[i + 1][1] if i + 1 < len(ST) else END} for i, (n, s) in enumerate(ST)], "cues": CUES}, open(os.path.join(ROOT, "timings.json"), "w"), indent=1)
v = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join(ROOT, "voice.mp3")]))
assert END <= v < END + 1 / FPS, (END, v)
print(f"{len(ST)} shots, film {END:.3f}s, voice {v:.3f}s")
