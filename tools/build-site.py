#!/usr/bin/env python3
"""HLPB 共用版型建置。只使用 site-data.json 已發布資料，不讀取遠端試算表。
執行前安裝 tools/requirements.txt；從 repository 根目錄執行 python tools/build-site.py。
文章內文與既有封面保留，新增文章仍須完成人工審核。
"""
from pathlib import Path
from bs4 import BeautifulSoup
from html import escape as esc
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.parse import urlsplit
import json, re, hashlib, subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
TAIPEI = ZoneInfo('Asia/Taipei')
# 可指定時間重現活動狀態；正式建置預設使用台灣當下時間。
import os
NOW = datetime.fromisoformat(os.environ['HLPB_BUILD_AT']).astimezone(TAIPEI) if os.environ.get('HLPB_BUILD_AT') else datetime.now(TAIPEI)
TODAY = NOW.date().isoformat()
BASE = 'https://hlpb.com.tw'
DATA = json.loads((ROOT / 'site-data.json').read_text())
# 建置前檢查公開連結，避免資料欄位成為可執行網址或跨站資源入口。
def safe_data_url(value, local_only=False):
    if not isinstance(value, str) or value != value.strip():
        return False
    if '\\' in value or value.startswith('//') or any(ord(char) < 32 or ord(char) == 127 for char in value):
        return False
    try:
        parsed = urlsplit(value)
        if parsed.scheme or parsed.netloc:
            return not local_only and parsed.scheme == 'https' and bool(parsed.hostname) and parsed.username is None
    except ValueError:
        return False
    return not local_only or bool(re.fullmatch(r'/?[a-zA-Z0-9_./%-]+', value)) and '..' not in parsed.path.split('/')

for section, entries in DATA.items():
    if not isinstance(entries, list):
        continue
    for number, entry in enumerate(entries, 1):
        for key, value in entry.items():
            if key.lower().endswith('url') and value and not safe_data_url(
                value, local_only=key in {'imageUrl', 'coverImageUrl', 'detailUrl'}
            ):
                raise SystemExit(f'site-data.json: {section}[{number}] 的 {key} 不符合網址規則')

TOPICS = ['在地推廣','場地知識','戰術觀念','找球友','技術練習','新手教學','新手規則','比賽心態','球具入門','認識匹克球','雙打配合']
GROUPS = {'新手':['新手教學','認識匹克球'], '技術':['技術練習','戰術觀念','雙打配合','比賽心態'], '規則':['新手規則'], '球具':['球具入門'], '花蓮在地':['在地推廣','場地知識','找球友']}
# 既有識別碼沒有覆蓋全部球場，以固定 slug 保持網址穩定。
COURT_SLUGS = ['taichang','linjie-park','zhongshan-park','dachen','pickjin','mingchi','zhongyuan','zhonghua','ndhu-primary','hualien-agricultural','zhuoxi-community']
for x, slug in zip(DATA['courts'], COURT_SLUGS): x['detailUrl'] = f'courts/{slug}.html'
ARTICLES = sorted(DATA['articles'], key=lambda x:x.get('date',''), reverse=True)
# 逐篇收錄已核對的問答與推薦閱讀，避免自動補寫正文沒有的資訊。
EDITORIAL = json.loads((ROOT / 'article-editorial.json').read_text())
ARTICLES_BY_SLUG = {article['slug']: article for article in ARTICLES}

def soup(text): return BeautifulSoup(text, 'html.parser')
def fragment(text): return soup(text)
def url(path): return BASE + '/' + path.lstrip('/')
def image(path, alt, cls=''):
    return f'<img class="{cls}" src="/{esc(path.lstrip("/"),quote=True)}" alt="{esc(alt,quote=True)}" width="1600" height="900" loading="lazy" decoding="async">' if path else ''
def article_card(x, kind='articles'):
    cover=x.get('coverImageUrl') or x.get('imageUrl'); title=x['title']; href='/'+x.get('detailUrl',f'{kind}/{x["slug"]}.html')
    return f'<article class="guide-card article-card ux-story"><a class="ux-story-link" href="{href}">{image(cover,x.get("coverImageAlt",title))}<div><div class="ux-meta"><span class="tag">{esc(x.get("category","消息"))}</span><time datetime="{esc(x.get("updatedDate") or x.get("date",""))}">{esc(x.get("updatedDate") or x.get("date",""))}</time></div><h2>{esc(title)}</h2><p>{esc(x.get("summary",""))}</p><span class="text-link">閱讀全文 <span aria-hidden="true">↗</span></span></div></a></article>'
def event_deadline(event):
    # 優先用明確的結束時間；舊資料有標準時段時沿用時段的終點。
    end_date = event.get('endDate') or event['date']
    end_time = event.get('endTime')
    if not end_time:
        time_range = re.fullmatch(r'\s*\d{1,2}:\d{2}\s*[-–—～~至]\s*(\d{1,2}):(\d{2})\s*', event.get('time', ''))
        if time_range:
            hour, minute = time_range.groups()
            end_time = f'{int(hour):02d}:{minute}'
    return datetime.fromisoformat(f'{end_date}T{end_time}').replace(tzinfo=TAIPEI) if end_time else None

def event_ended(event):
    deadline = event_deadline(event)
    # 只有日期的活動保留到台灣時間當天結束。
    if deadline is None:
        return (event.get('endDate') or event['date']) < TODAY
    return NOW >= deadline

def event_card(x):
    deadline = event_deadline(x)
    deadline_attribute = f' data-end-at="{deadline.isoformat()}"' if deadline else ''
    ended=event_ended(x)
    registration_end = x.get('registrationEndDate')
    registration_at = f'{registration_end}T00:00:00+08:00' if registration_end else ''
    # 截止日期包含當天；隔天起停用招生用語，與活動舉行狀態分開。
    if registration_end:
        from datetime import timedelta
        registration_at = (datetime.fromisoformat(registration_at) + timedelta(days=1)).isoformat()
    closed = bool(re.search('額滿|截止',x.get('status',''))) or bool(registration_end and TODAY > registration_end)
    state='已結束' if ended else '即將舉行'
    # 已額滿的場次保留在近期，使用截止狀態的樣式。
    label = state
    registration_tag = '<span class="tag status-已截止 ux-registration-status">'+('已額滿' if '額滿' in x.get('status','') else '報名已截止')+'</span>' if closed and not ended else ''
    if registration_at: deadline_attribute += f' data-registration-end="{registration_at}"'
    action=f'<a class="button outline" href="/{esc(x["detailUrl"])}">查看活動內容</a>' if x.get('detailUrl') else ''
    if x.get('url'):
        source_label = ('查看報名資訊' if closed else '前往 BeClass 報名') if 'www.beclass.com/' in x['url'] and not ended else '查看原始公告'
        action+=f'<a class="text-link" href="{esc(x["url"],quote=True)}" target="_blank" rel="noopener noreferrer">{source_label} ↗</a>'
    # 近期海報直接載入，已結束活動的海報等展開後再載入。
    poster = ''
    if x.get('imageUrl'):
        path = '/' + esc(x['imageUrl'].lstrip('/'), quote=True)
        name = esc(x['name'], quote=True)
        loading = "lazy" if ended else "eager"
        poster = f'<a class="ux-event-poster" href="{path}"><img src="{path}" alt="{name}活動海報" loading="{loading}" decoding="async"></a>'
    return f'<article class="event ux-event" data-end-date="{esc(x.get("endDate") or x["date"])}"{deadline_attribute}>{poster}<div><div class="ux-event-meta"><span class="tag status-{state}">{label}</span>{registration_tag}<time datetime="{x["date"]}">{x["date"]}{" 至 "+x["endDate"] if x.get("endDate") and x["endDate"]!=x["date"] else ""}</time></div><h2>{esc(x["name"])}</h2><p>{esc(x.get("time", ""))} · {esc(x.get("location", ""))}</p><p>{esc(x.get("summary", ""))}</p><div class="ux-actions">{action}</div><small>資料確認：{esc(x.get("lastVerifiedDate","待確認"))} · {esc(x.get("source","依原始公告"))}</small></div></article>'
def court_access(x): return x.get('access') or ('須先洽校方或租借團體' if re.search('校園|學校',x.get('indoor','')) else '預約制' if x.get('bookingUrl') else '請依現場使用規範')
def facts(x,full=False):
    fields=[('使用方式',court_access(x)),('球網',x.get('net') or '待確認'),('照明',x.get('lighting') or '待確認')]
    if full: fields += [('使用時間',x.get('hours') or '待確認'),('場地數',str(x.get('courts','待確認'))+' 面' if x.get('courts') else '待確認'),('費用',x.get('fee') or '待確認')]
    return '<dl class="facts">'+''.join(f'<div><dt>{a}</dt><dd>{esc(b)}</dd></div>' for a,b in fields)+'</dl>'
def court_media(x, detail=False, eager=False):
    # 既有 SVG 是實拍照片的封裝，媒體一律清楚標示來源狀態。
    path = x.get('imageUrl') or ('assets/courts/dachen-20261012.webp' if x.get('name') == '大陳二村匹克球場' else '')
    if not path:
        return '' if detail else '<div class="ux-court-media ux-court-no-photo"><span>場地照片待補</span></div>'
    picture = image(path, x['name'] + '｜場地實拍')
    if eager:
        picture = picture.replace('loading="lazy"', 'loading="eager"')
    return f'<figure class="ux-court-media">{picture}<figcaption>場地實拍</figcaption></figure>'

def court_card(x, eager=False):
    return f'<article class="card ux-court" data-area="{esc(x["area"])}" data-kind="{esc(x.get("indoor",""))}" data-lighting="{esc(x.get("lighting",""))}" data-net="{esc(x.get("net",""))}" data-access="{esc(court_access(x))}">{court_media(x, eager=eager)}<div class="card-body"><div class="tags"><span class="tag">{esc(x["area"])}</span><span class="tag">{esc(x.get("indoor",""))}</span></div><h2><a href="/{x["detailUrl"]}">{esc(x["name"])}</a></h2><p class="court-address">{esc(x.get("address",x["area"]))}</p>{facts(x)}<div class="ux-actions"><a class="button primary" href="{esc(x["mapUrl"],quote=True)}" target="_blank" rel="noopener noreferrer">開啟地圖 ↗</a><a class="button outline" href="/{x["detailUrl"]}">使用詳情</a></div><small>原資料更新：{esc(x.get("updatedDate","待確認"))}</small></div></article>'
def replace_inner(doc,selector,html):
    el=doc.select_one(selector)
    if el: el.clear();el.append(fragment(html))
def jsonld(doc,value,marker):
    old=doc.select_one(f'script[data-ux-schema="{marker}"]')
    if old:old.decompose()
    tag=doc.new_tag('script',type='application/ld+json');tag['data-ux-schema']=marker;# JSON-LD 使用 script 原始文字解析，避免資料中的小於符號被視為 HTML。
    tag.string=json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<', r'\u003c')
    doc.head.append(tag)
def meta(doc,key,value):
    attr='property' if key.startswith('og:') else 'name';t=doc.find('meta',attrs={attr:key})
    if not t:t=doc.new_tag('meta');t[attr]=key;doc.head.append(t)
    t['content']=value

def set_metadata(doc,path,title,description,preview=None):
    doc.title.string=title
    canonical=doc.select_one('link[rel="canonical"]')
    if canonical:canonical['href']=url('' if path=='index.html' else path)
    else:doc.head.append(doc.new_tag('link',rel='canonical',href=url(path)))
    for key,value in [('description',description),('og:title',title),('og:description',description),('og:url',url('' if path=='index.html' else path)),('twitter:title',title),('twitter:description',description)]:meta(doc,key,value)
    if preview:
        for key in ['og:image','og:image:secure_url','twitter:image']:meta(doc,key,url(preview))
        meta(doc,'og:image:width','1600');meta(doc,'og:image:height','900');meta(doc,'og:image:type','image/jpeg' if preview.endswith('.jpg') else 'image/webp')
        meta(doc,'og:image:alt',title);meta(doc,'twitter:image:alt',title)

def header(path):
    current='courts' if path.startswith('courts') else 'articles' if path.startswith('articles') else 'events' if path.startswith('events') else 'index' if path=='index.html' else 'more'
    def link(key,text,target):return f'<a href="/{target}"'+(' aria-current="page"' if key==current else '')+f'>{text}</a>'
    nav=''.join(link(k,t,p) for k,t,p in [('index','首頁','index.html'),('courts','找球場','courts.html'),('events','活動賽事','events.html'),('articles','看文章','articles.html')])
    return f'<header class="site-header ux-header"><a class="brand" href="/" aria-label="HLPB 花蓮匹克球資訊站首頁"><img src="/assets/hlpb-logo.png" alt="" width="64" height="64"><b>花蓮匹克球資訊站<small>HUALIEN PICKLEBALL</small></b></a><nav class="ux-desktop-nav" aria-label="主要導覽">{nav}<button type="button" data-open-more>更多</button></nav><div class="ux-header-actions"><button type="button" class="ux-search-button" data-open-search aria-label="搜尋全站"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg><span>搜尋</span></button><button type="button" class="ux-mobile-more" data-open-more aria-label="開啟更多功能">☰</button></div></header>'
ICONS=['<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>','<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>','<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>','<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>']
def bottom_nav(path):
    current=0 if path=='index.html' else 1 if path.startswith('courts') else 2 if path.startswith('events') else 3 if path.startswith('articles') else 4
    parts=[]
    for i,(text,target) in enumerate([('首頁','/'),('球場','/courts.html'),('活動','/events.html'),('文章','/articles.html'),('更多',None)]):
        tag='a' if target else 'button';attrs=f'href="{target}"' if target else 'type="button" data-open-more'
        parts.append(f'<{tag} {attrs}'+(' aria-current="page"' if i==current else '')+f'><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[i]}</svg><span>{text}</span></{tag}>')
    return '<nav class="ux-bottom-nav" aria-label="手機主要導覽">'+''.join(parts)+'</nav>'

# 統一來源只輸出卡片需要的欄位，全文搜尋索引按需載入，文章詳頁無須載入資料集。
catalog={k:DATA[k] for k in ['courts','events']}
catalog['articles']=[{k:v for k,v in x.items() if k in ['slug','title','category','summary','date','updatedDate','coverImageUrl','coverImageAlt']} for x in ARTICLES]
catalog['news']=[{k:v for k,v in x.items() if k in ['slug','title','category','summary','date','updatedDate','imageUrl','coverImageAlt','eventDate','detailUrl']} for x in DATA['news']]
(ROOT/'site-catalog.js').write_text('// 已核准的公開卡片資料，由 tools/build-site.py 產生，請修改 site-data.json。\nwindow.HLPB_CATALOG='+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n')

# 內容指紋作為實際檔名，避免手機沿用同名 CSS/JS 的快取。
bundles={}
for source in ['site.css','site.js','site-catalog.js']:
    content=(ROOT/source).read_bytes()
    signature=hashlib.sha256(content).hexdigest()[:12]
    name=Path(source)
    target=f'assets/ui/{name.stem}-{signature}{name.suffix}'
    (ROOT/target).parent.mkdir(parents=True,exist_ok=True)
    (ROOT/target).write_bytes(content)
    bundles[source]='/'+target

COURTS_BY_PATH = {court['detailUrl']: court for court in DATA['courts']}

# 以既有頁面骨架建立球場詳細頁，設備確認日期維持原值。
base_doc=soup((ROOT/'about.html').read_text())
(ROOT/'courts').mkdir(exist_ok=True)
for x in DATA['courts']:
    target=ROOT/x['detailUrl']
    if target.exists():continue
    doc=soup(str(base_doc));main=doc.select_one('main');main.clear()
    note=re.sub(r'【[^】]+】','',x.get('note','')).replace('｜',' ')
    source=f'<a href="{esc(x["sourceUrl"],quote=True)}" target="_blank" rel="noopener noreferrer">{esc(x.get("sourceLabel","資料來源"))} ↗</a>' if x.get('sourceUrl') else 'HLPB 既有場地資料，設備與開放狀況請向管理單位確認。'
    booking=f'<a class="button primary" href="{esc(x["bookingUrl"],quote=True)}" target="_blank" rel="noopener noreferrer">前往場館預約 ↗</a>' if x.get('bookingUrl') else ''
    if x.get('communityUrl'):
        booking += f'<a class="button outline" href="{esc(x["communityUrl"],quote=True)}" target="_blank" rel="noopener noreferrer">詢問卓溪球友群組 ↗</a>'
    main.append(fragment(f'<section class="page-hero"><div class="page-title"><a class="detail-back" href="/courts.html">← 全部花蓮球場</a><span class="tag">{esc(x["area"])}</span><h1>{esc(x["name"])}</h1><p>{esc(x.get("address",x["area"]))} · {esc(x.get("indoor",""))}</p></div></section><article class="content ux-venue-detail"><h2>到場前先確認</h2><p class="ux-answer">{esc(court_access(x))}。{esc(x.get("net") or "球網設備待確認")}。</p>{image(x.get("imageUrl"),x["name"]+"場地示意或照片","ux-venue-photo")}{facts(x,True)}<h2>使用提醒</h2><p>{esc(note) if note else "請尊重場地優先使用方式，出發前確認開放時間、費用與器材。"}</p><div class="ux-actions"><a class="button primary" href="{esc(x["mapUrl"],quote=True)}" target="_blank" rel="noopener noreferrer">開啟地圖 ↗</a>{booking}</div><h2>資料來源與日期</h2><p>{source}</p><p>原資料更新：{esc(x.get("updatedDate","待確認"))}。頁面整理：{TODAY}。未確認的欄位保留「待確認」，出發前請以管理單位公告為準。</p><p><a href="/articles/hualien-pickleball-courts-guide.html">花蓮球場使用指南</a> · <a href="/groups.html">找球友與球局入口</a></p></article>'))
    set_metadata(doc,x['detailUrl'],x['name']+'｜使用方式、設備與地圖｜HLPB',x['name']+'位於'+x['area']+'，整理球網、照明、使用限制與地圖。'+court_access(x), 'assets/share/courts-20261013.jpg')
    for node in doc.select('script[type="application/ld+json"]'):node.decompose()
    entity={'@type':'Place','@id':url(x['detailUrl'])+'#place','name':x['name'],'url':url(x['detailUrl']),'hasMap':x['mapUrl'],'address':{'@type':'PostalAddress','addressCountry':'TW','addressRegion':'花蓮縣','addressLocality': x['area'][:3] if x['area'].startswith(('吉安鄉','卓溪鄉')) else '花蓮市'}}
    if x.get('address'):entity['address']['streetAddress']=x['address']
    jsonld(doc,{'@context':'https://schema.org','@graph':[entity]},'venue')
    target.write_text(str(doc))

# 保存 sitemap 舊日期，僅內容有實質改動的頁面更新 lastmod。
namespace={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
old_dates={}
try:
    for item in ET.parse(ROOT/'sitemap.xml').getroot():
        loc=item.find('s:loc',namespace);mod=item.find('s:lastmod',namespace)
        if loc is not None:old_dates[loc.text]=mod.text if mod is not None else None
except (ET.ParseError,FileNotFoundError):pass
modified=set()
# manifest 紀錄完成版 HTML 的指紋，避免重建時把日期改成建置當天。
manifest_path=ROOT/'site-build.json'
manifest=json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
next_manifest={}
resource_hash=hashlib.sha256(((ROOT/'site.css').read_text()+(ROOT/'site.js').read_text()).encode()).hexdigest()


for file in sorted(ROOT.rglob('*.html')):
    if any(part.startswith('.') for part in file.relative_to(ROOT).parts):continue
    path=file.relative_to(ROOT).as_posix();original=file.read_text();doc=soup(original)
    # 獨立研習教材沿用自己的導覽與程式，入口改版不套用至教材。
    if path.startswith('workshop-') and doc.select_one('meta[name="robots"][content*="noindex"]'):continue
    if not doc.head or not doc.select_one('main'):continue
    # 歷史版程式、遠端資料與 intro 全部撤出實際載入路徑，避免二次重繪或覆蓋。
    for tag in doc.select('script[src]'):
        src=tag['src']
        if src.startswith('/assets/ui/site-') or re.search(r'(?:^|/)(?:config(?:-\d+)?|script(?:-\d+)?|article-release-\d+|court-photos|card-layout[^/]*|reader-layout|features[^/]*)\.js|assets/intro\.js|/site(?:-catalog)?\.js',src):tag.decompose()
    for tag in doc.select('script:not([src]):not([type="application/ld+json"])'):
        if any(term in tag.get_text() for term in ['hlpb-intro','HLPB_LISTING_DEFAULTS','const known=','const routes=']):tag.decompose()
    for node in doc.select('.hlpb-intro, .ux-bottom-nav, .ux-skip, link[data-ux-styles]'):node.decompose()
    doc.html['class']=[x for x in doc.html.get('class',[]) if x!='hlpb-intro-active']
    # 同一路徑的全站導覽採用絕對站內連結，詳細頁也不會指到錯誤層級。
    old_header=doc.select_one('.site-header')
    if old_header:old_header.replace_with(fragment(header(path)))
    skip=doc.new_tag('a',href='#main-content');skip['class']='ux-skip';skip.string='跳至主要內容';doc.body.insert(0,skip)
    main=doc.select_one('main');main['id']='main-content';main['tabindex']='-1'
    doc.body.append(fragment(bottom_nav(path)))
    css=doc.new_tag('link',rel='stylesheet',href=bundles['site.css']);css['data-ux-styles']='true';doc.head.append(css)
    footer=doc.select_one('.site-footer')
    if footer:
        for old in footer.select('.hlpb-site-status,.hlpb-visit-footer'):old.decompose()
        # 歷史瀏覽快照不再放在頁尾，避免被誤認為即時統計。
        for old in footer.select('[data-site-views]'):old.decompose()
        for link in footer.select('a[href]'):
            destination=urlsplit(link['href']).path
            if destination == '/groups.html':link.string='找球友'
            elif destination == '/events.html':link.string='活動賽事'
        if not footer.select_one('[data-site-version]'):
            stamp=doc.new_tag('p');stamp['data-site-version']='20261128';stamp.string='HLPB 由原點匹克球整理維護 · 場地與活動依管理單位公告為準。';footer.append(stamp)
    if path=='index.html':
        # 首頁品牌首屏、功能入口與文章區沿用 index.html，建置時刷新近期活動。
        stories=doc.select_one('.ux-home-stories')
        if stories:
            stories.clear()
            stories.append(fragment(''.join(article_card(x) for x in ARTICLES[:3])))
        for old in doc.select('.ux-upcoming-home'):old.decompose()
        # 首頁保留兩場近期活動，並顯示仍在招生期限內的教練講習。
        future = sorted([x for x in DATA['events'] if not event_ended(x)], key=lambda x: x['date'])
        upcoming = future[:2]
        if TODAY <= '2026-12-20':
            workshop = next((x for x in future if x.get('id') == 'hualien-pickleball-coach-course-2027'), None)
            if workshop and workshop not in upcoming:
                upcoming.append(workshop)
        tasks=doc.select_one('.ux-task-section')
        if tasks and upcoming:tasks.insert_after(fragment('<section class="section ux-upcoming-home"><div class="section-heading"><h2>接下來的活動</h2><a class="text-link" href="/events.html">全部活動 ↗</a></div><div class="event-list">'+''.join(event_card(x) for x in upcoming)+'</div></section>'))
    if re.fullmatch(r'articles(?:-page-\d+|-topic-\d+(?:-page-\d+)?)?\.html',path):
        match=re.search(r'topic-(\d+)',path);category=TOPICS[int(match[1])-1] if match else ''
        page_match=re.search(r'page-(\d+)',path);page=int(page_match[1]) if page_match else 1
        rows=[x for x in ARTICLES if not category or x.get('category')==category];total=max(1,(len(rows)+9)//10)
        main['data-list-kind']='articles';main['data-category']=category;main['data-page']=str(page)
        replace_inner(doc,'#article-list',''.join(article_card(x) for x in rows[(page-1)*10:page*10]));replace_inner(doc,'#article-detail','')
        filters=doc.select_one('#article-filters')
        if filters:filters.replace_with(fragment('<nav class="news-filters ux-filter-tabs" id="article-filters" aria-label="文章大類">'+''.join(f'<a href="/articles.html{("?group="+group) if group else ""}" data-article-group="{group}">{group or "全部"}</a>' for group in ['',*GROUPS])+'</nav>'))
        # 細分類保留可被搜尋引擎追蹤的主題網址，不把所有文章連結重複展開。
        directory=doc.select_one('.article-topic-directory')
        if directory:directory.decompose()
        content=doc.select_one('#article-list').parent if doc.select_one('#article-list') else main
        for old in doc.select('.ux-topic-links'):old.decompose()
        if filters:
            filters=doc.select_one('#article-filters');filters.insert_after(fragment('<details class="ux-topic-links"><summary>依細分類查找'+(' · '+category if category else '')+'</summary><div>'+''.join(f'<a href="/articles-topic-{i+1}.html">{name}</a>' for i,name in enumerate(TOPICS))+'</div></details>'))
        pager=doc.select_one('#article-pagination')
        def page_url(n):return '/articles'+(f'-topic-{TOPICS.index(category)+1}' if category else '')+(f'-page-{n}' if n>1 else '')+'.html'
        if pager:
            pager.attrs.pop('hidden',None);pager.clear();pager.append(fragment(''.join(f'<a href="{page_url(n)}"'+(' aria-current="page"' if n==page else '')+f'>{n}</a>' for n in range(1,total+1))))
        title=(category+'文章' if category else '花蓮匹克球文章')+(f'｜第 {page} 頁' if page>1 else '')+'｜HLPB'
        description='本頁收錄：'+'、'.join(x['title'] for x in rows[(page-1)*10:page*10][:3])+'。'
        set_metadata(doc,path,title,description)
        heading=doc.select_one('#articles-title') or doc.select_one('main h1')
        if heading:heading.string=title.replace('｜HLPB','')
    if path=='news.html' or re.fullmatch(r'news-page-\d+\.html',path):
        main['data-list-kind']='news';m=re.search(r'page-(\d+)',path);p=int(m[1]) if m else 1;main['data-page']=str(p)
        rows=sorted(DATA['news'],key=lambda x:x.get('date',''),reverse=True)
        replace_inner(doc,'#news-page-list',''.join(article_card(x,'news') for x in rows[(p-1)*10:p*10]))
        pager=doc.select_one('#news-pagination')
        if pager:
            pager.attrs.pop('hidden',None);replace_inner(doc,'#news-pagination',''.join(f'<a href="/news'+(f'-page-{n}' if n>1 else '')+f'.html">{n}</a>' for n in range(1,(len(rows)+9)//10+1)))
    # 詳頁與列表共用媒體來源，既有頁面也會更新照片。
    venue = COURTS_BY_PATH.get(path)
    if venue:
        for old_media in main.select('.ux-venue-photo, .ux-court-media'):
            old_media.decompose()
        answer = main.select_one('.ux-venue-detail .ux-answer')
        media = court_media(venue, detail=True)
        if answer and media:
            answer.insert_after(fragment(media))
    if path=='courts.html':
        replace_inner(doc,'#court-list',''.join(court_card(x, eager=i < 2) for i, x in enumerate(DATA['courts'])))
        old=doc.select_one('.ux-court-controls, .court-filters')
        controls='<div class="ux-court-controls"><label>地區<select id="court-area"><option value="">全部地區</option><option>花蓮市</option><option>吉安鄉</option><option>卓溪鄉</option></select></label><label>環境<select id="court-kind"><option value="">全部環境</option><option value="indoor">室內</option><option value="outdoor">戶外及半戶外</option><option value="school">校園場地</option></select></label><label>進場方式<select id="court-access"><option value="">全部方式</option><option value="school">須洽學校</option><option value="booking">預約制</option></select></label><label class="ux-check"><input id="court-light" type="checkbox">有照明</label><label class="ux-check"><input id="court-net" type="checkbox">固定球網</label><button type="button" class="button outline" id="court-clear">清除條件</button></div>'
        if old:old.replace_with(fragment(controls))
        for count in doc.select('#court-count'):count['role']='status';count['aria-live']='polite';count.string=f'顯示 {len(DATA["courts"])} 處場地'
    if path in {'index.html', 'events.html'}:
        # 首頁與活動頁共用同一組間距，重建時更新既有樣式連結。
        for old_link in doc.head.select('link[href^="/event-cards.css"]'):
            old_link.decompose()
        doc.head.append(doc.new_tag('link', rel='stylesheet', href='/event-cards.css?v=2'))
    if path=='events.html':
        future=sorted([x for x in DATA['events'] if not event_ended(x)],key=lambda x:x['date'])
        past=sorted([x for x in DATA['events'] if event_ended(x)],key=lambda x:x['date'],reverse=True)
        replace_inner(doc,'#event-list','<div class="ux-future-events">'+(''.join(event_card(x) for x in future) or '<p class="empty">目前沒有已確認的近期活動。</p>')+'</div><details class="past-events"><summary>已結束活動 · '+str(len(past))+' 場</summary><div>'+''.join(event_card(x) for x in past)+'</div></details>')
        listing=doc.select_one('#event-list')
        if listing:listing['data-list-events']='true'
    # 活動內頁同樣顯示截止狀態，保留原始報名頁供查閱。
    event=next((entry for entry in DATA['events'] if entry.get('detailUrl')==path),None)
    if event and event.get('registrationEndDate'):
        closed=TODAY > event['registrationEndDate']
        for old in main.select('[data-registration-notice]'):old.decompose()
        if closed:
            notice=fragment('<p class="ux-answer" data-registration-notice="true">報名已截止｜原公告截止日期為 '+esc(event['registrationEndDate'])+'，活動資訊仍保留供學員查閱。</p>')
            title=main.select_one('.page-title')
            if title:title.append(notice)
            for link in main.select('a[href]'):
                if link['href']==event.get('url'):link.string='查看報名資訊'
    if path=='beginners.html':
        redundant=doc.select_one('.hlpb-reading-path')
        if redundant:redundant.decompose()
        # 已套用的收合區塊只保留一層，重建不會越包越深。
        for section in doc.select('.beginner-section'):
            existing=section.select_one(':scope > details.ux-learning-disclosure')
            if existing:
                for nested in list(existing.select('details.ux-learning-disclosure')):
                    summary=nested.find('summary',recursive=False)
                    if summary:summary.decompose()
                    nested.unwrap()
                continue
            if section.get('id') in ['basic-rules']:continue
            if section.find_parent('details'):continue
            h=section.select_one('h2')
            if h and not section.select_one('.reader-disclosure') and section.get('id') not in ['first-steps']:
                # 導覽錨點仍在原 section，連結會自動展開內容。
                details=doc.new_tag('details');details['class']='ux-learning-disclosure';summary=doc.new_tag('summary');summary.string=h.get_text(' ',strip=True);details.append(summary)
                for child in list(section.contents):details.append(child.extract())
                section.append(details)
    # 詳頁保留內文，只加入可索引的麵包屑、相關文章及讀者工具容器。
    detail=doc.select_one('main .article-detail, main .ux-venue-detail')
    if detail:
        kind=path.split('/')[0];labels={'articles':'文章','news':'消息','events':'活動','courts':'球場'}
        if kind in labels:
            for old in doc.select('.ux-breadcrumb'):old.decompose()
            h1=doc.select_one('main h1');title=h1.get_text(' ',strip=True) if h1 else doc.title.get_text()
            crumb=f'<nav class="ux-breadcrumb" aria-label="麵包屑"><a href="/">首頁</a><span aria-hidden="true">／</span><a href="/{kind}.html">{labels[kind]}</a><span aria-hidden="true">／</span><span aria-current="page">{esc(title)}</span></nav>'
            main.insert(0,fragment(crumb))
            jsonld(doc,{'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'首頁','item':BASE+'/'},{'@type':'ListItem','position':2,'name':labels[kind],'item':url(kind+'.html')},{'@type':'ListItem','position':3,'name':title,'item':url(path)}]},'breadcrumb')
        article=next((x for x in ARTICLES if path==f'articles/{x["slug"]}.html'),None)
        if article:
            # 使用已核准的 SEO 摘要或文章摘要，同步搜尋結果與分享預覽。
            description = article.get('seoDescription') or article['summary']
            for key in ('description', 'og:description', 'twitter:description'):
                meta(doc, key, description)
            for old in detail.select('.ux-related, [data-editorial-faq]'):
                old.decompose()
            editorial = EDITORIAL.get(article['slug'], {})
            if editorial.get('faq'):
                answers = ''.join(
                    f'<h3>{esc(question)}</h3><p>{esc(answer)}</p>'
                    for question, answer in editorial['faq']
                )
                detail.append(fragment(f'<section class="prose" data-editorial-faq="true"><h2>常見問答</h2>{answers}</section>'))
            # 推薦順序為人工指定、已有的正文引用、其他文章指定的相關閱讀，再用同類文章補足。
            current_slug = article['slug']
            preferred = list(editorial.get('related', []))
            for link in detail.select('.prose a[href]'):
                match = re.fullmatch(r'(?:/|\.\./|https://hlpb\.com\.tw/)articles/([a-z0-9-]+)\.html(?:[?#].*)?', link['href'])
                if match and match[1] in ARTICLES_BY_SLUG:
                    preferred.append(match[1])
            preferred.extend(slug for slug, entry in EDITORIAL.items() if current_slug in entry.get('related', []))
            fallback = [x['slug'] for x in ARTICLES if x.get('category') == article.get('category')]
            related = {slug: ARTICLES_BY_SLUG[slug] for slug in [*preferred, *fallback] if slug != current_slug}
            # 細分類只有一篇時，從同一主分類挑選可延伸閱讀的文章。
            if not related:
                category = article.get('category')
                siblings = next((topics for topics in GROUPS.values() if category in topics), [])
                related = {x['slug']: x for x in ARTICLES if x['slug'] != current_slug and x.get('category') in siblings}
            items = ''.join(
                f'<li><a href="/articles/{x["slug"]}.html">{esc(x["title"])}</a></li>'
                for x in list(related.values())[:3]
            )
            if items:
                detail.append(fragment(f'<section class="ux-related"><h2>推薦閱讀</h2><ul>{items}</ul></section>'))
            # 文章來源與查證日期維持原編輯紀錄，不把版型調整當成重新查證。
            if not detail.select_one('[data-editor-credit]'):
                credit=doc.new_tag('p');credit['data-editor-credit']='true';credit['class']='ux-credit';credit.append(fragment('<a href="/about.html">HLPB 編輯整理 · 原點匹克球</a>'));detail.append(credit)
    # 作者列固定在相關文章前方，完整重建與局部重建產出相同順序。
    if detail:
        credit=detail.select_one('[data-editor-credit]')
        related=detail.select_one('.ux-related')
        if credit and related:related.insert_before(credit.extract())
    # 球場頁由根目錄模板建立，將模板內的相對資源與頁尾網址轉為根路徑。
    if path.startswith('courts/'):
        venue=next((x for x in DATA['courts'] if x['detailUrl']==path),None)
        previews={'linjie-park':'assets/articles/hualien-pickleball-courts-guide.webp','dachen':'assets/articles/dachen-pickleball-court-etiquette-20261114.jpg','pickjin':'assets/articles/hualien-covered-outdoor-courts.webp','mingchi':'assets/articles/hualien-school-pickleball-access.webp','zhonghua':'assets/articles/hualien-school-court-rental-checklist.webp','ndhu-primary':'assets/articles/first-pickleball-checklist-v2.webp','hualien-agricultural':'assets/articles/hualien-night-pickleball-court-access.webp'}
        slug=Path(path).stem
        preview=previews.get(slug) or (venue.get('imageUrl') if venue else None)
        if preview and not preview.endswith('.svg'):
            for key in ['og:image','og:image:secure_url','twitter:image']:meta(doc,key,url(preview))
            meta(doc,'og:image:type','image/jpeg' if preview.endswith('.jpg') else 'image/webp')
        for node in doc.select('[href],[src]'):
            for attr in ['href','src']:
                value=node.get(attr,'')
                if value and not value.startswith(('/', '#', 'http:', 'https:', 'mailto:', 'tel:', 'data:')):
                    node[attr]='/'+value
    # 圖片預留尺寸。首張文章封面優先讀取，其餘延後載入。
    for img in doc.select('main img'):
        img['decoding']='async'
        if not img.get('width'):img['width']='1600';img['height']='900'
        if 'article-cover' in img.get('class',[]):img['loading']='eager';img['fetchpriority']='high'
        elif not img.get('loading'):img['loading']='lazy'
    if path in ['index.html','courts.html','events.html'] or main.get('data-list-kind'):
        tag=doc.new_tag('script',src=bundles['site-catalog.js']);tag['defer']='';doc.head.append(tag)
    tag=doc.new_tag('script',src=bundles['site.js']);tag['defer']='';doc.head.append(tag)
    # 建置時移除重複 canonical，分享圖改為 HTTPS 站內路徑。
    canonicals=doc.select('link[rel="canonical"]')
    for c in canonicals[1:]:c.decompose()
    # 分享標記補齊，沿用已授權封面，無額外生成文章圖片。
    og_image=doc.select_one('meta[property="og:image"]')
    if og_image and not doc.select_one('meta[name="twitter:image"]'):meta(doc,'twitter:image',og_image['content'])
    stamp=doc.select_one('[data-site-version]')
    if stamp:stamp.clear()
    # 日期本身不納入指紋，改動共用 CSS/JS 同樣算頁面介面更新。
    fingerprint=hashlib.sha256((str(doc)+resource_hash).encode()).hexdigest()
    previous=manifest.get(path,{})
    changed=previous.get('sha')!=fingerprint
    page_date=TODAY if changed else previous.get('date',TODAY)
    next_manifest[path]={'sha':fingerprint,'date':page_date}
    if stamp:
        stamp.append('HLPB 由原點匹克球整理維護 · 頁面更新：')
        date_tag=doc.new_tag('time',datetime=page_date);date_tag.string=page_date.replace('-','/');stamp.append(date_tag)
    output=str(doc)
    if changed:modified.add(path)
    if output!=original:file.write_text(output)


# 搜尋資料由正式 HTML 生成，排除導覽、頁尾、重複分類頁與 noindex 頁。
rows=[]
for file in sorted(ROOT.rglob('*.html')):
    path=file.relative_to(ROOT).as_posix();doc=soup(file.read_text());main=doc.select_one('main');title=doc.select_one('main h1');canonical=doc.select_one('link[rel="canonical"]')
    if not main or not title or not canonical:continue
    if canonical['href']!=url('' if path=='index.html' else path):continue
    if re.search(r'(?:articles|news)-(?:page|topic)-',path):continue
    if doc.select_one('meta[name="robots"][content*="noindex"]'):continue
    for node in main.select('nav,script,style,.ux-related'):node.decompose()
    kind={'articles':'文章','news':'消息','events':'賽事','courts':'場地'}.get(path.split('/')[0],'頁面')
    description=doc.select_one('meta[name="description"]')
    row={'title':title.get_text(' ',strip=True),'summary':description.get('content','') if description else '', 'text':main.get_text(' ',strip=True),'url':'/' if path=='index.html' else '/'+path,'type':kind}
    event=next((event for event in DATA['events'] if event.get('detailUrl')==path),None)
    if event:row['endDate']=event.get('endDate') or event['date']
    rows.append(row)
(ROOT/'search-index.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
# sitemap 全部收錄可索引的自我 canonical 頁，保留未改頁面的原修改日期。
entries=[]
for file in sorted(ROOT.rglob('*.html')):
    path=file.relative_to(ROOT).as_posix();doc=soup(file.read_text());canonical=doc.select_one('link[rel="canonical"]');robots=doc.select_one('meta[name="robots"]')
    expected=url('' if path=='index.html' else path)
    if not canonical or canonical['href']!=expected or (robots and 'noindex' in robots.get('content','')):continue
    date=next_manifest.get(path,{}).get('date') or old_dates.get(expected) or TODAY
    entries.append('<url><loc>'+esc(expected)+'</loc><lastmod>'+date+'</lastmod></url>')
(ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+'\n'.join(entries)+'\n</urlset>\n')
manifest_path.write_text(json.dumps(next_manifest,ensure_ascii=False,indent=2)+'\n')
print(f'Built {len(modified)} pages; indexed {len(rows)} documents; sitemap {len(entries)} URLs.')

