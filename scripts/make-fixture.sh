#!/usr/bin/env bash
# Generates the 8s WebM used by the e2e suite. Playwright's Chromium can't decode H.264.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p tests/fixtures
ffmpeg -y -loglevel error -f lavfi -i testsrc2=size=1280x720:rate=30 -t 8 \
  -c:v libvpx-vp9 -b:v 800k -pix_fmt yuv420p tests/fixtures/sample.webm
echo "wrote tests/fixtures/sample.webm"
