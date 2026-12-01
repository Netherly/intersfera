(()=>{'use strict';let stamp='',lastRaw='',busy=false;
 const tell=()=>{if(busy)return;lastRaw=localStorage.getItem(DEMO_KEY)||'';parent.postMessage({type:'zhis-v75-catalog'},'*');};
 window.addEventListener('message',async e=>{if(e.source!==parent||e.data?.type!=='zhis-v75-directory')return;const d=e.data,fingerprint=JSON.stringify([d.houses,d.links,d.day,d.openTask?.token]);if(fingerprint===stamp)return;stamp=fingerprint;busy=true;try{
  const map={};for(const old of DEMO.houseCatalog||[]){const h=d.houses.find(h=>h.id===old.id||d.links?.[old.id]===h.id);if(h)map[old.id]=h.id;}
  const walk=x=>{if(!x||typeof x!=='object')return;for(const [k,v]of Object.entries(x)){if(['house_id','houseId','house'].includes(k)&&typeof v==='string'&&map[v])x[k]=map[v];else if(k==='houseIds'&&Array.isArray(v))x[k]=v.map(id=>map[id]||id);else if(typeof v==='object')walk(v);}};walk(DEMO);
  DEMO.houseCatalog=d.houses.filter(h=>h.active!==false).map(h=>({id:h.id,address:h.address,aliases:h.aliases||[]}));DEMO.today=d.day;DEMO.accessDate=d.day;S.today=d.day;persistDemo();lastRaw=localStorage.getItem(DEMO_KEY)||'';await refresh();if(typeof loadDocuments==='function')await loadDocuments();if(typeof renderPaid==='function')renderPaid();
  if(d.openTask){const x=d.openTask;if(x.kind==='technical')showOrderCard(Number(x.id));else if(x.kind==='ads'){document.getElementById('status').value='all';document.getElementById('q').value=String(x.id);document.getElementById('executor').value='';document.getElementById('focus').value='';render();const b=Array.from(document.querySelectorAll('#adsRows [data-open]')).find(b=>String(b.dataset.open)===String(x.id));if(b)b.click();else toast('Заявка не найдена');}parent.postMessage({type:'zhis-v75-opened',token:x.token},'*');}
 }catch(x){stamp='';toast('Не удалось обновить общий справочник: '+x.message);}finally{busy=false;}});
 setInterval(()=>{const raw=localStorage.getItem(DEMO_KEY)||'';if(raw!==lastRaw)tell();},1200);tell();
})();
