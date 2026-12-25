#!/usr/bin/env bash
# again.sh — the director's envelope flown again on another line: build the core of the tree it is run in, build the program against it, fly
# every stretch, and say what changed against a line's kept flights. Run from any folder: what it makes is left there.
#
#   bash .lane/integration/director/again.sh <name for this line> <folder with the base's .tsv files> [jobs]
#
# Leaves <name>/<stretch>.tsv and .txt (the lines and the table) and <name>/<stretch>.diff.txt (against the base) in the folder it is run from.
set -euo pipefail
name="$1"; base="$2"; jobs="${3:-4}"
root="$(cd "$(dirname "$0")/../../.." && pwd)"   # the tree this script is in
cmake --build "$root/flight/orbit/build" -j4 | tail -1
"$root/flight/orbit/build/orbit_run" 10 760 | tail -1
mkdir -p "$name"
g++ -O2 -std=c++17 -I"$root/flight/orbit/core" "$root/.lane/integration/director.cpp" "$root/flight/orbit/build/liborbit_core.a" -o "$name/director"
for stretch in ring round pad climb home; do
  ( cd "$name" && OUT="$stretch" ./director "$stretch" all "$jobs" > "$stretch.txt" 2>&1 )
  [ -f "$base/$stretch.tsv" ] && "$name/director" "$stretch" compare "$base/$stretch.tsv" "$name/$stretch.tsv" > "$name/$stretch.diff.txt"
  echo "$stretch: $(head -1 "$name/$stretch.txt" | cut -c1-160)"
done
