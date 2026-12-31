"""Word times -> timings.json: scene cuts, cue times and the pauses opened up between lines. Usage: gen_timings.py [transcript.json]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
SCRIPT = """The apocalypse has begun. | You can choose any car in the world. | Which one are you taking? | A Toyota Hilux. | Smart choice. | With four wheel drive and a tough build, | it can handle rough terrain and carry heavy loads. | But | there's a catch. |
Even a Hilux needs oil, filters, tires, and regular maintenance. | And your local garage? | Gone. | Forever. | Then comes the biggest problem. | Fuel. | Stored diesel can go bad, | and nobody's delivering more. | And even one flat tire or dead battery could leave you stranded. |
So, | is the Hilux one of the best apocalypse cars? | Absolutely. | But the real winner isn't the toughest car. | It's the one you can keep running. | What would you choose?"""      # what "Toyota PDF Accurate" really says
SEG = [(0, 1.85), (2.65, 4.56), (4.96, 5.79), (6.31, 7.42), (7.73, 8.54), (8.89, 10.83), (10.99, 13.56), (13.99, 14.32), (14.68, 16.00), (16.34, 20.39), (20.64, 21.65), (22.00, 22.37), (22.73, 23.25), (23.70, 25.39), (25.87, 26.33), (26.77, 28.26), (28.46, 29.93), (30.33, 33.83), (34.20, 34.49), (34.69, 37.06), (37.39, 38.19), (38.58, 40.71), (41.14, 42.60), (43.12, 43.94)]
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
    W, n = [], 0                                          # every phrase starts and ends where the recording is really silent; Whisper only places the words inside it
    for (a, b), line in zip(SEG, SCRIPT.split("|")):
        ws = line.split(); q = [list(t) for t in T[n:n + len(ws)]]; n += len(ws)
        if abs(q[0][0] - a) > .3 or abs(q[-1][1] - b) > .3: print(f"SNAPPED {line.strip()[:40]!r}: {q[0][0]:.2f}-{q[-1][1]:.2f} -> {a:.2f}-{b:.2f}")
        q[0][0], q[-1][1], last = a, b, a
        for k, t in enumerate(q):
            t[0] = min(max(t[0], last), b - .06 * (len(q) - k)); t[1] = min(max(t[1], t[0] + .05), b); last = t[0] + .06
        W += [(norm(w), *t) for w, t in zip(ws, q)]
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
A = lambda p, k=0: film(on(p, k))                         # film time the k-th word starts / the last word ends
Z = lambda p: film(W[find(p) + len(p.split()) - 1][2])
st = [("begun", 0), ("anycar", A("you can choose") - .25), ("which", A("which one") - .15), ("hilux", A("a toyota hilux") - .2), ("smart", A("smart choice") - .12), ("wheel", A("with four") - .15), ("rough", A("and a tough") - .05), ("heavy", A("and carry heavy") - .1),
      ("catch", A("but theres") - .15), ("service", A("even a hilux") - .15), ("garage", A("and your local") - .2), ("problem", A("then comes") - .3), ("diesel", A("stored diesel") - .15), ("deliver", A("and nobodys") - .1), ("flat", A("and even one") - .2), ("stranded", A("or dead") - .05),
      ("best", A("so is the") - .4), ("yes", A("absolutely") - .15), ("toughest", A("but the real") - .2), ("running", A("its the one") - .15), ("choose", A("what would") - .3)]
END = film(W[-1][2]) + 2.3
scenes = [{"id": a, "start": round(s, 3), "end": round(st[i + 1][1] if i + 1 < len(st) else END, 3)} for i, (a, s) in enumerate(st)]
F = lambda p, k=0: round(film(on(p, k)), 3)
cues = {"begun": F("has begun", 1), "smart": F("smart choice"), "catch": F("a catch", 1), "legend": F("a hilux needs", 1), "oil": F("needs oil", 1), "filters": F("oil filters", 1), "tyres": F("filters tires", 1), "coolant": F("regular maintenance"), "garage": F("local garage", 1), "gone": F("gone"), "forever": F("forever"),
        "fuel": F("problem fuel", 1), "bad": F("go bad", 0), "flat": F("flat tire"), "battery": F("dead battery"), "stranded": F("you stranded", 1), "yes": F("absolutely"), "run": F("keep running", 1), "ask": F("what would")}
json.dump({"fps": 30, "duration": round(END * 30) / 30, "pauses": [[round(c, 3), s] for c, s in cuts], "scenes": scenes, "cues": cues}, open(os.path.join(ROOT, "timings.json"), "w"), indent=1)
for s in scenes: print(f"{s['id']:9}{s['start']:7.2f}{s['end']:7.2f}  {s['end'] - s['start']:.2f}")
short = [s["id"] for s in scenes if s["end"] - s["start"] < .6]
if short: raise SystemExit(f"scenes too short: {short}")
