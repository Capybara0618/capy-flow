"""Subset only pre-existing UI strings. Never collect glyphs from personal article content."""
from pathlib import Path
import hashlib
import re
import string
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
stage = root / "frontend"
folder = root / ".cache" / "studio" / "reader-fonts"
folder.mkdir(exist_ok=True, parents=True)
source = "椰猪之家黄金椰猪写作月日年「」…·。↗，+"
for dirname in ("pages", "studio", "reader", "styles"):
    for path in sorted((stage / dirname).rglob("*")):
        if path.suffix in {".ts", ".tsx", ".css"}:
            source += path.read_text(encoding="utf-8")
text = "".join(sorted(set(string.printable[:95] + "".join(re.findall(r"[^\x00-\x7f]", source)))))
for weight, variant in [(400, "Regular"), (500, "Medium"), (700, "Bold")]:
    path = root / "private" / "fonts" / f"ResourceHanRoundedCN-{variant}.ttf"
    if not path.is_file():
        continue
    output, stamp = folder / f"{weight}.woff", folder / f"{weight}.txt"
    fingerprint = hashlib.sha256((text + str(path.stat().st_mtime_ns)).encode()).hexdigest()
    if output.is_file() and stamp.exists() and stamp.read_text() == fingerprint:
        continue
    opt = subset.Options()
    opt.name_IDs = ["*"]
    opt.name_languages = ["*"]
    opt.layout_features = ["kern", "liga"]
    opt.hinting = False
    font = TTFont(path, recalcTimestamp=False)
    cutter = subset.Subsetter(options=opt)
    cutter.populate(text=text)
    cutter.subset(font)
    font.flavor = "woff"
    font.save(output)
    stamp.write_text(fingerprint)
