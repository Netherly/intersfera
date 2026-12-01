
// v41: cross-section final QA — reconcile historic paid/order links, correctly aggregate
// multiple work orders per ADS, and remove obsolete duplicate-act and paid-kind controls.
(()=>{
 'use strict';
 const q=s=>document.querySelector(s);
 const clean=v=>String(v??'');
 const safe=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>num(Math.round((Number(v)||0)*100)/100)+' ₽';
 const all=()=>Array.isArray(DEMO.paidRequests)?DEMO.paidRequests.filter(x=>!x.adsArchived):[];
 const isOrder=d=>d&&d.type==='order';
 const ordersOf=r=>{
   if(!r)return [];
   return (DEMO.documents||[]).filter(d=>isOrder(d)&&(
     (r.orderId!=null&&clean(d.id)===clean(r.orderId)) ||
     (d.paidRequestId!=null&&clean(d.paidRequestId)===clean(r.id)) ||
     (!r.conversion&&r.adsRequestId&&d.request_id&&clean(d.request_id)===clean(r.adsRequestId))
   ));
 };
 const findPaid=r=>all().find(x=>clean(x.id)===clean(r?.id));
 // Repair ONLY unambiguous legacy links. No new documents and no changed work stages.
 function repairLinks(){
   let changed=false;
   for(const r of all()){
     const docs=ordersOf(r),old=(DEMO.documents||[]).find(d=>isOrder(d)&&clean(d.id)===clean(r.orderId));
     if(!old&&docs.length===1){
       const d=docs[0];
       if(d.paidRequestId==null||clean(d.paidRequestId)===clean(r.id)){
         r.orderId=d.id;
         if(d.paidRequestId==null)d.paidRequestId=r.id;
         changed=true;
       }
     }else if(old&&old.paidRequestId==null){
       old.paidRequestId=r.id;changed=true;
     }
   }
   if(changed)persistDemo();
   return changed;
 }
 repairLinks();
 const requested=r=>ordersOf(r);
 const paidTotal=r=>(Number(r.agreed?.total)||0);
 const paidCount=r=>(r.payments||[]).reduce((a,x)=>a+(Number(x.sum)||0),0);
 const remainder=r=>Math.max(0,Math.round((paidTotal(r)-paidCount(r))*100)/100);
 const workState=r=>{
   if(!r.agreed)return requested(r).length&&requested(r).every(o=>o.stage==='closed')?'Работы выполнены — стоимость не согласована':r.lines?.length?'Ожидает согласования стоимости':'Расчёт не заполнен';
   const os=requested(r);
   if(!os.length)return 'Стоимость согласована · нет наряда';
   if(os.every(o=>o.stage==='closed'))return 'Все наряды закрыты в СЭД';
   if(os.some(o=>o.stage==='completed'))return 'Есть результаты на проверке';
   if(os.some(o=>['issued','inwork'].includes(o.stage)))return 'Есть наряды в работе';
   return 'Наряды оформлены · ожидают выдачи';
 };
 const filters={
   all:r=>true,
   draft:r=>!r.agreed,
   noorder:r=>r.agreed&&!requested(r).length,
   active:r=>r.agreed&&requested(r).length&&requested(r).some(o=>o.stage!=='closed'),
   done:r=>requested(r).length&&requested(r).every(o=>o.stage==='closed'),
   debt:r=>r.agreed&&requested(r).length&&requested(r).every(o=>o.stage==='closed')&&remainder(r)>0,
   settled:r=>r.agreed&&remainder(r)===0
 };
 const fullCount=r=>requested(r).filter(o=>o.stage==='closed').length+'/'+requested(r).length;
 function renderQA(){
   const rows=all(), filter=q('#paidFilter')?.value||'all',search=(q('#paidSearch')?.value||'').toLowerCase().trim();
   const groups=[
     ['Нужны расчёт / согласование','draft'],['Согласованы · без наряда','noorder'],
     ['Наряды в процессе','active'],['Выполнены · остаток оплаты','debt']
   ];
   const metrics=q('#paidMetrics');if(!metrics)return;
   metrics.innerHTML=groups.map(([title,f])=>`<button type="button" class="metric paid-v38-kpi ${filter===f?'paid-v38-active':''}" data-v38-filter="${f}" title="Показать соответствующие заявки"><span>${safe(title)}</span><strong>${rows.filter(filters[f]).length}</strong><span class="paid-v38-tip">Показать заявки</span></button>`).join('');
   const agreed=rows.reduce((sum,r)=>sum+paidTotal(r),0),noted=rows.reduce((sum,r)=>sum+paidCount(r),0);
   q('#paidV38Amounts').textContent='Согласовано: '+money(agreed)+' · Ручные отметки об оплате по документам: '+money(noted)+' · Без передачи в бухгалтерию';
   const included=rows.filter(r=>(filters[filter]||filters.all)(r)&&(!search||[
     r.number,r.adsRequestId,v57PaidIntakeLabel(r),r.address,r.client,r.employee,r.note,...requested(r).map(o=>o.number)
   ].join(' ').toLowerCase().includes(search)));
   q('#paidRows').innerHTML=included.map(r=>{
     const os=requested(r),primary=os.find(o=>clean(o.id)===clean(r.orderId))||os[0];
     const source=safe(v57PaidIntakeLabel(r));
     const lines=(r.lines||[]).map(l=>safe(l.name)+' × '+safe(l.qty)).join('<br>')||'<span class="note">Работы пока не выбраны</span>';
     const stages=os.map(o=>safe(o.number)+' · '+safe(({draft:'Не выдан',issued:'Выдан',inwork:'В работе',completed:'На проверке',closed:'Закрыт'})[o.stage]||o.stage)).join('<br>');
     const balance=remainder(r);
     return `<tr><td><b>${safe(r.number)}</b><br><span class="note">${source}</span><br>${safe(r.address||r.adsAddress||'Адрес не указан')}</td>`+
       `<td>${safe(r.client||'Заказчик не указан')}<br><span class="note">${lines}</span></td>`+
       `<td><b>${r.agreed?money(paidTotal(r)):'Не согласовано'}</b><br><span class="note">${r.agreed?'Цена зафиксирована':'Можно редактировать расчёт'}</span></td>`+
       `<td><span class="badge">${safe(workState(r))}</span>${os.length>1?'<br><small>Закрыто нарядов '+fullCount(r)+'</small>':''}${os.length?'<br>'+stages:''}</td>`+
       `<td>${r.agreed?money(paidCount(r))+' учтено<br><span class="note">Осталось '+money(balance)+'</span>':'—'}<br><span class="note">${r.agreed?(balance===0?'Оплата учтена по документам':paidCount(r)>0?'Частично учтено':'Нет отметок об оплате'):'Расчёт не согласован'}</span></td>`+
       `<td class="paid-v38-actions"><button class="primary" data-v38-paid="${safe(r.id)}">Открыть расчёт</button>${primary?` <button data-v38-order="${safe(primary.id)}">Открыть наряд</button>`:''}</td></tr>`;
   }).join('')||'<tr><td colspan="6">По выбранному фильтру заявок нет.</td></tr>';
   q('#paidV38Count').textContent='Показано '+included.length+' из '+rows.length+' активных карточек. Архивные расчёты не включены.';
 }
 const previousRender=renderPaid;
 renderPaid=function(){repairLinks();previousRender();renderQA();};
 const select=q('#paidFilter'),search=q('#paidSearch'),metrics=q('#paidMetrics');
 select.onchange=renderPaid;search.oninput=renderPaid;
 // Capture clicks before v38's earlier listener, which used obsolete single-order counters.
 metrics.addEventListener('click',e=>{
   const b=e.target.closest('[data-v38-filter]');if(!b)return;
   e.preventDefault();e.stopImmediatePropagation();
   select.value=select.value===b.dataset.v38Filter?'all':b.dataset.v38Filter;
   renderQA();
 },true);
 q('nav [data-tab="paid"]').addEventListener('click',()=>{repairLinks();renderQA();});

 // Single coherent view: remove duplicate "Платная" tile, retaining the calculation number.
 const previousCard=showOrderCard;
 showOrderCard=function(id){
   const result=previousCard(id);
   const o=DEMO.documents.find(d=>isOrder(d)&&clean(d.id)===clean(id));
   const badge=q('#v39PaidSource');
   if(o&&badge&&o.workKind==='paid'){
     const pay=v56PaidForDocument(DEMO,o);
     badge.remove();
     const title=[...q('#v26Overview')?.querySelectorAll('.v26-label')||[]].find(el=>el.textContent.trim()==='Вид работ наряда');
     if(pay&&title){
       const box=title.parentElement;box.querySelector('#v41PaidNumber')?.remove();
       const small=document.createElement('small');small.id='v41PaidNumber';
       small.textContent='Расчёт '+pay.number;small.className='v41-order-note';box.append(small);
     }
   }else if(badge){
     const heading=badge.querySelector('.v26-label');if(heading)heading.textContent='Связь с платной заявкой';
   }
   const legacy=q('#createCompletionForOrder');
   if(legacy)legacy.hidden=true; // completion is now registered through the single accepted-result workflow
   return result;
 };

 // In a rare legacy case where one ADS has several work orders, the paid card must
 // not claim completion just because its primary order is closed. Show all orders.
 const list=document.createElement('section');list.id='v41Orders';list.className='v41-orders';list.hidden=true;
 q('#v40PaidNext').after(list);
 const previousDraw=paidDraw;
 paidDraw=function(){previousDraw();paintLinked();};
 const previousOpen=openPaid;
 openPaid=function(id){repairLinks();previousOpen(id);paintLinked();};
 function paintLinked(){
   const r=paidEditing;if(!r)return;
   const os=requested(r);list.hidden=os.length<2;
   list.innerHTML=os.length<2?'':`<b>Связанные наряды по одной заявке (${os.length})</b><p class="note">${os.filter(o=>o.stage==='closed').length} из ${os.length} закрыто в СЭД. Полное выполнение определяется по всем нарядам, а не по одному.</p>`+
     os.map(o=>`<div class="v41-order-line"><span>${safe(o.number)} · ${safe(({draft:'Не выдан',issued:'Выдан',inwork:'В работе',completed:'На проверке',closed:'Закрыт'})[o.stage]||o.stage)}</span><button type="button" data-v41-open="${safe(o.id)}">Открыть</button></div>`).join('');
   const heading=q('#v40PaidNext h3'),description=q('#v40PaidNext p'),action=q('#v40PaidAction');
   if(r.agreed&&os.length>1&&os.some(o=>o.stage!=='closed')){
     if(heading)heading.textContent='Нужно завершить все связанные наряды';
     if(description)description.textContent='По этой заявке несколько заказ-нарядов. Откройте незакрытый документ из списка ниже; только после закрытия всех нарядов заявка считается выполненной в СЭД.';
     action.textContent='Открыть незакрытый наряд';action.disabled=false;
   }
   const invalidLink=r.orderId!=null&&!DEMO.documents.some(d=>isOrder(d)&&clean(d.id)===clean(r.orderId));
   if(invalidLink){
     list.hidden=false;list.insertAdjacentHTML('afterbegin','<p class="v41-integrity"><b>Проверьте связь:</b> наряд из платного расчёта не найден. Не создавайте повторный документ; сначала восстановите данные из резервной копии.</p>');
     action.disabled=true;
   }
 }
 q('#v41Orders').addEventListener('click',e=>{
   const b=e.target.closest('[data-v41-open]');if(!b)return;
   const id=Number(b.dataset.v41Open);
   showOrderCard(id);
   const back=q('#orderCardDialog > .row > button');if(back)back.textContent='Вернуться к платной заявке';
 });
 q('#v40PaidNext').addEventListener('click',e=>{
   if(!e.target.closest('#v40PaidAction'))return;
   const r=paidEditing;if(!r)return;
   const os=requested(r);
   const invalid=r.orderId!=null&&!DEMO.documents.some(d=>isOrder(d)&&clean(d.id)===clean(r.orderId));
   if(invalid){e.preventDefault();e.stopImmediatePropagation();paintLinked();return;}
   if(r.agreed&&os.length>1&&os.some(o=>o.stage!=='closed')){
     e.preventDefault();e.stopImmediatePropagation();
     const target=os.find(o=>o.stage!=='closed');
     if(target){showOrderCard(target.id);const back=q('#orderCardDialog > .row > button');if(back)back.textContent='Вернуться к платной заявке';}
   }
 },true);
 // Refresh all linked counters when a nested order dialog closes, using shared data.
 for(const id of ['orderCardDialog','visitDialog','simpleReview','executorPacketDialog','docEditor']){
   q('#'+id)?.addEventListener('close',()=>{if(q('#paidDialog').open){renderPaid();paintLinked();}});
 }
 const style=document.createElement('style');style.textContent=`
  #createCompletionForOrder{display:none!important}
  #v41Orders{padding:13px 16px;margin:12px 0 16px;border:1px solid #cbdcd1;border-radius:10px;background:#f6faf7}
  #v41Orders[hidden]{display:none!important}
  .v41-order-line{display:flex;gap:12px;align-items:center;justify-content:space-between;border-top:1px solid #dce9df;padding:6px 0}
  .v41-order-line button{padding:6px 12px}
  .v41-order-note{display:block;color:#527363;margin-top:4px;font-size:12px}
  .v41-integrity{border:1px solid #cd8e54;background:#fff6e9;padding:12px;border-radius:8px;color:#784615}
  @media(max-width:700px){.v41-order-line{align-items:flex-start;flex-direction:column}}
 `;document.head.append(style);
 renderQA();
 document.title='СЭД ЖИС ТО · v43 — Инвентаризация склада';
 const headerLine=q('header p');if(headerLine)headerLine.textContent='Система единого документооборота · v46 (локальная демоверсия)';
 window.SED_v41={audit:true,multipleOrderStatus:true,linkedOrdersRepair:true};
})();

// --- v43: warehouse inventory; separate counting, engineer review, director approval, and posting ---
let v43OpenedInventory=null;
const V43_STATUS={draft:'Черновик пересчёта',submitted:'Ожидает проверки главного инженера',checked:'Ожидает утверждения руководителем',approved:'Утверждена — ожидает проведения',posted:'Проведена',cancelled:'Аннулирована'};
const v43Round=v=>Math.round((Number(v)+Number.EPSILON)*1e6)/1e6;
function v43CanCount(){return hasPermission(DEMO,demoRole,'stock.receive')}
function v43InvList(){return DEMO.stockInventories||[]}
function v43InvById(id){return v43InvList().find(x=>x.id===id)}
function v43InvSnapshot(model){return {signature:stockStateSignature(model),length:(model.movements||[]).length}}
function v43InvStable(model,inv){const now=v43InvSnapshot(model);return now.signature===inv.snapshot.signature && now.length===inv.snapshot.length}
function v43InvDiff(line){return line.actual===null||line.actual===undefined?null:v43Round(line.actual-line.book)}
function v43InvChanges(inv){return inv.lines.filter(x=>{let d=v43InvDiff(x);return d!==null&&Math.abs(d)>1e-7})}
function v43InvAudit(inv,event,comment=''){inv.history??=[];inv.history.push({at:new Date().toISOString(),who:staffIdentity(demoRole),role:demoRole,event,comment})}
function v43InvSave(model){v42SaveWorking(model)}
function v43Alert(msg){const el=$('#inventoryAlert');el.textContent=msg;el.classList.toggle('hidden',!msg);if(msg){$('#inventoryDialog').scrollTop=0}}
function v43InventoryOpen(id){const inv=v43InvById(id);if(!inv)return toast('Опись не найдена');v43OpenedInventory=id;$('#inventoryDecisionComment').value='';v43Alert('');v43RenderInventoryDialog();$('#inventoryDialog').showModal()}
function v43RenderInventoryList(){const box=$('#stockInventoryPanel');if(!box||warehouseTab!=='inventory')return;$('#inventoryRole').value=demoRole;const list=v43InvList().slice().reverse(),filter=$('#inventoryStatusFilter').value,filtered=list.filter(x=>filter==='all'||filter==='posted'&&x.status==='posted'||filter==='active'&&!['posted','cancelled'].includes(x.status));const opened=list.filter(x=>!['posted','cancelled'].includes(x.status));const pending=list.filter(x=>x.status==='submitted'||x.status==='checked'||x.status==='approved');const changes=list.filter(x=>x.status==='approved'&&v43InvChanges(x).length);cards('#inventorySummary',[['Всего опиcей',list.length],['В работе',opened.length],['На проверке / проведении',pending.length],['С расхождениями к проведению',changes.length]]);
 $('#inventoryList').innerHTML=filtered.length?filtered.map(x=>{const ch=v43InvChanges(x),missing=x.lines.filter(l=>l.actual===null||l.actual===undefined).length;return `<div class="v43-doc"><div><b>${esc(x.number)}</b> · ${date(x.date)} <span class="v43-chip">${esc(V43_STATUS[x.status]||x.status)}</span><div class="note">Позиций: ${x.lines.length}; не пересчитано: ${missing}; расхождений: ${ch.length} · Создал: ${esc(x.createdBy)}</div></div><button type="button" data-open-inventory="${esc(x.id)}">Открыть опись</button></div>`}).join(''):'<p class="note">По выбранному состоянию инвентаризаций пока нет.</p>';
 $('#inventoryNew').disabled=!v43CanCount();$('#inventoryNew').title=v43CanCount()?'Создать новую опись':'Фактические остатки фиксирует делопроизводитель службы эксплуатации или заместитель';}
$('#inventoryStatusFilter').onchange=v43RenderInventoryList;
$('#inventoryRole').onchange=()=>{demoRole=$('#inventoryRole').value;$('#demoRole').value=demoRole;renderDrafts();v43RenderInventoryList()};
$('#inventoryList').addEventListener('click',e=>{const b=e.target.closest('[data-open-inventory]');if(b)v43InventoryOpen(b.dataset.openInventory)});
$('#inventoryNew').onclick=async()=>{try{
 if(!v43CanCount())throw Error('Инвентаризацию начинает делопроизводитель службы эксплуатации или уполномоченный заместитель');
 if(v43InvList().some(x=>!['posted','cancelled'].includes(x.status)))throw Error('Есть незавершённая инвентаризация. Завершите или аннулируйте её перед созданием новой.');
 const model=structuredClone(DEMO),bal=warehouseBalance(model).materials;if(!bal.length)throw Error('Справочник материалов пуст: сначала добавьте номенклатуру');model.stockInventories??=[];
 const today=v42Today(),year=today.slice(0,4),seq=model.stockInventories.filter(x=>x.number?.startsWith('ИНВ-'+year+'-')).length+1;
 const inv={id:'inv-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),number:'ИНВ-'+year+'-'+String(seq).padStart(4,'0'),date:today,createdAt:new Date().toISOString(),createdBy:staffIdentity(demoRole),basis:'',status:'draft',snapshot:v43InvSnapshot(model),lines:bal.map(x=>({material:x.id,name:x.name,article:x.article||'',unit:x.unit,book:x.warehouse,held:x.held,pending:x.pending,price:x.price,actual:null,reason:''})),history:[]};
 v43InvAudit(inv,'Создана опись');model.stockInventories.push(inv);v43InvSave(model);v43RenderInventoryList();v43InventoryOpen(inv.id)
 }catch(e){alert('Невозможно начать инвентаризацию: '+e.message)}};
function v43RenderInventoryDialog(){const inv=v43InvById(v43OpenedInventory);if(!inv)return;
 $('#inventoryDialogTitle').textContent='Инвентаризационная опись · '+inv.number;
 $('#inventoryDialogSubtitle').textContent='Дата '+date(inv.date)+' · МОЛ: '+inv.createdBy;
 const changes=v43InvChanges(inv),unfilled=inv.lines.filter(x=>x.actual===null||x.actual===undefined).length,stable=v43InvStable(DEMO,inv);
 $('#inventoryState').innerHTML=`<b>${esc(V43_STATUS[inv.status]||inv.status)}</b> · Всего ${inv.lines.length} позиций · Не пересчитано: <b>${unfilled}</b> · Расхождения: <b>${changes.length}</b> · Оценка расхождений: <b>${num(changes.reduce((s,x)=>s+v43InvDiff(x)*x.price,0))} ₽</b><br><span class="note">${inv.status==='posted'?'Результат проведён в складском регистре; история корректировок сохранена.':stable?'Движений склада после создания описи не было.':'После создания описи обнаружены складские движения: для корректировки остатков нужна новая опись.'}</span><div class="note" style="margin-top:6px">${inv.history.map(h=>`${new Date(h.at).toLocaleString('ru-RU')} · ${esc(h.who)} · ${esc(h.event)}${h.comment?' — '+esc(h.comment):''}`).join('<br>')}</div>`;
 const editable=inv.status==='draft'&&v43CanCount();$('#inventoryEditor').classList.toggle('hidden',!['draft','submitted','checked','approved','posted','cancelled'].includes(inv.status));$('#inventoryBasis').value=inv.basis||'';$('#inventoryBasis').disabled=!editable;
 $('#inventoryRows').innerHTML=inv.lines.map(x=>{const delta=v43InvDiff(x);return `<tr data-inv-row="${esc(x.material)}"><td><b>${esc(x.name)}</b><div class="note">${esc(x.article)} · ${esc(x.unit)}</div></td><td>${num(x.book)}</td><td>${num(x.held)}</td><td>${editable?`<input data-inv-actual type="text" inputmode="decimal" placeholder="В т. ч. 0" value="${x.actual===null||x.actual===undefined?'':String(x.actual)}">`:`<b>${x.actual===null||x.actual===undefined?'—':num(x.actual)}</b>`}</td><td data-inv-diff class="${delta===null?'v43-empty':delta>0?'positive':delta<0?'negative':''}">${delta===null?'Не подсчитано':(delta>0?'+':'')+num(delta)}</td><td>${editable?`<textarea data-inv-reason maxlength="900" placeholder="Обязательна при расхождении">${esc(x.reason||'')}</textarea>`:esc(x.reason||'—')}</td></tr>`}).join('');
 $('#inventoryLiveSummary').textContent='Для сдачи на проверку внесите количество по каждой позиции и причины всех расхождений. Учётные остатки на этом этапе не изменяются.';
 $('#inventoryDecision').classList.toggle('hidden',!(['submitted','checked'].includes(inv.status)||inv.status==='draft'&&v43CanCount()));
 const buttons=[];
 function button(name,action,primary=false){buttons.push(`<button type="button" data-inventory-action="${action}" ${primary?'class="primary"':''}>${name}</button>`)}
 if(inv.status==='draft'&&editable){button('Сохранить черновик','save');button('Передать главному инженеру','submit',true);button('Аннулировать опись','cancel')}
 if(inv.status==='submitted'&&demoRole==='engineer'){button('Проверить и передать руководителю','check',true);button('Вернуть на пересчёт','return')}
 if(inv.status==='checked'&&demoRole==='director'){button('Утвердить опись','approve',true);button('Вернуть на пересчёт','return')}
 if(inv.status==='approved'&&v43CanCount()){button(changes.length?'Провести расхождения':'Завершить без расхождений','post',true)}
 if(['submitted','checked','approved'].includes(inv.status)&&demoRole==='director'){button('Аннулировать опись','cancel')}
 $('#inventoryActions').innerHTML=buttons.join('')||'<span class="note">Доступно только ознакомление. Для следующего этапа выберите соответствующую должность.</span>';
}
$('#inventoryClose').onclick=()=>{$('#inventoryDialog').close();v43OpenedInventory=null;v43RenderInventoryList()};
function v43ReadInventoryForm(inv,model,strict=false){
 if(inv.status!=='draft')throw Error('Изменение описи после передачи на проверку запрещено');
 const basis=$('#inventoryBasis').value.trim();if(basis.length>1200)throw Error('Слишком длинное основание');if(strict&&!basis)throw Error('Укажите основание инвентаризации');inv.basis=basis;
 for(const line of inv.lines){const row=[...$('#inventoryRows').querySelectorAll('[data-inv-row]')].find(x=>x.dataset.invRow===line.material);if(!row)throw Error('Не найдена строка материала '+line.name);const raw=row.querySelector('[data-inv-actual]').value.trim();const reason=row.querySelector('[data-inv-reason]').value.trim();if(reason.length>900)throw Error('Слишком длинный комментарий к материалу '+line.name);if(!raw){if(strict)throw Error('Не указан фактический остаток для «'+line.name+'». Для отсутствующего товара впишите 0.');line.actual=null;line.reason=reason;continue}const actual=v42Number(raw,'Фактическое количество «'+line.name+'»',true);v42WholeUnits(line.unit,actual);const delta=v43Round(actual-line.book);if(strict&&Math.abs(delta)>1e-7&&!reason)throw Error('Поясните расхождение по материалу «'+line.name+'»');line.actual=actual;line.reason=reason;}
}
function v43InvNote(){return $('#inventoryDecisionComment').value.trim()}
$('#inventoryActions').addEventListener('click',async e=>{const b=e.target.closest('[data-inventory-action]');if(!b)return;const action=b.dataset.inventoryAction,orig=v43InvById(v43OpenedInventory);if(!orig)return;try{
 const working=structuredClone(DEMO),inv=(working.stockInventories||[]).find(x=>x.id===orig.id);if(!inv)throw Error('Опись не найдена');let success='';
 if(action==='save'||action==='submit'){
 if(!v43CanCount())throw Error('Недостаточно прав для пересчёта');if(!v43InvStable(working,inv))throw Error('Остатки изменились после начала инвентаризации. Аннулируйте опись и создайте новую.');v43ReadInventoryForm(inv,working,action==='submit');v43InvAudit(inv,action==='save'?'Черновик сохранён':'Передана главному инженеру');if(action==='submit')inv.status='submitted';success=action==='submit'?'Опись передана главному инженеру':'Черновик сохранён';
 }else if(action==='check'){
 if(demoRole!=='engineer'||inv.status!=='submitted')throw Error('Проверку выполняет главный инженер');if(!v43InvStable(working,inv))throw Error('Движения склада изменились. Верните опись на пересчёт.');inv.status='checked';v43InvAudit(inv,'Проверена главным инженером',v43InvNote());success='Передана руководителю';
 }else if(action==='approve'){
 if(demoRole!=='director'||inv.status!=='checked')throw Error('Утверждение выполняет руководитель');if(!v43InvStable(working,inv))throw Error('Движения склада изменились. Верните опись на пересчёт.');if(!v43InvNote())throw Error('Добавьте комментарий руководителя к утверждению');inv.status='approved';v43InvAudit(inv,'Утверждена руководителем',v43InvNote());success='Опись утверждена. Остатки пока не изменены';
 }else if(action==='return'){
 if(!((inv.status==='submitted'&&demoRole==='engineer')||(inv.status==='checked'&&demoRole==='director')))throw Error('Нет права вернуть на пересчёт');if(!v43InvNote())throw Error('Укажите причину возврата');if(!v43InvStable(working,inv))throw Error('Учётные остатки изменились. Аннулируйте прежнюю опись и создайте новую.');inv.status='draft';v43InvAudit(inv,'Возвращена на пересчёт',v43InvNote());success='Возвращена делопроизводителю';
 }else if(action==='cancel'){
 if(!((inv.status==='draft'&&v43CanCount())||(['submitted','checked','approved'].includes(inv.status)&&demoRole==='director')))throw Error('Аннулирование недоступно');if(!v43InvNote())throw Error('Укажите причину аннулирования');inv.status='cancelled';v43InvAudit(inv,'Аннулирована',v43InvNote());success='Опись аннулирована без изменения остатков';
 }else if(action==='post'){
 if(!v43CanCount()||inv.status!=='approved')throw Error('Проведение доступно делопроизводителю после утверждения руководителем');if(!v43InvStable(working,inv))throw Error('На складе произошли движения после начала инвентаризации. Проведение запрещено; обратитесь к руководителю для аннулирования описи.');
 if(!confirm('Провести утверждённые расхождения по '+inv.number+'? Это отдельная учётная корректировка и изменит остатки склада.'))return;
 const changes=v43InvChanges(inv);for(const [idx,line] of changes.entries()){const diff=v43InvDiff(line);if(!line.reason)throw Error('Не указана причина расхождения по '+line.name);const cur=warehouseBalance(working).materials.find(x=>x.id===line.material);if(!cur)throw Error('Материал отсутствует: '+line.name);if(diff<0&&cur.warehouse<Math.abs(diff)-1e-7)throw Error('Недостаточно остатка для корректировки '+line.name);working.movements.push({id:inv.id+'-'+String(idx+1),type:diff>0?'inventory_gain':'inventory_loss',material:line.material,qty:Math.abs(diff),date:v42Today(),employee:staffIdentity(demoRole),order:'',supplier:'',basis:inv.number+' · '+line.reason,inventoryId:inv.id,performedBy:staffIdentity(demoRole)});}
 inv.status='posted';inv.postedAt=new Date().toISOString();inv.postedBy=staffIdentity(demoRole);v43InvAudit(inv,changes.length?'Проведены расхождения в складском регистре':'Инвентаризация завершена без расхождений');success=changes.length?'Корректировка проведена, остатки обновлены':'Инвентаризация завершена без изменений остатков';
 }else return;
 auditOperation(working,'Инвентаризация: '+action,demoRole,action==='post'||action==='save'||action==='submit'?'stock.receive':action==='approve'||action==='cancel'?'delegation.manage':'orders.close',inv.number);
 v43InvSave(working);v43RenderInventoryList();v43Alert('');v43RenderInventoryDialog();v43Alert(success);await refresh();
 }catch(err){v43Alert(err.message)}});
// Live values in an open draft are not posted until explicit save.
$('#inventoryRows').addEventListener('input',e=>{const row=e.target.closest('[data-inv-row]');if(!row)return;const inv=v43InvById(v43OpenedInventory);const line=inv?.lines.find(x=>x.material===row.dataset.invRow);if(!line)return;const val=row.querySelector('[data-inv-actual]').value.trim().replace(',','.');const n=val===''?null:Number(val);const diff=n!==null&&Number.isFinite(n)?v43Round(n-line.book):null;const cell=row.querySelector('[data-inv-diff]');cell.textContent=diff===null?'Не подсчитано':(diff>0?'+':'')+num(diff);cell.className=diff===null?'v43-empty':diff>0?'positive':diff<0?'negative':'';
});
function v43ExportCSV(rows,name){const csv='\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function v43PrintInventory(id,comparison=false){const inv=v43InvById(id);if(!inv)return;const win=window.open('','_blank');if(!win){v43Alert('Разрешите всплывающие окна для печати');return}const title=comparison?'Сличительная ведомость':'Инвентаризационная опись';const fmt=v=>v===null||v===undefined?'':num(v);
 const rows=inv.lines.map((r,i)=>{const diff=v43InvDiff(r);return `<tr><td>${i+1}</td><td>${esc(r.name)}${r.article?'<br>'+esc(r.article):''}</td><td>${esc(r.unit)}</td><td>${fmt(r.book)}</td><td>${comparison?fmt(r.actual):'________________'}</td>${comparison?`<td>${diff===null?'—':(diff>0?'+':'')+num(diff)}</td><td>${esc(r.reason||'—')}</td>`:''}</tr>`}).join('');const extra=comparison?'<th>Разница</th><th>Основание расхождения</th>':'';
 win.document.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title} ${esc(inv.number)}</title><style>body{font:13px Arial,sans-serif;padding:22px;color:#182d24}h1{font-size:19px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aab9ae;padding:7px;vertical-align:top;text-align:left}th{background:#edf2ee}@page{size:A4 landscape;margin:12mm}p{line-height:1.6}.foot{margin-top:20px;display:flex;justify-content:space-between}</style></head><body><h1>${title} № ${esc(inv.number)}</h1><p>Дата составления: ${date(inv.date)} · Склад ООО «ЖилИнтерСфера»<br>Основание: ${esc(inv.basis||'—')}<br>Ответственный за пересчёт: ${esc(inv.createdBy)} · Состояние: ${esc(V43_STATUS[inv.status])}</p><table><thead><tr><th>№</th><th>Материал / артикул</th><th>Ед.</th><th>По учёту</th><th>Фактически</th>${extra}</tr></thead><tbody>${rows}</tbody></table><p>Выданные исполнителям материалы и использованные, ожидающие списания, в эту опись складских остатков не включены.</p><p>Материально ответственное лицо: ___________________ / ___________________</p><p>Члены комиссии: ___________________ / ___________________</p><p>Главный инженер: ___________________ / ___________________</p><p>Утверждаю, руководитель: ___________________ / ___________________</p><p style="font-size:11px;color:#65746b">Учебная форма СЭД. Юридически значимое оформление и бухгалтерское отражение расхождений требуют утверждённых документов и процедур.</p></body></html>`);win.document.close();setTimeout(()=>{try{win.focus();win.print()}catch{}},200)}
$('#inventoryPrintBlank').onclick=()=>v43PrintInventory(v43OpenedInventory,false);
$('#inventoryPrintCompare').onclick=()=>v43PrintInventory(v43OpenedInventory,true);
$('#inventoryExport').onclick=()=>{const inv=v43InvById(v43OpenedInventory);if(!inv)return;v43ExportCSV([['Инвентаризация',inv.number,'Дата',inv.date,'Статус',V43_STATUS[inv.status]],['Материал','Артикул','Ед.','На складе по учёту','У сотрудников','Фактически','Разница','Учётная цена, руб.','Стоимость расхождения, руб.','Причина'],...inv.lines.map(x=>[x.name,x.article,x.unit,x.book,x.held,x.actual??'',v43InvDiff(x)??'',x.price,v43InvDiff(x)===null?'':money(v43InvDiff(x)*x.price),x.reason])],'SED-Inventory-'+inv.number+'.csv')};
// --- end v43 ---

