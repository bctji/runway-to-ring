#!/bin/bash
# the gate, on a copy of the head, so that the work can go on beside it: native and WebAssembly ctest, then every page test, one file at a time
#   gate.sh [--no-core]      results in gate/summary.txt and gate/page.txt
S=/SCRATCH; R=/home/user/a32x-cbt; W=$S/gate-wt
L=$S/gate; mkdir -p $L; rm -f $L/*
cd $R
[ -d $W ] || git worktree add --detach $W HEAD > /dev/null 2>&1
( cd $W && git checkout -q --detach $(git -C $R rev-parse HEAD) )
[ -e $W/flight/web/node_modules ] || ln -s $R/flight/web/node_modules $W/flight/web/node_modules
[ -e $W/flight/orbit/build ] || ln -s $R/flight/orbit/build $W/flight/orbit/build; [ -e $W/flight/orbit/build-wasm ] || ln -s $R/flight/orbit/build-wasm $W/flight/orbit/build-wasm
echo "head $(git -C $W log --oneline -1)" > $L/summary.txt
export NODE_PATH=$(npm root -g)
( cd $W/flight/orbit && node web/tools/build.mjs --core $R/flight/orbit/build-wasm/orbit_core.js --core-js $R/flight/orbit/build-wasm/orbit_core_plain.js >> $L/summary.txt 2>&1 )
( cd $W/flight/orbit/web; for f in test/*.test.mjs; do s=$(date +%s); node --test --test-timeout=900000 "$f" > "$L/$(basename $f).log" 2>&1; r=$?; echo "$([ $r = 0 ] && echo ok || echo FAIL) $f $(( $(date +%s) - s )) s $(grep -c '^ok' $L/$(basename $f).log)" >> $L/page.txt; done; echo done >> $L/page.txt ) &
if [ "$1" != "--no-core" ]; then
  cd $R/flight/orbit
  ctest --test-dir build -j1 > $L/native.txt 2>&1; tail -4 $L/native.txt >> $L/summary.txt
  source ~/toolchains/emsdk/emsdk_env.sh > /dev/null 2>&1
  ctest --test-dir build-wasm -j1 > $L/wasm.txt 2>&1; tail -4 $L/wasm.txt >> $L/summary.txt
  build/orbit_run 10 760 | tail -1 >> $L/summary.txt
fi
wait
echo finished >> $L/summary.txt
