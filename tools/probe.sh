#!/bin/bash
# [ENGINE=<id>] bash tools/probe.sh <case>...
B="$TEMP/probe_${ENGINE:-cb500}"
npx esbuild tools/probe.ts --bundle --platform=node --format=esm --outfile="$B.mjs" --log-level=error || exit 1
for m in "$@"; do node "$B.mjs" $m > "${B}_$m.txt" 2>&1 & done; wait
for m in "$@"; do echo "--- $m"; cat "${B}_$m.txt"; done
