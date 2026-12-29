#!/usr/bin/env bash
# Ad video: draw the pictures, render the 3D shots, add captions and the end card.
#
#   tools/ad-video/make.sh <work-folder> [out.mp4]
#
# Needs: Node with Playwright (already used by the tests), Blender 4.2 LTS as
# `blender` (or set BLENDER=/path/to/blender), and ffmpeg.
# Result: a 12-second vertical video (720 x 1280, 24 fps) for WhatsApp Status,
# Instagram Reels and TikTok. The 3D render takes about 35 minutes on 4 CPU cores.
set -euo pipefail
W=${1:?work folder}
OUT=${2:-$W/synly-ad.mp4}
B=${BLENDER:-blender}
HERE=$(cd "$(dirname "$0")" && pwd)

node "$HERE/assets.cjs" "$W/assets"
[ -f "$W/frames/f0216.png" ] || "$B" -b -P "$HERE/ad.py" -- "$W/assets" "$W/frames" 1 216

A=$W/assets
ffmpeg -v error -y \
  -framerate 24 -i "$W/frames/f%04d.png" \
  -loop 1 -framerate 24 -t 3.33 -i "$A/cap-1.png" \
  -loop 1 -framerate 24 -t 2.92 -i "$A/cap-2.png" \
  -loop 1 -framerate 24 -t 2.75 -i "$A/cap-3.png" \
  -loop 1 -framerate 24 -t 3.5 -i "$A/end.png" \
  -f lavfi -t 12 -i anullsrc=r=44100:cl=stereo \
  -filter_complex "
    [1]format=rgba,fade=in:st=0.4:d=0.4:alpha=1,fade=out:st=3.0:d=0.3:alpha=1[c1];
    [2]format=rgba,fade=in:st=0.3:d=0.4:alpha=1,fade=out:st=2.6:d=0.3:alpha=1,setpts=PTS+3.333/TB[c2];
    [3]format=rgba,fade=in:st=0.3:d=0.4:alpha=1,setpts=PTS+6.25/TB[c3];
    [0]format=rgba[s];
    [s][c1]overlay=eof_action=pass[a];
    [a][c2]overlay=eof_action=pass[b];
    [b][c3]overlay=eof_action=pass,format=yuv420p,settb=1/24[shots];
    [4]format=yuv420p,settb=1/24[end];
    [shots][end]xfade=transition=fade:duration=0.5:offset=8.5,format=yuv420p[v]" \
  -map "[v]" -map 5:a -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 64k -shortest -movflags +faststart "$OUT"
echo "made $OUT"
