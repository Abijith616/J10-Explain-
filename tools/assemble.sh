#!/usr/bin/env bash
# Combine rendered frames + captions + voice/music/sfx into the final 720p MP4.
set -euo pipefail
B=build
OUT=${1:-out/what-if-f1-cars-were-road-legal.mp4}
mkdir -p "$(dirname "$OUT")"
DUR=$(python3 -c "import json;print(json.load(open('$B/timing.json'))['duration'])")
NF=$(ls $B/frames/*.png | wc -l)
echo "frames: $NF  duration: $DUR s"

AUDIO="[1:a]asplit=2[vo][sc];\
[2:a]volume=0.30[m];[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];\
[3:a]volume=0.55[s];\
[vo][md][s]amix=inputs=3:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11,aformat=sample_rates=44100:channel_layouts=stereo[a]"

ffmpeg -y -v warning -stats \
  -framerate 30 -start_number 1 -i "$B/frames/%04d.png" \
  -i "$B/voice.wav" -i "$B/music.wav" -i "$B/sfx.wav" \
  -filter_complex "[0:v]subtitles=$B/captions.ass,format=yuv420p[v];$AUDIO" \
  -map "[v]" -map "[a]" -t "$DUR" \
  -c:v libx264 -preset slow -crf 18 -profile:v high -r 30 \
  -c:a aac -b:a 192k -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height -of compact "$OUT"
