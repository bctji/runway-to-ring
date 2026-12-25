#!/bin/bash
# the roofed Ring of 8acf1c7 against the open one now, the same places: table3.sh <runs>; one browser at a time, or the times mean nothing
cd /SCRATCH; P=far25,hub,high,app200,app60,hover,up
for r in $(seq 1 ${1:-3}); do for q in low medium high; do
  timeout 200 node time.mjs --page shots/base8.html --q $q --query world=roofed --n 5 --only $P | sed "s/^/before /"
  timeout 200 node time.mjs --page shots/now.html --q $q --query world=open --n 5 --only $P | sed "s/^/open /"
done; done
echo done
