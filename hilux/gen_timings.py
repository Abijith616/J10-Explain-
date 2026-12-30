"""Word times -> timings.json: scene cuts, cue times and the pauses opened up between lines. Usage: gen_timings.py [transcript.json]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
SCRIPT = """The world has ended. Every car is free now. | You've watched Top Gear, so you take the Toyota Hilux. | They drowned one, burned it, and blew up a building with it on top. | It still drove away. |
It has four-wheel drive, and carries a tonne. So you bring food, water, and tools. | But even a legend needs oil, filters, coolant, and tyres. | One puncture, flat battery, or broken part can stop any car. | So you look after it. | It looks after you. |
Then the fuel runs out. | The Hilux didn't quit. The world did. | So you find a horse. | It tows the Hilux. | You don't discuss this. | Years later, other survivors start making diesel again. You charge the battery. | You turn the key. | It starts without any problem. Because it's a Toyota."""
SEG = [(0, 2.08), (2.58, 4.47), (4.96, 7.55), (7.82, 9.60), (9.95, 13.80), (14.20, 18.60), (19.02, 21.43), (21.67, 22.95), (23.32, 24.12), (24.37, 25.15), (25.39, 26.30), (26.54, 29.27), (29.91, 30.72), (31.05, 32.03), (32.44, 33.24), (33.69, 34.47), (34.85, 36.6)]
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
if len(sys.argv) > 1:                                     # hang the script's words on the times of the words that were heard
    import difflib
    H = [(norm(w["w"]), w["t0"], w["t1"]) for w in json.load(open(sys.argv[1])) if norm(w["w"])]
    S = [norm(w) for w in SCRIPT.replace("|", " ").split()]
    T, same = [None] * len(S), 0
    for op, i0, i1, j0, j1 in difflib.SequenceMatcher(None, S, [h[0] for h in H], autojunk=False).get_opcodes():
        if op == "equal":
            same += i1 - i0
            for k in range(i1 - i0): T[i0 + k] = H[j0 + k][1:]
            continue
        print("DIFFERENT  script:", " ".join(S[i0:i1]) or "-", "| heard:", " ".join(h[0] for h in H[j0:j1]) or "-")
        if i1 > i0:                                       # share the time that is there between the script's words
            t0 = H[j0][1] if j1 > j0 else (H[j0 - 1][2] if j0 else 0); t1 = H[j1 - 1][2] if j1 > j0 else (H[j0][1] if j0 < len(H) else t0)
            for k in range(i1 - i0): T[i0 + k] = (t0 + (t1 - t0) * k / (i1 - i0), t0 + (t1 - t0) * (k + 1) / (i1 - i0))
    print(f"{same} of {len(S)} script words heard exactly")
    if same < .85 * len(S): raise SystemExit("the recording does not follow the script closely enough")
    W = [(w, *t) for w, t in zip(S, T)]
else:                                                     # provisional: share each stretch of speech between its words
    W = []
    for (a, b), line in zip(SEG, SCRIPT.replace("\n", " ").split("|")):
        ws = line.split(); n = [len(norm(w)) + 1.5 for w in ws]; t = a
        for w, k in zip(ws, n): W.append((norm(w), t, t + (b - a) * k / sum(n))); t += (b - a) * k / sum(n)
def find(phrase, which=0, start=0):
    q = [norm(x) for x in phrase.split()]
    hits = [i for i in range(len(W)) if [w[0] for w in W[i:i + len(q)]] == q]
    if len(hits) <= which: raise SystemExit(f"not found: {phrase}")
    return hits[which]
on = lambda p, k=0, w=0: W[find(p, w) + k][1]             # recording time the k-th word of the phrase starts
# extra silence (s) opened up in front of a phrase, so the picture can finish the thought
GAP = {k: v for k, v in json.load(open(os.path.join(ROOT, "gaps.json"))).items()}
cuts = sorted((max(0, (W[find(p) - 1][2] + on(p)) / 2 if find(p) else 0), sec) for p, sec in GAP.items())
film = lambda t: t + sum(s for c, s in cuts if c <= t)
SC = [("end", None, 0), ("tv", "youve watched", .12), ("choose", "so you take", .1), ("drown", "they drowned", .1), ("burn", "burned it", .1), ("tower", "and blew up", .08), ("alive", "it still drove", 1.0),
      ("rough", "it has", .12), ("load", "and carries a", .1), ("service", "but even a", .12), ("anycar", "one puncture", .15), ("care", "so you look", .12), ("night", "it looks after", .12), ("fuel", "then the fuel", .15), ("drop", "the hilux didnt", 1.35),
      ("quit", "the hilux didnt", .2), ("horse", "so you find", .2), ("tow", "it tows", .15), ("discuss", "you dont discuss", .75), ("years", "years later", .7), ("charge", "you charge", .12), ("key", "you turn", .15), ("start", "it starts", .7), ("toyota", "because its", .45)]
st = [(i, 0 if p is None else film(on(p)) - lead) for i, p, lead in SC]
END = film(W[-1][2]) + 2.6
scenes = [{"id": a, "start": round(s, 3), "end": round(st[i + 1][1] if i + 1 < len(st) else END, 3)} for i, (a, s) in enumerate(st)]
F = lambda p, k=0: round(film(on(p, k)), 3)
cues = {"tonne": F("carries a", 2), "bring": F("so you bring"), "food": F("so you bring", 3), "water": F("so you bring", 4), "tools": F("so you bring", 6), "legend": F("even a legend", 2), "oil": F("legend needs", 2), "filters": F("legend needs", 3), "coolant": F("legend needs", 4), "tyres": F("legend needs", 6),
        "puncture": F("one puncture", 1), "battery1": F("flat battery", 0), "part": F("broken part", 0), "stop": F("can stop", 1), "after2": F("it looks after", 2), "world": F("quit the world", 2), "horse": F("find a horse", 2), "survivors": F("other survivors", 1), "diesel": F("making diesel", 1), "key": F("turn the key", 2), "starts": F("it starts", 1), "away": F("drove away", 1), "quit": F("didnt quit", 1)}
json.dump({"fps": 30, "duration": round(END * 30) / 30, "pauses": [[round(c, 3), s] for c, s in cuts], "scenes": scenes, "cues": cues}, open(os.path.join(ROOT, "timings.json"), "w"), indent=1)
for s in scenes: print(f"{s['id']:9}{s['start']:7.2f}{s['end']:7.2f}  {s['end'] - s['start']:.2f}")
