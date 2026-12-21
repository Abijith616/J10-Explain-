#!/usr/bin/env bash
# Mux frames + mixed audio into the 1080x1920 master, plus review stills.
set -euo pipefail
cd "$(dirname "$0")"
OUT=../output/f1-video
mkdir -p "$OUT/stills"
NAME=$(python3 -c 'import json;print(json.load(open("script.json")).get("output_name","what-if-f1-cars-were-road-legal"))')
ffmpeg -y -loglevel error -framerate 30 -i build/frames/f%05d.jpg -i build/mix.wav \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -r 30 \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -shortest "$OUT/$NAME.mp4"
ffmpeg -y -loglevel error -i "$OUT/$NAME.mp4" -vf "fps=1/2,scale=240:-1,tile=7x3" -frames:v 1 "$OUT/contact-sheet.jpg"
# two stills per scene (early and late) for review
python3 - <<'PY'
import json, shutil
T = json.load(open("build/timings.json"))
for k, sc in enumerate(T["scenes"]):
    for tag, f in (("a", 0.3), ("b", 0.85)):
        i = int((sc["start"] + f * (sc["end"] - sc["start"])) * T["fps"])
        shutil.copy(f"build/frames/f{i:05d}.jpg", f"../output/f1-video/stills/{k:02d}-{sc['id']}-{tag}.jpg")
PY
cp build/timings.json "$OUT/timings.json"
ffmpeg -y -loglevel error -i build/voice.wav -b:a 160k "$OUT/voice-only.mp3"
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact "$OUT/$NAME.mp4"
