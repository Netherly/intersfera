
// v19: Role navigation and read-only executive workspace.
// All values come from the autonomous SED demonstration model.
(function(){
 const todayLocal=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const $id=id=>document.getElementById(id);
 const limitText=v=>String(v??'').replace(/\s+/g,' ').trim();
 const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''));
 const levels={critical:'Срочно',attention:'На контроле',normal:'Информация'};
 const sections={ads:'Заявки АДС',orders:'Наряды и акты',paid:'Платные заявки',stock:'Склад'};
 const severity={critical:0,attention:1,normal:2};
 let current=[], lastRole='director';
 const goTab=tab=>document.querySelector(`nav [data-tab="${tab}"]`)?.click();
 function showRolePult(role){
  const safe=['director','engineer','clerk'].includes(role)?role:'director';
  lastRole=safe;
  for(const name of ['director','engineer','clerk'])$id(name).classList.toggle('hidden',name!==safe);
  document.querySelectorAll('[data-role-pult]').forEach(b=>{const active=b.dataset.rolePult===safe;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  if(safe==='director')renderDirector();
  if(safe==='engineer')window.renderEngineer?.();
  if(safe==='clerk')window.renderClerk?.();
 }
 window.showRolePult=showRolePult;
 document.querySelectorAll('[data-role-pult]').forEach(b=>b.onclick=()=>showRolePult(b.dataset.rolePult));
 $id('directorDate').value=todayLocal();
 function findTasks(asOf){
  const items=[];
  const push=(section,level,reason,ref,detail,due,target,id)=>items.push({key:`d-${section}-${items.length}`,section,level,reason,ref,detail:limitText(detail),due:iso(due)?due:'',target,id:String(id||'')});
  const reqs=Array.isArray(DEMO.requests)?DEMO.requests:[];
  const orders=(DEMO.documents||[]).filter(d=>d.type==='order');
  const metrics={active:0,unassigned:0,internalLate:0,openOrders:0,review:0,paidBalance:0,lowStock:0};
  for(const r of reqs){
   if(!isActive(r))continue;
   metrics.active++;
   const ref=`Заявка №${r.id} · ${r.address||'Адрес не указан'}`;
   if(!r.executor){metrics.unassigned++;push('ads','critical',r.type==='Аварийная'?'Аварийная заявка без исполнителя':'Не назначен исполнитель',ref,r.description,'','ads',r.id)}
   if(iso(r.due)&&r.due<asOf){metrics.internalLate++;push('ads','critical','Пропущена внутренняя контрольная дата',ref,r.description,r.due,'ads',r.id)}
  }
  for(const d of orders){
   if(d.stage==='closed')continue;
   metrics.openOrders++;
   let f={};try{f=JSON.parse(d.payload||'{}').fields||{}}catch{}
   const ref=`${d.number||'Наряд'} · ${f.address||'Адрес не указан'}`;
   const submitted=(d.visits||[]).filter(v=>v.status==='submitted');
   if(submitted.length){metrics.review++;push('orders','critical','Результат ожидает подтверждения главного инженера',ref,submitted.map(v=>v.result).filter(Boolean).join(' · '),'','order',d.id)}
   if(d.stage==='draft')push('orders','attention','Наряд оформлен, но не выдан',ref,f.work,f.due,'order',d.id);
   if(iso(f.due)&&f.due<asOf&&['issued','inwork'].includes(d.stage))push('orders','critical','Истекла плановая дата наряда',ref,f.work,f.due,'order',d.id);
  }
  for(const r of DEMO.paidRequests||[]){
   if(!r.agreed)continue;
   const amount=Number(r.agreed.total)||0;
   const received=(r.payments||[]).reduce((n,p)=>n+(Number(p.sum)||0),0);
   const due=Math.max(0,amount-received);
   if(due<0.005)continue;
   metrics.paidBalance+=due;
   push('paid','normal','Остаток оплаты по согласованной заявке',`${r.number||'Платная заявка'} · ${r.address||''}`,`Не оплачено: ${num(due)} ₽; всего согласовано: ${num(amount)} ₽`,'','paid',r.id);
  }
  try{
   for(const m of warehouseBalance(DEMO).materials){
    const min=Number(m.minimum),stock=Number(m.warehouse);
    if(min>0&&Number.isFinite(stock)&&stock<min){
     metrics.lowStock++;
     push('stock','attention','Материал ниже установленного минимума',m.name,`Остаток: ${num(stock)} ${m.unit||''}; минимум: ${num(min)} ${m.unit||''}`,'','stock',m.id);
    }
   }
  }catch(e){console.warn('Warehouse summary:',e.message)}
  items.sort((a,b)=>severity[a.level]-severity[b.level]||(a.due||'9999').localeCompare(b.due||'9999')||a.ref.localeCompare(b.ref,'ru'));
  return {items,metrics};
 }
 function selection(){const g=$id('directorCategory').value,q=$id('directorSearch').value.trim().toLowerCase();return current.filter(t=>(g==='all'||g==='critical'&&t.level==='critical'||t.section===g)&&(!q||[t.reason,t.ref,t.detail,t.due].join(' ').toLowerCase().includes(q)))}
 function renderDirector(){
  try{
   const asOf=$id('directorDate').value||todayLocal();if(!iso(asOf))throw Error('Проверьте дату контроля');
   const data=findTasks(asOf);current=data.items;
   const m=data.metrics;
   cards('#directorMetrics',[['Активные заявки АДС',m.active],['Без исполнителя',m.unassigned],['Просрочен внутренний контроль',m.internalLate],['Открытые наряды',m.openOrders],['Итоги на проверке',m.review],['Согласовано, не оплачено, ₽',num(m.paidBalance)],['Материалов ниже минимума',m.lowStock],['Заявок на закупку',(DEMO.purchaseRequests||[]).length]]);
   const rows=selection();
   $id('directorTotal').textContent=`Показано ${rows.length} из ${current.length} контрольных пунктов`;
   $id('directorRows').innerHTML=rows.map(t=>`<tr><td><span class="badge ${t.level==='critical'?'urgent':''}">${esc(levels[t.level])}</span><br><span class="note">${esc(sections[t.section])}</span></td><td><b>${esc(t.reason)}</b><br>${esc(t.ref)}<br><span class="note">${esc(t.detail)}</span></td><td>${t.due?esc(t.due):'—'}</td><td><button data-director-key="${esc(t.key)}">Открыть</button></td></tr>`).join('')||'<tr><td colspan="4">По выбранным условиям контрольных пунктов нет.</td></tr>';
   $id('directorScope').textContent=`Сводка составлена на ${asOf} только по демонстрационным данным. Просрочка определяется по внутренним контрольным датам и плановым датам нарядов, а не по нормативам АДС. Остаток оплаты не означает просроченный долг.`;
   $id('directorError').textContent='';
  }catch(err){$id('directorError').textContent=err.message}
 }
 window.renderDirector=renderDirector;
 function openDirectorTask(t){
  if(t.target==='ads'){
   goTab('ads');$id('status').value='all';$id('q').value=t.id;$id('executor').value='';$id('focus').value='';render();
   const b=[...$id('adsRows').querySelectorAll('[data-open]')].find(x=>x.dataset.open===t.id);
   if(b)b.click();else toast('Заявка не найдена');return;
  }
  if(t.target==='order'){showOrderCard(Number(t.id));return}
  if(t.target==='paid'){goTab('paid');openPaid(Number(t.id));return}
  if(t.target==='stock'){
   goTab('stock');$id('sq').value='';const m=(DEMO.stock||[]).find(x=>String(x.id)===t.id);if(m)$id('sq').value=m.name;render();return;
  }
 }
 $id('directorRows').onclick=e=>{const b=e.target.closest('[data-director-key]');if(!b)return;const t=current.find(x=>x.key===b.dataset.directorKey);if(t)openDirectorTask(t)};
 for(const id of ['directorDate','directorCategory','directorSearch'])$id(id).addEventListener(id==='directorSearch'?'input':'change',renderDirector);
 function csvSafe(v){let x=String(v??'');if(/^[\s]*[=+@\-\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}
 $id('directorExport').onclick=()=>{
  const lines=[['Приоритет','Раздел','Вопрос','Объект','Детали','Контрольная дата'],...selection().map(t=>[levels[t.level],sections[t.section],t.reason,t.ref,t.detail,t.due])];
  const blob=new Blob(['\ufeff'+lines.map(r=>r.map(csvSafe).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ZHIS-TO-director-${$id('directorDate').value}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 };
 $id('directorPrint').onclick=()=>{
  const rows=selection(),w=window.open('','_blank');if(!w)return toast('Разрешите окно печати');
  w.document.write('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Сводка руководителя</title><style>@page{size:A4 landscape;margin:12mm}body{font:10pt Arial;color:#111}table{border-collapse:collapse;width:100%;font-size:9pt}th,td{border:1px solid #aaa;padding:7px;vertical-align:top}tr{break-inside:avoid}@media print{button{display:none}}</style><h1>СЭД ЖИС ТО · Пульт руководителя</h1><p>Демонстрационная сводка по состоянию на '+esc($id('directorDate').value)+' · Пунктов: '+rows.length+'</p><button onclick="print()">Печать / PDF</button><table><thead><tr>'+['Приоритет','Раздел','Вопрос','Объект','Контрольная дата'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(t=>'<tr>'+[levels[t.level],sections[t.section],t.reason,t.ref,t.due||'—'].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table><p>Учебные сведения. Нет подключения к реальной АДС. Внутренние сроки не равны нормативным срокам АДС.</p></html>');
  w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},300);
 };
 for(const [id,tab] of [['directorGoADS','ads'],['directorGoOrders','documents'],['directorGoPaid','paid'],['directorGoStock','stock']])$id(id).onclick=()=>goTab(tab);
 const oldRender=render;render=function(){oldRender();if(!$id('pults').classList.contains('hidden')&&lastRole==='director')renderDirector()};
 const oldDrafts=renderDrafts;renderDrafts=function(){oldDrafts();if(!$id('pults').classList.contains('hidden')&&lastRole==='director')renderDirector()};
 showRolePult('director');
})();

