#!/usr/bin/env bash
# X（Twitter）用 4:5 動画を書き出す。作業フォルダ（frame.png・top.png・clip.mp4 がある所）で実行
# 使い方: bash render_tw.sh <作業フォルダ> <出力mp4>
set -euo pipefail
W="$1"; OUT="$2"
# 12/18 の render.sh と同じ：動画は枠に全体が収まるように縮め、すき間はぼかした同じ動画（少し暗く）で埋める
# card.html の .slot（left44 top196 556x988 枠8px 角丸38）の内側 = x52 y204 540x972 角丸30
X=52; Y=204; SW=540; SH=972; R=30
python3 -I - "$W" "$SW" "$SH" "$R" <<'PY'
import sys
from PIL import Image, ImageDraw
w,sw,sh,r=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
S=4; m=Image.new('L',(sw*S,sh*S),0); ImageDraw.Draw(m).rounded_rectangle((0,0,sw*S-1,sh*S-1),r*S,fill=255)
m.resize((sw,sh),Image.LANCZOS).save(w+'/tw_mask.png')
PY
HAS_AUDIO=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$W/clip.mp4" | head -1)
if [ -n "$HAS_AUDIO" ]; then AMAP=(-map 3:a -c:a aac -b:a 128k); else AMAP=(-map 4:a -c:a aac -b:a 128k -shortest); fi
ffmpeg -loglevel error -y -loop 1 -i "$W/frame.png" -loop 1 -i "$W/top.png" -loop 1 -i "$W/tw_mask.png" -i "$W/clip.mp4" \
  -f lavfi -i anullsrc=r=44100:cl=stereo -filter_complex "\
[3:v]fps=30,split[va][vb];[va]scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},boxblur=20:2,eq=brightness=-0.25[bgv];\
[vb]scale=${SW}:${SH}:force_original_aspect_ratio=decrease[fg];[bgv][fg]overlay=(W-w)/2:(H-h)/2,format=rgba[v];\
[2:v]format=gray,scale=${SW}:${SH}[m];[v][m]alphamerge[vm];\
[0:v]format=rgba[bg];[bg][vm]overlay=${X}:${Y}:shortest=1[b1];[b1][1:v]overlay=0:0:shortest=1,format=yuv420p[o]" \
  -map "[o]" "${AMAP[@]}" -c:v libx264 -preset medium -crf 19 -r 30 -movflags +faststart -t "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W/clip.mp4")" "$OUT"
