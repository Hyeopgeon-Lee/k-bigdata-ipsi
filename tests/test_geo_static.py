#!/usr/bin/env python3
"""Validate crawlable department cards against the canonical fallback dataset."""
from pathlib import Path
from html.parser import HTMLParser
import json,re
ROOT=Path(__file__).resolve().parents[1]
deps=json.loads((ROOT/"data/fallback.json").read_text(encoding="utf-8"))["data"]["departments"]
class Cards(HTMLParser):
    def __init__(self):
        super().__init__(); self.hrefs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="a" and a.get("class")=="dept-card": self.hrefs.append(a.get("href"))
for path in ("index.html","departments/index.html"):
    s=(ROOT/path).read_text(encoding="utf-8")
    p=Cards(); p.feed(s)
    assert p.hrefs==[d["url"] for d in deps],path
    assert all(d["name"] in s for d in deps),path
    schemas=json.loads(re.search(r'<script type="application/ld\+json">([\s\S]*?)</script>',s)[1])
    assert any(x.get("mainEntity",{}).get("@type")=="ItemList" for x in schemas),path
print("Static department crawlability: PASS")
