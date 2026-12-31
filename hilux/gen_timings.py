"""Word times -> timings.json: scene cuts, cue times and the pauses opened up between lines. Usage: gen_timings.py [transcript.json]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
SCRIPT = """What if the world ended tomorrow? | Which car would you trust to survive? | You've seen what Top Gear put the Toyota Hilux through, | and somehow it kept going. |
With four wheel drive and a ton of payload, it's built for the rough stuff. | But even the toughest truck needs oil, tires, filters, and maintenance. | And when the fuel finally runs out, | the Hilux isn't broken. | The world is. |
So you find | a horse, | and somehow your truck still gets where it needs to go. | Years later, | diesel returns. | You turn the key. | It starts. | Because it's a Toyota."""      # what Toyota Voice1 really says
SEG = [(0, 2.08), (2.58, 4.47), (4.96, 7.55), (7.82, 9.60), (9.95, 13.80), (14.20, 18.60), (19.02, 21.43), (21.67, 22.95), (23.32, 24.12), (24.37, 25.15), (25.39, 26.30), (26.54, 29.27), (29.91, 30.72), (31.05, 32.03), (32.44, 33.24), (33.69, 34.44), (34.85, 36.6)]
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
hit = Z("toyota hilux through"); put = A("put the")
st = [("end", 0), ("choose", A("which car") - .12), ("tv", A("youve seen") - 1.0), ("drown", put - .05), ("burn", put + (hit - put) * .66), ("tower", hit + .4), ("alive", A("and somehow it") - 1.0),
      ("rough", A("with four") - .15), ("load", A("and a ton") - .12), ("rough2", A("its built") - .15), ("service", A("but even the") - .12), ("care", Z("and maintenance") + .12), ("fuel", A("and when the") - .15), ("drop", A("the hilux isnt") - 1.35),
      ("quit", A("the hilux isnt") - .2), ("horse", A("so you find") - .25), ("tow", A("and somehow your") - .15), ("discuss", Z("needs to go") + .05), ("years", A("years later") - .7), ("charge", Z("diesel returns") + .55), ("key", A("you turn") - .15), ("start", A("it starts") - .7), ("toyota", A("because its") - .45)]
END = film(W[-1][2]) + 2.1
scenes = [{"id": a, "start": round(s, 3), "end": round(st[i + 1][1] if i + 1 < len(st) else END, 3)} for i, (a, s) in enumerate(st)]
F = lambda p, k=0: round(film(on(p, k)), 3)
pay = F("of payload", 1)
cues = {"tonne": F("a ton", 1), "bring": pay, "food": pay + .25, "water": pay + .55, "tools": pay + .85, "legend": F("toughest truck"), "oil": F("truck needs", 2), "tyres": F("truck needs", 3), "filters": F("truck needs", 4), "coolant": F("and maintenance", 1),
        "world": F("broken the world", 2), "horse": F("find a horse", 2), "survivors": F("years later", 1), "diesel": F("diesel returns"), "key": F("turn the key", 2), "starts": F("it starts", 1)}
json.dump({"fps": 30, "duration": round(END * 30) / 30, "pauses": [[round(c, 3), s] for c, s in cuts], "scenes": scenes, "cues": cues}, open(os.path.join(ROOT, "timings.json"), "w"), indent=1)
for s in scenes: print(f"{s['id']:9}{s['start']:7.2f}{s['end']:7.2f}  {s['end'] - s['start']:.2f}")
short = [s["id"] for s in scenes if s["end"] - s["start"] < .6]
if short: raise SystemExit(f"scenes too short: {short}")
