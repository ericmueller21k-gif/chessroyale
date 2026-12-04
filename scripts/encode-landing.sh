#!/usr/bin/env bash
# Cuts the landing page's mode slides (Eric, Dec 3; packages/app/src/landing-slides.ts) out of the scenes
# scripts/reel/landing-slides.ts recorded (reports/landing/<scene>-<theme>/: frames of a phone's top 390 × 700 at 2x) and encodes each,
# in each theme: a square loop (720 × 720, H.264 MP4 and VP9 WebM, muted) and its still, the loop's first frame
# (packages/app/public/media/landing/<slide>-<theme>.{mp4,webm,jpg}). The loop's last FADE seconds dissolve into its first frame, so it
# loops without a jump.
#   scripts/encode-landing.sh [slide...]      (every slide when none is given)
set -euo pipefail
cd "$(dirname "$0")/../reports/landing"
OUT=../../packages/app/public/media/landing
mkdir -p "$OUT"
SIZE=720
# (A computer's slides: 16:9, 1280 × 720.)
WIDE_W=1280
WIDE_H=720
FADE=0.5

# A mark's time in a scene's marks.json (seconds from its first frame).
# (`name@n`: the nth mark whose name starts with `name`, as `ply@2`, your second turn, whichever side you played.)
mark() { node -e 'const m = require(process.argv[1]); const [p, n] = process.argv[2].split("@"); const v = n ? m[Object.keys(m).filter((k) => k.startsWith(p))[n - 1]] : m[p]; if (v === undefined) { console.error(`no mark ${process.argv[2]} in ${process.argv[1]}`); process.exit(1); } console.log(v);' "$PWD/$1/marks.json" "$2"; }

# slide <slide> <theme> <mark> <offset> <length> <top> [<speed>]: the loop from <mark> + <offset> seconds of the recording, <length> seconds
# long as played, the square's top <top> CSS px down the phone's screen (its side is the screen's width, 390); <speed>: a scene recorded on
# a slowed clock plays that many times as fast (the town's 5). `Q=n slide …`: n steps rougher than the rest (the town moves the whole
# picture all the time, so the same quality cost five times the size).
slide() {
  local id=$1 theme=$2 dir="$1-$2" start len=$5 top=$6 speed=${7:-1}
  start=$(awk -v m="$(mark "$dir" "$3")" -v o="$4" 'BEGIN { v = m + o; printf "%.3f", v < 0 ? 0 : v }')
  local crop="crop=780:780:0:$((top * 2)),scale=$SIZE:$SIZE:flags=lanczos,fps=30,format=yuv420p"
  encode "$id-$theme" "$dir" "$start" "$len" "$speed" "$crop"
}

# wide <slide> <theme> <mark> <offset> <length> [<speed>]: a computer's slide (Eric, Dec 3: "a desktop size for desktop"), 16:9, the
# whole 1280 × 720 window LP_WIDE recorded (reports/landing/<scene>-<theme>-wide/), as <slide>-<theme>-wide.
wide() {
  local id=$1 theme=$2 dir="$1-$2-wide" start len=$5 speed=${6:-1}
  start=$(awk -v m="$(mark "$dir" "$3")" -v o="$4" 'BEGIN { v = m + o; printf "%.3f", v < 0 ? 0 : v }')
  encode "$id-$theme-wide" "$dir" "$start" "$len" "$speed" "scale=$WIDE_W:$WIDE_H:flags=lanczos,fps=30,format=yuv420p"
}

# encode <out> <dir> <start> <length> <speed> <filters>: the loop, its still, MP4 and WebM.
encode() {
  local out=$1 dir=$2 start=$3 len=$4 speed=$5 crop=$6
  # (The cut plus FADE: its body, then its head laid over the body's end.)
  local loop="[0:v]trim=start=$start:duration=$(echo "($len + $FADE) * $speed" | bc -l),setpts=(PTS-STARTPTS)/$speed,$crop,split[a][b];[a]trim=start=$FADE,setpts=PTS-STARTPTS[body];[b]trim=duration=$FADE,setpts=PTS-STARTPTS[head];[body][head]xfade=transition=fade:duration=$FADE:offset=$(echo "$len - $FADE" | bc -l),format=yuv420p[o]"
  ffmpeg -y -v error -f concat -safe 0 -i "$dir/frames.txt" -filter_complex "$loop" -map "[o]" -c:v libx264 -preset slow -crf $((27 + ${Q:-0})) -profile:v high -movflags +faststart -an "$OUT/$out.mp4"
  ffmpeg -y -v error -f concat -safe 0 -i "$dir/frames.txt" -filter_complex "$loop" -map "[o]" -c:v libvpx-vp9 -b:v 0 -crf $((40 + ${Q:-0})) -row-mt 1 -an "$OUT/$out.webm"
  ffmpeg -y -v error -i "$OUT/$out.mp4" -frames:v 1 -q:v 4 "$OUT/$out.jpg"
  echo "$out: $(du -k "$OUT/$out.mp4" | cut -f1) KB mp4, $(du -k "$OUT/$out.webm" | cut -f1) KB webm"
}

want() { [ ${#SLIDES[@]} -eq 0 ] || [[ " ${SLIDES[*]} " == *" $1 "* ]]; }
SLIDES=("$@")

# Each slide's cut, per theme (retune after a new recording: its marks.json says when each moment happened).
for t in dark light; do
  want crowd && slide crowd $t ply@2 0.15 6.5 42
  want duel && slide duel $t move1 -0.4 6.5 62
  want squads && slide squads $t partner0 -0.5 6.5 143
  want boss && slide boss $t ult 2.4 6.5 150
  want town && Q=6 slide town $t start 0 6 240 5
done
# A computer's (LP_WIDE's recordings), each theme recorded.
for t in dark light; do
  [ -d "crowd-$t-wide" ] || continue
  want crowd && wide crowd $t ply@1 0.3 6.5
  want duel && wide duel $t move1 -0.4 6.5
  want squads && wide squads $t partner0 -0.5 6.5
  want boss && wide boss $t ult 2.0 6.5
  want town && Q=10 wide town $t start 0 6 5
done
