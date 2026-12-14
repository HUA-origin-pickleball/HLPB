/* 投影與手機共用教材資料；不收集身分、不操作登入狀態、不使用外部程式庫。 */
'use strict';
(()=>{
 const topics=[...document.querySelectorAll('main>.topic')],controls=document.getElementById('project-controls'),previous=document.getElementById('previous'),next=document.getElementById('next'),position=document.getElementById('position'),dialog=document.getElementById('qr-dialog');
 let index=0,projecting=false,qrTrigger=null;
 function fit(){if(!projecting)return;const scale=Math.min(innerWidth/1600,Math.max(1,innerHeight-72)/900);topics[index].style.transform='translate(-50%,-50%) scale('+scale+')';}
 function show(){topics.forEach((topic,i)=>{topic.hidden=projecting&&i!==index;topic.style.transform='';});document.body.classList.toggle('projecting',projecting);controls.hidden=!projecting;previous.disabled=index===0;next.disabled=index===topics.length-1;position.textContent=(index+1)+' / '+topics.length;fit();}
 function move(to){index=Math.max(0,Math.min(topics.length-1,to));history.replaceState(null,'','#'+topics[index].id);show();}
 const selected=topics.findIndex(t=>'#'+t.id===location.hash);if(selected>=0)index=selected;
 document.getElementById('project').onclick=()=>{projecting=true;show();previous.focus({preventScroll:true});};
 document.getElementById('exit-project').onclick=()=>{projecting=false;show();topics[index].scrollIntoView({block:'start'});document.getElementById('project').focus({preventScroll:true});};
 previous.onclick=()=>move(index-1);next.onclick=()=>move(index+1);
 // QR Code 用原生對話框放大，保留白邊，關閉後恢復操作焦點。
 document.querySelectorAll('[data-open-qr]').forEach(button=>button.onclick=()=>{qrTrigger=button;dialog.showModal();document.getElementById('close-qr').focus();});
 document.getElementById('close-qr').onclick=()=>dialog.close();dialog.addEventListener('close',()=>qrTrigger?.focus({preventScroll:true}));
 document.addEventListener('keydown',event=>{if(dialog.open)return;if(!projecting||event.altKey||event.ctrlKey||event.metaKey||event.target.closest('input,textarea,select'))return;if(['ArrowRight','PageDown','ArrowLeft','PageUp','Home','End','Escape'].includes(event.key))event.preventDefault();if(event.key==='ArrowRight'||event.key==='PageDown')move(index+1);if(event.key==='ArrowLeft'||event.key==='PageUp')move(index-1);if(event.key==='Home')move(0);if(event.key==='End')move(topics.length-1);if(event.key==='Escape')document.getElementById('exit-project').click();});
 document.addEventListener('click',event=>{const anchor=event.target.closest('a[href^="#"]');if(!anchor)return;const wanted=topics.findIndex(t=>'#'+t.id===anchor.hash);if(wanted<0)return;index=wanted;if(projecting){event.preventDefault();move(wanted);}});
 window.addEventListener('hashchange',()=>{const wanted=topics.findIndex(t=>'#'+t.id===location.hash);if(wanted>=0){index=wanted;show();}});window.addEventListener('resize',fit);
 document.getElementById('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{document.getElementById('fullscreen').textContent='請用瀏覽器全螢幕';}};
 document.getElementById('share-link').onclick=async()=>{try{await navigator.clipboard.writeText(new URL(location.pathname,location.origin).href);document.getElementById('share-status').textContent='已複製教材連結。';}catch{document.getElementById('share-status').textContent='請複製網址列中的教材網址。';}};
 // 桌機橫式預設投影，手機預設直式閱讀；各裝置的閱讀進度完全獨立。
 projecting=matchMedia('(min-width:1024px) and (orientation:landscape)').matches&&new URLSearchParams(location.search).get('view')!=='read';show();
})();
