"""Film timing. Scene cuts are written in recording time; PAUSES open up the voice so the pictures have room."""
import json, os
PAUSES = [[4.95, .6], [17.4, .4], [20.8, 2.4], [35.7, 1.3], [39.05, .5], [46.7, 1.7], [50.05, .6]]
film = lambda t: t + sum(s for at, s in PAUSES if t > at)
# (scene, where it starts in the recording) or (scene, None, film time)
CUTS = [("stand", 0), ("launch", 2.95), ("cruise", 5.35), ("counter", 8.6), ("globe", 12.75), ("problem", 15.55), ("fuel", 17.6), ("stranded", None, 21.9), ("tanker", 21.5),
        ("xray", 24.3), ("heat", 27.15), ("wall", 29.2), ("runout", 32.15), ("cow", 34.3), ("sky", 35.95), ("couldyou", 38.12), ("night", 39.25), ("blink", 41.75), ("pitch", 43.85), ("open", None, 52.2), ("back", 46.85), ("youare", 50.1), ("toilet", None, 59.1)]
END = 61.6
st = [c[2] if len(c) > 2 else film(c[1]) for c in CUTS] + [END]
S = [{"id": c[0], "start": round(st[i], 2), "end": round(st[i + 1], 2)} for i, c in enumerate(CUTS)]
W = {k: round(film(t), 2) for k, t in dict(straight=4.1, insane=9.46, ten=10.08, km=11.9, quarter=13.86, problem=16.7, fuel=18.24, empty=19.0, nine=19.7, fine=21.56, unlimited=22.68, tires=24.66, engine=25.28, brakes=25.86, heat=28.1, indestructible=30.32, track=33.16, survived=36.74, could=38.28, closing=41.94, one=42.98, entire=44.98, pitch=45.94, biggest=48.86, you=50.34).items()}
json.dump({"fps": 30, "duration": END, "pauses": PAUSES, "words": W, "scenes": S}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "timings.json"), "w"), indent=1)
for s in S: print(s["id"], s["start"], round(s["end"] - s["start"], 2))
