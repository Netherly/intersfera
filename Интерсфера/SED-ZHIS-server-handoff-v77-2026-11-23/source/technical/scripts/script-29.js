
(()=>{'use strict';
 const q=s=>document.querySelector(s),oid=id=>v58Order(DEMO,id),h=esc;
 const day=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const options=q('#visitDecision');options.add(new Option('Продолжить без изменения срока','continue'));
 const choice=q('[data-simple-decision]').parentElement;
 choice.innerHTML='<button type="button" data-v58-outcome="complete">Работа выполнена</button><button type="button" data-v58-outcome="continue">Нужно продолжить</button>';
 choice.onclick=e=>{const b=e.target.closest('[data-v58-outcome]');if(!b)return;options.value=b.dataset.v58Outcome;paint(true)};
 const dueToggle=document.createElement('label');dueToggle.className='v58-check';dueToggle.id='v58DueToggle';
 dueToggle.innerHTML='<input type="checkbox" id="v58Extend"><span><b>Изменить срок выполнения</b><small>Оставьте без отметки, если работа продолжается в прежний срок.</small></span>';
 q('#visitExtendBox').before(dueToggle);
 q('#v58Extend').onchange=()=>paint();
 const conditions=document.createElement('section');conditions.className='v58-conditions';conditions.id='v58Conditions';
 conditions.innerHTML=`<label class="v58-check"><input type="checkbox" id="v58Change"><span><b>Уточнились условия работ</b><small>Вид работ, ответственность и платная часть меняются независимо от срока.</small></span></label>
 <div id="v58ConditionFields" hidden><div class="v58-grid">
 <label>Вид работ<select id="v58Kind"><option value="emergency">Аварийная</option><option value="current">Текущая</option></select></label>
 <label>Ответственность<select id="v58Scope"><option value="uk">УК</option><option value="owner">Собственник</option><option value="mixed">УК и собственник (разные работы)</option><option value="review">Требуется проверка</option></select></label></div>
 <div id="v58Emergency" hidden><label>Основание перевода в текущую<select id="v58EmergencyBasis"><option value="">Выберите основание</option><option value="notConfirmed">Аварийность не подтвердилась</option><option value="resolved">Аварийный этап завершён</option></select></label>
 <label id="v58SafetyLabel" class="v58-check" hidden><input type="checkbox" id="v58Safe"><span>Угроза устранена, оставшиеся работы можно выполнять в текущем порядке</span></label></div>
 <label>Основание уточнения<textarea id="v58ChangeReason" rows="2" maxlength="1500" placeholder="Что установил исполнитель на месте и почему меняются условия"></textarea></label>
 <label class="v58-check"><input type="checkbox" id="v58Paid"><span><b>Оформить платную часть</b><small>Создаст расчёт, связанный с этим нарядом. Стоимость и согласие заказчика оформляются отдельно.</small></span></label>
 <div id="v58PaidFields" hidden><label>Объём платных работ<select id="v58PaidScope"><option value="all">Все работы по наряду</option><option value="part">Только часть работ</option></select></label><label>Что включить в платный расчёт<textarea id="v58PaidWork" rows="2" maxlength="1500" placeholder="Укажите состав платных работ; бесплатные работы сюда не включаются"></textarea></label><p class="note">Если работы уже выполнены, зафиксируйте факт. Несогласованная сумма не считается задолженностью. Для предстоящих платных работ сначала требуется согласие заказчика.</p></div></div>
 <p id="v58ConditionsHint" class="note"></p>`;
 q('#visitResult').closest('label').before(conditions);
 for(const id of ['v58Change','v58Kind','v58Scope','v58EmergencyBasis','v58Paid'])q('#'+id).addEventListener('change',()=>paint());
 function paint(resetReturns=false){
  const o=oid(openedOrder);if(!o)return;
  const completed=options.value==='complete';
  options.value=completed?'complete':q('#v58Extend').checked?'extend':'continue';
  choice.querySelectorAll('button').forEach(b=>{const selected=(b.dataset.v58Outcome==='complete')===completed;b.classList.toggle('primary',selected);b.setAttribute('aria-pressed',String(selected))});
  dueToggle.hidden=completed;q('#visitExtendBox').classList.toggle('hidden',completed||!q('#v58Extend').checked);
  q('#simpleReasonBox').classList.toggle('hidden',completed);
  q('#simpleReasonBox').firstChild.textContent='Почему работа продолжается и что осталось выполнить';
  q('#v31PaperWrap').classList.toggle('hidden',!completed);
  q('#v58ConditionFields').hidden=!q('#v58Change').checked;
  const downgrade=v58Kind(DEMO,o)==='emergency'&&q('#v58Kind').value==='current';
  q('#v58Emergency').hidden=!downgrade;q('#v58SafetyLabel').hidden=q('#v58EmergencyBasis').value!=='resolved';
  q('#v58PaidFields').hidden=!q('#v58Paid').checked;
  const p=v56PaidForDocument(DEMO,o);q('#v58Paid').disabled=!!p;
  q('#v58ConditionsHint').textContent=p?'Расчёт '+p.number+' уже связан с нарядом. Согласование и оплата ведутся в его карточке.':q('#v58Paid').checked?'После подтверждения главным инженером будет доступен связанный расчёт. Выданный наряд сохраняется.':'Изменение вида работ не создаёт платную заявку. Срок меняется только по отдельной отметке.';
  if(resetReturns)for(const tr of q('#visitRows').querySelectorAll('[data-visit-material]')){delete tr.dataset.manualReturn;tr.querySelector('.visitReturn').value=completed?String(Math.max(0,Number(tr.dataset.available)-Number(tr.querySelector('.visitUsed').value))):'0'}
  const ret=[...q('#visitRows').querySelectorAll('.visitReturn')].some(x=>Number(x.value)>0);q('#closeReceipt').classList.toggle('hidden',!ret);
  if(!ret)q('#closeReceiptCheck').checked=false;
  const late=v58LateRequired(DEMO,o,day());q('#v37LateIntake').hidden=!late;
  if(late)q('#v37LateIntake b').textContent='Прежний срок '+v58Due(o)+' прошёл · укажите причину просрочки';
 }
 const oldOpen=openVisit;
 openVisit=function(id){oldOpen(id);const o=oid(id);if(!o)return;
  q('#visitTitle').textContent='Итог выезда · '+o.number;
  for(const id of ['v58Change','v58Extend','v58Paid','v58Safe'])q('#'+id).checked=false;
  for(const id of ['v58ChangeReason','v58PaidWork','v58EmergencyBasis'])q('#'+id).value='';
  q('#v58Kind').value=v58Kind(DEMO,o);q('#v58Scope').value=v58Scope(DEMO,o);q('#v58PaidScope').value='all';
  q('#v37LateIntakeReason').value='';q('#visitSubmit').textContent='Передать главному инженеру';paint(true);
 };
 q('#visitRows').addEventListener('input',()=>queueMicrotask(()=>paint()));
 // The old material suggestion treats every non-extension as completion; keep remaining stock in place on continuation.
 q('#visitRows').addEventListener('input',e=>{if(options.value==='complete')return;const tr=e.target.closest('[data-visit-material]');if(tr&&e.target.classList.contains('visitUsed')&&!tr.dataset.manualReturn)tr.querySelector('.visitReturn').value='0';});
 q('#visitSubmit').onclick=async()=>{try{
  const id=openedOrder,w=structuredClone(DEMO);
  v58Submit(w,id,{decision:options.value,result:q('#visitResult').value,reason:q('#simpleReason').value,due:q('#visitDue').value,
   paper:q('#v31PaperConfirmed').checked,received:q('#closeReceiptCheck').checked,lateReason:q('#v37LateIntakeReason').value,
   lines:[...q('#visitRows').querySelectorAll('[data-visit-material]')].map(tr=>({material:tr.dataset.visitMaterial,employee:tr.dataset.employee,used:Number(tr.querySelector('.visitUsed').value.replace(',','.')),returned:Number(tr.querySelector('.visitReturn').value.replace(',','.'))})),
   conditions:{enabled:q('#v58Change').checked,kind:q('#v58Kind').value,scope:q('#v58Scope').value,reason:q('#v58ChangeReason').value,emergencyBasis:q('#v58EmergencyBasis').value,safeToContinue:q('#v58Safe').checked,paid:q('#v58Paid').checked,paidScope:q('#v58PaidScope').value,paidWork:q('#v58PaidWork').value}
  },demoRole,returnToken,new Date().toISOString(),day());
  commitFlow(w);q('#visitDialog').close();await flowRefresh();showOrderCard(id);toast('Итог выезда принят. Условия и срок ожидают решения главного инженера.');
 }catch(e){q('#v37LateIntakeError').textContent='';toast(e.message)}};
 const previousVisitApproval=approveVisit;
 approveVisit=function(model,id,vid,role){
  const o=v58Order(model,id),v=o?.visits?.find(v=>v.id===vid);
  if(v?.status==='approved')return v;
  if(v?.v58Changes){
   if(v.status!=='submitted')throw Error('Итог уже рассмотрен');
   const w=structuredClone(model),working=v58Order(w,id),visit=working.visits.find(v=>v.id===vid);
   v58ApplyChanges(w,working,visit,role,new Date().toISOString());
   previousVisitApproval(w,id,vid,role);Object.assign(model,w);return v58Order(model,id).visits.find(v=>v.id===vid);
  }
  return previousVisitApproval(model,id,vid,role);
 };
 const previousApprove=approveAndClose;
 approveAndClose=function(model,id,vid,role){
  const o= v58Order(model,id),v=o?.visits?.find(v=>v.id===vid);
  if(v?.status==='approved')return o;
  if(v?.status!=='submitted')throw Error('Итог уже рассмотрен или не найден');
  const w=structuredClone(model);
  previousApprove(w,id,vid,role);Object.assign(model,w);return v58Order(model,id);
 };
 const previousReview=openSimpleReview;
 openSimpleReview=function(id,vid){previousReview(id,vid);const o=oid(id),v=o?.visits?.find(v=>v.id===vid);if(!v?.v58Changes)return;
  const c=v.v58Changes;
  if(v.decision==='continue'){
   q('#simpleReviewBody h3').textContent='Работы продолжаются · срок '+(c.oldDue||'не установлен');
   q('#v31ReviewFacts').innerHTML='<b>Продолжение в прежний срок</b><p>Приём оформил: '+h(v.v31Intake?.acceptedBy||v.actor)+'</p><p>Наряд остаётся на текущем этапе. Бумажный акт завершения не требуется.</p>';
  }
  q('#simpleReviewBody').insertAdjacentHTML('beforeend',`<section class="v58-review"><h3>Условия после подтверждения</h3><p>Вид работ: <b>${h(v58KindLabel(c.fromKind))} → ${h(v58KindLabel(c.toKind))}</b></p><p>Ответственность: ${h(v58ScopeLabel(c.toScope))}</p><p>Срок: ${h(c.oldDue||'не установлен')}${v.decision==='extend'?' → <b>'+h(v.due)+'</b>':' · без изменения'}</p>${c.enabled?'<p>Основание: '+h(c.reason)+'</p>':''}${c.emergencyBasis?'<p>Аварийный режим: '+h(c.emergencyBasis==='resolved'?'аварийный этап завершён, угроза устранена':'аварийность не подтвердилась')+'</p>':''}${c.paid?'<p><b>Платный расчёт: '+h(c.paidScope==='part'?'только часть работ':'все работы')+'</b><br>'+h(c.paidWork)+'</p><p class="note">Согласие заказчика и сумма оформляются отдельно. Существующий наряд будет связан с расчётом.</p>':'<p>Платная часть: '+(v56PaidForDocument(DEMO,o)?'ранее оформлена':'не создаётся')+'</p>'}${v.v58LateReason?'<p>Причина нарушения прежнего срока: '+h(v.v58LateReason)+'</p>':''}</section>`);
  q('#simpleApprove').textContent=v.decision==='complete'?'Подтвердить и закрыть':'Подтвердить итог и условия';
  q('#simpleApprove').disabled=demoRole!=='engineer';
  q('#simpleApprove').onclick=async()=>{try{const w=structuredClone(DEMO);approveAndClose(w,id,vid,demoRole);commitFlow(w);q('#simpleReview').close();await flowRefresh();showOrderCard(id);toast(v.decision==='complete'?(v56PaidForDocument(DEMO,oid(id))?'Наряд закрыт. Согласование стоимости и оплата — отдельно.':'Наряд закрыт. Результат, расход и возврат материалов подтверждены.'):'Итог подтверждён. Условия сохранены в дополнении к наряду.');}catch(e){toast(e.message)}};
 };
 function printAmendments(id){
  const o=oid(id),f=v58Fields(o),items=o.executionAmendments||[],p=v56PaidForDocument(DEMO,o),w=window.open('','_blank');if(!w)return toast('Разрешите открытие окна печати');
  const blocks=items.map(a=>`<section><h2>Дополнение № ${a.id} от ${h(a.at.slice(0,10))}</h2><p>Вид работ: ${h(v58KindLabel(a.before.kind))} → ${h(v58KindLabel(a.after.kind))}</p><p>Ответственность: ${h(v58ScopeLabel(a.after.scope))}</p><p>Срок: ${h(a.before.due||'не установлен')} → ${h(a.after.due||'без изменения')}</p><p>Основание: ${h(a.reason)}</p>${a.paidWork?'<p>Платная часть: '+h(a.paidWork)+'</p>':''}<p>Подтвердил: ${h(a.actor)}</p></section>`).join('');
  w.document.write(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>Дополнения · ${h(o.number)}</title><style>body{font:14px Georgia,serif;line-height:1.5;margin:18mm}h1{font-size:21px}h2{font-size:17px}section{border-top:1px solid #999;margin-top:18px;break-inside:avoid}button{padding:10px 20px}@media print{button{display:none}}</style><h1>ООО «ЖилИнтерСфера»</h1><h2>Дополнения к наряду ${h(o.number)}</h2><p>${h(f.address)} · Исполнитель: ${h(f.employee)}</p>${blocks}<p>Расчёт: ${h(p?.number||'не оформлялся')}. Стоимость: ${p?.agreed?h(num(p.agreed.total))+' ₽, согласована':'не согласована'}. Оплата ведётся отдельно.</p><p>Исходный выданный пакет и фактические движения материалов сохраняются.</p><button onclick="window.print()">Печать</button></html>`);w.document.close();
 }
 const cardExtra=document.createElement('section');cardExtra.id='v58OrderConditions';q('#v31Process').after(cardExtra);
 const oldCard=showOrderCard;
 showOrderCard=function(id){const result=oldCard(id),o=oid(id);if(!o)return result;
  const pending=(o.visits||[]).find(v=>v.status==='submitted'),p=v56PaidForDocument(DEMO,o),items=o.executionAmendments||[];
  const next=q('#v33NextStep');
  if(next&&['issued','inwork'].includes(o.stage))next.innerHTML='<b>Что нужно сделать дальше</b><p>'+(pending?'Главный инженер проверяет итог выезда, условия работ и фактический расход материалов.':'Делопроизводитель принимает итог выезда. Можно продолжить в прежний срок, продлить работу либо принять завершение.')+'</p>';
  const process=q('#v31Process p');if(process)process.textContent='Приём итога выезда → проверка условий и материалов главным инженером → продолжение или закрытие наряда.';
  if(o.stage==='closed')q('#flowCloseHint').textContent='Результат подтверждён главным инженером. Наряд закрыт; история продлений сохранена.';
  cardExtra.innerHTML=`<h3>Условия выполнения</h3><div class="v58-grid"><p>Вид работ<br><b>${h(v58KindLabel(v58Kind(DEMO,o)))}</b></p><p>Ответственность<br><b>${h(v58ScopeLabel(v58Scope(DEMO,o)))}</b></p><p>Действующий срок<br><b>${h(v58Due(o)||'не установлен')}</b></p></div>${p?'<p>Платная часть: <b>'+h(p.number)+'</b> · '+(p.agreed?'стоимость согласована':o.stage==='closed'?'работы выполнены — стоимость не согласована':'ожидается согласование стоимости')+'</p><button type="button" id="v58OpenPaid">Открыть платный расчёт</button>':''}
  ${items.length?'<details><summary>Дополнения к наряду · '+items.length+'</summary>'+items.map(a=>'<p><b>№ '+a.id+' · '+h(a.at.slice(0,10))+'</b> · '+h(a.actor)+'<br>'+h(v58KindLabel(a.before.kind))+' → '+h(v58KindLabel(a.after.kind))+' · срок '+h(a.before.due||'—')+' → '+h(a.after.due||'—')+'<br>'+h(a.reason)+'</p>').join('')+'<button type="button" id="v58PrintChanges">Печать дополнений</button></details>':''}`;
  q('#v58OpenPaid')?.addEventListener('click',()=>{q('#orderCardDialog').close();openPaid(p.id)});q('#v58PrintChanges')?.addEventListener('click',()=>printAmendments(id));
  if(['issued','inwork'].includes(o.stage)&&!pending){
   q('#simpleNext').textContent='Принять итог выезда';q('#simpleWait').textContent='Завершение или продолжение работ. Вид, срок и платная часть уточняются независимо.';
   const b=document.createElement('button');b.type='button';b.id='v58QuickChange';b.textContent='Изменить вид / условия';b.disabled=!hasPermission(DEMO,demoRole,'materials.return');cardExtra.append(b);
   b.onclick=()=>{openVisit(id);options.value='continue';q('#v58Change').checked=true;paint(true);};
  }
  if(pending?.decision==='continue'&&demoRole==='engineer')q('#simpleNext').textContent='Проверить итог и условия';
  return result;
 };
 q('#flowVisits').addEventListener('click',e=>{const b=e.target.closest('[data-flow-approve]');if(!b)return;const v=oid(openedOrder)?.visits?.find(v=>String(v.id)===b.dataset.flowApprove);if(!v?.v58Changes)return;e.stopImmediatePropagation();openSimpleReview(openedOrder,v.id);},true);
 // Converted orders keep their actual execution stage visible before price agreement.
 const oldDraw=paidDraw;
 function paintConverted(){const r=paidEditing,o=r&&oid(r.orderId);if(!r?.conversion||!o)return;
  const pending=(o.visits||[]).find(v=>v.status==='submitted'),note=q('#v40PaidNext');
  note.querySelector('h3').textContent=o.stage==='closed'?'Работы выполнены и закрыты'+(!r.agreed?' · стоимость не согласована':''):pending?'Итог выезда ожидает проверки':!r.agreed?'Наряд в работе · требуется согласование стоимости':'Работа продолжается по существующему наряду';
  note.querySelector('p').textContent=!r.agreed?'Составьте расчёт только на указанную платную часть и зафиксируйте согласие заказчика. Факт выполнения сохранён, задолженность автоматически не создаётся.':'Согласованный расчёт связан с ранее выданным нарядом. Оплата учитывается отдельно.';
  const action=q('#v40PaidAction');action.textContent=o.stage==='closed'?'Открыть закрытый наряд':pending?'Открыть проверку результата':'Открыть существующий наряд';action.disabled=false;
  // Capture only this converted-order case; the original listener continues handling all ordinary paid cards.
  q('#pState').textContent=(o.stage==='closed'?'Работы выполнены':ORDER_STATES[o.stage])+' · '+(r.agreed?'стоимость согласована':'стоимость не согласована');
 }
 paidDraw=function(){oldDraw();paintConverted()};
 const previousPaidOpen=openPaid;
 openPaid=function(id){const result=previousPaidOpen(id);paintConverted();return result};
 q('#paidDialog').addEventListener('click',e=>{if(!e.target.closest('#v40PaidAction'))return;const r=paidEditing,o=r&&oid(r.orderId);if(!r?.conversion||!o)return;e.preventDefault();e.stopImmediatePropagation();const v=(o.visits||[]).find(v=>v.status==='submitted');if(v&&demoRole==='engineer')openSimpleReview(o.id,v.id);else showOrderCard(o.id);},true);
 document.title='СЭД ЖИС ТО · v59 — проверка технического отдела';
 window.SED_v58={independentKind:true,independentDue:true,existingOrderPaidConversion:true};
})();

