
// v17: read-only operational control for the chief engineer.
// Intentionally does not mutate SED orders, stock, ADS statuses or approvals.
(function(){
const todayLocal=()=>{const x=new Date();return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-')};
const dateInput=$('#engineerAsOf');dateInput.value=todayLocal();
const safeISO=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''));
const shortDesc=v=>String(v||'').replace(/\s+/g,' ').trim();
const priority={critical:0,attention:1,normal:2};
const badges={critical:'Срочно',attention:'Контроль',normal:'Планово'};
const groups={ads:'Заявки АДС',review:'Проверка главного инженера',warehouse:'Материалы',orders:'Наряды',reconcile:'Сверка с АДС'};
let currentTasks=[];
function collectEngineer(asOf){
 const tasks=[];
 const add=(group,level,reason,ref,detail,owner,deadline,action,id,orderId)=>tasks.push({key:group+'-'+reason+'-'+(id||orderId||tasks.length),group,level,reason,ref,detail,owner:owner||'Не назначен',deadline:deadline||'',action,id:id||'',orderId:orderId||''});
 const requests=Array.isArray(DEMO.requests)?DEMO.requests:[];
 const orders=(DEMO.documents||[]).filter(d=>d.type==='order');
 for(const r of requests){
  if(!isActive(r))continue;
  const ref='Заявка №'+r.id+' · '+r.address;
  const detail=[r.category,r.description].filter(Boolean).join(' · ');
  if(!r.executor) add('ads','critical','Не назначен исполнитель',ref,detail,r.responsible||'Делопроизводитель службы эксплуатации','', 'Назначить исполнителя',r.id);
  if(r.due&&safeISO(r.due)){
   if(r.due<asOf)add('ads','critical','Пропущена внутренняя контрольная дата',ref,detail,r.responsible,r.due,'Проверить выполнение',r.id);
   else if(r.due===asOf)add('ads','attention','Внутренняя контрольная дата сегодня',ref,detail,r.responsible,r.due,'Проверить выполнение',r.id);
  }else if(!r.action||!r.responsible){
   add('ads','normal','Нет полного плана контроля',ref,detail,r.responsible||'Делопроизводитель службы эксплуатации','','Уточнить действие и срок',r.id);
  }
  if(r.type==='Аварийная'&&!r.executor)add('ads','critical','Аварийная заявка без исполнителя',ref,detail,'Главный инженер','','Организовать реагирование',r.id);
 }
 for(const d of orders){
  const fields=JSON.parse(d.payload||'{}').fields||{};
  const ref=d.number+' · '+(fields.address||'Адрес не указан');
  const requestId=String(d.request_id||'');
  if(d.stage==='closed'){
   // External ADS status is reference-only; no outbound update or reconciliation obligation.
   continue;
  }
  const submitted=(d.visits||[]).find(v=>v.status==='submitted');
  if(submitted){
   add('review','critical','Итог выезда ожидает решения главного инженера',ref,shortDesc(submitted.result),'Главный инженер','','Проверить результат',requestId,d.id);
   const report=DEMO.materialReports?.find(r=>r.id===submitted.reportId);
   if(report&&!report.returnConfirmed&&!report.receiptAcknowledged&&(report.lines||[]).some(l=>Number(l.returned)>0)){
    add('warehouse','attention','Возврат материалов ожидает приёма',ref,'Возврат по итогу выезда', 'Делопроизводитель службы эксплуатации','','Принять возврат',requestId,d.id);
   }
   continue;
  }
  if(d.stage==='draft')add('orders','normal','Наряд ожидает выдачи',ref,shortDesc(fields.work),'Делопроизводитель службы эксплуатации',fields.due||'','Выдать наряд',requestId,d.id);
  if(d.stage==='completed')add('orders','attention','Работа завершена, наряд ещё не закрыт',ref,shortDesc(d.workResult||fields.work),'Главный инженер','','Проверить закрытие',requestId,d.id);
  if(['issued','inwork'].includes(d.stage)){
   const pk=(DEMO.executorPackets||[]).filter(p=>p.order===String(d.id)).at(-1);
   if(d.guidedFlow&&pk?.status!=='issued')add('orders','attention','Пакет документов не выдан исполнителю',ref,shortDesc(fields.work),'Делопроизводитель службы эксплуатации','','Отметить выдачу',requestId,d.id);
   if(safeISO(fields.due)&&fields.due<asOf)add('orders','critical','Истекла плановая дата наряда',ref,shortDesc(fields.work),'Главный инженер',fields.due,'Проверить исполнение',requestId,d.id);
  }
 }
 tasks.sort((a,b)=>priority[a.level]-priority[b.level]||(a.deadline||'9999').localeCompare(b.deadline||'9999')||a.ref.localeCompare(b.ref,'ru'));
 return tasks;
}
function filteredTasks(){const f=$('#engineerCategory').value,q=$('#engineerSearch').value.trim().toLowerCase();return currentTasks.filter(x=>(f==='all'||f==='critical'&&x.level==='critical'||x.group===f)&&(!q||[x.reason,x.ref,x.detail,x.owner,x.action].join(' ').toLowerCase().includes(q)))}
function escCsv(value){let s=String(value??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function saveCsv(rows,name){const csv='\ufeff'+rows.map(row=>row.map(escCsv).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function renderEngineer(){
 try{
  const asOf=$('#engineerAsOf').value||todayLocal();if(!safeISO(asOf))throw Error('Укажите корректную дату');
  currentTasks=collectEngineer(asOf);
  const critical=currentTasks.filter(t=>t.level==='critical');
  const reviews=currentTasks.filter(t=>t.group==='review');
  const controls=currentTasks.filter(t=>t.reason==='Пропущена внутренняя контрольная дата');
  const missing=currentTasks.filter(t=>t.reason==='Не назначен исполнитель');
  cards('#engineerMetrics', [['Всего контрольных пунктов',currentTasks.length],['Срочные',critical.length],['Итоги на проверке',reviews.length],['Контрольные даты истекли',controls.length],['Без исполнителя',missing.length]]);
  const rows=filteredTasks();$('#engineerTotal').textContent='Показано '+rows.length+' из '+currentTasks.length+' контрольных пунктов';
  $('#engineerRows').innerHTML=rows.map(t=>'<tr><td><span class="badge '+(t.level==='critical'?'urgent':'')+'">'+esc(badges[t.level])+'</span><br><span class="note">'+esc(groups[t.group])+'</span></td><td><b>'+esc(t.reason)+'</b><br>'+esc(t.ref)+'<br><span class="note">'+esc(t.detail)+'</span></td><td>'+esc(t.owner)+'</td><td>'+(t.deadline?esc(date(t.deadline)):'—')+'</td><td><button data-engineer-open="'+esc(t.key)+'">'+esc(t.action)+'</button></td></tr>').join('')||'<tr><td colspan="5">По выбранному фильтру контрольных пунктов нет.</td></tr>';
  $('#engineerScope').textContent='Внутренние контрольные даты сравниваются с '+date(asOf)+'. Возраст заявки сам по себе не считается нарушением срока АДС. Данные учебные; это не отчёт о реальной работе.';
  $('#engineerError').textContent='';
 }catch(e){$('#engineerError').textContent=e.message}
}
function openEngineerRequest(id){
 const tab=document.querySelector('nav [data-tab="ads"]');tab?.click();
 $('#status').value='all';$('#q').value=String(id);$('#executor').value='';$('#focus').value='';render();
 const button=[...$('#adsRows').querySelectorAll('[data-open]')].find(b=>b.dataset.open===String(id));
 if(button)button.click();else toast('Заявка №'+id+' не найдена в списке АДС');
}
$('#engineerRows').onclick=e=>{const button=e.target.closest('[data-engineer-open]');if(!button)return;const t=currentTasks.find(t=>t.key===button.dataset.engineerOpen);if(!t)return;if(t.orderId){showOrderCard(Number(t.orderId));return}if(t.id)openEngineerRequest(t.id)};
for(const id of ['engineerAsOf','engineerCategory','engineerSearch'])$('#'+id).addEventListener(id==='engineerSearch'?'input':'change',renderEngineer);
$('#engineerExport').onclick=()=>{const rows=filteredTasks();saveCsv([['Приоритет','Раздел','Проблема','Номер и адрес','Детали','Ответственный','Контрольная дата','Действие'],...rows.map(x=>[badges[x.level],groups[x.group],x.reason,x.ref,x.detail,x.owner,x.deadline,x.action])],'ZHIS-TO-control-'+$('#engineerAsOf').value+'.csv')};
$('#engineerPrint').onclick=()=>{const rows=filteredTasks(),w=window.open('','_blank');if(!w)return toast('Разрешите браузеру открыть окно печати');const when=$('#engineerAsOf').value;
 const tr=rows.map(x=>'<tr>'+[badges[x.level],groups[x.group],x.reason,x.ref,x.owner,x.deadline?date(x.deadline):'—',x.action].map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('');
 w.document.write('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Контроль главного инженера</title><style>@page{size:A4 landscape;margin:12mm}body{font:10pt Arial;color:#111}h1{font-size:18pt}p{line-height:1.4}table{width:100%;border-collapse:collapse;font-size:9pt}td,th{border:1px solid #aaa;padding:6px;vertical-align:top}tr{break-inside:avoid}@media print{button{display:none}}</style><h1>Контроль главного инженера · ЖИС ТО</h1><p>Демонстрационная сводка на '+esc(date(when))+' · Пунктов: '+rows.length+'</p><p>Ответственная роль — главный инженер. Операционные сроки АДС документом не подтверждены: использованы только внутренние контрольные даты и плановые даты нарядов.</p><button onclick="print()">Печать / PDF</button><table><thead><tr>'+['Приоритет','Раздел','Вопрос','Объект','Ответственный','Дата','Действие'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+tr+'</tbody></table><p>ДЕМОНСТРАЦИЯ · вымышленные данные · статус АДС не изменён</p></html>');w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},300)};
const originalRender=render;render=function(){originalRender();if(!$('#engineer').classList.contains('hidden'))renderEngineer()};
const originalDrafts=renderDrafts;renderDrafts=function(){originalDrafts();if(!$('#engineer').classList.contains('hidden'))renderEngineer()};
// Explicit DEMO backup: a portable copy of local test data, not a live SED export.
$('#engineerBackup').onclick=()=>{
 const payload={app:'SED-ZHIS-TO-DEMO',format:1,createdAt:new Date().toISOString(),data:structuredClone(DEMO)};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='ZHIS-TO-demo-backup-'+todayLocal()+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
$('#engineerRestore').onclick=()=>$('#engineerRestoreFile').click();
$('#engineerRestoreFile').onchange=async e=>{
 const input=e.target,file=input.files?.[0];if(!file)return;
 try{
  if(file.size>8*1024*1024)throw Error('Файл больше 8 МБ. Выберите резервную копию демо.');
  const payload=JSON.parse(await file.text()),value=payload?.data;
  if(payload?.app!=='SED-ZHIS-TO-DEMO'||payload.format!==1||!value||!Array.isArray(value.requests)||!Array.isArray(value.documents)||!Array.isArray(value.stock)||!Array.isArray(value.movements)||typeof value.history!=='object'||value.history===null)throw Error('Файл не является резервной копией СЭД ЖИС ТО.');
  if(!confirm('Заменить текущие демонстрационные данные данными из '+file.name+'?\nСначала рекомендуем скачать копию текущей версии.'))return;
  try{localStorage.setItem(DEMO_KEY,JSON.stringify(value))}catch{throw Error('Браузер не разрешает сохранять данные. Восстановление отменено.');}
  DEMO=structuredClone(value);ensureWorkflow(DEMO);initHouseAccounting(DEMO);initDelegation(DEMO);paidInit();await refresh();await loadDocuments();renderPaid();renderEngineer();toast('Резервная копия демо восстановлена.');
 }catch(err){toast(err.message)}finally{input.value=''}
};
window.renderEngineer=renderEngineer;
renderEngineer();
})();

