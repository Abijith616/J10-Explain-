# J10 Explain — "What if F1 cars were legal on the road?"

~30 s vertical (720×1280, 30 fps) low-poly 3D explainer with voice-over, music and captions.
Everything is rendered in GitHub Actions; nothing needs to run locally.

Pipeline (`.github/workflows/render.yml`, runs on every push to `main` or manually):

1. **prep** – `tools/tts.py` makes the British voice-over (edge-tts, espeak-ng fallback),
   lays out scene timing (`build/timing.json`) and word-by-word captions (`build/captions.ass`);
   `tools/music.py` synthesises an original music bed and sound effects.
2. **render** – `blender/scene.py` builds the street, F1 car, hatchbacks and characters
   procedurally and renders with Cycles, split across 8 parallel jobs.
3. **assemble** – `tools/assemble.sh` burns in captions, mixes audio and encodes the MP4.

Download the result from the run's **Artifacts**: `what-if-f1-cars-were-road-legal-720p`.

Edit the narration/titles in `script.json`; scene timing follows the voice automatically.
