#!/bin/bash
# look3.sh <out> <tier> <places> [<places>] [<places>]: up to three browsers at once, at most three places each
out=$1; q=$2; shift 2
cd /SCRATCH
i=0
for p in "$@"; do i=$((i+1)); node shots.mjs --places more.mjs --out shots/$out --q $q --query world=open --only $p > shots/$out-$i.log 2>&1 & done
wait
for j in $(seq 1 $i); do grep -v "GPU stall\|^loaded" shots/$out-$j.log | cut -c1-400; done
