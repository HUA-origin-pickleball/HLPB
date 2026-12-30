/* HLPB 共用互動。資料由同一份核准內容建置，不載入遠端試算表或歷史版程式。 */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const main = $('main');
  if (!main) return;
  const catalog = window.HLPB_CATALOG;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Taipei', year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const make = (tag, text, className) => { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; };
  const groups = {'新手':['新手教學','認識匹克球'],'技術':['技術練習','戰術觀念','雙打配合','比賽心態'],'規則':['新手規則'],'球具':['球具入門'],'花蓮在地':['在地推廣','場地知識','找球友']};
  const topics = ['在地推廣','場地知識','戰術觀念','找球友','技術練習','新手教學','新手規則','比賽心態','球具入門','認識匹克球','雙打配合'];
  function toast(message) {
    $('.ux-toast')?.remove();
    const node = make('div', message, 'ux-toast'); node.setAttribute('role','status'); document.body.append(node); setTimeout(() => node.remove(), 3500);
  }
  // 原生 dialog 提供焦點限制及 Escape 關閉，結束後把焦點還給原按鈕。
  function dialog(title, previous = document.activeElement) {
    const d = make('dialog', null, 'ux-dialog');
    const head = make('div', null, 'ux-dialog-head');
    const heading = make('h2', title); heading.id = 'ux-dialog-title'; d.setAttribute('aria-labelledby', heading.id);
    const close = make('button','關閉'); close.type = 'button'; close.onclick = () => d.close(); head.append(heading,close); d.append(head);
    d.addEventListener('click', e => { if (e.target === d && (e.clientX < d.getBoundingClientRect().left || e.clientX > d.getBoundingClientRect().right || e.clientY < d.getBoundingClientRect().top)) d.close(); });
    d.addEventListener('close', () => { d.remove(); previous?.focus(); }); document.body.append(d); d.showModal(); return d;
  }
  const savedKey = 'hlpb-saved-v1';
  let saved = [];
  try { const value = JSON.parse(localStorage.getItem(savedKey) || '[]'); if (Array.isArray(value)) saved = value.filter(x => x && /^\/(articles|news|events|courts)\/[a-z0-9-]+\.html$/.test(x.url)); } catch { /* 無法使用儲存空間時，其他功能仍可使用。 */ }
  function showSaved(previous) {
    const d = dialog('我的收藏', previous); d.append(make('p','收藏保存在這台裝置，不需要登入。清除瀏覽資料後會移除。','ux-search-help'));
    const list = make('ul',null,'ux-search-results'); d.append(list);
    function render() {
      list.replaceChildren();
      if (!saved.length) { list.append(make('li','還沒有收藏。開啟文章、場地或活動詳頁，點「收藏這篇」即可加入。')); return; }
      saved.forEach(row => { const li = make('li'); const a = make('a',row.title); a.href = row.url; const remove = make('button','移除收藏'); remove.type = 'button'; remove.onclick = () => {
        const next = saved.filter(x => x.url !== row.url);
        try { localStorage.setItem(savedKey,JSON.stringify(next)); saved = next; render(); refreshSave(); } catch { toast('瀏覽器無法儲存變更，請改用一般瀏覽模式。'); }
      }; li.append(a,remove); list.append(li); });
    }
    render();
  }
  // 依使用情境排列導覽，子面板關閉後回到原本的入口。
  $$('[data-open-more]').forEach(button => button.onclick = () => {
    const d = dialog('更多');
    d.classList.add('ux-directory-sheet');
    const menu = make('nav', null, 'ux-directory-menu');
    menu.setAttribute('aria-label', '更多功能');
    const sections = [
      ['開始打球', [
        ['新手入門', '/beginners.html', '第一次上場與程度測驗'],
        ['規則速查', '/beginners.html#basic-rules', '發球、計分與非截擊區'],
        ['球具指南', '/gear.html'],
        ['找球友', '/groups.html'],
      ]],
      ['站內資訊', [
        ['最新消息', '/news.html'],
        ['關於 HLPB', '/about.html'],
        ['網站導覽', '/directory.html'],
        ['更新紀錄', '/updates.html'],
      ]],
      ['我的工具', [
        ['我的收藏', () => showSaved(button)],
        ['加入主畫面', () => {
          const help = dialog('加入手機主畫面', button);
          help.append(make('p','iPhone：在 Safari 點「分享」，再選「加入主畫面」。'),
            make('p','Android：在 Chrome 點右上選單，再選「加入主畫面」。'),
            make('p','從 LINE、Facebook 或其他 App 開啟時，請先選擇「在外部瀏覽器開啟」。','ux-search-help'));
        }],
      ]],
    ];
    sections.forEach(([title, items]) => {
      const section = make('section', null, 'ux-directory-section');
      const list = make('ul');
      section.append(make('h3', title), list);
      items.forEach(([label, target, description]) => {
        const row = make('li');
        const link = make(typeof target === 'string' ? 'a' : 'button');
        if (typeof target === 'string') {
          link.href = target;
          if (location.pathname + location.hash === target) link.setAttribute('aria-current', 'page');
        } else {
          link.type = 'button';
          link.addEventListener('click', () => { d.close(); target(); });
        }
        const title = make('span', label);
        if (description) title.append(make('small', description));
        const arrow = make('span', '›', 'ux-directory-chevron');
        arrow.setAttribute('aria-hidden', 'true');
        link.append(title, arrow);
        row.append(link);
        list.append(row);
      });
      menu.append(section);
    });
    d.append(menu);
  });
  // 全文索引只在搜尋開啟時下載，失敗時可直接重試。
  let indexPromise;
  function getIndex() { return indexPromise ||= fetch('/search-index.json', {cache:'no-cache'}).then(r => { if (!r.ok) throw Error('index'); return r.json(); }).catch(error => { indexPromise = null; throw error; }); }
  $$('[data-open-search]').forEach(button => button.onclick = async () => {
    const d = dialog('搜尋 HLPB');
    const label = make('label','輸入場地、規則或技術關鍵字'); label.htmlFor = 'ux-site-search';
    const field = make('input'); field.id = 'ux-site-search'; field.type = 'search'; field.placeholder = '例如：大陳、非截擊區、第三拍'; field.autocomplete = 'off';
    const types = make('select'); types.id = 'ux-search-type'; ['全部','場地','文章','賽事','消息','頁面'].forEach(text => { const o = make('option',text); types.append(o); });
    const status = make('p','正在載入搜尋資料…','ux-dialog-status'); status.setAttribute('role','status');
    const typeLabel = make('label','搜尋類型'); typeLabel.htmlFor = types.id;
    const filters = make('div', null, 'ux-search-filters'); filters.append(typeLabel, types);
    const list = make('ul',null,'ux-search-results'); d.append(label,field,filters,status,list);
    // 手機先顯示搜尋面板，點輸入欄後才開啟鍵盤。
    if (matchMedia('(pointer: fine)').matches) field.focus();
    async function load() {
      try {
        const rows = await getIndex(); if (!d.open) return;
        function update() {
          const terms = field.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean); list.replaceChildren();
          if (!terms.length) { status.textContent = '輸入關鍵字即可搜尋，支援同時輸入多個關鍵字。'; return; }
          // 名稱符合全部關鍵字的球場優先，其他結果依標題符合程度排序。
          const score = x => { const title = x.title.toLocaleLowerCase(); const match = terms.every(t => title.includes(t)); return (match && x.type === '場地' ? 100 : 0) + (title === terms.join(' ') ? 50 : 0) + terms.filter(t => title.includes(t)).length; };
          const found = rows.filter(x => (types.value === '全部' || x.type === types.value) && terms.every(t => `${x.title} ${x.summary} ${x.text}`.toLocaleLowerCase().includes(t)))
            .sort((a,b) => score(b) - score(a));
          status.textContent = found.length ? `找到 ${found.length} 筆資料${found.length > 30 ? '，先顯示前 30 筆，請縮小關鍵字。' : ''}` : '沒有符合的資料，試試較短的關鍵字或其他內容類型。';
          found.slice(0,30).forEach(x => { const li = make('li'); const tag = make('span',x.type,'tag'); const a = make('a',x.title); a.href = x.url; li.append(tag); if (x.endDate && x.endDate < today()) li.append(make('span','已結束','tag status-已結束')); li.append(a,make('p',x.summary)); list.append(li); });
        }
        field.oninput = update; types.onchange = update; update();
      } catch {
        status.textContent = '搜尋資料暫時無法載入。'; const retry = make('button','重新載入','button outline'); retry.type = 'button'; retry.onclick = () => { retry.remove(); status.textContent = '正在重試…'; load(); }; list.replaceChildren(retry);
      }
    }
    await load();
  });
  // 詳頁共用收藏、分享、收合目錄；文章內文不由 JavaScript 重新覆寫。
  let saveButton;
  function refreshSave() { if (saveButton) { const active = saved.some(x => x.url === location.pathname); const label = location.pathname.startsWith('/courts/') ? '場地' : location.pathname.startsWith('/events/') ? '活動' : '這篇'; saveButton.textContent = active ? '已收藏 ★' : `收藏${label} ☆`; saveButton.setAttribute('aria-pressed',String(active)); } }
  const detail = $('main .article-detail, main .ux-venue-detail');
  // 詳頁的返回連結也保留上一份清單條件，手機不必重新篩選。
  if(detail) {
    const kind=location.pathname.split('/')[1];
    if(['articles','news','courts'].includes(kind)) {
      try {
        const previous=sessionStorage.getItem('hlpb-last-listing-'+kind);
        const allowed=new RegExp('^/'+kind+'(?:-(?:page|topic)-[0-9]+(?:-page-[0-9]+)?)?\\.html(?:\\?[^#]*)?$');
        if(previous&&allowed.test(previous))$$('a.detail-back',main).forEach(a=>a.href=previous);
      } catch { /* 儲存空間受限時仍可返回預設清單。 */ }
    }
  }
  if (detail) {
    const toolbar = make('div',null,'ux-article-tools'); saveButton = make('button'); saveButton.type = 'button'; refreshSave();
    saveButton.onclick = () => { const row = {url:location.pathname,title:$('main h1')?.textContent.trim() || document.title}; const next = saved.some(x => x.url === row.url) ? saved.filter(x => x.url !== row.url) : [...saved,row];
      try { localStorage.setItem(savedKey,JSON.stringify(next)); saved = next; refreshSave(); toast(saved.some(x => x.url === row.url) ? '已加入收藏' : '已移除收藏'); } catch { toast('無法儲存收藏，請改用一般瀏覽模式。'); }
    };
    const share = make('button','分享連結 ↗'); share.type = 'button'; share.onclick = async () => {
      const url = $('link[rel=canonical]')?.href || location.href; const title = $('main h1')?.textContent.trim() || document.title;
      try { if (navigator.share) { await navigator.share({title,url}); return; } await navigator.clipboard.writeText(`${title}\n${url}`); toast('已複製標題與連結'); }
      catch(error) { if (error.name !== 'AbortError') { const d = dialog('複製分享連結'); const input = make('textarea'); input.value = `${title}\n${url}`; input.readOnly = true; input.setAttribute('aria-label','分享文字'); input.style.width = '100%'; d.append(input); input.select(); } }
    }; toolbar.append(saveButton,share); detail.prepend(toolbar);
    const headings = $$('h2,h3', $('.prose',detail) || detail).filter(x => !x.closest('.ux-related'));
    if (headings.length > 2) {
      const toc = make('details',null,'ux-toc'); const summary = make('summary',detail.classList.contains('ux-venue-detail') ? '場地資訊' : location.pathname.startsWith('/events/') ? '活動資訊' : '這篇會讀到什麼？'); const list = make('ol');
      headings.forEach((h,i) => { h.id ||= 'section-'+(i+1); const li = make('li'); const a = make('a',h.textContent.trim()); a.href = '#'+h.id; li.append(a); list.append(li); }); toc.append(summary,list);
      const prose = $('.prose',detail); if (prose) prose.before(toc); else toolbar.after(toc);
    }
  }
  // 表格保持語意，手機可橫捲，鍵盤使用者也能聚焦操作。
  $$('main table').forEach(table => { if (table.parentElement.classList.contains('ux-table-scroll')) return; const wrap = make('div',null,'ux-table-scroll'); wrap.tabIndex = 0; wrap.setAttribute('role','region'); wrap.setAttribute('aria-label',table.caption?.textContent || '資料表格，可左右捲動'); table.before(wrap); wrap.append(table); });
  function revealHash() { let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; } const target = document.getElementById(id); if (!target) return; let node = target; while(node) { if (node.tagName === 'DETAILS') node.open = true; node = node.parentElement; } const collapsedChild = $('details.ux-learning-disclosure',target); if (collapsedChild) collapsedChild.open = true; }
  revealHash(); addEventListener('hashchange',revealHash);
  // 點擊影片才載入播放器，避免首頁與新手頁先載入第三方影片。
  document.addEventListener('click', e => { const button = e.target.closest('button[data-video]'); if (!button || !/^[A-Za-z0-9_-]{11}$/.test(button.dataset.video)) return; const frame = make('iframe'); frame.src = 'https://www.youtube-nocookie.com/embed/'+button.dataset.video; frame.title = button.dataset.title || '匹克球教學影片'; frame.allow = 'encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin'; button.parentElement.replaceChildren(frame); });

  // 相容舊版分享 query 網址，只允許核准清單中存在的內容。
  const legacySlug = new URLSearchParams(location.search).get('slug');
  if (legacySlug && catalog) {
    const kind = main.dataset.listKind;
    const entry = catalog[kind]?.find(x => x.slug === legacySlug);
    if (entry) { location.replace('/'+(entry.detailUrl || kind+'/'+entry.slug+'.html')); return; }
  }
  // 分類與關鍵字寫入網址，從詳頁返回後還原原清單與捲動位置。
  function articleCard(x,kind) {
    const cover = x.coverImageUrl || x.imageUrl;
    return `<article class="guide-card article-card ux-story"><a class="ux-story-link" href="/${escape(x.detailUrl || kind+'/'+x.slug+'.html')}">${cover ? `<img src="/${escape(cover)}" alt="${escape(x.coverImageAlt || x.title)}" width="1600" height="900" loading="lazy" decoding="async">` : ''}<div><div class="ux-meta"><span class="tag">${escape(x.category || '消息')}</span><time datetime="${escape(x.updatedDate || x.date)}">${escape(x.updatedDate || x.date)}</time></div><h2>${escape(x.title)}</h2><p>${escape(x.summary)}</p><span class="text-link">閱讀全文 ↗</span></div></a></article>`;
  }
  if (!catalog && main.dataset.listKind) {
    const input=$('#article-search,#news-search');if(input){input.disabled=true;input.placeholder='搜尋資料暫時未載入，請重新整理';}
    toast('清單資料未載入，先顯示靜態文章。重新整理後可再使用篩選。');
  }
  if (catalog && main.dataset.listKind) {
    const kind = main.dataset.listKind, isArticle = kind === 'articles';
    const list = $(isArticle ? '#article-list' : '#news-page-list'); const input = $(isArticle ? '#article-search' : '#news-search'); const pager = $(isArticle ? '#article-pagination' : '#news-pagination');
    const params = new URLSearchParams(location.search);
    let group = params.get('group') || '', category = main.dataset.category || params.get('category') || '', filter = params.get('filter') || '', page = Number(main.dataset.page || 1);
    if (input) input.value = params.get('q') || '';
    const status = make('p',null,'ux-result-count'); status.setAttribute('role','status'); list.before(status);
    function pathFor(n) { return `/${kind}${isArticle && category ? '-topic-'+(topics.indexOf(category)+1) : ''}${n > 1 ? '-page-'+n : ''}.html`; }
    function render(sync) {
      const q = input?.value.trim().toLocaleLowerCase() || '';
      const rows = catalog[kind].filter(x => (!category || x.category === category) && (!group || !groups[group] || groups[group].includes(x.category)) && (!filter || filter === '全部' || x.category === filter) && (!q || `${x.title} ${x.summary} ${x.category}`.toLocaleLowerCase().includes(q)));
      const total = Math.max(1,Math.ceil(rows.length/10)); page = Math.min(Math.max(1,page),total);
      list.innerHTML = rows.slice((page-1)*10,page*10).map(x => articleCard(x,kind)).join('') || '<p class="empty">沒有符合的內容，請縮短關鍵字或切換分類。<br><a href="/'+kind+'.html">清除條件，查看全部</a></p>';
      status.textContent = `${category || group || (filter && filter !== '全部' ? filter : '全部')}${q ? ' · '+q : ''}，共 ${rows.length} 篇${total>1 ? ` · 第 ${page}／${total} 頁` : ''}`;
      function href(n) { const u = new URL(pathFor(n),location.origin); if (q) u.searchParams.set('q',input.value.trim()); if (group) u.searchParams.set('group',group); if (filter && filter !== '全部') u.searchParams.set('filter',filter); return u.pathname+u.search; }
      if (pager) { pager.hidden = total <= 1; pager.innerHTML = total <= 1 ? '' : Array.from({length:total},(_,i) => `<a href="${escape(href(i+1))}" data-page="${i+1}"${i+1 === page ? ' aria-current="page"' : ''}>${i+1}</a>`).join(''); }
      $$('[data-article-group]').forEach(a => { const active = !category && a.dataset.articleGroup === group; a.classList.toggle('active',active); if (active) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current'); });
      $$('[data-news-filter]').forEach(b => { const active = b.dataset.newsFilter === (filter || '全部'); b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active)); });
      // 分頁切換同步 canonical 與分享網址，保留可直接開啟的靜態分頁。
      if (sync) {
        history.replaceState(null,'',href(page));
        const canonical = $('link[rel=canonical]');
        const destination = new URL(pathFor(page),location.origin).href;
        if(canonical)canonical.href=destination;
        const title=(isArticle ? (category || group || '花蓮匹克球')+'文章' : '花蓮匹克球最新消息')+(page>1 ? '｜第 '+page+' 頁' : '')+'｜HLPB';
        document.title=title;
        const ogTitle=$('meta[property="og:title"]'),ogUrl=$('meta[property="og:url"]');
        if(ogTitle)ogTitle.content=title;if(ogUrl)ogUrl.content=destination;
      }
      try { sessionStorage.setItem('hlpb-last-listing-'+kind,location.pathname+location.search); } catch { /* 清單在無儲存空間時仍可使用。 */ }
    }
    input?.addEventListener('input',() => { page=1;render(true); });
    $$('[data-article-group]').forEach(a => a.onclick = e => { e.preventDefault(); group=a.dataset.articleGroup;category='';page=1;render(true); });
    $$('[data-news-filter]').forEach(b => b.onclick = () => { filter=b.dataset.newsFilter;page=1;render(true); });
    pager?.addEventListener('click',e => { const a=e.target.closest('[data-page]');if(!a)return;e.preventDefault();page=Number(a.dataset.page);render(true);list.scrollIntoView({block:'start'}); });
    render(false);
  }
  if ($('#court-list')) {
    const list = $('#court-list'), search = $('#court-search'), controls = $$('.ux-court-controls input,.ux-court-controls select');
    const query = new URLSearchParams(location.search);
    if(search)search.value=query.get('q') || '';
    ['area','kind','access','light','net'].forEach(key => { const control=$('#court-'+key);if(!control)return;if(control.type==='checkbox')control.checked=query.get(key)==='1';else control.value=query.get(key)||''; });
    function filterCourts(sync = true) {
      const q=search?.value.trim().toLocaleLowerCase() || '', area=$('#court-area')?.value || '', kind=$('#court-kind')?.value || '', access=$('#court-access')?.value || '', lighting=$('#court-light')?.checked, net=$('#court-net')?.checked;
      let count=0;
      $$('.ux-court',list).forEach(card => { const d=card.dataset;const matches=(!q||card.textContent.toLocaleLowerCase().includes(q))&&(!area||d.area.includes(area))&&(!kind||(kind==='indoor'?d.kind.startsWith('室內'):kind==='school'?/校園|學校/.test(d.kind):/戶外|室外/.test(d.kind)))&&(!access||(access==='school'?/校方|學校/.test(d.access):/預約/.test(d.access)))&&(!lighting||(/有.*照明|投幣.*照明/.test(d.lighting)&&!/^無/.test(d.lighting)))&&(!net||d.net.includes('固定'));card.hidden=!matches;if(matches)count++; });
      $('#court-count').textContent=`符合 ${count} 處場地`;const empty=$('#court-empty');if(empty)empty.hidden=count>0;
      if(sync){const u=new URL(location.href);u.search='';Object.entries({q,area,kind,access,light:lighting?'1':'',net:net?'1':''}).forEach(([k,v])=>{if(v)u.searchParams.set(k,v)});history.replaceState(null,'',u.pathname+u.search);}
      try { sessionStorage.setItem('hlpb-last-listing-courts',location.pathname+location.search); } catch { /* 清單條件仍保留在網址。 */ }
    }
    search?.addEventListener('input',()=>filterCourts());controls.forEach(x=>x.addEventListener('change',()=>filterCourts()));
    $('#court-clear')?.addEventListener('click',()=>{if(search)search.value='';controls.forEach(x=>x.type==='checkbox'?x.checked=false:x.value='');filterCourts();});filterCourts(false);
  }
  // 台灣時間的活動結束後立即歸檔，沒有結束時間時在隔天歸檔。
  const eventCards = '.ux-future-events .ux-event, .ux-upcoming-home .ux-event';
  let eventTimer;
  function refreshEvents() {
    clearTimeout(eventTimer);
    const now = Date.now(), date = today();
    let nextDeadline = Infinity;
    for (const card of $$(eventCards)) {
      const endDate = card.dataset.endDate;
      const deadline = card.dataset.endAt
        ? Date.parse(card.dataset.endAt)
        : Date.parse(endDate + 'T00:00:00+08:00') + 86400000;
      const registrationDeadline = Date.parse(card.dataset.registrationEnd || '');
      if (Number.isFinite(registrationDeadline) && now >= registrationDeadline) {
        let registrationTag = $('.ux-registration-status',card);
        if (!registrationTag) { registrationTag = make('span','報名已截止','tag status-已截止 ux-registration-status'); $('.ux-event-meta',card)?.append(registrationTag); }
        const link = $('.ux-actions a[href*="beclass.com/"]',card);
        if (link) link.textContent = '查看報名資訊';
      } else if (Number.isFinite(registrationDeadline)) nextDeadline = Math.min(nextDeadline,registrationDeadline);
      if (!(Number.isFinite(deadline) ? now >= deadline : endDate < date)) {
        if (Number.isFinite(deadline)) nextDeadline = Math.min(nextDeadline, deadline);
        continue;
      }
      const archive = $('.past-events>div');
      if (!archive || card.closest('.ux-upcoming-home')) {
        card.remove();
        continue;
      }
      const tag = $('.tag', card);
      tag.classList.remove('status-即將舉行', 'status-已截止');
      tag.classList.add('status-已結束');
      tag.textContent = '已結束';
      const registration = $('.ux-actions a[href*="beclass.com/"]', card);
      if (registration) registration.textContent = '查看原始公告 ↗';
      const newer = $$('.ux-event', archive).find(item =>
        $('time', item).dateTime <= $('time', card).dateTime);
      archive.insertBefore(card, newer || null);
    }
    const future=$('.ux-future-events');if(future&&!$('.ux-event',future)&&!$('.empty',future))future.append(make('p','目前沒有已確認的近期活動。','empty'));
    const past=$('.past-events');if(past)$('summary',past).textContent=`已結束活動 · ${$$('.ux-event',past).length} 場`;
    const home = $('.ux-upcoming-home');
    if (home && !$('.ux-event', home)) home.remove();
    if (Number.isFinite(nextDeadline)) {
      eventTimer = setTimeout(refreshEvents, Math.max(1, Math.min(nextDeadline - Date.now(), 2147483647)));
    }
  }
  refreshEvents();document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshEvents();});
  // 只恢復從本站詳細頁返回的捲動位置，避免新開列表落在舊位置。
  const scrollKey='hlpb-scroll:'+location.pathname+location.search;
  document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.origin===location.origin){try{sessionStorage.setItem('hlpb-scroll:'+location.pathname+location.search,String(scrollY));}catch{}}});
  if(performance.getEntriesByType('navigation')[0]?.type==='back_forward'){try{const y=Number(sessionStorage.getItem(scrollKey)||0);if(y)requestAnimationFrame(()=>scrollTo(0,y));}catch{}}
})();

