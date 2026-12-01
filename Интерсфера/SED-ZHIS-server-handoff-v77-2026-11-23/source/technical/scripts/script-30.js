(()=>{'use strict';
 let currentProfile='engineer',currentSection='pults',heightTimer,suppressNav=false,profileReady=false;
 function placeDialogs(){for(const d of document.querySelectorAll('dialog[open]')){const frameTop=window.frameElement?.getBoundingClientRect().top||0;d.style.position='fixed';d.style.top=Math.max(16,24-frameTop)+'px';d.style.left='50%';d.style.margin='0';d.style.transform='translateX(-50%)';d.style.maxHeight=Math.max(300,parent.innerHeight-Math.max(0,frameTop)-48)+'px'}}
 function sendHeight(){clearTimeout(heightTimer);heightTimer=setTimeout(()=>{placeDialogs();parent.postMessage({type:'zhis-u-height',height:Math.ceil(document.body.getBoundingClientRect().height)+2},'*')},80)}
 function lockRole(){if(!profileReady)return;const wanted=currentProfile==='director'?'director':currentProfile==='techclerk'?'hristenko':'engineer';for(const id of ['demoRole','delegationActor','handoverRole','settlementRole','orderRoleChoice','visitRole','inventoryRole','v40PaidRole']){const s=document.getElementById(id);if(!s)continue;if(s.value!==wanted&&Array.from(s.options).some(o=>o.value===wanted)){s.value=wanted;s.dispatchEvent(new Event('change',{bubbles:true}))}if(currentProfile!=='director'||['inventoryRole','v40PaidRole'].includes(id)){s.disabled=true;(s.closest('label')||s.parentElement).classList.add('u-role-lock')}}}
 for(const b of document.querySelectorAll('nav button[data-tab]'))b.addEventListener('click',()=>{const from=currentSection;currentSection=b.dataset.tab;if(!suppressNav)parent.postMessage({type:'zhis-u-view',section:currentSection,from},'*');sendHeight()});
 window.addEventListener('message',e=>{
  if(e.source!==parent)return;
  if(e.data?.type==='zhis-u-restore-pult'){
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   document.querySelector('nav button[data-tab="pults"]')?.click();
   window.showRolePult?.(currentProfile==='director'?'director':currentProfile==='techclerk'?'clerk':'engineer');sendHeight();return;
  }
  if(e.data?.type!=='zhis-u-navigate')return;
  currentProfile=e.data.profile;profileReady=true;
  const section=({home:'pults',orders:'documents',ads:'ads',stock:'stock',paid:'paid',staff:'staff',imports:'imports'})[e.data.view]||'pults';
  suppressNav=true;document.querySelector('nav button[data-tab="'+section+'"]')?.click();currentSection=section;
  if(section==='pults')window.showRolePult?.(currentProfile==='director'?'director':currentProfile==='techclerk'?'clerk':'engineer');
  lockRole();suppressNav=false;sendHeight();
 });
 new ResizeObserver(sendHeight).observe(document.body);
 new MutationObserver(records=>{if(records.some(r=>r.type==='childList'))lockRole();if(records.some(r=>r.type==='attributes'))placeDialogs()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
 document.addEventListener('click',()=>sendHeight());sendHeight();
})();
