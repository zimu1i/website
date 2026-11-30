#!/bin/sh
# Makes og-image.png (1200x627): the link preview for LinkedIn, iMessage, Slack, X...
# It captures tools/og.html, a card built from the site's own fonts, mascots, logos and project images.
# Usage: serve the site locally on port 8080 (e.g. python3 -m http.server 8080), then run sh tools/og_image.sh
ROOT=$(cd "$(dirname "$0")/.." && pwd)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,627 --virtual-time-budget=5000 \
  --user-data-dir="$(mktemp -d)" --screenshot="$ROOT/og-image.png" "http://localhost:8080/tools/og.html" >/dev/null 2>&1
echo "saved $ROOT/og-image.png"
