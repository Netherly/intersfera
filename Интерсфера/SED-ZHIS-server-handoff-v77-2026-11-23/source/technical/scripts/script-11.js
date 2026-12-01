// Receipt of a paper act, engineer review and order closure are independent facts.
function v77ActFields(document) {
  try { return JSON.parse(document.payload || '{}').fields || {}; } catch { return {}; }
}
function v77ActRows(model) {
  const same = (a,b) => a != null && b != null && String(a) === String(b);
  const documents = model.documents || [];
  return documents.filter(o => o.type === 'order').flatMap(o => {
    const packets = (model.executorPackets || []).filter(p => same(p.order,o.id));
    const required = packets.some(p => p.status === 'issued' && p.documents?.some(d => d.type === 'owner_unsigned_act'));
    const acts = documents.filter(d => ['completion','request_completion'].includes(d.type) && same(d.order_id,o.id));
    const visits = o.visits || [], latest = visits.at(-1), pending = visits.filter(v => v.status === 'submitted').at(-1);
    const receipt = o.paperActReceipt, received = !!receipt?.signedConfirmed;
    if (!required && !receipt && !visits.length && o.stage !== 'completed' && !(o.stage === 'closed' && acts.length)) return [];
    const fields = v77ActFields(o), request = (model.requests || []).find(r => same(r.id,o.request_id));
    const paid = (model.paidRequests || []).find(p => !p.adsArchived && (same(p.id,o.paidRequestId) || same(p.orderId,o.id)));
    const closedEvent = (o.workflowHistory || []).filter(h => h.to === 'closed').at(-1);
    const checkedAct = acts.filter(a => a.approval === 'checked' && !a.returnedForRevision).at(-1);
    const approved = latest?.status === 'approved' ? latest : null;
    const checked = !!approved || !!checkedAct;
    const checkedAt = approved?.approvedAt || checkedAct?.checkedAt || '';
    const checkedBy = approved?.approvedBy || checkedAct?.checkedBy || '';
    let group, status, hint, action, reviewId = null;
    if (o.stage === 'closed') {
      group = 'checked'; status = checked ? 'Проверен ГИ · наряд закрыт' : 'Наряд закрыт';
      hint = checked ? 'Повторное подтверждение не требуется.' : 'Сведения о проверке ГИ в старой записи не указаны.';
      action = 'Посмотреть наряд';
    } else if (pending) {
      group = 'review'; status = 'Требует подтверждения ГИ'; reviewId = pending.id;
      hint = pending.decision === 'extend' ? 'Запрошено продление до ' + (pending.due || 'дата не указана') : pending.decision === 'continue' ? 'Нужно подтвердить продолжение работ.' : 'Результат передан для проверки и закрытия.';
      action = pending.decision === 'extend' ? 'Проверить продление' : pending.decision === 'continue' ? 'Проверить продолжение' : 'Проверить и закрыть';
    } else if (latest?.status === 'rejected') {
      group = 'return'; status = 'Возвращён на доработку'; hint = latest.reason || 'Ожидается исправленный итог выезда.'; action = 'Открыть наряд';
    } else if (o.stage === 'completed' && !checked) {
      group = 'review'; status = 'Требует проверки ГИ'; hint = 'Работы отмечены выполненными. Проверьте акт и условия закрытия в наряде.'; action = 'Проверить наряд';
    } else if (checked) {
      group = 'checked';
      status = o.stage === 'completed' ? 'Проверен ГИ · наряд ещё не закрыт' : 'Проверен ГИ · работы продолжаются';
      hint = o.stage === 'completed' ? 'Проверьте оставшиеся условия закрытия в наряде.' : 'Следующий итог выезда пока не передан.'; action = 'Открыть наряд';
    } else {
      group = 'return'; status = received ? 'Акт получен · итог ещё не передан' : 'Ожидается возврат акта';
      hint = received ? 'Делопроизводителю нужно передать итог выезда на проверку ГИ.' : 'Ожидается бумажный экземпляр для УК и итог выезда.'; action = 'Открыть наряд';
    }
    return [{id:o.id,number:o.number || 'Наряд без номера',requestId:o.request_id || '',paidNumber:paid?.number || '',
      address:fields.address || request?.address || 'Адрес не указан',work:fields.work || request?.description || 'Задание не указано',
      employee:fields.employee || request?.executor || 'Исполнитель не указан',group,status,hint,action,reviewId,
      received,receivedAt:received ? receipt.receivedAt || '' : '',checkedAt,checkedBy,
      closedAt:closedEvent?.at || o.closedAt || '',closedBy:closedEvent?.actor || closedEvent?.by || closedEvent?.role || '',
      submittedAt:pending?.at || '',closed:o.stage === 'closed',
      updatedAt:pending?.at || checkedAt || closedEvent?.at || receipt?.registeredAt || o.updated_at || ''}];
  }).sort((a,b) => ({review:0,return:1,checked:2}[a.group] - {review:0,return:1,checked:2}[b.group]) || String(b.updatedAt).localeCompare(String(a.updatedAt)) || String(b.number).localeCompare(String(a.number),'ru'));
}
function v77ActMatches(row, filter, query = '') {
  const needle = String(query).toLocaleLowerCase('ru-RU').trim();
  return (filter === 'all' || row.group === filter) && (!needle ||
    [row.number,row.requestId,row.paidNumber,row.address,row.work,row.employee,row.status,row.hint,row.checkedBy].join(' ').toLocaleLowerCase('ru-RU').includes(needle));
}


// v29: signed paper copy return register; manual orders with address/employee selector or free entry.
// Independent paper receipt does not electronically sign the work completion act.
(() => {
 'use strict';
 const q = x => document.querySelector(x);
 const clean = s => String(s ?? '').trim();
 const e29 = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const localDay = () => {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const style=document.createElement('style');
 style.textContent=`
 #docEditor.v27-order-form #docFields .v29-combo {display:grid;gap:6px}
 #docEditor.v27-order-form #docFields .v29-combo select {width:100%;background:#f5f9f6}
 #docEditor.v27-order-form #docFields .v29-combo input {width:100%}
 #docEditor.v27-order-form #docFields .v29-combo small {color:#597166;font-size:12px;line-height:1.35}
 #v29PaperAct {border-color:#c7dfd1;background:#f8fbf9}
 .v29Status {border-radius:8px;padding:12px 14px;border:1px solid #d7e5db;background:white;margin:10px 0}
 .v29Status.ok {border-color:#b5dbc2;background:#f1faf3}
 .v29Status.wait {border-color:#e9d2a2;background:#fffaf0}
 #v29PaperAct p {line-height:1.48}
 #v29EngineerSigned {margin:16px 0 20px;border:1px solid #dce5df;border-radius:10px;padding:15px;background:#fafcfb}
 #v29EngineerSigned table {font-size:13px}#v29EngineerSigned h3 {margin:0 0 8px}
 #v29PaperDialog {max-width:610px;width:94%}#v29PaperDialog label {margin:10px 0}
 #v29PaperDialog .v29Line {display:flex;gap:8px;align-items:start}#v29PaperDialog input[type=checkbox] {margin-top:4px}
 `;
 document.head.append(style);
 document.querySelector('header p')?.append(document.createTextNode(' · v29'));
 
 // Address / executor directories come from already imported ADS, earlier orders, and manual selections.
 const directory = (field) => {
  const entries = field==='address' ?
   [ ...(DEMO.addressDirectory||[]), ...(DEMO.requests||[]).map(r=>r.address), ...(DEMO.documents||[]).filter(d=>d.type==='order').map(d=>{try{return JSON.parse(d.payload).fields.address}catch{return ''}}) ]:
   [ ...(DEMO.executorDirectory||[]), ...(DEMO.requests||[]).map(r=>r.executor), ...(DEMO.documents||[]).filter(d=>d.type==='order').map(d=>{try{return JSON.parse(d.payload).fields.employee}catch{return ''}}), ...(DEMO.movements||[]).map(m=>m.employee), 'Электрик участка', 'Сантехник участка' ];
  return [...new Map(entries.map(clean).filter(Boolean).map(v=>[v.toLocaleLowerCase('ru'),v])).values()].sort((a,b)=>a.localeCompare(b,'ru'));
 };
 const existingBuild=buildFields;
 buildFields=function(t,payload={}){
   const ret=existingBuild(t,payload);
   if(t.id!=='order')return ret;
   for(const [key,heading] of [['address','адрес'],['employee','исполнителя']]){
     const input=q(`#docFields [data-field="${key}"]`);
     if(!input||input.closest('.v29-combo'))continue;
     const wrap=document.createElement('div');wrap.className='v29-combo';
     const select=document.createElement('select');select.dataset.v29Select=key;
     select.setAttribute('aria-label',`Выберите ${heading} из списка`);
     select.innerHTML='<option value="">Выбрать из списка…</option>'+directory(key).map(v=>`<option value="${e29(v)}">${e29(v)}</option>`).join('')+'<option value="__manual__">✎ Ввести вручную</option>';
     const help=document.createElement('small');help.textContent=`Выберите ${heading} из списка или впишите своё значение ниже. Сохраняется только одно значение.`;
     input.parentNode.insertBefore(wrap,input);wrap.append(select,input,help);
     input.placeholder=key==='address'?'Адрес дома, помещение, подъезд':'ФИО / должность исполнителя';
     function reflect(){const v=clean(input.value);select.value=[...select.options].some(o=>o.value===v)?v:v?'__manual__':'';}
     reflect();
     select.addEventListener('change',()=>{
       if(select.value==='__manual__'){input.value='';input.focus();}
       else {input.value=select.value;input.dispatchEvent(new Event('input',{bubbles:true}));}
     });
     input.addEventListener('input',reflect);
   }
   return ret;
 };
 // Explicit connection to ADS is optional; manual orders have their own address and performer.
 const reqLabel=q('#docRequest')?.closest('label');
 if(reqLabel){reqLabel.firstChild.textContent='Заявка АДС (необязательно)';}
 const oldCreate=q('#createDocument').onclick;
 q('#createDocument').onclick=function(e){oldCreate.call(this,e);if(q('#docEditor').open && q('#documentType').value==='order')q('#docRequest').value='';};
 const oldReqChange=q('#docRequest').onchange;
 q('#docRequest').onchange=function(e){oldReqChange?.call(this,e);
   if(!q('#docEditor').open||q('#documentType').value!=='order')return;
   const r=(DEMO.requests||[]).find(r=>String(r.id)===this.value);
   if(!r)return;
   for(const [field,value] of [['address',r.address],['employee',r.executor]]){
     const input=q(`#docFields [data-field="${field}"]`);
     if(input && value){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}
   }
 };
 // Persist suggestions after SUCCESSFUL document creation, never on just typing.
 const originalApi=api;
 api=async function(path,body){
   const result=await originalApi(path,body);
   if(path==='document' && body?.type==='order'){
     for(const [field,directoryField] of [['address','addressDirectory'],['employee','executorDirectory']]){
       const v=clean(body.fields?.[field]);if(!v)continue;
       DEMO[directoryField]??=[];
       if(!DEMO[directoryField].some(x=>clean(x).toLocaleLowerCase('ru')===v.toLocaleLowerCase('ru'))) DEMO[directoryField].push(v);
     }
     persistDemo();
   }
   return result;
 };
 
 const issuedOwnerPacket = (model,id) => (model.executorPackets||[]).filter(p=>String(p.order)===String(id) && p.status==='issued' && p.documents?.some(d=>d.type==='owner_unsigned_act')).at(-1);
 const needsPaper = (model,id) => Boolean(issuedOwnerPacket(model,id));
 const beforeChecks=orderChecks;
 orderChecks=function(model,id){
   const c=beforeChecks(model,id);
   const order=(model.documents||[]).find(d=>d.type==='order' && String(d.id)===String(id));
   c.paperActRequired=needsPaper(model,id);
   c.paperActReceived=Boolean(order?.paperActReceipt?.signedConfirmed);
   if(c.paperActRequired&&!c.paperActReceived)c.canClose=false;
   return c;
 };
 const beforeTransition=transitionOrder;
 transitionOrder=function(model,id,next,role,result){
   if(next==='closed'&&needsPaper(model,id)){
     const d=(model.documents||[]).find(x=>x.type==='order' && String(x.id)===String(id));
     if(!d?.paperActReceipt?.signedConfirmed)throw Error('Закрытие заблокировано: подписанный экземпляр акта для УК ещё не зарегистрирован.');
   }
   return beforeTransition(model,id,next,role,result);
 };
 const section=document.createElement('section');section.className='v26-group';section.id='v29PaperAct';
 section.innerHTML='<h3>Возврат подписанного акта собственника</h3><div id="v29ActDetails"></div><div class="filters"><button id="v29RegisterAct" type="button">Зарегистрировать подписанный акт</button></div><p class="note">Регистрируется получение бумажного экземпляра для УК. Это не электронная подпись и не подтверждение выполнения работ главным инженером.</p>';
 q('#v26Acts').after(section);
 const dialog=document.createElement('dialog');dialog.id='v29PaperDialog';
 dialog.innerHTML=`<div class="row"><h2>Приём подписанного акта</h2><button type="button" id="v29CancelAct">Отмена</button></div>
 <p class="note" id="v29ActOrderInfo"></p>
 <label>Дата фактического получения акта<input id="v29ReceivedDate" type="date"></label>
 <label>Кем подписан акт (ФИО собственника / представителя)<input id="v29SignedBy" type="text" maxlength="250" placeholder="Указать по бумажному акту"></label>
 <label>Примечание (необязательно)<textarea id="v29ActNote" rows="2" maxlength="1200" placeholder="Например: акт получен без замечаний"></textarea></label>
 <label class="v29Line"><input type="checkbox" id="v29SignatureConfirm"><span>Подтверждаю: бумажный экземпляр для УК получен, на нём имеется подпись собственника или уполномоченного представителя.</span></label>
 <div class="filters"><button type="button" class="primary" id="v29SaveAct">Сохранить получение</button><button type="button" id="v29CancelActBottom">Отмена</button></div>`;
 document.body.append(dialog);
 let currentOrderId=null;
 function permission(){return hasPermission(DEMO,demoRole,'orders.issue')}
 function displayAct(order){
   const receipt=order.paperActReceipt;
   const lastPacket=(DEMO.executorPackets||[]).filter(p=>String(p.order)===String(order.id)).at(-1);
   const issued=issuedOwnerPacket(DEMO,order.id);
   const required=needsPaper(DEMO,order.id);
   const permitted=permission() && ['issued','inwork','completed'].includes(order.stage);
   let msg;
   if(receipt){msg=`<div class="v29Status ok"><b>✓ Подписанный экземпляр получен</b><p>Дата получения: ${e29(receipt.receivedAt)}<br>Подписант: ${e29(receipt.signedBy)}<br>Зарегистрировал: ${e29(receipt.registeredBy)} · ${e29(new Date(receipt.registeredAt).toLocaleString('ru-RU'))}</p>${receipt.note?`<p>Примечание: ${e29(receipt.note)}</p>`:''}</div>`;}
   else if(required)msg='<div class="v29Status wait"><b>○ Подписанный экземпляр УК ещё не возвращён</b><p>До регистрации документа окончательное закрытие наряда заблокировано.</p></div>';
   else if(lastPacket)msg='<div class="v29Status"><b>Пакет подготовлен, выдача пока не подтверждена</b><p>После возврата подписанного экземпляра отметьте его получение.</p></div>';
   else msg='<div class="v29Status"><b>Подписанный акт ещё не зарегистрирован</b><p>При возврате бумажного акта внесите дату и сведения о подписавшем лице.</p></div>';
   q('#v29ActDetails').innerHTML=msg;
   const btn=q('#v29RegisterAct');
   btn.classList.toggle('hidden',Boolean(receipt)||order.stage==='closed');
   btn.disabled=!permitted;
   btn.title=permitted?'':'Приём акта регистрирует делопроизводитель службы эксплуатации или действующий заместитель после выдачи наряда';
   if(receipt)btn.textContent='Акт зарегистрирован';
   else btn.textContent='Зарегистрировать подписанный акт';
   // engineer sees a read-only receipt or pending state from the same record.
 }
 const existingShowCard=showOrderCard;
 showOrderCard=function(id){const value=existingShowCard(id);
   const d=(DEMO.documents||[]).find(x=>x.type==='order' && String(x.id)===String(id));
   if(!d)return value;
   displayAct(d);
   const list=q('#orderCardChecks');const c=orderChecks(DEMO,d.id);
   list.querySelectorAll('[data-v29-check]').forEach(n=>n.remove());
   const line=document.createElement('div');line.className='v26-check';line.dataset.v29Check='1';
   const ok=!c.paperActRequired||c.paperActReceived;
   line.innerHTML=`<span class="${ok?'v26-ok':'v26-missing'}">${ok?'✓':'○'}</span><span>${c.paperActRequired?'Получен подписанный экземпляр акта для УК':'Бумажный экземпляр: обязательность определяется выданным пакетом'}</span>`;
   list.append(line);
   return value;
 };
 q('#v29RegisterAct').onclick=()=>{
   const order=(DEMO.documents||[]).find(d=>d.type==='order'&&d.id===Number(openedOrder));
   if(!order||!permission()||!['issued','inwork','completed'].includes(order.stage))return toast('Нет права или наряд ещё не выдан');
   if(order.paperActReceipt)return toast('Получение уже зарегистрировано. Повторная запись не создаётся.');
   currentOrderId=order.id;
   q('#v29ActOrderInfo').textContent=`Наряд ${order.number} · ${JSON.parse(order.payload||'{}').fields?.address||''}`;
   q('#v29ReceivedDate').value=localDay();q('#v29ReceivedDate').max=localDay();
   q('#v29SignedBy').value='';q('#v29ActNote').value='';q('#v29SignatureConfirm').checked=false;
   dialog.showModal();
 };
 const cancel=()=>dialog.close();q('#v29CancelAct').onclick=cancel;q('#v29CancelActBottom').onclick=cancel;
 q('#v29SaveAct').onclick=()=>{
   try{
     if(!permission())throw Error('Подписанный бумажный акт регистрирует делопроизводитель службы эксплуатации или уполномоченный заместитель');
     const day=q('#v29ReceivedDate').value, signedBy=clean(q('#v29SignedBy').value),note=clean(q('#v29ActNote').value);
     if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day>localDay())throw Error('Укажите корректную дату получения, не позже сегодняшней');
     if(!signedBy)throw Error('Укажите ФИО подписавшего собственника или представителя');
     if(!q('#v29SignatureConfirm').checked)throw Error('Подтвердите наличие подписи на полученном бумажном акте');
     const working=structuredClone(DEMO);
     const o=working.documents.find(d=>d.type==='order'&&d.id===currentOrderId);
     if(!o||o.paperActReceipt||!['issued','inwork','completed'].includes(o.stage))throw Error('Наряд недоступен для регистрации');
     o.paperActReceipt={receivedAt:day,registeredAt:new Date().toISOString(),registeredBy:staffIdentity(demoRole),role:demoRole,signedBy,note,signedConfirmed:true,packetId:issuedOwnerPacket(working,o.id)?.id??null};
     o.paperActHistory??=[];o.paperActHistory.push({at:o.paperActReceipt.registeredAt,action:'Получен подписанный экземпляр акта для УК',actor:o.paperActReceipt.registeredBy,signedBy,receivedAt:day});
     persistDemoAfter(working);
     dialog.close();showOrderCard(o.id);
     if(!q('#engineer').classList.contains('hidden'))showEngineerActs();
     toast('Получение подписанного экземпляра для УК зарегистрировано');
   }catch(ex){toast(ex.message)}
 };
 function persistDemoAfter(model){
   // Atomic copy: do not mutate the on-screen record if local persistence fails.
   try{localStorage.setItem(DEMO_KEY,JSON.stringify(model))}catch{throw Error('Не удалось сохранить акт. Повторите после проверки разрешений браузера.');}
   DEMO=model;
 }
 const report=document.createElement('section');report.id='v29EngineerSigned';
 q('#engineerMetrics').after(report);
 let v77ActFilter = 'review', v77ActSearch = '';
 const v77Date = value => {
   if (!value) return 'дата не указана';
   if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('.');
   const d = new Date(value);
   return Number.isNaN(d.getTime()) ? 'дата не указана' : d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
 };
 const v77Who = actor => ({engineer:'Главный инженер',hristenko:'Делопроизводитель технического отдела',director:'Руководитель'})[actor] || actor;
 function showEngineerActs(){
   const all = v77ActRows(DEMO);
   if (!q('#v77ActRows')) {
     report.innerHTML = `<h3>Акты и результаты · проверка главным инженером</h3>
       <p class="note">Получение бумажного акта, решение ГИ и закрытие наряда показаны отдельно. Сначала — результаты, которые требуют вашего подтверждения.</p>
       <div class="v77-act-filters" role="group" aria-label="Состояние проверки актов">
         <button type="button" data-v77-filter="review">Требуют подтверждения <b data-v77-count="review">0</b></button>
         <button type="button" data-v77-filter="return">Возврат и доработка <b data-v77-count="return">0</b></button>
         <button type="button" data-v77-filter="checked">Проверены / закрыты <b data-v77-count="checked">0</b></button>
         <button type="button" data-v77-filter="all">Все <b data-v77-count="all">0</b></button>
       </div>
       <label class="v77-act-search">Найти заявку или наряд<input id="v77ActSearch" type="search" placeholder="Номер заявки, наряда, адрес, работа или исполнитель"></label>
       <p id="v77ActSummary" class="note" aria-live="polite"></p>
       <div class="scroll"><table aria-label="Проверка актов и результатов ГИ"><thead><tr><th>Заявка / наряд</th><th>Адрес / работы</th><th>Бумажный акт для УК</th><th>Решение ГИ / закрытие</th><th>Действие</th></tr></thead><tbody id="v77ActRows"></tbody></table></div>`;
     q('#v77ActSearch').value = v77ActSearch;
   }
   for (const b of report.querySelectorAll('[data-v77-filter]')) {
     const key = b.dataset.v77Filter, count = key === 'all' ? all.length : all.filter(r=>r.group===key).length;
     b.querySelector('b').textContent = count;
     b.setAttribute('aria-pressed',String(key===v77ActFilter));
   }
   const rows = all.filter(r=>v77ActMatches(r,v77ActFilter,v77ActSearch));
   const closed = all.filter(r=>r.closed).length;
   q('#v77ActSummary').textContent = `Показано: ${rows.length} из ${all.length}. Требуют подтверждения: ${all.filter(r=>r.group==='review').length}. Закрыты: ${closed}. Проверены, но ещё не закрыты: ${all.filter(r=>r.group==='checked'&&!r.closed).length}.`;
   q('#v77ActRows').innerHTML = rows.map(r=>{
     const source = r.requestId ? 'АДС № '+e29(r.requestId) : 'Обращение без АДС';
     const paper = r.received ? '<b>Получен</b><small>'+e29(v77Date(r.receivedAt))+'</small>' : '<b class="v77-paper-wait">Не получен</b>';
     const review = r.checkedAt ? '<small>'+(r.group==='checked'?'Проверка: ':'Предыдущая проверка: ')+e29(v77Date(r.checkedAt))+(r.checkedBy?' · '+e29(r.checkedBy):'')+'</small>' : '';
     const close = r.closedAt ? '<small>Закрытие: '+e29(v77Date(r.closedAt))+(r.closedBy?' · '+e29(v77Who(r.closedBy)):'')+'</small>' : '';
     const submitted = r.group==='review' && r.submittedAt ? '<small>Передано на проверку: '+e29(v77Date(r.submittedAt))+'</small>' : '';
     const canReview = demoRole === 'engineer';
     const action = r.reviewId != null && canReview ? `<button type="button" class="primary" data-v77-review="${e29(r.id)}" data-v77-visit="${e29(r.reviewId)}">${e29(r.action)}</button>` : `<button type="button" data-v29-order="${e29(r.id)}">${e29(r.reviewId != null ? 'Посмотреть наряд' : r.action)}</button>`;
     return `<tr class="v77-row-${r.closed?'closed':r.group}"><td><b>${source}</b><small>${e29(r.number)}</small>${r.paidNumber?'<small>'+e29(r.paidNumber)+'</small>':''}</td>
       <td><b>${e29(r.address)}</b><span class="v77-work" title="${e29(r.work)}">${e29(r.work)}</span><small>Исполнитель: ${e29(r.employee)}</small></td>
       <td>${paper}</td><td><span class="v77-act-status v77-status-${r.closed?'closed':r.group}">${e29(r.status)}</span><small>${e29(r.hint)}</small>${submitted}${review}${close}</td><td>${action}</td></tr>`;
   }).join('') || `<tr><td colspan="5">${v77ActSearch ? 'По этому поиску ничего не найдено.' : v77ActFilter === 'review' ? 'Сейчас нет результатов, требующих подтверждения ГИ. Уже рассмотренные наряды доступны в разделе «Проверены / закрыты».' : 'В этой группе пока нет нарядов.'}</td></tr>`;
 }
 report.addEventListener('click', e=>{
   const filter = e.target.closest('[data-v77-filter]');
   if (filter) { v77ActFilter = filter.dataset.v77Filter; showEngineerActs(); return; }
   const review = e.target.closest('[data-v77-review]');
   if (review) {
     const order = (DEMO.documents||[]).find(o=>o.type==='order'&&String(o.id)===review.dataset.v77Review);
     const visit = order?.visits?.find(v=>String(v.id)===review.dataset.v77Visit&&v.status==='submitted');
     if (demoRole!=='engineer'||!visit||order.stage==='closed') { showEngineerActs(); return toast('Результат уже рассмотрен или недоступен для подтверждения.'); }
     openSimpleReview(order.id,visit.id); return;
   }
   const b = e.target.closest('[data-v29-order]'); if(b)showOrderCard(Number(b.dataset.v29Order));
 });
 report.addEventListener('input', e=>{ if(e.target.id==='v77ActSearch'){v77ActSearch=e.target.value;showEngineerActs();} });
 for(const id of ['simpleReview','orderCardDialog','visitDialog'])q('#'+id)?.addEventListener('close',()=>{if(!q('#engineer').classList.contains('hidden'))showEngineerActs();});
 const v77Style = document.createElement('style');
 v77Style.textContent = `
 #v29EngineerSigned .v77-act-filters{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}
 #v29EngineerSigned .v77-act-filters button{border-radius:8px;text-align:left;padding:10px 12px}
 #v29EngineerSigned .v77-act-filters b{display:inline-block;margin-left:8px;min-width:20px;text-align:center}
 #v29EngineerSigned .v77-act-filters [aria-pressed=true]{background:#e7f2eb;border:2px solid #4c7960;color:#244e39;font-weight:650}
 #v29EngineerSigned .v77-act-search{display:block;max-width:650px;font-size:13px;margin:12px 0}
 #v29EngineerSigned .v77-act-search input{display:block;box-sizing:border-box;width:100%;margin-top:6px}
 #v29EngineerSigned td{vertical-align:top;line-height:1.45;padding:13px 10px}
 #v29EngineerSigned td small{display:block;color:#627266;margin-top:5px}
 #v29EngineerSigned td:nth-child(1){min-width:125px}#v29EngineerSigned td:nth-child(2){min-width:200px;max-width:340px}
 #v29EngineerSigned td:nth-child(4){min-width:235px}#v29EngineerSigned td:last-child{min-width:140px}
 #v29EngineerSigned .v77-work{display:block;margin-top:5px;white-space:pre-line}
 #v29EngineerSigned .v77-act-status{display:inline-block;font-weight:650;padding:6px 8px;border-radius:6px;border:1px solid transparent}
 #v29EngineerSigned .v77-status-review{background:#fff0d8;border-color:#d8a54e;color:#754309}
 #v29EngineerSigned .v77-status-return{background:#fff5e8;border-color:#e0c59d;color:#755021}
 #v29EngineerSigned .v77-status-checked{background:#eaf2f8;border-color:#afc5d7;color:#31516c}
 #v29EngineerSigned .v77-status-closed{background:#eaf4ed;border-color:#9fc6ac;color:#2d5c3f}
 #v29EngineerSigned .v77-paper-wait{color:#925c20}
 #v29EngineerSigned .v77-row-review td:first-child{border-left:4px solid #ca922f}
 @media(max-width:700px){#v29EngineerSigned .v77-act-filters{display:grid;grid-template-columns:1fr 1fr}}
 `;document.head.append(v77Style);

 const beforeRender=render;render=function(...args){const ret=beforeRender(...args);if(!q('#engineer').classList.contains('hidden'))showEngineerActs();return ret};
 const beforeDrafts=renderDrafts;renderDrafts=function(...args){const ret=beforeDrafts(...args);if(!q('#engineer').classList.contains('hidden'))showEngineerActs();return ret};
 q('nav [data-tab="pults"]')?.addEventListener('click',()=>{showEngineerActs();});
 showEngineerActs();
 window.SED_v29={manualOrder:true,paperActReceipt:true};
})();

