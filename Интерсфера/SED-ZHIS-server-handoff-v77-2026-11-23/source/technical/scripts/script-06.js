
// v20: Purchase requisitions for work materials, created by the chief engineer and viewed/printed by management.
// Demonstration-only workflow; no warehouse movements and no real access control are performed.
(function(){
 'use strict';
 const byId=id=>document.getElementById(id);
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const safe=str=>String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dateLabel=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('.'):'—';
 const humanQty=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(n);
 let selectedId=null, editingId=null, decisionId=null;
 const STATES=['На рассмотрении','Согласована к закупке','Возвращена на доработку','Отклонена','В закупке','Закуплена'];
 const stateOf=r=>STATES.includes(r.status)?r.status:'На рассмотрении';
 const lastDecision=r=>Array.isArray(r.statusHistory)&&r.statusHistory.length?r.statusHistory[r.statusHistory.length-1]:null;
 const stampLabel=s=>{if(!s)return '—';const d=new Date(s);return Number.isNaN(d.getTime())?'—':d.toLocaleString('ru-RU',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})};
 const statusClass=s=>s==='Согласована к закупке'||s==='Закуплена'?'mr-ok':s==='Отклонена'?'mr-deny':s==='Возвращена на доработку'?'mr-revise':s==='В закупке'?'mr-progress':'mr-pending';
 const canEdit=r=>['На рассмотрении','Возвращена на доработку'].includes(stateOf(r));
 const historyHTML=r=>{const h=Array.isArray(r.statusHistory)?r.statusHistory:[];return h.length?`<div class="mr-timeline">${h.slice().reverse().map(x=>`<div class="mr-history"><b>${safe(x.to||'—')}</b><span class="note"> · ${safe(stampLabel(x.at))} · ${safe(x.by||'—')}</span><p>${safe(x.comment||'—')}</p></div>`).join('')}</div>`:'<p class="note">История решений пока отсутствует.</p>'};
 const all=()=>{if(!Array.isArray(DEMO.purchaseRequests))DEMO.purchaseRequests=[];return DEMO.purchaseRequests};
 const v48PurchaseBrief=r=>{const receipts=(DEMO.stockReceipts||[]).filter(z=>z.purchaseRequestId===r.id&&!(DEMO.warehouseCorrections||[]).some(c=>c.targetReceiptId===z.id));const vals=r.lines.map((l,i)=>{const received=receipts.flatMap(z=>z.lines||[]).filter(x=>Number(x.purchaseLineIndex)===i).reduce((n,x)=>n+Number(x.qty||0),0);return {received,wanted:Number(l.qty)||0,unit:l.unit};});const completed=vals.filter(x=>x.received>=x.wanted-1e-7).length;return 'Поступило полностью: '+completed+' из '+vals.length+' поз.'+(receipts.length?' · накладных: '+receipts.length:'');};
  const catalog=()=>{try{return warehouseBalance(DEMO).materials.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru'))}catch{return (DEMO.stock||[])}};
 const findCatalog=name=>catalog().find(x=>x.name.trim().toLowerCase()===String(name||'').trim().toLowerCase());
 function qtyValue(value){const v=Number(String(value).replace(',','.'));return v>0&&Number.isFinite(v)&&v<=1e7?Math.round(v*1000)/1000:NaN}
 function lineElement(line={}){
  const tr=document.createElement('tr');tr.innerHTML=`<td><input class="mr-name" list="mrCatalog" maxlength="200" placeholder="Наименование материала" required value="${safe(line.name||'')}"><small class="mr-stock-note note">Укажите материал, который необходимо приобрести</small></td><td><input class="mr-unit" maxlength="30" placeholder="шт" required value="${safe(line.unit||'')}"></td><td><input class="mr-qty" type="number" min="0.001" step="any" placeholder="1" required value="${safe(line.qty||'')}"></td><td><button type="button" class="mr-remove" aria-label="Удалить позицию">×</button></td>`;
  const inp=tr.querySelector('.mr-name'),unit=tr.querySelector('.mr-unit');
  inp.addEventListener('change',()=>{const m=findCatalog(inp.value);if(m&&!unit.value.trim())unit.value=m.unit||''});
  tr.querySelector('.mr-remove').onclick=()=>{if(byId('mrLines').children.length<=1)return toast('В заявке должна быть хотя бы одна позиция');tr.remove()};
  return tr;
 }
 function addLine(line){byId('mrLines').append(lineElement(line))}
 function nextNumber(){const r=all(),y=today().slice(0,4);const existing=r.map(x=>{const m=String(x.number||'').match(new RegExp(`^ЗК-${y}-(\\d+)$`));return m?Number(m[1]):0});const n=Math.max(0,...existing,Number(DEMO.nextPurchaseRequest||0))+1;DEMO.nextPurchaseRequest=n;return `ЗК-${y}-${String(n).padStart(3,'0')}`}
 function renderTable(id,forManager){
  const target=byId(id);if(!target)return;
  const requests=all().slice().sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')||String(b.number).localeCompare(String(a.number),'ru'));
  const summary=byId(forManager?'directorMaterialSummary':'engineerMaterialSummary');
  const pending=requests.filter(r=>stateOf(r)==='На рассмотрении').length;
  const revision=requests.filter(r=>stateOf(r)==='Возвращена на доработку').length;
  if(summary)summary.textContent=`Всего заявок: ${requests.length}. На рассмотрении: ${pending}. На доработке: ${revision}. Изменения статусов сохраняются с комментариями и видны в обоих пультах.`;
  target.innerHTML=requests.map(r=>{
   const decision=lastDecision(r),status=stateOf(r);
   const date=decision?`<div class="note">${safe(stampLabel(decision.at))}</div>`:'';
   const note=decision?`<div class="mr-lastcomment">${safe(decision.by||'')}: ${safe(decision.comment||'')}</div>`:'';
   const actions=`<button type="button" data-mr-view="${safe(r.id)}">Просмотр</button><button type="button" data-mr-print="${safe(r.id)}">Печать</button>`;
   const edit=(!forManager&&canEdit(r))?`<button type="button" data-mr-edit="${safe(r.id)}">${status==='Возвращена на доработку'?'Доработать':'Изменить'}</button>`:'';
   const decide=forManager?`<button type="button" class="primary" data-mr-decide="${safe(r.id)}">Изменить статус</button>`:'';
    const receiving=['Согласована к закупке','В закупке','Закуплена'].includes(status)?`<button type="button" data-v48-to-receipt="${safe(r.id)}">Оформить приход</button>`:'';
   return `<tr><td><b>${safe(r.number)}</b><br><span class="note">${safe(dateLabel(r.date))}</span></td><td>${safe(r.address||'—')}<br><span class="note">${safe(r.purpose||'')}</span></td><td>${safe(r.lines.length)} поз.<br><span class="note">${safe(v48PurchaseBrief(r))}<br>${safe(r.priority==='urgent'?'Срочная':'Плановая')}${r.needBy?' · к '+safe(dateLabel(r.needBy)):''}</span></td><td><span class="badge mr-status ${statusClass(status)}">${safe(status)}</span>${date}${note}</td><td><div class="mr-actions">${actions}${edit}${decide}${receiving}</div></td></tr>`;
  }).join('')||`<tr><td colspan="5">Заявок на закупку пока нет. ${forManager?'Они появятся после оформления главным инженером.':'Нажмите «+ Заявка на закупку».'}</td></tr>`;
 }
 function renderAll(){renderTable('engineerMaterialsRows',false);renderTable('directorMaterialsRows',true);const metric=byId('directorMaterialCount');if(metric)metric.textContent=String(all().length)}
 function openCreate(id){
  const r=all().find(r=>r.id===id);if(r&&!canEdit(r))return toast('Изменение заявки с текущим статусом запрещено. Для возобновления обратитесь к руководителю.');editingId=r?r.id:null;
  byId('mrEditorTitle').textContent=r?'Изменить заявку на закупку '+r.number:'Новая заявка на закупку материалов';
  byId('mrDate').value=r?.date||today();byId('mrNeedBy').value=r?.needBy||'';
  byId('mrPriority').value=r?.priority||'normal';byId('mrAddress').value=r?.address||'';
  byId('mrPurpose').value=r?.purpose||'';byId('mrReason').value=r?.reason||'';byId('mrNote').value=r?.note||'';
  byId('mrLines').replaceChildren();for(const l of (r?.lines?.length?r.lines:[{}]))addLine(l);
  byId('mrEditorError').textContent='';byId('mrEditor').showModal();
 }
 function formData(){
  const date=byId('mrDate').value, needBy=byId('mrNeedBy').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Укажите дату заявки');
  if(needBy&&needBy<date)throw Error('Дата потребности не может быть раньше даты заявки');
  const address=byId('mrAddress').value.trim(),purpose=byId('mrPurpose').value.trim();
  if(!address)throw Error('Укажите объект или назначение материалов');
  if(!purpose)throw Error('Укажите работы, для которых необходима закупка');
  const reason=byId('mrReason').value.trim();if(!reason)throw Error('Укажите причину необходимости закупки');
  const lines=[...byId('mrLines').querySelectorAll('tr')].map(tr=>{
   const name=tr.querySelector('.mr-name').value.trim(),unit=tr.querySelector('.mr-unit').value.trim(),qty=qtyValue(tr.querySelector('.mr-qty').value);
   if(!name||!unit||!Number.isFinite(qty))throw Error('Заполните наименование, единицу и положительное количество у каждой позиции');
   const catalogItem=findCatalog(name);return {materialId:catalogItem?.id??'',name,unit,qty};
  });
  if(!lines.length)throw Error('Добавьте хотя бы один материал');
  const seen=new Set();for(const l of lines){const key=l.name.toLowerCase()+'|'+l.unit.toLowerCase();if(seen.has(key))throw Error(`Материал «${l.name}» указан дважды — объедините количество`);seen.add(key)}
  return {date,needBy,address,purpose,reason,priority:byId('mrPriority').value==='urgent'?'urgent':'normal',note:byId('mrNote').value.trim(),lines};
 }
 byId('mrForm').addEventListener('submit',e=>{
  e.preventDefault();try{
   const fields=formData(),r=all().find(x=>x.id===editingId),now=new Date().toISOString();
   if(r){
    if(!canEdit(r))throw Error('Нельзя изменить заявку после согласования или отклонения.');
    const isRevision=stateOf(r)==='Возвращена на доработку';
    Object.assign(r,fields,{updatedAt:now});
    if(isRevision){
      const event={from:r.status,to:'На рассмотрении',comment:'Заявка доработана и повторно направлена на рассмотрение руководителю.',by:'Главный инженер',at:now};
      if(!Array.isArray(r.statusHistory))r.statusHistory=[];r.statusHistory.push(event);r.status='На рассмотрении';
    }
   }else{
    const id='mr-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
    all().push({id,number:nextNumber(),...fields,createdAt:now,status:'На рассмотрении',authorRole:'Главный инженер',statusHistory:[{from:'',to:'На рассмотрении',comment:'Заявка создана и направлена на рассмотрение руководителю.',by:'Главный инженер',at:now}]});
   }
   persistDemo();byId('mrEditor').close();renderAll();toast(r?'Заявка сохранена и актуализирована':'Заявка на закупку создана и направлена руководителю');
  }catch(err){byId('mrEditorError').textContent=err.message}
 });
 function openDecision(id){
  const r=all().find(x=>x.id===id);if(!r)return toast('Заявка не найдена');
  decisionId=id;byId('mrDecisionTitle').textContent=`Решение руководителя по заявке ${r.number}`;
  byId('mrCurrentStatus').textContent=stateOf(r);
  byId('mrDecisionStatus').innerHTML=STATES.filter(x=>x!==stateOf(r)).map(x=>`<option value="${safe(x)}">${safe(x)}</option>`).join('');
  byId('mrDecisionComment').value='';byId('mrDecisionError').textContent='';byId('mrDecisionDialog').showModal();
 }
 byId('mrDecisionForm').addEventListener('submit',e=>{
  e.preventDefault();const r=all().find(x=>x.id===decisionId);if(!r)return;
  const target=byId('mrDecisionStatus').value,comment=byId('mrDecisionComment').value.trim();
  if(!STATES.includes(target)||target===stateOf(r)){byId('mrDecisionError').textContent='Выберите новый статус';return}
  if(comment.length<5){byId('mrDecisionError').textContent='Добавьте комментарий к решению (не менее 5 символов)';return}
  const now=new Date().toISOString();if(!Array.isArray(r.statusHistory))r.statusHistory=[];
  r.statusHistory.push({from:stateOf(r),to:target,comment,by:'Руководитель',at:now});
  r.status=target;r.updatedAt=now;persistDemo();byId('mrDecisionDialog').close();renderAll();toast(`Статус заявки ${r.number} изменён: ${target}`);
 });
 function viewRequest(id){const r=all().find(x=>x.id===id);if(!r)return toast('Заявка не найдена');selectedId=id;
  const status=stateOf(r),decision=lastDecision(r);
  byId('mrViewTitle').textContent=`Заявка на закупку № ${r.number}`;
  byId('mrViewContent').innerHTML=`<div class="mr-detailgrid"><div><b>Дата:</b> ${safe(dateLabel(r.date))}</div><div><b>Требуется к:</b> ${safe(dateLabel(r.needBy))}</div><div><b>Приоритет:</b> ${r.priority==='urgent'?'Срочная':'Плановая'}</div><div><b>Текущий статус:</b> <span class="badge mr-status ${statusClass(status)}">${safe(status)}</span></div></div>${decision?`<div class="mr-decision-note"><b>Последнее решение:</b> ${safe(decision.by||'—')} · ${safe(stampLabel(decision.at))}<p>${safe(decision.comment||'—')}</p></div>`:''}<p><b>Поставка на склад:</b> ${safe(v48PurchaseBrief(r))}</p><p><b>Объект / участок:</b> ${safe(r.address)}</p><p><b>Работы, для которых нужна закупка:</b> ${safe(r.purpose)}</p><p><b>Причина закупки:</b> ${safe(r.reason||'—')}</p><div class="scroll"><table><thead><tr><th>№</th><th>Наименование</th><th>Ед.</th><th>Количество</th></tr></thead><tbody>${r.lines.map((l,i)=>`<tr><td>${i+1}</td><td>${safe(l.name)}</td><td>${safe(l.unit)}</td><td>${humanQty(l.qty)}</td></tr>`).join('')}</tbody></table></div>${r.note?`<p><b>Примечание:</b> ${safe(r.note)}</p>`:''}<h3>История статусов и комментариев</h3>${historyHTML(r)}<p class="note">Решения в этой демоверсии учебные. Даже статус «Закуплена» не подтверждает реальную оплату, поставку или приход на склад.</p>`;
  byId('mrViewer').showModal();
 }
 function printRequest(id){const r=all().find(x=>x.id===id);if(!r)return toast('Заявка не найдена');
  const w=window.open('','_blank');if(!w)return toast('Разрешите браузеру открыть окно печати');
  const rows=r.lines.map((l,i)=>`<tr><td>${i+1}</td><td>${safe(l.name)}</td><td>${safe(l.unit)}</td><td class="right">${humanQty(l.qty)}</td></tr>`).join('');
  w.document.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Заявка на закупку ${safe(r.number)}</title><style>@page{size:A4;margin:17mm}body{font:11pt "Times New Roman",serif;color:#111}h1{font-size:17pt;text-align:center;margin:30px 0 12px}header{border-bottom:2px solid #315c45;padding-bottom:10px}header strong{font-size:15pt}.sub{font-size:10pt;color:#555}p{line-height:1.4}table{width:100%;border-collapse:collapse;margin:18px 0;font-size:11pt}th,td{border:1px solid #666;padding:8px;vertical-align:top}th{background:#eee}.right{text-align:right}.sign{margin:45px 0 0;display:flex;justify-content:space-between;gap:20px}.sign>div{flex:1}.sign span{display:block;border-bottom:1px solid #555;margin-top:30px}.foot{margin-top:20px;font-size:9pt;color:#666}@media print{button{display:none!important}}</style></head><body><header><strong>ООО «ЖилИнтерСфера»</strong><div class="sub">Служба эксплуатации · внутренний документ</div></header><h1>ЗАЯВКА НА ЗАКУПКУ МАТЕРИАЛОВ<br>№ ${safe(r.number)}</h1><p><b>Дата составления:</b> ${safe(dateLabel(r.date))} &nbsp;&nbsp; <b>Приобрести к:</b> ${safe(dateLabel(r.needBy))}</p><p><b>Приоритет:</b> ${r.priority==='urgent'?'Срочная':'Плановая'}</p><p><b>Текущий статус:</b> ${safe(stateOf(r))}</p><p><b>Последнее решение:</b> ${safe(lastDecision(r)?.comment||'—')} (${safe(lastDecision(r)?.by||'—')}, ${safe(stampLabel(lastDecision(r)?.at))})</p><p><b>Объект / участок:</b> ${safe(r.address)}</p><p><b>Работы, для которых нужна закупка:</b> ${safe(r.purpose)}</p><p><b>Причина закупки:</b> ${safe(r.reason||'—')}</p><table><thead><tr><th style="width:8%">№</th><th>Наименование материала</th><th style="width:15%">Ед. изм.</th><th style="width:16%">Количество</th></tr></thead><tbody>${rows}</tbody></table>${r.note?`<p><b>Примечание:</b> ${safe(r.note)}</p>`:''}<h3>История решений</h3><table><thead><tr><th>Дата</th><th>Должность</th><th>Статус</th><th>Комментарий</th></tr></thead><tbody>${(r.statusHistory||[]).map(x=>`<tr><td>${safe(stampLabel(x.at))}</td><td>${safe(x.by)}</td><td>${safe(x.to)}</td><td>${safe(x.comment)}</td></tr>`).join('')||'<tr><td colspan="4">История отсутствует</td></tr>'}</tbody></table><div class="sign"><div>Составил: Главный инженер<span></span><small>Подпись / ФИО</small></div><div>Рассмотрел: Руководитель<span></span><small>Подпись / ФИО</small></div></div><p class="foot">Демонстрационный документ: сведения о решении внесены в локальную демоверсию; подлинность подписей не подтверждена. Заказ поставщику не оформлен.</p><button onclick="window.print()">Печать / PDF</button></body></html>`);
  w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},300);
 }
 function printRegister(){const r=all().slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));const w=window.open('','_blank');if(!w)return toast('Разрешите окно печати');
  w.document.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Реестр заявок на закупку материалов</title><style>@page{size:A4 landscape;margin:12mm}body{font:10pt Arial}h1{font-size:17pt}table{width:100%;border-collapse:collapse;font-size:9pt}td,th{border:1px solid #aaa;padding:7px;vertical-align:top}th{background:#eee}tr{break-inside:avoid}@media print{button{display:none}}</style></head><body><h1>ООО «ЖилИнтерСфера» — Реестр заявок на закупку материалов</h1><p>Пульт руководителя · Учебные заявки на закупку · Всего: ${r.length}</p><table><thead><tr><th>Номер</th><th>Дата</th><th>Объект / участок</th><th>Для каких работ</th><th>Причина закупки</th><th>Срок</th><th>Приоритет</th><th>Статус</th><th>Последний комментарий руководителя</th><th>Позиции</th></tr></thead><tbody>${r.map(x=>`<tr><td>${safe(x.number)}</td><td>${safe(dateLabel(x.date))}</td><td>${safe(x.address)}</td><td>${safe(x.purpose)}</td><td>${safe(x.reason||'—')}</td><td>${safe(dateLabel(x.needBy))}</td><td>${x.priority==='urgent'?'Срочная':'Плановая'}</td><td>${safe(stateOf(x))}</td><td>${safe(lastDecision(x)?.comment||'—')}</td><td>${safe(x.lines.map(l=>`${l.name}: ${humanQty(l.qty)} ${l.unit}`).join('; '))}</td></tr>`).join('')}</tbody></table><p>Заявки предназначены для рассмотрения закупки; сами по себе не создают заказ поставщику и складские движения.</p><button onclick="window.print()">Печать / PDF</button></body></html>`);w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch{}},300);
 }
 byId('mrNew').onclick=()=>openCreate(null);
 byId('mrAddLine').onclick=()=>addLine({});
 byId('mrEditorCancel').onclick=()=>byId('mrEditor').close();
 byId('mrViewerClose').onclick=()=>byId('mrViewer').close();
 byId('mrViewerPrint').onclick=()=>printRequest(selectedId);
 byId('mrDecisionCancel').onclick=()=>byId('mrDecisionDialog').close();
 byId('directorMaterialsPrintAll').onclick=printRegister;
 for(const id of ['engineerMaterialsRows','directorMaterialsRows'])byId(id).addEventListener('click',e=>{
  const b=e.target.closest('[data-mr-view],[data-mr-print],[data-mr-edit],[data-mr-decide]');if(!b)return;
  if(b.dataset.mrView)viewRequest(b.dataset.mrView);
  if(b.dataset.mrPrint)printRequest(b.dataset.mrPrint);
  if(b.dataset.mrEdit)openCreate(b.dataset.mrEdit);
  if(b.dataset.mrDecide)openDecision(b.dataset.mrDecide);
 });
 document.querySelectorAll('[data-role-pult],nav [data-tab="pults"]').forEach(b=>b.addEventListener('click',renderAll));
 byId('mrCatalog').innerHTML=catalog().map(m=>`<option value="${safe(m.name)}"></option>`).join('');
 renderAll();
})();

