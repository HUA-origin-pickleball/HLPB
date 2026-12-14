/* 電腦投影與手機閱讀共用網址；投影摘要獨立排版，不刪減原教材。
 * 固定 1600 × 900 畫布依視窗縮放，維持 16:9，保留黑邊避免裁切。
 * 所有文字均為本教材固定內容，以 textContent 建立，避免插入動態 HTML。
 */
'use strict';
(()=>{
 const topics=[...document.querySelectorAll('main>.topic')];
 const data=[
  ['一起認識匹克球','簡君翰（翰堡）教練',['今天有沒有人第一次拿匹克球拍？','接觸、略懂、能擊到球就很好','介紹 10 分鐘，接著實作 40 分鐘'],'action-20261214.jpg'],
  ['我是翰堡','南臺科技大學高齡福祉服務系・國小教育學程修畢',['原點匹克球負責人／總教練','教師研習、學校社團、社大與成人長者課程','匹克球教練／裁判、桌球裁判、布袋球教練；完整資格見手機教材'],'action-20261214.jpg'],
  ['認識原點匹克球','專業・樂趣・在地・全齡',['教學：依對象安排入門、初階與進階課程','器材：球拍、球、球網與配件服務','推廣：走進學校、社區與單位'],'gear-20261214.jpg'],
  ['我們走過的地方','從固定課程，走進學校與社區',['北昌、東華附小、中原、太昌','光復、救國團，以及社區與單位體驗','目標：讓不同年齡與運動經驗的人，都有機會參與'],'doubles-20261214.jpg'],
  ['臺灣與花蓮的匹克球','從體驗活動，到持續參與',['臺灣已有場地、體驗活動與賽事資訊','花蓮也有在地球場、課程與推廣活動','手機教材可查球場；出發前確認開放與使用方式'],'taiwan-20261214.jpg'],
  ['球拍、球、低網','先看看今天會用到的器材',['實心球拍，搭配有孔塑膠球','場地 6.10 × 13.41 公尺，與雙打羽球場同尺寸','網高中央約 86 公分，兩側約 91 公分'],'gear-20261214.jpg'],
  ['握穩、看球、輕輕送','先擊得到，再慢慢增加來回',['球拍握得舒服，拍面先穩住','看著球，等球到身前再輕擊','兩人先縮短距離，用慢球建立球感'],'paddle-20261214.jpg'],
  ['發球：送到斜對角','今天先用落地發球體驗',['自然放球，讓球落地反彈後擊出','擊球時站在底線後，留意腳位','越過非截擊區及其界線，落進斜對角發球區'],null],
  ['兩次落地','接發先等，發球方再等',['① A 發球到斜對角','② B 等球落地，再回擊','③ A 也等回球落地，再回擊'],null],
  ['非截擊區','落地球與截擊，要分清楚',['球網兩側各 2.13 公尺，區線也算在內','可以進區打落地球','截擊時不能觸區，擊球後的慣性也要留意'],null],
  ['雙打怎麼報分？','發球方分數・接發方分數・發球員序號',['開局報「0、0、2」','傳統計分：只有發球方能得分','先看一次示範，等一下到場上再操作'],null],
  ['接下來實作 40 分鐘','10 人・一面場地・依進度調整',['0～9 分：個人球感、雙人拋接、握拍對空','9～26 分：雙人擊球、發球與接發','26～40 分：規則示範、引導對打'],'doubles-20261214.jpg'],
  ['帶學生玩，任務先小一點','先讓學生做到，再逐步調整',['球拍少：兩人一組，一人拋球、一人擊球','不用網：用紙箱或明確目標練方向','先近再遠、先大目標再小目標，不急著搶分'],'balls-20261214.jpg'],
  ['三個可以帶走的小活動','每項約 3～5 分鐘，挑一項就能開始',['你拋我打：落地輕擊，五球交換角色','紙箱九宮格：先手拋，熟悉後改用拍','合作過網：一起完成三次回球，失誤重新開始'],null],
  ['掃 QR Code，把教材帶走','手機直式閱讀，可以自己查、自己操作',['完整規則說明、圖片與來源','學生小活動、活動計時與計分示範','今天先體驗，下次需要時再回來看'],'workshop-link-20261214.png'],
  ['資料與照片出處','完整連結保留在手機教材',['規則：USA Pickleball 2026 官方規則','臺灣與花蓮資訊：中華民國匹克球協會、HLPB','照片：Wikimedia Commons CC BY-SA 4.0、HLPB；情境照片非本次研習紀錄'],null]
 ];
 const deck=document.createElement('div');deck.className='landscape-shell';deck.hidden=true;deck.setAttribute('aria-label','16 比 9 橫式簡報');
 const stage=document.createElement('article');stage.className='landscape-stage';deck.append(stage);document.body.append(deck);
 let current=-1;
 function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;}
 // 僅從原頁固定圖片及其署名複製來源，不把外部文字解析成 HTML。
 function creditFor(filename){const image=[...document.querySelectorAll('main img')].find(img=>img.getAttribute('src')==='/assets/workshop/'+filename);return image?.closest('figure')?.querySelector('figcaption');}
 function render(i){
  if(i===current)return;current=i;const [title,subtitle,bullets,photo]=data[i];stage.replaceChildren();
  stage.append(node('div','landscape-brand','HLPB  花蓮匹克球資訊站  ／  教職員體驗教材'),node('h1','landscape-title',title),node('p','landscape-subtitle',subtitle));
  const body=node('div','landscape-content'+(photo?' has-photo':'')),list=node('ul','landscape-points');bullets.forEach(text=>list.append(node('li','',text)));body.append(list);
  if(photo){const figure=node('figure','landscape-photo'),image=node('img');image.src='/assets/workshop/'+photo;image.alt=photo.includes('link-')?'研習教材 QR Code':title+'情境照片';figure.append(image);const credit=creditFor(photo);if(credit)figure.append(credit.cloneNode(true));else if(!photo.includes('link-'))figure.append(node('figcaption','','照片來源與授權詳見本教材「資料與照片出處」；情境照片非本次研習紀錄。'));body.append(figure);}
  stage.append(body);
  // 開場就提供掃碼入口，老師不用等到最後一頁才拿到手機教材。
  if(i===0){const qr=node('figure','landscape-opening-qr'),image=node('img');image.src='/assets/workshop/workshop-link-20261214.png';image.alt='掃描開啟手機版研習教材';qr.append(image,node('figcaption','','掃描看手機教材'));stage.append(qr);}
  // 投影按鈕代理原頁互動，沿用相同計分與逐拍狀態，不另建一套規則。
  if(i===8){const output=node('p','landscape-live');output.dataset.mirror='shot-output';stage.append(output);const b=node('button','primary','看下一拍');b.onclick=()=>document.getElementById('shot-next').click();stage.append(b);}
  if(i===10){const numbers=node('div','landscape-score');['serve-score','receive-score','server-number'].forEach(id=>{const n=node('strong');n.dataset.mirror=id;numbers.append(n);});stage.append(numbers);const actions=node('div','landscape-actions');[['發球方得分','score-point'],['發球方失誤','score-fault'],['重新開始','score-reset']].forEach(([label,id])=>{const b=node('button','primary',label);b.onclick=()=>document.getElementById(id).click();actions.append(b);});stage.append(actions);const output=node('p','landscape-live');output.dataset.mirror='score-status';stage.append(output);}
  if(i===13){const output=node('strong','landscape-timer');output.dataset.mirror='timer-display';stage.append(output);const actions=node('div','landscape-actions');[['3 分鐘','[data-timer-minutes="3"]'],['5 分鐘','[data-timer-minutes="5"]'],['開始／暫停','#timer-toggle'],['重設','#timer-reset']].forEach(([label,selector])=>{const b=node('button','primary',label);b.onclick=()=>document.querySelector(selector).click();actions.append(b);});stage.append(actions);}
  stage.append(node('div','landscape-footer',(i+1)+' / '+data.length+'　　← → 換頁　｜　Esc 返回完整教材'));
  mirror();fit();
 }
 function mirror(){stage.querySelectorAll('[data-mirror]').forEach(el=>{const source=document.getElementById(el.dataset.mirror);if(source)el.textContent=source.textContent;});}
 function fit(){const scale=Math.min(innerWidth/1600,Math.max(1,innerHeight-74)/900);stage.style.transform='translate(-50%,-50%) scale('+scale+')';}
 function sync(){const active=document.body.classList.contains('projecting');deck.hidden=!active;if(active){const i=topics.findIndex(t=>!t.hidden);render(Math.max(0,i));fit();}else current=-1;}
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{sync();mirror();}).observe(document.getElementById('main'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 window.addEventListener('resize',fit);
 const fullscreen=node('button','','全螢幕');fullscreen.id='project-fullscreen';fullscreen.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{fullscreen.textContent='請用瀏覽器全螢幕';}};document.getElementById('project-controls').append(fullscreen);
 // 電腦橫式預設進入簡報；手機預設完整直式閱讀。切換只影響目前裝置。
 if(matchMedia('(min-width: 1024px) and (orientation: landscape)').matches&&new URLSearchParams(location.search).get('view')!=='read')document.getElementById('project').click();
 sync();
})();
