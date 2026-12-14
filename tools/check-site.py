#!/usr/bin/env python3
"""檢查正式 HTML 的本機連結、分享圖片、結構化資料與單一載入版本。"""
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlsplit, unquote
import json, re
ROOT=Path(__file__).resolve().parents[1]
errors=[];count=0
# 外部資源僅接受目前站點使用的服務。一般外部連結仍可指往任何 HTTPS 網頁。
external_resources = {
    'script': {'www.googletagmanager.com'},
    'iframe': {'www.googletagmanager.com', 'www.youtube-nocookie.com'},
    'img': {'www.facebook.com'},
    'link': set(),
}

def public_url(value):
    if value != value.strip() or value.startswith('//') or '\\' in value:
        raise ValueError('unsafe URL')
    if any(ord(char) < 32 or ord(char) == 127 for char in value):
        raise ValueError('unsafe URL')
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc:
        if parsed.scheme != 'https' or not parsed.hostname or parsed.username is not None:
            raise ValueError('unsafe URL')
    return parsed

# 搜尋結果使用可點擊連結，索引只允許站內根路徑。
for number, entry in enumerate(json.loads((ROOT/'search-index.json').read_text()), 1):
    value = entry.get('url', '')
    try:
        parsed = public_url(value)
        if not re.fullmatch(r'/(?:[a-zA-Z0-9_-]+/)*(?:[a-zA-Z0-9_-]+\.html)?', value) or parsed.netloc:
            raise ValueError('search URL outside site')
    except ValueError:
        errors.append(f'search-index.json: entry {number} has an unsafe URL')

for file in sorted(ROOT.rglob('*.html')):
    relative=file.relative_to(ROOT);doc=BeautifulSoup(file.read_text(),'html.parser')
    if not doc.select_one('main'):continue
    count+=1
    for node in doc.select('a[href],img[src],script[src],iframe[src],link[rel="stylesheet"]'):
        value = node.get('href', node.get('src', ''))
        try:
            u = public_url(value)
        except ValueError:
            errors.append(f'{relative}: unsafe URL on {node.name}')
            continue
        if node.name == 'a' and node.get('target') == '_blank':
            if not {'noopener', 'noreferrer'}.intersection(node.get('rel', [])):
                errors.append(f'{relative}: new-window link lacks noopener')
        if u.hostname and node.name in external_resources and u.hostname not in external_resources[node.name]:
            errors.append(f'{relative}: unapproved external host on {node.name}')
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
    # 研習頁有獨立的投影與報分程式，不載入一般入口的搜尋／導覽程式。
    # 僅允許這個既有 noindex 頁及固定資產；其他頁面仍驗證共用單一版本。
    workshop_runtime = str(relative) == 'workshop-8024f6b7cbb83f6b05c68490.html' and doc.select_one('meta[name=robots][content*=noindex]') and [urlsplit(value).path for value in sources] == ['/assets/workshop/workshop-20261214.js']
    if not workshop_runtime and len([x for x in sources if re.match(r'/assets/ui/site-[a-f0-9]{12}\.js$',x)])!=1:errors.append(f'{relative}: unexpected runtime')
    if any(re.search(r'(?:^|/)(script(?:-\d+)?|config(?:-\d+)?)\.js',x) for x in sources):errors.append(f'{relative}: legacy runtime loaded')
    if len(doc.select('main h1'))!=1:errors.append(f'{relative}: expected one H1')
print(f'Checked {count} pages; {len(errors)} issues.')
for error in errors[:80]:print(error)
raise SystemExit(bool(errors))
