import {installTracking} from './install-tracking.mjs';
// 文章、場地與活動共用同一份已核准資料，不再從歷史版 JS 擷取內容。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const data=JSON.parse(readFileSync('site-data.json','utf8'));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 先解析核准文章的相對網址，避免把同層文章誤連到網站根目錄。
const link=value=>{
  const text=String(value||'').trim();
  // 外部連結只接受 HTTPS，拒絕控制字元、反斜線與含登入資訊的網址。
  if (/[\u0000-\u001f\u007f\\]/.test(text) || text.startsWith('//')) return '#';
  if (text.startsWith('https://')) {
    try {
      const destination = new URL(text);
      return destination.hostname && !destination.username && !destination.password ? destination.href : '#';
    } catch {
      return '#';
    }
  }
  if(/^#[a-z0-9_-]+$/i.test(text))return text;
  if(!/^[a-z0-9_/?=&.#%-]+$/i.test(text))return '#';
  const legacy=text.match(/^(?:\.\.\/)?(articles|news)\.html\?slug=([a-z0-9-]+)$/);
  if(legacy)return `/${legacy[1]}/${legacy[2]}.html`;
  const clean=text.replace(/^(?:\.\.\/)+/,'').replace(/^\//,'');
  if(existsSync(clean.split(/[?#]/)[0]))return '/'+clean;
  for(const folder of ['articles','news'])if(existsSync(folder+'/'+clean.split(/[?#]/)[0]))return '/'+folder+'/'+clean;
  return '#';
};
const inline=s=>String(s).split(/(\[[^\]]+\]\([^)]+\))/g).map(part=>{const match=part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);if(match)return `<a href="${esc(link(match[2]))}"${match[2].startsWith('http')?' target="_blank" rel="noopener noreferrer"':''}>${esc(match[1])}</a>`;return esc(part).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}).join('');
// 基本文字、標題、清單與比較表皆產生語意 HTML，不把 Markdown 表格顯示成文字。
function body(value) {
  const lines=String(value||'').replace(/\\n/g,'\n').split('\n');
  let output='',list=[],listTag='ul';
  const flush=()=>{if(list.length){output+=`<${listTag}>${list.map(x=>`<li>${inline(x)}</li>`).join('')}</${listTag}>`;list=[];}};
  const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
  for(let i=0;i<lines.length;i++) {
    const text=lines[i].trim();
    if(!text){flush();continue;}
    if(text.startsWith('|') && /^\s*\|?[ :|-]+\|[ :|-]*$/.test(lines[i+1]||'')) {
      flush();const headers=cells(text);i+=2;let rows=[];
      while(i<lines.length&&lines[i].trim().startsWith('|')){rows.push(cells(lines[i]));i++;}i--;
      output+=`<table><thead><tr>${headers.map(x=>`<th scope="col">${inline(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${inline(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;continue;
    }
    const heading=text.match(/^(#{2,3})\s+(.*)$/),item=text.match(/^([-*]|\d+\.)\s+(.*)$/);
    if(heading){flush();const tag=heading[1].length===2?'h2':'h3';output+=`<${tag}>${inline(heading[2])}</${tag}>`;}
    else if(item){const tag=/\d/.test(item[1])?'ol':'ul';if(tag!==listTag)flush();listTag=tag;list.push(item[2]);}
    else{flush();output+=`<p>${inline(text)}</p>`;}
  }
  flush();return output;
}
function articleBody(x){
  if(x.slug!=='pickleball-skill-level-guide')return body(x.content||x.summary);
  const sections=String(x.content||'').split(/(?=^## \d(?:\.\d)?｜)/m);
  const introduction=sections.shift();
  const cards=[];let rest='';
  for(const section of sections){
    const match=section.match(/^## (\d(?:\.\d)?)｜([^\n]+)\n\n((?:- [^\n]+\n)+)/);
    if(!match){rest+=section;continue}
    cards.push(`<li class="skill-card"><div class="skill-card-top"><strong>${esc(match[1])}</strong><h3>${esc(match[2])}</h3></div><ul>${match[3].trim().split('\n').map(line=>`<li>${inline(line.slice(2))}</li>`).join('')}</ul></li>`);
    rest+=section.slice(match[0].length);
  }
  return body(introduction)+`<ol class="skill-level-grid" aria-label="匹克球技能程度參考">${cards.join('')}</ol>`+body(rest);
}
const nav=[['首頁','index.html'],['最新消息','news.html'],['找球場','courts.html'],['揪打球','groups.html'],['想參賽','events.html'],['看文章','articles.html'],['買球具','gear.html'],['新手區','beginners.html']];
let sitemap=readFileSync('sitemap.xml','utf8');
for(const [type,items] of [['articles',data.articles],['news',data.news]]){
 mkdirSync(type,{recursive:true});
 for(const x of items){if(!/^[a-z0-9-]+$/.test(x.slug || '') || (x.detailUrl && x.detailUrl!==`${type}/${x.slug}.html`))continue;const uri=`https://hlpb.com.tw/${type}/${x.slug}.html`, title=x.seoTitle||x.title, pageTitle=title.endsWith('｜HLPB')?`${title.slice(0,-5)}｜花蓮匹克球資訊站`:title.includes('花蓮匹克球資訊站')?title:`${title}｜花蓮匹克球資訊站`, description=x.seoDescription||x.summary, image=x.coverImageUrl||x.imageUrl||'assets/hlpb-logo.png', imageUrl=`https://hlpb.com.tw/${image}`, date=x.updatedDate||x.date, kind=type==='news'?'NewsArticle':'Article';const json=JSON.stringify({'@context':'https://schema.org','@type':kind,headline:x.title,description,datePublished:x.date,dateModified:date,inLanguage:'zh-Hant',mainEntityOfPage:uri,author:{'@type':'Organization',name:'HLPB 花蓮匹克球資訊站'},publisher:{'@type':'Organization',name:'HLPB 花蓮匹克球資訊站',logo:{'@type':'ImageObject',url:'https://hlpb.com.tw/assets/hlpb-logo.png'}},...(x.about?{about:x.about}:{}),...(x.citation?{citation:x.citation}:{}),...(x.category?{articleSection:x.category}:{}),...(image!=='assets/hlpb-logo.png'?{image:imageUrl}:{})}).replace(/</g,'\\u003c');const html=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(pageTitle)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${uri}"><meta property="og:type" content="article"><meta property="og:locale" content="zh_TW"><meta property="og:site_name" content="花蓮匹克球資訊站"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${uri}"><meta property="og:image" content="${esc(imageUrl)}"><meta property="article:published_time" content="${esc(x.date)}"><meta property="article:modified_time" content="${esc(date)}"><meta name="twitter:card" content="${image!=='assets/hlpb-logo.png'?'summary_large_image':'summary'}"><meta name="twitter:image" content="${esc(imageUrl)}"><link rel="icon" href="../assets/hlpb-logo.png" type="image/png"><link rel="stylesheet" href="../style.css?v=20261007-mobile-motion2"><script type="application/ld+json">${json}</script></head><body><header class="site-header"><a class="brand" href="../index.html" aria-label="HLPB 首頁"><img src="../assets/hlpb-logo.png" alt=""><b>花蓮匹克球資訊站</b></a><button class="menu-button" type="button" aria-label="開啟選單" aria-expanded="false"><span></span><span></span><span></span></button><nav aria-label="主要選單">${nav.map(([name,path])=>`<a href="../${path}"${path===`${type}.html`?' class="active"':''}>${name}</a>`).join('')}</nav></header><main><section class="page-hero"><div class="page-title"><a class="detail-back" href="../${type}.html">← ${type==='news'?'最新消息':'文章列表'}</a><h1>${esc(x.title)}</h1><p>${esc(x.summary)}</p></div></section><article class="content article-detail">${image!=='assets/hlpb-logo.png'?`<img class="article-cover" width="1672" height="941" src="../${esc(image)}" alt="${esc(x.coverImageAlt||x.title)}">`:''}<div class="article-meta"><span class="tag">${esc(x.category||'資訊')}</span><time datetime="${esc(x.date)}">發布：${esc(x.date)}</time>${x.updatedDate?`<time datetime="${esc(x.updatedDate)}">更新：${esc(x.updatedDate)}</time>`:''}</div><div class="prose">${articleBody(x)}</div>${x.ctaText&&x.ctaUrl?`<a class="button outline" href="${esc(link(x.ctaUrl))}">${esc(x.ctaText)}</a>`:''}<p class="article-source">${x.lastVerifiedDate?`最後查證：${esc(x.lastVerifiedDate)}｜`:''}資料來源：${esc(x.sources||'HLPB 整理資訊')}</p><a class="text-link" href="../${type}.html">返回${type==='news'?'最新消息':'文章列表'}</a></article></main><footer class="site-footer">
  <div class="footer-main">
    <div class="footer-about">
      <a class="brand" href="../index.html" aria-label="花蓮匹克球資訊站首頁"><img src="../assets/hlpb-logo.png" alt=""><b>花蓮匹克球資訊站</b></a>
      <p>整理花蓮球場、球局、賽事與入門知識，讓想打球的人更容易找到正確資訊。</p>
      <p>原點匹克球持續投入花蓮在地教學、活動推廣與資訊整理，並管理維護本站，希望讓更多人容易找到打球的機會。發現資料有誤，或想提供活動、場地與球局資訊，可透過<a class="footer-inline-link" href="https://line.me/ti/p/~@591lqpnj" target="_blank" rel="noopener noreferrer">官方 LINE 聯絡我們</a>。</p>
    </div>
    <nav class="footer-nav footer-directory" aria-label="網站導覽"><h2>網站導覽</h2><div class="footer-map"><div><h3>主要頁面</h3><a data-about-link="true" href="../about.html">關於 HLPB</a><a href="../index.html">首頁</a><a href="../news.html">最新消息</a><a href="../courts.html">找球場</a><a href="../groups.html">揪打球</a><a href="../events.html">想參賽</a><a href="../articles.html">看文章</a><a href="../gear.html">買球具</a><a href="../beginners.html">新手區</a></div><div><h3>文章主題</h3><a href="../articles.html?category=%E8%AA%8D%E8%AD%98%E5%8C%B9%E5%85%8B%E7%90%83">認識匹克球</a><a href="../articles.html?category=%E6%96%B0%E6%89%8B%E8%A6%8F%E5%89%87">新手規則</a><a href="../articles.html?category=%E5%A0%B4%E5%9C%B0%E7%9F%A5%E8%AD%98">場地知識</a><a href="../articles.html?category=%E7%90%83%E5%85%B7%E5%85%A5%E9%96%80">球具入門</a><a href="../articles.html?category=%E6%89%BE%E7%90%83%E5%8F%8B">找球友</a></div></div></nav>
    <nav class="footer-nav" aria-label="花蓮匹克球相關單位"><h2>花蓮相關單位</h2>
      <a href="https://www.facebook.com/HLPickleball" target="_blank" rel="noopener noreferrer">花蓮縣匹克球協會 Facebook ↗</a>
      <p class="footer-hint">以上為各單位對外頁面，HLPB 並非其官方網站。</p>
    </nav>
    <nav class="footer-nav" aria-label="原點匹克球相關連結"><h2>原點匹克球</h2>
      <a href="https://www.facebook.com/people/%E5%8E%9F%E9%BB%9E%E5%8C%B9%E5%85%8B%E7%90%83/61586647553875/" target="_blank" rel="noopener noreferrer">Facebook ↗</a><a href="https://www.instagram.com/origin.pickleball" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="https://line.me/ti/p/~@591lqpnj" target="_blank" rel="noopener noreferrer">LINE 官方帳號 ↗</a><a href="https://hlopb.com/" target="_blank" rel="noopener noreferrer">原點匹克球官網 ↗</a>
    </nav>
  </div>
  <div class="footer-bottom"><p>本站彙整公開資訊與球友提供內容，並非場館或賽事主辦單位公告。場地開放、費用及報名方式請以管理單位或主辦單位最新資訊為準。</p><small>© 2026 HLPB 花蓮匹克球資訊站</small></div>
</footer><script src="/site.js?v=20261128" defer></script></body></html>`;writeFileSync(`${type}/${x.slug}.html`,html);const old=`https://hlpb.com.tw/${type}.html?slug=${x.slug}`;sitemap=sitemap.replace(`<loc>${old}</loc>`,`<loc>${uri}</loc>`);if(!sitemap.includes(`<loc>${uri}</loc>`))sitemap=sitemap.replace('</urlset>',`  <url><loc>${uri}</loc><lastmod>${date}</lastmod></url>\n</urlset>`);
  // 重新產生新聞頁時保留議長盃活動資料與主辦官網，避免覆蓋搜尋資料修正。
  if(type==='news'&&x.slug==='hualien-chairman-cup-pickleball-2026'){
    const event={"@context":"https://schema.org","@type":"SportsEvent","name":"115 年度花蓮縣議長盃匹克球邀請賽","startDate":"2026-11-07T08:30:00+08:00","eventStatus":"https://schema.org/EventScheduled","eventAttendanceMode":"https://schema.org/OfflineEventAttendanceMode","location":{"@type":"Place","name":"玉里高中體育館","address":{"@type":"PostalAddress","addressLocality":"玉里鎮","addressRegion":"花蓮縣","addressCountry":"TW"}},"organizer":{"@type":"Organization","name":"花蓮縣議會","url":"https://www.hlcc.gov.tw/"},"image":"https://hlpb.com.tw/assets/events/hualien-chairman-cup-2026.webp","url":"https://hlpb.com.tw/news/hualien-chairman-cup-pickleball-2026.html"};
    const file=`${type}/${x.slug}.html`;
    writeFileSync(file,readFileSync(file,'utf8').replace('</head>',`<script type="application/ld+json">${JSON.stringify(event)}</script></head>`));
  }
  // Keep the verified Huilan tournament schema when news detail pages are regenerated.
  if(type==='news'&&x.slug==='huilan-cup-pickleball-2026'){
    const event={'@context':'https://schema.org','@type':'SportsEvent',name:'115 年花蓮縣「洄瀾盃」綜合體育嘉年華競賽－匹克球項目',startDate:'2026-11-08',location:{'@type':'Place',name:'花蓮縣立中正體育館'},url:uri};
    const file=`${type}/${x.slug}.html`;
    writeFileSync(file,readFileSync(file,'utf8').replace('</head>',`<script type="application/ld+json">${JSON.stringify(event)}</script></head>`));
  }

 }
}
// sitemap 真實修改日期由共用建置器最後統整。
writeFileSync('sitemap.xml',sitemap);

// 列表快照由共用建置器產生，不再依賴舊註解標記。
// Keep tracking on regenerated detail pages.
installTracking();

// 最後統一版型、卡片、搜尋與 sitemap，避免重建後載回舊版程式。
execFileSync(process.env.HLPB_PYTHON || 'python3', ['tools/build-site.py'], {stdio:'inherit'});
