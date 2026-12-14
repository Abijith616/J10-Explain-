# J10 Explain — Overdrive Theory shorts

Episode 02: **What if F1 cars were legal on the road?** (≈30 s, 720×1280, 30 fps)

Everything is rendered in GitHub Actions (`.github/workflows/render.yml`); nothing renders locally.

| Step | File | What it does |
|---|---|---|
| Script | `video/script.json` | Voice-over lines + on-screen headers per scene |
| Voice-over | `video/tts.py` | British neural voice (edge-tts, Piper fallback), fitted to ~29 s, word timings |
| Audio | `video/audio.py` | Original procedural music bed, SFX, ducking, mix |
| Visuals | `video/scene.html`, `video/scene.js` | Low-poly three.js scenes + word-by-word captions |
| Render | `video/render.mjs` | Headless Chrome, frame-by-frame PNGs |
| Encode | `video/encode.sh` | H.264 + AAC, loudness -14 LUFS → `output/` |

Push a change under `video/` (or run the workflow manually) and the finished MP4 is committed to `output/`
and attached to the run as an artifact.

## Episode 01: What if every car on Earth was a Land Rover Defender?

1080×1920, 30 fps, ~40 s. Pipeline in `defender/` (same steps as above), workflow `.github/workflows/render-defender.yml`, output in `output/defender/`.
Narration: Kokoro, 70% bm_george + 30% bm_lewis, line by line with per-line speed and pauses. Audio is all synthesised, with no engine sounds.
