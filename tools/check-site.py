#!/usr/bin/env python3
"""檢查正式 HTML 的本機連結、分享圖片、結構化資料與單一載入版本。"""
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlsplit, unquote
import json, re
ROOT=Path(__file__).resolve().parents[1]
errors=[];count=0
for file in sorted(ROOT.rglob('*.html')):
    relative=file.relative_to(ROOT);doc=BeautifulSoup(file.read_text(),'html.parser')
    if not doc.select_one('main'):continue
    count+=1
    for node in doc.select('a[href],img[src],script[src],link[rel="stylesheet"]'):
        value=node.get('href',node.get('src',''));u=urlsplit(value)
        if u.scheme or u.netloc or not u.path:continue
        target=ROOT/unquote(u.path.lstrip('/')) if u.path.startswith('/') else file.parent/unquote(u.path)
        if not target.exists():errors.append(f'{relative}: missing {value}')
    for script in doc.select('script[type="application/ld+json"]'):
        try:json.loads(script.string or script.get_text())
        except json.JSONDecodeError:errors.append(f'{relative}: invalid JSON-LD')
    for key in ['og:image','twitter:image']:
        meta=doc.select_one(f'meta[property="{key}"],meta[name="{key}"]')
        if not meta:errors.append(f'{relative}: missing {key}');continue
        u=urlsplit(meta.get('content',''))
        if u.netloc=='hlpb.com.tw' and not (ROOT/unquote(u.path.lstrip('/'))).is_file():errors.append(f'{relative}: missing preview {u.path}')
    sources=[x.get('src','') for x in doc.select('script[src]')]
    if len([x for x in sources if re.match(r'/assets/ui/site-[a-f0-9]{12}\.js$',x)])!=1:errors.append(f'{relative}: unexpected runtime')
    if any(re.search(r'(?:^|/)(script(?:-\d+)?|config(?:-\d+)?)\.js',x) for x in sources):errors.append(f'{relative}: legacy runtime loaded')
    if len(doc.select('main h1'))!=1:errors.append(f'{relative}: expected one H1')
print(f'Checked {count} pages; {len(errors)} issues.')
for error in errors[:80]:print(error)
raise SystemExit(bool(errors))
