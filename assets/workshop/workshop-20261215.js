/* 共用教材：桌機投影、手機講義，延伸文章於教材內開啟。 */
'use strict';
(()=>{
 const topics=[...document.querySelectorAll('main>.topic')];
 const controls=document.getElementById('project-controls'),previous=document.getElementById('previous'),next=document.getElementById('next'),position=document.getElementById('position');
 const reading=document.getElementById('reading-dialog'),frame=document.getElementById('reading-frame');
 const materialQR=document.getElementById('material-qr-dialog');
 let index=0,projecting=false,readingTrigger=null,qrTrigger=null;
 // 僅縮放整張投影片，維持照片比例與固定橫式畫布。
 function fit(){if(!projecting)return;const scale=Math.min(innerWidth/1600,Math.max(1,innerHeight-72)/900);topics[index].style.transform='translate(-50%,-50%) scale('+scale+')'}
 // 離開影片投影片時卸載播放器，避免換頁後聲音繼續播放；閱讀版可正常觀看。
 function syncVideos(){topics.forEach(topic=>topic.querySelectorAll('[data-workshop-video]').forEach(video=>{if(!video.dataset.videoSrc)video.dataset.videoSrc=video.getAttribute('src');const wanted=topic.hidden?'about:blank':video.dataset.videoSrc;if(video.getAttribute('src')!==wanted)video.setAttribute('src',wanted)}))}
 function show(){topics.forEach((topic,i)=>{topic.hidden=projecting&&i!==index;topic.style.transform=''});document.body.classList.toggle('projecting',projecting);controls.hidden=!projecting;previous.disabled=index===0;next.disabled=index===topics.length-1;position.textContent=(index+1)+' / '+topics.length;syncVideos();fit()}
 function move(to){index=Math.max(0,Math.min(topics.length-1,to));history.replaceState(null,'','#'+topics[index].id);show()}
 const selected=topics.findIndex(t=>'#'+t.id===location.hash);if(selected>=0)index=selected;
 document.getElementById('project').onclick=()=>{projecting=true;show();previous.focus({preventScroll:true})};
 document.getElementById('exit-project').onclick=()=>{projecting=false;show();topics[index].scrollIntoView({block:'start'});document.getElementById('project').focus({preventScroll:true})};
 previous.onclick=()=>move(index-1);next.onclick=()=>move(index+1);
 // 教材 QR 位於簡報外的操作列；掃描完成後可直接從第一頁開始投影。
 document.querySelectorAll('[data-open-material-qr]').forEach(button=>button.onclick=()=>{qrTrigger=button;materialQR.showModal();document.getElementById('close-material-qr').focus()});
 document.getElementById('close-material-qr').onclick=()=>materialQR.close();materialQR.addEventListener('close',()=>qrTrigger?.focus({preventScroll:true}));
 document.getElementById('start-from-qr').onclick=()=>{materialQR.close();projecting=true;move(0);next.focus({preventScroll:true})};
 // 延伸閱讀只載入本站文章，關閉後回到原來的教材與閱讀位置。
 document.querySelectorAll('[data-reading-url]').forEach(button=>button.onclick=()=>{const url=new URL(button.dataset.readingUrl,location.origin);if(url.origin!==location.origin||!(url.pathname.startsWith('/articles/')||url.pathname==='/beginners.html'))return;readingTrigger=button;frame.src=url.href;reading.showModal();document.getElementById('close-reading').focus()});
 document.getElementById('close-reading').onclick=()=>reading.close();reading.addEventListener('close',()=>{frame.src='about:blank';readingTrigger?.focus({preventScroll:true})});
 document.addEventListener('keydown',event=>{if(reading.open||materialQR.open||!projecting||event.altKey||event.ctrlKey||event.metaKey||event.target.closest('input,textarea,select'))return;if(['ArrowRight','PageDown','ArrowLeft','PageUp','Home','End','Escape'].includes(event.key))event.preventDefault();if(event.key==='ArrowRight'||event.key==='PageDown')move(index+1);if(event.key==='ArrowLeft'||event.key==='PageUp')move(index-1);if(event.key==='Home')move(0);if(event.key==='End')move(topics.length-1);if(event.key==='Escape')document.getElementById('exit-project').click()});
 document.addEventListener('click',event=>{const anchor=event.target.closest('a[href^="#"]');if(!anchor)return;const wanted=topics.findIndex(t=>'#'+t.id===anchor.hash);if(wanted<0)return;index=wanted;if(projecting){event.preventDefault();move(wanted)}});
 window.addEventListener('hashchange',()=>{const wanted=topics.findIndex(t=>'#'+t.id===location.hash);if(wanted>=0){index=wanted;show()}});window.addEventListener('resize',fit);
 document.getElementById('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.getElementById('fullscreen').textContent='請用瀏覽器全螢幕'}};
 projecting=matchMedia('(min-width:1024px) and (orientation:landscape)').matches&&new URLSearchParams(location.search).get('view')!=='read';show();
})();