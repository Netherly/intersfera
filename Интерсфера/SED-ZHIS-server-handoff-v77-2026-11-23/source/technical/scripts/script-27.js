
(function(){
 const metricRoots={director:'directorMetrics',engineer:'engineerMetrics',clerk:'clerkMetrics'};
 const titles={director:'Пульт руководителя',engineer:'Пульт главного инженера',clerk:'Пульт делопроизводителя службы эксплуатации'};
 const savedCards=cards;
 const escTxt=v=>esc(String(v??''));
 // Reuse the existing KPI engine. Only the three role dashboards become interactive.
 cards=function(target,arr){
  const role=Object.keys(metricRoots).find(k=>target==='#'+metricRoots[k]);
  if(!role)return savedCards(target,arr);
  const root=document.querySelector(target);if(!root)return;
  root.innerHTML=arr.map(([label,value],i)=>`<button type="button" class="v49-stat" data-v49-role="${role}" data-v49-metric="${i}" aria-label="${escTxt(label)}: ${escTxt(value)}. Показать связанные документы"><span class="v49-stat-label">${escTxt(label)}</span><strong>${escTxt(value)}</strong><span class="v49-open-hint">Показать заявки →</span></button>`).join('');
 };
 const panels={};
 for(const role of Object.keys(metricRoots)){
  const root=document.getElementById(metricRoots[role]);if(!root)continue;
  const panel=document.createElement('section');panel.id='v49-'+role+'-detail';panel.className='v49-drill';panel.hidden=true;
  panel.setAttribute('aria-live','polite');root.insertAdjacentElement('afterend',panel);panels[role]=panel;
  root.addEventListener('click',e=>{
   const b=e.target.closest('[data-v49-metric]');if(!b)return;
   showDrill(role,Number(b.dataset.v49Metric),b.querySelector('.v49-stat-label')?.textContent||'Контрольные вопросы');
  });
 }
 function revealTab(tab){document.querySelector(`nav [data-tab="${tab}"]`)?.click()}
 function openRecord(type,id,role){
  if(type==='request'){
   revealTab('ads');document.getElementById('status').value='all';document.getElementById('q').value=String(id);
   document.getElementById('executor').value='';document.getElementById('focus').value='';render();
   const button=[...document.querySelectorAll('#adsRows [data-open]')].find(b=>String(b.dataset.open)===String(id));
   if(button)button.click();else toast('Заявка №'+id+' не найдена');
  }else if(type==='order'){
   const d=(DEMO.documents||[]).find(x=>String(x.id)===String(id));
   if(d)showOrderCard(Number(id));else toast('Заказ-наряд не найден');
  }else if(type==='paid'){
   revealTab('paid');const r=(DEMO.paidRequests||[]).find(x=>String(x.id)===String(id));
   if(r)openPaid(r.id);else toast('Платная заявка не найдена');
  }else if(type==='material'){
   revealTab('stock');const m=(DEMO.stock||[]).find(x=>String(x.id)===String(id));
   document.getElementById('sq').value=m?.name||'';
   // Open the balance list with the relevant stock material.
   const stockButton=document.querySelector('[data-stock-tab="balances"]');
   if(stockButton)stockButton.click();render();
   document.getElementById('stockMetrics')?.scrollIntoView({block:'start',behavior:'auto'});
  }else if(type==='purchase'){
   if(role==='director'||role==='engineer'){
    window.showRolePult?.(role);
    const container=document.getElementById(role==='director'?'directorMaterialsRows':'engineerMaterialsRows');
    const b=[...container.querySelectorAll('[data-mr-view]')].find(x=>String(x.dataset.mrView)===String(id));
    if(b)b.click();else toast('Заявка на закупку не найдена');
   }
  }else if(type==='task'){
   const rows=document.getElementById(role+'Rows');
   const selector=role==='director'?'[data-director-key]':role==='engineer'?'[data-engineer-open]':'[data-clerk-task]';
   const b=[...rows.querySelectorAll(selector)].find(el=>String(el.getAttribute(selector.slice(1,-1)))===String(id));
   if(b)b.click();else toast('Вопрос не найден в текущем реестре пульта');
  }
 }
 const item=(type,id,title,details)=>({type,id:String(id??''),title:String(title??''),details:String(details??'')});
 function allTaskRows(role){
  const category=document.getElementById(role+'Category'),search=document.getElementById(role+'Search');
  if(category)category.value='all';
  if(search)search.value='';
  if(role==='engineer')window.renderEngineer?.();else window.renderClerk?.();
  const body=document.getElementById(role+'Rows'),selector=role==='engineer'?'[data-engineer-open]':'[data-clerk-task]';
  return [...body.querySelectorAll('tr')].filter(tr=>tr.querySelector(selector)).map(tr=>{
   const b=tr.querySelector(selector),id=b.getAttribute(role==='engineer'?'data-engineer-open':'data-clerk-task');
   const txt=tr.cells[1]?.innerText?.replace(/\s+/g,' ').trim()||'';
   const group=tr.cells[0]?.innerText?.replace(/\s+/g,' ').trim()||'';
   const urgency=!!tr.querySelector('.urgent');
   return {id,title:txt,details:group,urgent:urgency,reason:tr.cells[1]?.querySelector('b')?.textContent||''};
  });
 }
 function getItems(role,index){
  if(role==='engineer'||role==='clerk'){
   const data=allTaskRows(role);
   const match=role==='engineer'?
    [x=>true,x=>x.urgent,x=>x.reason==='Итог выезда ожидает решения главного инженера',x=>x.reason==='Пропущена внутренняя контрольная дата',x=>x.reason==='Не назначен исполнитель']:
    [x=>true,x=>x.urgent,x=>x.reason==='Проект наряда ожидает выдачи',x=>x.reason==='Пакет исполнителя подготовлен, но не выдан',x=>x.reason==='Требуется подтвердить фактический приём возврата'];
   return data.filter(match[index]||(()=>true)).map(x=>item('task',x.id,x.title,x.details));
  }
  const asOf=document.getElementById('directorDate')?.value||'';
  const active=(DEMO.requests||[]).filter(r=>isActive(r));
  const orders=(DEMO.documents||[]).filter(d=>d.type==='order');
  const fields=d=>{try{return JSON.parse(d.payload||'{}').fields||{}}catch{return {}}};
  const reqItem=r=>item('request',r.id,'АДС №'+r.id+' · '+(r.address||'Адрес не указан'),(r.description||'')+(r.due?' · срок '+r.due:''));
  const orderItem=d=>item('order',d.id,(d.number||'Наряд')+' · '+(fields(d).address||'Адрес не указан'),(fields(d).employee||'Исполнитель не указан')+(fields(d).due?' · срок '+fields(d).due:''));
  switch(index){
   case 0:return active.map(reqItem);
   case 1:return active.filter(r=>!r.executor).map(reqItem);
   case 2:return active.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.due||'')&&r.due<asOf).map(reqItem);
   case 3:return orders.filter(d=>d.stage!=='closed').map(orderItem);
   case 4:return orders.filter(d=>d.stage!=='closed'&&(d.visits||[]).some(v=>v.status==='submitted')).map(orderItem);
   case 5:return (DEMO.paidRequests||[]).filter(r=>r.agreed).map(r=>{
    const total=Number(r.agreed?.total)||0,received=(r.payments||[]).reduce((a,p)=>a+(Number(p.sum)||0),0),balance=Math.max(0,total-received);
    return {r,balance};
   }).filter(x=>x.balance>0.005).map(({r,balance})=>item('paid',r.id,(r.number||'Платная заявка')+' · '+(r.address||'Адрес не указан'),'К учёту оплаты: '+balance.toLocaleString('ru-RU')+' ₽'));
   case 6:return warehouseBalance(DEMO).materials.filter(m=>Number(m.minimum)>0&&Number(m.warehouse)<Number(m.minimum)).map(m=>item('material',m.id,m.name,'На складе: '+m.warehouse+' '+m.unit+' · минимум: '+m.minimum+' '+m.unit));
   case 7:return (DEMO.purchaseRequests||[]).map(r=>item('purchase',r.id,r.number+' · '+(r.address||''),'Статус: '+(r.status||'На рассмотрении')+' · '+(r.purpose||'')));
   default:return [];
  }
 }
 function showDrill(role,index,label){
  const panel=panels[role];if(!panel)return;
  let items=[];try{items=getItems(role,index)}catch(err){panel.hidden=false;panel.textContent='Не удалось отобразить список: '+err.message;return}
  panel.replaceChildren();panel.hidden=false;
  const top=document.createElement('div');top.className='v49-drill-head';
  const heading=document.createElement('h3');heading.textContent=label+' · '+items.length;
  const close=document.createElement('button');close.type='button';close.textContent='Свернуть';close.onclick=()=>{panel.hidden=true};
  top.append(heading,close);panel.append(top);
  const note=document.createElement('p');note.className='v49-drill-notice';note.textContent='Выбери строку или «Открыть» — перейдёшь непосредственно к заявке, наряду, закупке либо материалу.';panel.append(note);
  const list=document.createElement('div');list.className='v49-drill-list';
  if(!items.length){const empty=document.createElement('p');empty.textContent='По этому показателю сейчас нет документов.';list.append(empty)}
  else for(const r of items){
   const entry=document.createElement('div');entry.className='v49-drill-entry';
   const desc=document.createElement('div');desc.className='v49-drill-desc';
   const title=document.createElement('b');title.textContent=r.title;
   const sub=document.createElement('small');sub.textContent=r.details;
   desc.append(title,sub);
   const button=document.createElement('button');button.type='button';button.textContent='Открыть';button.onclick=()=>openRecord(r.type,r.id,role);
   entry.tabIndex=0;entry.setAttribute('role','button');
   entry.addEventListener('click',e=>{if(!e.target.closest('button'))button.click()});
   entry.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===entry){e.preventDefault();button.click()}});
   entry.append(desc,button);list.append(entry);
  }
  panel.append(list);panel.scrollIntoView({block:'start',behavior:'auto'});
 }
 // The entire work-item row now works as a drill-down; existing action buttons still work.
 for(const [id,attr] of [['directorRows','data-director-key'],['engineerRows','data-engineer-open'],['clerkRows','data-clerk-task'],['directorMaterialsRows','data-mr-view'],['engineerMaterialsRows','data-mr-view']]){
  const body=document.getElementById(id);if(!body)continue;
  body.addEventListener('click',e=>{
   if(e.target.closest('button,a,select,input,label,textarea'))return;
   const row=e.target.closest('tr'),button=row?.querySelector('['+attr+']');if(button)button.click();
  });
  body.addEventListener('keydown',e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target.tagName==='TR'){
    e.preventDefault();e.target.querySelector('['+attr+']')?.click();
   }
  });
  new MutationObserver(()=>{
   for(const row of body.querySelectorAll('tr'))if(row.querySelector('['+attr+']')){
    row.tabIndex=0;row.setAttribute('aria-label','Открыть документ или заявку из строки');
   }
  }).observe(body,{childList:true});
 }
 // Re-render only once so the initial cards also receive the interaction markup.
 window.renderDirector?.();window.renderEngineer?.();window.renderClerk?.();
})();
