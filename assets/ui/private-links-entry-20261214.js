/* HLPB 私人連結入口：連點三下開啟；連結內容與帳密驗證皆由後端保護。 */
'use strict';
(()=>{
 const entry=document.querySelector('[data-private-links-entry]');if(!entry)return;
 let count=0,last=0;
 function open(){window.location.assign('https://dz.hlopb.com/private-links');}
 entry.addEventListener('click',()=>{const now=Date.now();count=now-last<1200?count+1:1;last=now;if(count>=3){count=0;open();}});
 // 鍵盤使用者不需連點，直接按 Enter 或空白鍵即可前往登入頁。
 entry.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
})();
