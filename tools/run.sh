#!/bin/bash
# [ENGINE=<id>] bash tools/run.sh <idle|render-audio> [args]  – bundles a TypeScript tool and runs it under node
B="$TEMP/engine_${ENGINE:-cb500}_$1.mjs"
npx esbuild "tools/$1.ts" --bundle --platform=node --format=esm --outfile="$B" --log-level=error || exit 1
node "$B" "${@:2}"
