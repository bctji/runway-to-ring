#!/bin/bash
# mo.sh <n>: the owner's first sight of the Ring, before (mo1) beside now, and enlarged
S=/SCRATCH; cd /home/user/a32x-cbt/flight/orbit
NODE_PATH=$(npm root -g) node tools/moments.mjs --out $S/shots/$1 --only open-far 2>&1 | grep open-
python3 - $1 <<'PY'
import sys
from PIL import Image
S='/SCRATCH/shots/'
w=Image.new('RGB',(1620,1220))
for j,n in enumerate(['mo1',sys.argv[1]]):
    a=Image.open(S+n+'/open-far.png').convert('RGB'); w.paste(a,(j*810,0)); w.paste(a.crop((300,60,500,250)).resize((800,760),Image.LANCZOS),(j*810,460))
w.save(S+'far_ba.png')
PY
