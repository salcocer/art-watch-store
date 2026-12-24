#!/bin/zsh
# render.sh <slug> <NAME> <tagline> <song> [hook style: drawn]
# Takes clips/<slug>.mp4 (9:16, native audio) and writes out/nanudi-<slug>.mp4:
# hook text 0-2.4 s, tagline 3-7 s, then a 2.5 s end card held on the last frame.
set -e
cd "${0:A:h}"
slug=$1 name=$2 tagline=$3 song=$4 hook=${5:-}
music=/Users/csaav/Projects/art-watch-store/public/estudio/musica/$song
ov=tmp/$slug
mkdir -p out tmp
node overlays.mjs $ov "$name" "$tagline" "$hook" >/dev/null
in=clips/$slug.mp4
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $in)
hold=2.5
total=$(echo "$dur + $hold" | bc)
fade_at=$(echo "$total - 0.7" | bc)

ffmpeg -loglevel error -y -i $in -stream_loop -1 -i $music \
  -loop 1 -t $total -i $ov/hook.png -loop 1 -t $total -i $ov/tag.png -loop 1 -t $total -i $ov/end.png \
  -filter_complex "
[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,tpad=stop_mode=clone:stop_duration=${hold}[base];
[2:v]format=rgba,fade=t=in:st=0:d=0.15:alpha=1,fade=t=out:st=2.1:d=0.3:alpha=1[hook];
[3:v]format=rgba,fade=t=in:st=3:d=0.3:alpha=1,fade=t=out:st=6.6:d=0.4:alpha=1[tag];
[4:v]format=rgba,fade=t=in:st=${dur}:d=0.35:alpha=1[end];
[base][hook]overlay=enable='lt(t,2.4)'[v1];
[v1][tag]overlay=enable='between(t,3,7)'[v2];
[v2][end]overlay=enable='gte(t,${dur})',fade=t=out:st=${fade_at}:d=0.7,format=yuv420p[v];
[0:a]aresample=48000,apad,atrim=0:${total}[a0];
[1:a]aresample=48000,atrim=0:${total},volume=0.35,afade=t=in:d=0.3,afade=t=out:st=${fade_at}:d=0.7[a1];
[a0][a1]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]" \
  -map "[v]" -map "[a]" -t $total -c:v libx264 -preset slow -crf 18 -profile:v high -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart out/nanudi-$slug.mp4
echo "out/nanudi-$slug.mp4 (${total}s)"
