"""Optional maintenance, not a dependency of npm run build.
python tools/rebuild-cjk20.py path/to/NotoSansSC-variable.ttf
Use the upstream revision and tools described in web/fonts/README.md.
"""
import hashlib
from pathlib import Path
import re
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset

web = Path(__file__).resolve().parents[1] / "web"
source = Path(sys.argv[1])
fingerprint = hashlib.sha256(source.read_bytes()).hexdigest()
if fingerprint != "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da":
    raise SystemExit("Review source version and license before changing the font pin.")
root = web / "src"
code = "".join(f.read_text(encoding="utf-8") for f in [
    *root.glob("i18n/*.js"), *root.glob("i18n/*.css"),
    *root.glob("*31*.js"), *root.glob("*30*.js"), *root.glob("*29*.js"), *root.glob("*28*.js"), *root.glob("*27*.js"), *root.glob("*26*.js"),
    *root.glob("coach25*.js"), *root.glob("advice25*.js"), *root.glob("service25*.js"),
    *root.glob("desktop24*.js"), *root.glob("district24*.js"), *root.glob("house24*.js"), *root.glob("riviera24*.js"),
    *root.glob("cabin-ui23*.js"), *root.glob("station23*.js"), *root.glob("quarters23*.js"),
    *root.glob("pilot22*.js"), *root.glob("nav22*.js"),
    *root.glob("moon-*.js"), *root.glob("field21*.js"),
    *root.glob("xr-*.js"), *root.glob("box-*.js"), web / "index.html"
])
needed = set(re.findall(r"[\u3000-\u303f\u3400-\u9fff\uff01-\uffef]",code))
needed.update("简体中文语言·，。；：？！“”（）《》、—…℃°←↑↓→↗×−")
options = subset.Options()
options.layout_features = []
options.hinting = False
worker = subset.Subsetter(options=options)
worker.populate(text="".join(sorted(needed)))
font = TTFont(source, recalcTimestamp=False)
worker.subset(font)
font = instantiateVariableFont(font, {"wght":480}, inplace=True)
for key,label in [(1,"Ring CJK"),(2,"Regular"),(4,"Ring CJK Regular"),(6,"RingCJK-Regular")]:
    font["name"].setName(label,key,3,1,0x409)
font.flavor = "woff2"
dest = web / "fonts" / "ring-cjk.woff2"
font.save(dest)
cmap = TTFont(dest).getBestCmap()
miss = sorted(ord(c) for c in needed if ord(c)>0x2fff and ord(c) not in cmap)
if miss:
    raise SystemExit("Missing CJK glyphs "+str(miss))
print(len(needed),"requested characters;",dest.stat().st_size,"bytes; CJK coverage OK")
