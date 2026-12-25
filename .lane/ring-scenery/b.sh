#!/bin/bash
# b.sh: build the page from what is there
cd /home/user/a32x-cbt/flight/orbit && node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js build-wasm/orbit_core_plain.js | sed 's/.*index.html: //'
