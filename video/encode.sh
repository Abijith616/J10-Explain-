#!/usr/bin/env bash
# Mux frames + mixed audio into the 720p master, plus a preview contact sheet.
set -euo pipefail
cd "$(dirname "$0")"
OUT=../output
mkdir -p "$OUT"
NAME=what-if-f1-cars-were-road-legal
ffmpeg -y -loglevel error -framerate 30 -i build/frames/f%05d.png -i build/mix.wav \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -r 30 \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -shortest "$OUT/$NAME.mp4"
ffmpeg -y -loglevel error -i "$OUT/$NAME.mp4" -vf "fps=1/2.5,scale=240:-1,tile=6x2" -frames:v 1 "$OUT/contact-sheet.jpg"
cp build/timings.json "$OUT/timings.json"
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height -of compact "$OUT/$NAME.mp4"
