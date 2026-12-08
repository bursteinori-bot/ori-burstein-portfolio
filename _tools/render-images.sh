#!/bin/sh
# Renders the share images and icons with headless Chrome (macOS path; override with CHROME=...).
# Run from the repo root after node _tools/build.js:  sh _tools/render-images.sh
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
shot() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size="$1" --virtual-time-budget=4000 --screenshot="$2" "file://$PWD/$3" 2>/dev/null; }
mkdir -p stories/og
shot 1200,630 og-image.png _tools/og.html
for f in _tools/og/*.html; do id=$(basename "$f" .html); shot 1200,630 "stories/og/$id.png" "$f"; done
shot 512,512 _tools/logo/b-512.png _tools/logo/b.html
node _tools/icons.js
echo "rendered share images and icons"
