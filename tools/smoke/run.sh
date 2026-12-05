#!/bin/sh
# Runs the gameplay script against a tiny mock of @minecraft/server (no game needed).
cd "$(dirname "$0")" && cp ../../packs/BrambleAndBloom_BP/scripts/main.js main.mjs && node test.mjs && node t2.mjs && node test2.mjs; rm -f main.mjs
