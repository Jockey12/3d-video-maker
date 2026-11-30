#!/usr/bin/env bash
# master_assemble.sh — Finalize 60fps yuv420p master with two-pass -14 LUFS audio normalization.
#
# Usage:
#   bash master_assemble.sh --video <video.mp4> [--vo <voiceover.wav>] [--sfx <sfx.wav>]
#                           [--sfx-db -18] [--out master_short.mp4] [--fps 60] [--crf 16]
#                           [--prores]

set -euo pipefail

for extra in /opt/homebrew/bin /usr/local/bin; do
  if [ -d "$extra" ] && [[ ":$PATH:" != *":$extra:"* ]]; then
    PATH="$extra:$PATH"
  fi
done
export PATH

VIDEO_PATH=""
VO_PATH=""
SFX_PATH=""
SFX_DB="-18"
OUT_PATH=""
FPS="60"
CRF="16"
PRESET="medium"
TARGET_LUFS="-14"
TRUE_PEAK="-1.5"
LRA="11"
PRORES="0"

usage() {
  cat <<'EOF'
Usage: master_assemble.sh --video <path> [options]

Options:
  --video <path>       Input video (Stage 2 3D capture or Stage 3 Remotion composite)
  --vo <path>          Voiceover audio track (optional; uses video audio if omitted)
  --sfx <path>         Optional SFX/bed stem mixed underneath --vo (or video audio)
  --sfx-db <dB>        Gain offset applied to --sfx before mixing (default: -18)
  --out <path>         Output file (default: <video_dir>/master_short.mp4 or .mov)
  --fps <n>            Output frame rate (default: 60)
  --crf <n>            H.264 CRF quality (default: 16)
  --preset <name>      x264 preset (default: medium)
  --target-lufs <val>  Integrated loudness target in LUFS (default: -14)
  --prores             Export DaVinci Resolve ProRes 422 HQ (.mov) + PCM 24-bit audio
  -h, --help           Show this help message
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --video) VIDEO_PATH="${2:-}"; shift 2 ;;
    --vo) VO_PATH="${2:-}"; shift 2 ;;
    --sfx) SFX_PATH="${2:-}"; shift 2 ;;
    --sfx-db) SFX_DB="${2:-}"; shift 2 ;;
    --out) OUT_PATH="${2:-}"; shift 2 ;;
    --fps) FPS="${2:-}"; shift 2 ;;
    --crf) CRF="${2:-}"; shift 2 ;;
    --preset) PRESET="${2:-}"; shift 2 ;;
    --target-lufs) TARGET_LUFS="${2:-}"; shift 2 ;;
    --prores) PRORES="1"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
  esac
done

if [ -z "$VIDEO_PATH" ]; then
  echo "Error: --video is required." >&2
  usage >&2
  exit 1
fi
if [ ! -f "$VIDEO_PATH" ]; then
  echo "Error: Video file not found: $VIDEO_PATH" >&2
  exit 1
fi
if [ -n "$VO_PATH" ] && [ ! -f "$VO_PATH" ]; then
  echo "Error: Voiceover file not found: $VO_PATH" >&2
  exit 1
fi
if [ -n "$SFX_PATH" ] && [ ! -f "$SFX_PATH" ]; then
  echo "Error: SFX file not found: $SFX_PATH" >&2
  exit 1
fi

command -v ffmpeg >/dev/null 2>&1 || { echo "Error: ffmpeg not found." >&2; exit 1; }
command -v ffprobe >/dev/null 2>&1 || { echo "Error: ffprobe not found." >&2; exit 1; }

VIDEO_DIR="$(cd "$(dirname "$VIDEO_PATH")" && pwd)"
if [ -z "$OUT_PATH" ]; then
  if [ "$PRORES" = "1" ]; then
    OUT_PATH="$VIDEO_DIR/master_short_prores.mov"
  else
    OUT_PATH="$VIDEO_DIR/master_short.mp4"
  fi
fi

mkdir -p "$(dirname "$OUT_PATH")"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

TMP_MIX="$TMP_DIR/mix_raw.wav"
PASS1_LOG="$TMP_DIR/loudnorm_pass1.log"
PASS2_LOG="$TMP_DIR/loudnorm_pass2.log"

echo "=== Stage 4 Audio Pre-Mix ==="
if [ -n "$VO_PATH" ] && [ -n "$SFX_PATH" ]; then
  ffmpeg -y -hide_banner -loglevel error \
    -i "$VO_PATH" -i "$SFX_PATH" \
    -filter_complex "[0:a]highpass=f=80,aformat=sample_rates=48000:channel_layouts=stereo[vo];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${SFX_DB}dB[sfx];[vo][sfx]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[mix]" \
    -map "[mix]" -c:a pcm_s16le "$TMP_MIX"
elif [ -n "$VO_PATH" ]; then
  ffmpeg -y -hide_banner -loglevel error \
    -i "$VO_PATH" \
    -af "highpass=f=80,aformat=sample_rates=48000:channel_layouts=stereo" \
    -c:a pcm_s16le "$TMP_MIX"
else
  HAS_AUDIO="$(ffprobe -v error -select_streams a:0 -show_entries stream=index -of csv=p=0 "$VIDEO_PATH" || true)"
  if [ -z "$HAS_AUDIO" ]; then
    echo "Error: --vo not provided and input video has no audio stream." >&2
    exit 1
  fi
  if [ -n "$SFX_PATH" ]; then
    ffmpeg -y -hide_banner -loglevel error \
      -i "$VIDEO_PATH" -i "$SFX_PATH" \
      -filter_complex "[0:a]highpass=f=80,aformat=sample_rates=48000:channel_layouts=stereo[vo];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${SFX_DB}dB[sfx];[vo][sfx]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[mix]" \
      -map "[mix]" -c:a pcm_s16le "$TMP_MIX"
  else
    ffmpeg -y -hide_banner -loglevel error \
      -i "$VIDEO_PATH" \
      -vn -af "highpass=f=80,aformat=sample_rates=48000:channel_layouts=stereo" \
      -c:a pcm_s16le "$TMP_MIX"
  fi
fi

VID_DUR="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$VIDEO_PATH")"
AUD_DUR="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$TMP_MIX")"
echo "Video duration: ${VID_DUR}s | Audio duration: ${AUD_DUR}s"

echo "=== Loudness Pass 1 (Measure for ${TARGET_LUFS} LUFS) ==="
ffmpeg -y -hide_banner -nostats -i "$TMP_MIX" \
  -af "loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=${LRA}:print_format=json" \
  -f null - 2>"$PASS1_LOG"

EXTRACT_SCRIPT='
const fs = require("fs");
const txt = fs.readFileSync(process.argv[1], "utf8");
const m = txt.match(/\{\s*"input_i"[\s\S]*?\}/);
if (!m) process.exit(2);
const j = JSON.parse(m[0]);
if (!Number.isFinite(Number(j.input_i))) process.exit(3);
console.log([j.input_i, j.input_tp, j.input_lra, j.input_thresh, j.target_offset].join(" "));
'

LOUD_METRICS=""
if command -v node >/dev/null 2>&1; then
  LOUD_METRICS="$(node -e "$EXTRACT_SCRIPT" "$PASS1_LOG" 2>/dev/null || true)"
elif command -v python3 >/dev/null 2>&1; then
  LOUD_METRICS="$(python3 -c '
import json, math, re, sys
txt = open(sys.argv[1]).read()
m = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", txt)
if not m: sys.exit(2)
j = json.loads(m.group(0))
if not math.isfinite(float(j["input_i"])): sys.exit(3)
print(j["input_i"], j["input_tp"], j["input_lra"], j["input_thresh"], j["target_offset"])
' "$PASS1_LOG" 2>/dev/null || true)"
fi

if [ -n "$LOUD_METRICS" ]; then
  read -r MI MTP MLRA MTHRESH OFFSET <<<"$LOUD_METRICS"
  # Use linear=true only when enough true-peak headroom exists; otherwise let loudnorm dynamically limit to hit TARGET_LUFS
  USE_LINEAR="$(node -e "const [mi,mtp,ti,tp]=process.argv.slice(1).map(Number); console.log((mtp + (ti - mi) <= tp) ? 'true' : 'false');" "$MI" "$MTP" "$TARGET_LUFS" "$TRUE_PEAK" 2>/dev/null || echo "false")"
  AUDIO_FILTER="loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=${LRA}:measured_I=${MI}:measured_TP=${MTP}:measured_LRA=${MLRA}:measured_thresh=${MTHRESH}:offset=${OFFSET}:linear=${USE_LINEAR}:print_format=summary"
  echo "Measured input: ${MI} LUFS (TP ${MTP} dBTP, LRA ${MLRA} LU, offset ${OFFSET} dB, linear=${USE_LINEAR})"
else
  echo "Warning: Falling back to single-pass loudnorm (silent/unparsed pass-1 metrics)." >&2
  AUDIO_FILTER="loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=${LRA}:print_format=summary"
fi

echo "=== Final Master Render -> $OUT_PATH ==="
if [ "$PRORES" = "1" ]; then
  ffmpeg -y -hide_banner \
    -i "$VIDEO_PATH" -i "$TMP_MIX" \
    -map 0:v:0 -map 1:a:0 \
    -vf "fps=${FPS},setsar=1" \
    -c:v prores_ks -profile:v 3 -pix_fmt yuv422p10le -r "$FPS" \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -af "$AUDIO_FILTER" \
    -c:a pcm_s24le -ar 48000 -ac 2 \
    -shortest "$OUT_PATH" 2>"$PASS2_LOG"
else
  ffmpeg -y -hide_banner \
    -i "$VIDEO_PATH" -i "$TMP_MIX" \
    -map 0:v:0 -map 1:a:0 \
    -vf "fps=${FPS},format=yuv420p,setsar=1" \
    -c:v libx264 -preset "$PRESET" -crf "$CRF" -pix_fmt yuv420p -r "$FPS" \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -af "$AUDIO_FILTER" \
    -c:a aac -b:a 256k -ar 48000 -ac 2 \
    -movflags +faststart -shortest "$OUT_PATH" 2>"$PASS2_LOG"
fi

echo "=== Loudness Summary ==="
grep -E "Output Integrated:|Output True Peak:|Output LRA:" "$PASS2_LOG" || cat "$PASS2_LOG"

echo "=== Output Verification (ffprobe) ==="
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels -show_entries format=duration,bit_rate -of default=noprint_wrappers=1 "$OUT_PATH"
echo "Done: $OUT_PATH"
