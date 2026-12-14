/* HLPB 研習互動：投影閱讀、逐拍示範、計分演示與連結分享。
   不蒐集參與者身分，也不把操作結果傳到伺服器。 */
'use strict';
(()=>{
 const topics=[...document.querySelectorAll('main>.topic')],controls=document.getElementById('project-controls'),previous=document.getElementById('previous'),next=document.getElementById('next'),position=document.getElementById('position');let projecting=false,index=0;
 // 投影切換仍使用原來的段落連結，離開後回到相同章節。
 function show(scroll=true){topics.forEach((t,i)=>t.hidden=projecting&&i!==index);document.body.classList.toggle('projecting',projecting);controls.hidden=!projecting;previous.disabled=index===0;next.disabled=index===topics.length-1;position.textContent=(index+1)+' / '+topics.length;if(projecting&&scroll)window.scrollTo({top:0,behavior:'instant'});document.querySelectorAll('.read-nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+topics[index].id));}
 function move(n){index=Math.max(0,Math.min(topics.length-1,index+n));history.replaceState(null,'','#'+topics[index].id);show();}
 document.getElementById('project').onclick=()=>{const wanted=topics.findIndex(t=>'#'+t.id===location.hash);index=wanted>=0?wanted:0;projecting=true;show();document.getElementById('exit-project').focus({preventScroll:true});};
 previous.onclick=()=>move(-1);next.onclick=()=>move(1);
 document.getElementById('exit-project').onclick=()=>{projecting=false;show(false);topics[index].scrollIntoView({block:'start'});document.getElementById('project').focus({preventScroll:true});};
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const wanted=topics.findIndex(t=>'#'+t.id===a.hash);if(wanted<0)return;index=wanted;if(projecting){e.preventDefault();history.replaceState(null,'',a.hash);show();}else show(false);});
 document.addEventListener('keydown',e=>{if(!projecting||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select'))return;if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();move(1)}if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();move(-1)}if(e.key==='Escape')document.getElementById('exit-project').click();});
 // 即使目前焦點位於操作按鈕，Escape 仍可離開投影。
 document.addEventListener('keydown',e=>{if(projecting&&e.key==='Escape'&&e.target.closest('button,a,summary'))document.getElementById('exit-project').click();});
 window.addEventListener('hashchange',()=>{const wanted=topics.findIndex(t=>'#'+t.id===location.hash);if(wanted>=0){index=wanted;show(false);}});
 document.getElementById('print').onclick=()=>window.print();
 document.getElementById('share-link').onclick=async()=>{const output=document.getElementById('share-status');const url=new URL(location.pathname,location.origin).href;try{await navigator.clipboard.writeText(url);output.textContent='已複製研習頁連結，可貼到教師群組。'}catch{output.textContent='請長按下方網址複製：'+url}};
 // 逐拍示範以實際發球、接發、第三拍的先後順序呈現，並不作測驗。
 let shot=0;const steps=[...document.querySelectorAll('#bounce-steps li')],explanations=['A 隊先發球，把球送到斜對角發球區。','B 隊等球落地，再把球回擊。','A 隊也等回球落地，再回擊。此後才可依位置選擇截擊或落地擊球。'];
 function showShot(){steps.forEach((el,i)=>{el.classList.toggle('current',i===shot);if(i===shot)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});document.getElementById('shot-output').textContent=explanations[shot];document.getElementById('shot-next').textContent=shot===2?'重新看第一拍':'看下一拍';}
 document.getElementById('shot-next').onclick=()=>{shot=(shot+1)%3;showShot()};showShot();
 // 傳統雙打計分示例：開局為第二位發球員；換隊後右側開始新輪次。
 let scores=[0,0],team=0,server=2,side='右',historyItems=[];
 function report(){return scores[team]+'、'+scores[1-team]+'、'+server}
 function renderScore(message){const finished=scores.some(n=>n>=11)&&Math.abs(scores[0]-scores[1])>=2;document.getElementById('score-point').disabled=finished;document.getElementById('score-fault').disabled=finished;document.getElementById('serve-score').textContent=scores[team];document.getElementById('receive-score').textContent=scores[1-team];document.getElementById('server-number').textContent=server;document.getElementById('serving-name').textContent=(team===0?'A':'B')+' 隊分數';document.getElementById('receiving-name').textContent=(team===0?'B':'A')+' 隊分數';document.getElementById('score-status').textContent=(message?message+' ':'')+(finished?'':('下一球由 '+(team===0?'A':'B')+' 隊本輪第 '+server+' 位發球員，從'+side+'側發球，報「'+report()+'」。'));const list=document.getElementById('score-history');list.replaceChildren();historyItems.slice(-6).forEach(s=>{const li=document.createElement('li');li.textContent=s;list.append(li);});}
 document.getElementById('score-point').onclick=()=>{if(scores.some(n=>n>=11)&&Math.abs(scores[0]-scores[1])>=2)return;scores[team]++;side=side==='右'?'左':'右';let message='發球方得分，同一位發球員換邊續發。';if(scores[team]>=11&&scores[team]-scores[1-team]>=2)message=(team===0?'A':'B')+' 隊獲勝，本示例到此結束。請按重新開始。';historyItems.push('發球方得分，報「'+report()+'」。');renderScore(message);};
 document.getElementById('score-fault').onclick=()=>{if(scores.some(n=>n>=11)&&Math.abs(scores[0]-scores[1])>=2)return;let message;if(server===1){server=2;side=side==='右'?'左':'右';message='第一位失誤，換搭檔從原本那側發球。'}else{team=1-team;server=1;side='右';message='換隊，由新發球隊右側開始本輪。'}historyItems.push('發球方失誤，'+message+' 報「'+report()+'」。');renderScore(message);};
 document.getElementById('score-reset').onclick=()=>{scores=[0,0];team=0;server=2;side='右';historyItems=[];renderScore('開局只有一位發球員機會。');};renderScore('開局只有一位發球員機會。');
 show(false);
})();

/* 新增互動採固定內容與原生按鈕，不將外部字串當成 HTML 執行。 */
(()=>{
 const photoData={gear:{src:'/assets/workshop/gear-20261214.jpg',alt:'兩支匹克球拍與三顆有孔塑膠球',author:'E is for Ian',url:'https://commons.wikimedia.org/wiki/File:Pickleball_balls_and_paddles.jpg',tip:'實心球拍搭配有孔塑膠球；先感受拿拍與球的反彈。'},balls:{src:'/assets/workshop/balls-20261214.jpg',alt:'五顆有孔塑膠匹克球的實際近照',author:'E is for Ian',url:'https://commons.wikimedia.org/wiki/File:Pickleball_balls.jpg',tip:'看看球身的孔洞。今天先熟悉球落地後的反彈，不急著打快。'},paddle:{src:'/assets/workshop/paddle-20261214.jpg',alt:'一支實心匹克球拍與藍黃兩顆球的近照',author:'OvertAnalyzer；Ras67 裁切版',url:'https://commons.wikimedia.org/wiki/File:A_pickleball_paddle_with_two_pickleballs.jpg',tip:'看看拍面與握把。先握得舒服，拍面穩住，再嘗試把球輕送出去。'}};
 const image=document.getElementById('gear-gallery-image'),credit=document.getElementById('gear-gallery-credit');
 document.querySelectorAll('[data-gear-photo]').forEach(button=>button.onclick=()=>{const item=photoData[button.dataset.gearPhoto];if(!item)return;image.src=item.src;image.alt=item.alt;image.removeAttribute('width');image.removeAttribute('height');const a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.author+'／Wikimedia Commons';credit.replaceChildren(document.createTextNode('照片：'),a,document.createTextNode(' · CC BY-SA 4.0。'));document.getElementById('gear-gallery-tip').textContent=item.tip;document.querySelectorAll('[data-gear-photo]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));});
 const zones={serve:'發球要送到斜對角的正確發球區，並越過非截擊區及其界線。圖上僅標示其中一個發球區。',nvz:'非截擊區包含區線，從球網往兩側各 2.13 公尺。可以進區打落地球；截擊時不能觸區，也要留意慣性。',baseline:'發球擊球時，腳不能踩到底線或場內，至少一腳在底線後接地，也不能超出中線與邊線的延伸範圍。'};
 document.querySelectorAll('[data-court-zone]').forEach(button=>button.onclick=()=>{const key=button.dataset.courtZone;if(!zones[key])return;document.querySelectorAll('[id^="court-highlight-"]').forEach(el=>el.toggleAttribute('hidden',el.id!=='court-highlight-'+key));document.querySelectorAll('[data-court-zone]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.getElementById('court-zone-tip').textContent=zones[key];});
 const activities=[...document.querySelectorAll('[data-game-kind]')];
 document.querySelectorAll('[data-game-filter]').forEach(button=>button.onclick=()=>{const filter=button.dataset.gameFilter;let count=0;activities.forEach(a=>{a.hidden=filter!=='all'&&!a.dataset.gameKind.split(' ').includes(filter);if(!a.hidden)count++});document.querySelectorAll('[data-game-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.getElementById('game-filter-status').textContent='符合「'+button.textContent+'」的活動共 '+count+' 項。';});
 // 倒數使用時間差，切到其他分頁再回來也不會把背景延遲算成額外活動時間。
 let duration=180000,remaining=duration,deadline=0,running=false,interval=null;
 const display=document.getElementById('timer-display'),toggle=document.getElementById('timer-toggle'),message=document.getElementById('timer-message');
 function paint(){const seconds=Math.max(0,Math.ceil(remaining/1000));display.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');toggle.textContent=running?'暫停':remaining===duration?'開始計時':remaining===0?'再玩一輪':'繼續計時';}
 function stop(){if(interval!==null){clearInterval(interval);interval=null}if(running)remaining=Math.max(0,deadline-Date.now());running=false;}
 function tick(){remaining=Math.max(0,deadline-Date.now());if(remaining===0){stop();message.textContent='時間到，請先停拍，再交換角色或確認安全後撿球。'}paint();}
 function start(){if(remaining===0)remaining=duration;running=true;deadline=Date.now()+remaining;interval=setInterval(tick,250);message.textContent='挑戰進行中，依自己的速度操作，不需要搶快。';paint();}
 toggle.onclick=()=>{if(running){stop();message.textContent='已暫停，準備好再繼續。';paint()}else start()};
 document.getElementById('timer-reset').onclick=()=>{stop();remaining=duration;message.textContent='已重設，準備好再開始。';paint()};
 document.querySelectorAll('[data-timer-minutes]').forEach(button=>button.onclick=()=>{stop();duration=Number(button.dataset.timerMinutes)*60000;remaining=duration;document.querySelectorAll('[data-timer-minutes]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));message.textContent='已選擇 '+button.dataset.timerMinutes+' 分鐘，準備好再開始。';paint()});
 document.querySelectorAll('[data-start-game]').forEach(button=>button.onclick=()=>{stop();remaining=duration;document.getElementById('timer-title').textContent=button.dataset.startGame;start();document.getElementById('activity-timer').scrollIntoView({block:'center',behavior:'smooth'});});
 window.addEventListener('pagehide',()=>{stop()});paint();
})();
