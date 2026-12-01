// Next action follows actual handover and pending results; reading never issues a packet.
function v77ClerkOrderStep(model, order) {
  if (order.stage === 'closed') return {kind:'closed',status:'Наряд закрыт',label:'Посмотреть закрытый наряд'};
  const visits = order.visits || [], pending = visits.some(v=>v.status==='submitted');
  if (pending || order.stage === 'completed') return {kind:'review',status:'Результат передан ГИ · ожидается подтверждение',label:'Посмотреть результат'};
  if (order.stage === 'draft') return {kind:'order',status:'Наряд ожидает выдачи',label:'Открыть и выдать наряд'};
  const packets = (model.executorPackets || []).filter(p=>String(p.order)===String(order.id));
  const issued = packets.filter(p=>p.status==='issued').at(-1);
  if (order.guidedFlow && !issued) return packets.length ?
    {kind:'packet',status:'Пакет подготовлен · ожидается выдача исполнителю',label:'Выдать пакет'} :
    {kind:'prepare',status:'Пакет исполнителя ещё не подготовлен',label:'Подготовить пакет'};
  const latest = visits.at(-1);
  return {kind:'intake',status:latest?.status==='rejected' ? 'Возвращено ГИ · ожидается исправленный результат' : latest?.status==='approved' ? 'Работы продолжаются · ожидается следующий результат' : issued ? 'Пакет выдан · ожидается результат исполнителя' : 'Наряд выдан · ожидается результат исполнителя',
    label:'Принять результат',packetId:issued?.id || null};
}


// v18: role-based operational dashboard for the exploitation service clerk.
// Read-only. Actual changes are performed in the established SED workspaces.
(function(){
 const todayLocal=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const asOfEl=$('#clerkAsOf');asOfEl.value=todayLocal();
 const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''));
 const compact=v=>String(v||'').replace(/\s+/g,' ').trim();
 const orderFields=d=>{try{return JSON.parse(d.payload||'{}').fields||{}}catch{return {}}};
 const lvl={critical:0,attention:1,normal:2};
 const levels={critical:'Срочно',attention:'К исполнению',normal:'Проверить'};
 const categories={ads:'Обращения АДС',orders:'Заказ-наряды',packets:'Пакеты исполнителей',warehouse:'Материалы и склад',close:'Закрытие нарядов',paid:'Платные заявки',reconcile:'Сверка с АДС'};
 let allTasks=[];
 function collectClerk(day){
  const items=[];
  const add=(category,level,reason,ref,details,deadline,action,target,id)=>items.push({key:`clerk-${category}-${reason}-${id}-${items.length}`,category,level,reason,ref,details,deadline:iso(deadline)?deadline:'',action,target,id});
  const reqs=Array.isArray(DEMO.requests)?DEMO.requests:[];
  const orders=(DEMO.documents||[]).filter(d=>d.type==='order');
  const ordersByRequest=new Set(orders.filter(d=>d.stage!=='closed').map(d=>String(d.request_id)).filter(Boolean));
  for(const r of reqs){
   if(!isActive(r))continue;
   const ref=`№ ${r.id} · ${r.address}`;
   const details=[r.category,r.description].filter(Boolean).join(' · ');
   if(!r.executor)add('ads','critical','Заявка без исполнителя',ref,details,r.due,'Уточнить назначение','request',String(r.id));
   if(!r.action||!r.due||!r.responsible)add('ads','attention','Не заполнен внутренний контроль',ref,details,r.due,'Заполнить контроль','request',String(r.id));
   if(iso(r.due)&&r.due<day)add('ads','attention','Контрольная дата уже прошла',ref,details,r.due,'Открыть заявку','request',String(r.id));
   if(!ordersByRequest.has(String(r.id)))add('ads','normal','Нет открытого заказ-наряда по заявке',ref,'Уточнить, нужен ли наряд для этой работы; не каждая заявка требует наряда','', 'Проверить заявку','request',String(r.id));
  }
  for(const d of orders){
   const f=orderFields(d),ref=`${d.number} · ${f.address||'Адрес не указан'}`;
   if(d.stage==='draft'){
    add('orders','critical','Проект наряда ожидает выдачи',ref,compact(f.work),f.due,'Открыть и выдать наряд','order',d.id);
   }
   if(['issued','inwork'].includes(d.stage)){
    const step=v77ClerkOrderStep(DEMO,d);
    if(step.kind==='prepare')add('packets','attention',step.status,ref,compact(f.work),f.due,step.label,'packet',d.id);
    else if(step.kind==='packet')add('packets','critical','Пакет исполнителя подготовлен, но не выдан',ref,step.status,f.due,step.label,'packet',d.id);
    else if(step.kind==='intake')add('orders','attention',step.status,ref,compact(f.work),d.extensionUntil||f.due,step.label,'intake',d.id);
   }
   const submitted=(d.visits||[]).filter(v=>v.status==='submitted');
   for(const v of submitted){
    const mr=(DEMO.materialReports||[]).find(x=>x.id===v.reportId);
    if(mr&&!mr.returnConfirmed&&!mr.receiptAcknowledged&&(mr.lines||[]).some(line=>Number(line.returned)>0)){
     add('warehouse','critical','Требуется подтвердить фактический приём возврата',ref,'Возвращаемые материалы по итогам выезда','', 'Открыть итог выезда','order',d.id);
    }
    add('close','normal','Результат передан ГИ · ожидается подтверждение',ref,'Ожидает решения главного инженера; повторно закрывать наряд не требуется','', 'Просмотреть наряд','order',d.id);
   }
   // v37: external ADS statuses remain reference-only. No outbound sync or false reconciliation task.

  }
  try{
   for(const m of warehouseBalance(DEMO).materials){
    const min=Number(m.minimum);
    if(Number.isFinite(min)&&min>0&&Number(m.warehouse)<min){
     add('warehouse','attention','Остаток материала ниже минимума',m.name,`На складе: ${num(m.warehouse)} ${m.unit||''}; минимум: ${num(min)} ${m.unit||''}`,'','Открыть склад','stock',String(m.id));
    }
   }
  }catch{}
  for(const r of (DEMO.paidRequests||[])){
   const ref=`${r.number||'Платная заявка'} · ${r.address||''}`;
   if(!r.agreed){add('paid','normal','Платная заявка ожидает согласования',ref,compact(r.client),'','Открыть заявку','paid',r.id);continue}
   if(!r.orderId){add('paid','attention','Согласованная работа без заказ-наряда',ref,'Работы выполняются только по оформленному наряду','', 'Открыть заявку','paid',r.id)}
  }
  items.sort((a,b)=>lvl[a.level]-lvl[b.level]||(a.deadline||'9999').localeCompare(b.deadline||'9999')||a.ref.localeCompare(b.ref,'ru'));
  return items;
 }
 function selectTasks(){const g=$('#clerkCategory').value,q=$('#clerkSearch').value.trim().toLowerCase();return allTasks.filter(x=>(g==='all'||g==='critical'&&x.level==='critical'||x.category===g)&&(!q||[x.reason,x.ref,x.details,x.action].join(' ').toLowerCase().includes(q)))}
 function delegatedInfo(day){
  const roles=(DEMO.delegations||[]).filter(d=>delegationState(DEMO,d,day)==='active');
  return roles.length?' · Действующее замещение по отдельным полномочиям: '+roles.map(d=>staffIdentity(d.deputy)).filter((s,i,a)=>a.indexOf(s)===i).join(', '):'';
 }
 function renderClerk(){
  try{
   const day=$('#clerkAsOf').value||todayLocal();if(!iso(day))throw Error('Проверьте дату');
   allTasks=collectClerk(day);
   const urgent=allTasks.filter(t=>t.level==='critical');
   const drafts=allTasks.filter(t=>t.reason==='Проект наряда ожидает выдачи');
   const packets=allTasks.filter(t=>t.reason==='Пакет исполнителя подготовлен, но не выдан');
   const returns=allTasks.filter(t=>t.reason==='Требуется подтвердить фактический приём возврата');
   cards('#clerkMetrics', [['Всего рабочих вопросов',allTasks.length],['Срочные',urgent.length],['Наряды к выдаче',drafts.length],['Пакеты к выдаче',packets.length],['Возвраты к приёму',returns.length]]);
   const rows=selectTasks();$('#clerkTotal').textContent=`Показано ${rows.length} из ${allTasks.length} пунктов`;
   $('#clerkRows').innerHTML=rows.map(t=>`<tr><td><span class="badge ${t.level==='critical'?'urgent':''}">${esc(levels[t.level])}</span><br><span class="note">${esc(categories[t.category])}</span></td><td><b>${esc(t.reason)}</b><br>${esc(t.ref)}<br><span class="note">${esc(t.details)}</span></td><td>${t.deadline?esc(date(t.deadline)):'—'}</td><td><button data-clerk-task="${esc(t.key)}">${esc(t.action)}</button></td></tr>`).join('')||'<tr><td colspan="4">По выбранным условиям задач нет.</td></tr>';
   $('#clerkCurrent').textContent=('Основной сотрудник в демо: '+staffIdentity('hristenko')+delegatedInfo(day)).replace(/\.+$/, '')+'.';
   $('#clerkScope').textContent='Пункты автоматически получены из учебных заявок, нарядов и движения материалов на '+date(day)+'. Пульт не отправляет статусы в АДС и сам не проводит складские операции.';
   $('#clerkError').textContent='';
  }catch(e){$('#clerkError').textContent=e.message}
 }
 function openClerkRequest(id){
  document.querySelector('nav [data-tab="ads"]').click();
  $('#status').value='all';$('#q').value=String(id);$('#executor').value='';$('#focus').value='';render();
  const b=[...$('#adsRows').querySelectorAll('[data-open]')].find(x=>x.dataset.open===String(id));
  if(b)b.click();else toast('Заявка №'+id+' не найдена');
 }
 function jump(task){
  if(task.target==='request')return openClerkRequest(task.id);
  if(task.target==='intake'){
   const o=(DEMO.documents||[]).find(d=>d.type==='order'&&String(d.id)===String(task.id));
   if(!o||v77ClerkOrderStep(DEMO,o).kind!=='intake'){renderClerk();return o?showOrderCard(o.id):toast('Наряд не найден');}
   if(!hasPermission(DEMO,demoRole,'materials.return'))return toast('Нет права приёма результата исполнителя');
   return openVisit(o.id);
  }
  if(task.target==='packet')return showExecutorPackets(task.id);
  if(task.target==='order')return showOrderCard(Number(task.id));
  if(task.target==='paid'){document.querySelector('nav [data-tab="paid"]').click();return openPaid(Number(task.id))}
  if(task.target==='stock'){document.querySelector('nav [data-tab="stock"]').click();$('#sq').value='';const m=(DEMO.stock||[]).find(x=>String(x.id)===String(task.id));if(m)$('#sq').value=m.name;render();return}
 }
 $('#clerkRows').addEventListener('click',e=>{const b=e.target.closest('[data-clerk-task]');if(!b)return;const task=allTasks.find(x=>x.key===b.dataset.clerkTask);if(task)jump(task)});
 for(const id of ['clerkAsOf','clerkCategory','clerkSearch'])$('#'+id).addEventListener(id==='clerkSearch'?'input':'change',renderClerk);
 $('#clerkNewOrder').onclick=()=>{document.querySelector('nav [data-tab="documents"]').click();$('#newOrderQuick').click()};
 $('#clerkGoStock').onclick=()=>document.querySelector('nav [data-tab="stock"]').click();
 $('#clerkGoDelegation').onclick=()=>document.querySelector('nav [data-tab="staff"]').click();
 function quoteCsv(v){let s=String(v??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
 $('#clerkExport').onclick=()=>{
  const rows=[['Приоритет','Раздел','Вопрос','Объект','Детали','Контрольная дата','Следующее действие'],...selectTasks().map(x=>[levels[x.level],categories[x.category],x.reason,x.ref,x.details,x.deadline,x.action])];
  const csv='\ufeff'+rows.map(row=>row.map(quoteCsv).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='ZHIS-TO-clerk-'+$('#clerkAsOf').value+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
 };
 $('#clerkPrint').onclick=()=>{
  const rows=selectTasks(),w=window.open('','_blank');if(!w)return toast('Разрешите окно печати');
  const lines=rows.map(x=>'<tr>'+[levels[x.level],categories[x.category],x.reason,x.ref,x.deadline?date(x.deadline):'—',x.action].map(z=>'<td>'+esc(z)+'</td>').join('')+'</tr>').join('');
  w.document.write('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Пульт делопроизводителя службы эксплуатации</title><style>@page{size:A4 landscape;margin:12mm}body{font:10pt Arial;color:#111}h1{font-size:18pt}table{border-collapse:collapse;width:100%;font-size:9pt}th,td{border:1px solid #aaa;padding:6px;vertical-align:top}tr{break-inside:avoid}@media print{button{display:none}}</style><h1>Пульт делопроизводителя службы эксплуатации</h1><p>ЖИС ТО · Демонстрация на '+esc(date($('#clerkAsOf').value))+' · Пунктов: '+rows.length+'</p><button onclick="print()">Печать / PDF</button><table><thead><tr>'+['Приоритет','Раздел','Вопрос','Объект','Контрольная дата','Действие'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+lines+'</tbody></table><p>Учебные данные. Статусы реальной АДС и складского сервера не изменены.</p></html>');
  w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},300);
 };
 const prevRender=render;render=function(){prevRender();if(!$('#clerk').classList.contains('hidden'))renderClerk()};
 const prevDrafts=renderDrafts;renderDrafts=function(){prevDrafts();if(!$('#clerk').classList.contains('hidden'))renderClerk()};
 window.renderClerk=renderClerk;
 renderClerk();
})();

