#!/bin/sh
# Joins what clip.html recorded into "Southern Front round NN clip.mp4". usage: sh scripts/clip.sh 22
set -e; cd "$(dirname "$0")/.."
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i out/clip/%05d.jpg -i out/clip/sound.wav -af "loudnorm=I=-16:TP=-1.5" -ar 48000 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart -shortest "Southern Front round $1 clip.mp4"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "Southern Front round $1 clip.mp4"
