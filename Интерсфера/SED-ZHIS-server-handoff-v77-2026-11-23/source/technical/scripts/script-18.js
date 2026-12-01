
// v36: clickable document KPIs and an auditable performance report for the exploitation clerk.
// This is a local DEMO; no write-back to external ADS.
(() => {
 'use strict';
 const $ = s => document.querySelector(s);
 const all = s => [...document.querySelectorAll(s)];
 const safe = x => String(x ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const clean = x => String(x ?? '').replace(/\s+/g,' ').trim();
 const dstr = x => /^\d{4}-\d{2}-\d{2}/.test(String(x||'')) ? String(x).slice(0,10) : '';
 const ru = x => x ? x.slice(8,10)+'.'+x.slice(5,7)+'.'+x.slice(0,4) : '—';
 const today = () => {const t=new Date();return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')};
 const days = (a,b) => Math.max(0,Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000));
 const orderFields = o => { try{return JSON.parse(o.payload||'{}').fields||{}}catch{return {}} };
 const explanationHistory=(source,ident)=>(DEMO.executionExplanations||[]).filter(x=>x.key===source+':'+ident);
 const explanationLast=(source,ident)=>explanationHistory(source,ident).at(-1)||null;
 const explanationPermission=()=>hasPermission(DEMO,demoRole,'materials.return')||demoRole==='engineer';
 const meaning=x=>clean(x||'');

 let metricFilter=null;
 const metricRules={
  draft:d=>d.type==='order'&&d.stage==='draft',
  active:d=>d.type==='order'&&['issued','inwork'].includes(d.stage),
  finish:d=>d.type==='order'&&d.stage==='completed',
  acts:d=>['completion','request_completion'].includes(d.type)&&d.approval!=='checked'
 };
 const metricDefs=[['draft','Ожидают выдачи','Наряды, которые ещё не переданы исполнителю'],['active','Выданы / в работе','Наряды в исполнении'],['finish','Ожидают закрытия','Наряды с результатом на закрытие'],['acts','Акты без проверки','Акты, не подтверждённые главным инженером']];
 const beforeRender=renderDrafts;
 renderDrafts=function(){
  beforeRender();
  const counts=metricDefs.map(([key,label,title])=>({key,label,title,count:(DEMO.documents||[]).filter(metricRules[key]).length}));
  $('#documentMetrics').innerHTML=counts.map(({key,label,title,count})=>`<div class="metric v36-kpi-shell"><button type="button" class="v36-kpi ${metricFilter===key?'v36-selected':''}" data-v36-metric="${key}" aria-pressed="${metricFilter===key}" title="${safe(title)}"><span>${safe(label)}</span><strong>${count}</strong><small>Показать список →</small></button></div>`).join('');
  const rows=all('#draftList tr');
  if(metricFilter){
    let shown=0;
    for(const tr of rows){
      const el=tr.querySelector('[data-order-card],[data-edit]');
      const id=el?.dataset.orderCard??el?.dataset.edit;
      const doc=(DEMO.documents||[]).find(x=>String(x.id)===String(id));
      const visible=!!doc&&metricRules[metricFilter](doc);
      tr.classList.toggle('hidden',!visible);
      if(visible)shown++;
    }
    if(shown===0)$('#draftList').insertAdjacentHTML('beforeend','<tr class="v36-empty"><td colspan="5">По выбранному счётчику документов нет.</td></tr>');
    $('#documentCount').textContent=`Показано ${shown} документов. Отбор по счётчику «${metricDefs.find(x=>x[0]===metricFilter)?.[1]||''}».`;
  }
  const banner=$('#v36MetricBanner');
  if(banner){banner.classList.toggle('hidden',!metricFilter);banner.innerHTML=metricFilter?`Показаны только: <b>${safe(metricDefs.find(x=>x[0]===metricFilter)?.[1])}</b>. <button type="button" id="v36DropMetric">Показать все</button>`:'';}
 };
 $('#documentMetrics').addEventListener('click',e=>{
  const b=e.target.closest('[data-v36-metric]');if(!b)return;
  metricFilter=b.dataset.v36Metric;
  documentView=metricFilter==='acts'?'acts':'orders';
  for(const v of all('#documentViews [data-doc-view]'))v.classList.toggle('active',v.dataset.docView===documentView);
  for(const id of ['documentSearch','documentHouse','documentStatus'])$('#'+id).value='';
  renderDrafts();$('#v36MetricBanner')?.scrollIntoView({behavior:'smooth',block:'center'});
 });
 $('#v36MetricBanner').addEventListener('click',e=>{if(!e.target.closest('#v36DropMetric'))return;metricFilter=null;renderDrafts()});
 $('#documentViews').addEventListener('click',e=>{if(e.target.closest('[data-doc-view]'))metricFilter=null},true);
 for(const id of ['documentSearch','documentHouse','documentStatus'])$('#'+id).addEventListener(id==='documentSearch'?'input':'change',()=>{metricFilter=null},true);
 $('#documentClear').addEventListener('click',()=>{metricFilter=null},true);
 // Per-request report: a single row per external ADS request; manual orders are included separately.
 function reportRows(){
  const asOf=$('#v36AsOf').value||today();
  const orders=(DEMO.documents||[]).filter(d=>d.type==='order');
  const rows=[];
  function closureDate(o){
   const events=(o.workflowHistory||[]).filter(x=>x.to==='closed'&&dstr(x.at)).map(x=>dstr(x.at));
   if(events.length)return events.sort().at(-1);
   // Approved visits may record a finish; they are not used as a substitute for a missing closure event.
   return '';
  }
  function delayReason(list){
   const notes=[];
   for(const o of list){
    for(const v of (o.visits||[]).slice().reverse()){
     if(v.decision==='extend'){
      const why=clean(v.v31Intake?.reason||v.reason||'');
      if(why){notes.push('Продление: '+why);break;}
     }
     if(v.status==='rejected'&&clean(v.reason)){notes.push('Возвращено на доработку: '+clean(v.reason));break;}
    }
    for(const h of (o.workflowHistory||[]).slice().reverse()){
     if(/продлен|доработку/i.test(h.event||'')&&clean(h.comment)){notes.push(clean(h.comment));break;}
    }
   }
   return [...new Set(notes)].join('; ')||'Причина не указана';
  }
  function makeRow(source,ident,request,linked,sourceDate){
   const isClosed=linked.length>0&&linked.every(o=>o.stage==='closed');
   const remaining=linked.filter(o=>o.stage!=='closed');
   const dates=linked.map(o=>closureDate(o)).filter(Boolean).sort();
   const end=isClosed&&dates.length===linked.length?dates.at(-1):'';
   const address=clean(request?.address||orderFields(linked[0]||{}).address||'');
   const task=clean(request?.description||linked.map(o=>orderFields(o).work).filter(Boolean).join('; '));
   const performers=[...new Set(linked.map(o=>clean(orderFields(o).employee)).filter(Boolean))].join('; ')||clean(request?.executor||'');
   const dueValues=remaining.length?remaining.map(o=>dstr(orderFields(o).due)).filter(Boolean):linked.map(o=>dstr(orderFields(o).due)).filter(Boolean);
   if(!dueValues.length&&request?.due)dueValues.push(dstr(request.due));
   const deadline=dueValues.filter(Boolean).sort()[0]||'';
   const stages=[...new Set(linked.map(o=>({'draft':'Оформлен, не выдан','issued':'Выдан','inwork':'В работе','completed':'На закрытии','closed':'Закрыт'}[o.stage]||o.stage||'Не определён')))];
   const state=isClosed?'Выполнено':linked.length===0?'Без наряда в СЭД':linked.some(o=>o.stage==='closed')?'Частично выполнено':'Не выполнено';
   const status=isClosed?'Выполнено':stages.length?stages.join('; '):'Наряд не оформлен';
   // Each work order has its OWN deadline. Never compare the latest completion to the earliest
   // deadline of a different work order (that produces misleading overdue flags).
   const delays=linked.map(o=>{
     const oDue=dstr(orderFields(o).due);
     const finish=closureDate(o);
     const reference=o.stage==='closed'?finish:asOf;
     return oDue&&reference&&reference>oDue?days(oDue,reference):0;
   });
   if(!linked.length&&deadline&&asOf>deadline)delays.push(days(deadline,asOf));
   const lateDays=Math.max(0,...delays);
   const late=lateDays>0;
   const logged=explanationLast(source,ident);
   // All historic prolongation comments are also usable when explaining a LATE but already closed order.
   const fromWorkflow=delayReason(linked);
   const why=logged?.reason||((late||!isClosed&&remaining.some(o=>o.extensionUntil))?fromWorkflow:'—');
   const needsReason=late&&(why==='Причина не указана'||why==='—');
   const reasonEntry=logged?.at||'';
   const nextAction=logged?.action||'';
   const reasonActor=logged?.actor||'';
   return {source,ident,requestId:request?.id||'',orderIds:linked.map(o=>o.id),orderNumbers:linked.map(o=>o.number).join(', '),received:dstr(sourceDate),address,task,performers,deadline,completed:end,stage:status,state,late:Boolean(late),lateDays,reason:why,needsReason,reasonEntry,nextAction,reasonActor,reasonCount:explanationHistory(source,ident).length,asOf};
  }
  for(const r of (DEMO.requests||[])){
   const linked=orders.filter(o=>String(o.request_id||'')===String(r.id));
   rows.push(makeRow('АДС',String(r.id),r,linked,r.received));
  }
  for(const o of orders.filter(o=>!o.request_id))rows.push(makeRow('Без АДС',o.number,null,[o],o.created_at||orderFields(o).date));
  const from=$('#v36DateFrom').value,to=$('#v36DateTo').value;
  const which=$('#v36ReportKind').value,search=clean($('#v36ReportSearch').value).toLowerCase();
  return rows.filter(r=>(!from||(r.received&&r.received>=from))&&(!to||(r.received&&r.received<=to))&&(which==='all'||which==='done'&&r.state==='Выполнено'||which==='unfinished'&&r.state!=='Выполнено'||which==='overdue'&&r.late||which==='missing'&&r.needsReason)&&(!search||[r.ident,r.address,r.task,r.performers,r.orderNumbers,r.reason,r.nextAction].join(' ').toLowerCase().includes(search)));
 }
 let displayed=[];
 const rowHtml=(r,i)=>`<tr class="${r.late?'v36-late':''}"><td><b>${safe(r.source==='АДС'?'АДС № '+r.ident:r.ident)}</b>${r.orderNumbers?`<div class="note">${safe(r.orderNumbers)}</div>`:''}<div class="note">${ru(r.received)}</div></td><td>${safe(r.address||'Не указан')}<div class="note">${safe(r.task||'Работа не описана')}</div></td><td>${safe(r.stage)}${r.late?`<div class="v36-overdue">Просрочено: ${r.lateDays} дн.</div>`:''}</td><td>${safe(r.performers||'Не указан')}</td><td>${ru(r.completed)}</td><td>${ru(r.deadline)}</td><td>${r.needsReason?'<b class="v37-required">Требуется пояснение</b><br>':''}${safe(r.reason)}${r.nextAction?`<div class="note">Следующее действие: ${safe(r.nextAction)}</div>`:''}${r.reasonEntry?`<div class="note">${safe(r.reasonActor)} · ${ru(dstr(r.reasonEntry))}</div>`:''}</td><td><div class="v37-row-actions"><button type="button" data-v36-open="${i}">Открыть</button>${r.late||r.reasonCount?`<button type="button" data-v37-reason="${i}" ${explanationPermission()?'':'disabled title="Нет прав на регистрацию пояснения"'}>${r.reasonCount?'Дополнить':'Указать причину'}</button>`:''}</div></td></tr>`;
 function updateReport(){
  if($('#v36DateFrom').value&&$('#v36DateTo').value&&$('#v36DateFrom').value>$('#v36DateTo').value){
   $('#v36ReportNotice').textContent='Дата начала периода позже даты окончания. Проверьте даты.';
   displayed=[];$('#v36ReportRows').innerHTML='';$('#v36ReportStats').textContent='';return;
  }
  $('#v36ReportNotice').textContent='';displayed=reportRows();
  const done=displayed.filter(r=>r.state==='Выполнено').length,late=displayed.filter(r=>r.late).length;
  const missing=displayed.filter(r=>r.needsReason).length;
  $('#v36ReportStats').innerHTML=`<b>Всего: ${displayed.length}</b> · выполнено: ${done} · невыполнено/частично: ${displayed.length-done} · просрочено: ${late}${missing?` · <span class="v37-required">Без объяснения: ${missing}</span>`:''}`;
  $('#v36ReportRows').innerHTML=displayed.map(rowHtml).join('')||'<tr><td colspan="8">По указанным условиям заявок нет.</td></tr>';
  $('#v36ReportSource').textContent='Данные из локальной СЭД. Выполнение определяется по связанным нарядам; статус внешней АДС не изменяется. Пояснение к просрочке фиксируется отдельно с автором и датой; незарегистрированные причины не предполагаются.';
 }
 const dataCols=['Источник / №','Наряды','Поступила / создана','Адрес','Задание','Выполнение в СЭД','Исполнитель','Дата закрытия в СЭД','Срок','Просрочка, дней','Причина / пояснение','Следующее действие','Пояснение внесено'];
 const flat=r=>[r.source+' '+r.ident,r.orderNumbers,r.received,r.address,r.task,r.stage,r.performers,r.completed,r.deadline,r.late?r.lateDays:'',r.reason,r.nextAction,r.reasonEntry?`${r.reasonActor} · ${r.reasonEntry}`:''];
 function csvCell(x){let s=String(x??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
 function blobDownload(body,filename,kind){const url=URL.createObjectURL(new Blob([body],{type:kind}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),9000)}
 function reportHtml(){
  const head=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>ЖИС ТО — отчёт по выполнению заявок</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:10pt 'Times New Roman',serif;color:#1c2e26;margin:16px}h1{font:700 18pt 'Times New Roman';margin:0 0 8px}p{margin:6px 0}table{border-collapse:collapse;width:100%;font-size:9pt}th{background:#e8eee9}th,td{border:1px solid #8da198;padding:5px;vertical-align:top;word-break:break-word}tr{break-inside:avoid}small{color:#555}.bad{background:#fff0e3}.toolbar{margin:12px 0}@media print{.toolbar{display:none}}button{border:1px solid #aaa;padding:7px 13px;background:white;cursor:pointer}</style></head><body>`;
  const cols=['Источник / номер','Адрес / работа','Выполнение в СЭД','Исполнитель','Дата выполнения','Срок','Причина невыполнения / просрочка'];
  const trows=displayed.map(r=>`<tr class="${r.late?'bad':''}"><td><b>${safe(r.source+' '+r.ident)}</b><br>${safe(r.orderNumbers)}<br>${ru(r.received)}</td><td>${safe(r.address)}<br><small>${safe(r.task)}</small></td><td>${safe(r.stage)}${r.late?`<br><b>Просрочено ${r.lateDays} дн.</b>`:''}</td><td>${safe(r.performers||'Не указан')}</td><td>${ru(r.completed)}</td><td>${ru(r.deadline)}</td><td>${r.needsReason?'<b>Требуется пояснение</b><br>':''}${safe(r.reason)}${r.nextAction?`<br><small>Действие: ${safe(r.nextAction)}</small>`:''}${r.reasonEntry?`<br><small>${safe(r.reasonActor)} · ${ru(dstr(r.reasonEntry))}</small>`:''}</td></tr>`).join('');
  const period=($('#v36DateFrom').value?ru($('#v36DateFrom').value):'все даты')+' — '+($('#v36DateTo').value?ru($('#v36DateTo').value):'все даты');
  return head+`<h1>ООО «ЖилИнтерСфера» · Отчёт по выполнению заявок</h1><p>Период по дате поступления: ${safe(period)}; оценка просрочки на ${ru($('#v36AsOf').value)} (статусы — текущие).</p><p>${safe($('#v36ReportStats').textContent)}</p><div class="toolbar"><button onclick="window.print()">Печать / сохранить PDF</button></div><table><thead><tr>${cols.map(x=>'<th>'+safe(x)+'</th>').join('')}</tr></thead><tbody>${trows||'<tr><td colspan="7">Нет записей</td></tr>'}</tbody></table><p><small>Источник: демонстрационные данные СЭД. Внешний статус АДС не изменяется. Дата выполнения — дата зарегистрированного закрытия всех связанных нарядов. Если дата или причина отсутствует, она не подставляется автоматически.</small></p><p>Подготовил(а): ___________________________ &nbsp;&nbsp; Дата: __________________</p></body></html>`;
 }
 function validateExport(){updateReport();if($('#v36ReportNotice').textContent)throw Error($('#v36ReportNotice').textContent)}

 let reasonRow=null;
 function openReason(i){
  const r=displayed[Number(i)];if(!r||!explanationPermission())return;
  reasonRow={source:r.source,ident:r.ident,address:r.address,task:r.task};
  $('#v37ReasonTitle').textContent='Причина просрочки / невыполнения · '+(r.source==='АДС'?'АДС № '+r.ident:r.ident);
  $('#v37ReasonObject').textContent=[r.address,r.task].filter(Boolean).join(' · ');
  $('#v37ReasonText').value='';$('#v37ReasonAction').value='';
  $('#v37ReasonNotice').textContent='';
  const history=explanationHistory(r.source,r.ident);
  $('#v37ReasonHistory').innerHTML=history.length?history.slice().reverse().map(x=>`<li><b>${safe(x.actor||x.role||'—')} · ${safe(new Date(x.at).toLocaleString('ru-RU'))}</b><div>${safe(x.reason)}</div><div class="note">Следующее действие: ${safe(x.action)}</div></li>`).join(''):'<li>Пояснений пока нет.</li>';
  $('#v37ReasonDialog').showModal();
 }
 $('#v36ReportRows').addEventListener('click',e=>{const b=e.target.closest('[data-v37-reason]');if(b)openReason(b.dataset.v37Reason)});
 $('#v37ReasonSave').addEventListener('click',()=>{
  const msg=$('#v37ReasonNotice');msg.textContent='';
  if(!reasonRow||!explanationPermission()){msg.textContent='Нет права на внесение пояснения.';return}
  const reason=meaning($('#v37ReasonText').value),action=meaning($('#v37ReasonAction').value);
  if(reason.length<8){msg.textContent='Укажите конкретную причину (не менее 8 символов). Если причина выясняется, так и напишите.';return}
  if(action.length<5){msg.textContent='Укажите следующее действие или результат проверки (не менее 5 символов).';return}
  const stored=(DEMO.executionExplanations||[]).filter(x=>x.key===reasonRow.source+':'+reasonRow.ident);
  try{
   const working=structuredClone(DEMO);working.executionExplanations??=[];
   working.executionExplanations.push({key:reasonRow.source+':'+reasonRow.ident,source:reasonRow.source,ident:reasonRow.ident,reason,action,actor:staffIdentity(demoRole),role:demoRole,at:new Date().toISOString()});
   commitFlow(working);
   $('#v37ReasonDialog').close();updateReport();renderDrafts();
  }catch(e){msg.textContent=e.message||'Не удалось сохранить пояснение'}
 });
 $('#v37ReasonCancel').addEventListener('click',()=>$('#v37ReasonDialog').close());

 $('#v36ReportRows').addEventListener('click',e=>{
  const b=e.target.closest('[data-v36-open]');if(!b)return;const r=displayed[Number(b.dataset.v36Open)];if(!r)return;
  if(r.requestId){
   document.querySelector('nav [data-tab="ads"]').click();
   $('#status').value='all';$('#q').value=String(r.requestId);$('#executor').value='';$('#focus').value='';render();
   const entry=all('#adsRows [data-open]').find(x=>x.dataset.open===String(r.requestId));entry?.click();
  }else if(r.orderIds.length){document.querySelector('nav [data-tab="documents"]').click();showOrderCard(Number(r.orderIds[0]))}
 });
 for(const id of ['v36DateFrom','v36DateTo','v36AsOf','v36ReportKind','v36ReportSearch'])$('#'+id).addEventListener(id==='v36ReportSearch'?'input':'change',updateReport);
 $('#v36RefreshReport').addEventListener('click',updateReport);
 $('#v36Csv').addEventListener('click',()=>{try{validateExport();const csv='\ufeff'+[dataCols,...displayed.map(flat)].map(row=>row.map(csvCell).join(';')).join('\r\n');blobDownload(csv,'ZHIS-TO-zayavki-'+today()+'.csv','text/csv;charset=utf-8')}catch(e){$('#v36ReportNotice').textContent=e.message}});
 $('#v36Html').addEventListener('click',()=>{try{validateExport();blobDownload(reportHtml(),'ZHIS-TO-otchet-'+today()+'.html','text/html;charset=utf-8')}catch(e){$('#v36ReportNotice').textContent=e.message}});
 $('#v36Print').addEventListener('click',()=>{try{validateExport();const w=window.open('','_blank');if(!w){$('#v36ReportNotice').textContent='Разрешите открытие окна печати в браузере.';return}w.document.write(reportHtml());w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},350)}catch(e){$('#v36ReportNotice').textContent=e.message}});
 function goToReport(){document.querySelector('nav [data-tab="pults"]').click();window.showRolePult?.('clerk');$('#v36ReportBox').open=true;updateReport();$('#v36ReportBox').scrollIntoView({behavior:'smooth',block:'start'});}
 $('#v36QuickReport').addEventListener('click',goToReport);
 $('#v36ReportBox').addEventListener('toggle',()=>{if($('#v36ReportBox').open)updateReport()});
 $('#v36AsOf').value=today();
 updateReport();renderDrafts();
 document.title='СЭД ЖИС ТО — v37 · Контроль причин и отчёты';
 window.SED_v36={reportRows,updateReport,openReport:goToReport,activeMetric:()=>metricFilter};
})();

