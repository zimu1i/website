#!/bin/sh
# Makes og-image.png (1200x627): the link preview for LinkedIn, iMessage, Slack, X...
# It is a snapshot of the top of the live page, so it always matches the site.
# Usage: serve the site locally on port 8080 (e.g. python3 -m http.server 8080), then run sh tools/og_image.sh
ROOT=$(cd "$(dirname "$0")/.." && pwd)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,627 --virtual-time-budget=4000 \
  --user-data-dir="$(mktemp -d)" --screenshot="$ROOT/og-image.png" "http://localhost:8080/" >/dev/null 2>&1
echo "saved $ROOT/og-image.png"
