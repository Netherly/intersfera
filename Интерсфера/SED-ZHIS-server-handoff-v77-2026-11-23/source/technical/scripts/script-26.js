
// --- v48: accountable warehouse corrections + approved procurement deliveries ---
(()=>{
'use strict';
const el=id=>document.getElementById(id);
const safe=v=>esc(String(v??''));
const fmt=v=>num(Math.round((Number(v)||0)*1e6)/1e6);
const stamp=()=>new Date().toISOString();
const approved=['Согласована к закупке','В закупке','Закуплена'];
const requestById=(model,id)=>(model.purchaseRequests||[]).find(r=>String(r.id)===String(id));
const receiptReversed=(model,receiptId)=>(model.warehouseCorrections||[]).some(c=>String(c.targetReceiptId)===String(receiptId));
const movementReversed=(model,moveId)=>(model.warehouseCorrections||[]).some(c=>(c.movementIds||[]).some(x=>String(x)===String(moveId)));
const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru');
const lineKey=(name,unit)=>norm(name)+'|'+norm(unit);
function receivedFor(model,request){
 const sum=new Map();
 for(const r of model.stockReceipts||[]){if(String(r.purchaseRequestId)!==String(request.id)||receiptReversed(model,r.id))continue;
   for(const l of r.lines||[]){let idx=Number(l.purchaseLineIndex);if(!Number.isInteger(idx)||idx<0||idx>=request.lines.length){idx=request.lines.findIndex(x=>lineKey(x.name,x.unit)===lineKey(l.name,l.unit))}if(idx>=0)sum.set(idx,(sum.get(idx)||0)+Number(l.qty||0))}
 }return sum;
}
function receiptSelectable(){
 const select=el('v48ReceiptPurchase'),old=select.value;
 const choices=(DEMO.purchaseRequests||[]).filter(r=>approved.includes(r.status));
 select.innerHTML='<option value="">Без связи с заявкой на закупку</option>'+choices.map(r=>{
  const sums=receivedFor(DEMO,r);const pending=r.lines.filter((l,i)=>Number(l.qty)-(sums.get(i)||0)>1e-7).length;
  return '<option value="'+safe(r.id)+'">'+safe(r.number)+' · '+safe(r.address||'')+' · осталось '+pending+' поз.</option>';
 }).join('');
 select.value=choices.some(x=>String(x.id)===String(old))?old:'';
}
function selectedRequest(){return requestById(DEMO,el('v48ReceiptPurchase').value)}
function displayPurchaseHint(){const r=selectedRequest(),hint=el('v48PurchaseHint');
 if(!r){hint.textContent='Без закупочной заявки: укажите товары и количество по документу поставщика.';return}
 const sums=receivedFor(DEMO,r);const left=r.lines.map((l,i)=>({l,qty:Math.round((Number(l.qty)-(sums.get(i)||0))*1e6)/1e6}));
 hint.textContent='Заявка '+r.number+' · '+r.address+'. Остаётся принять: '+(left.filter(x=>x.qty>1e-7).map(x=>x.l.name+' — '+fmt(x.qty)+' '+x.l.unit).join('; ')||'все позиции уже получены')+'. Поставка может быть частичной.';
}
function populatePurchaseLines(){
 const req=selectedRequest();if(!req){displayPurchaseHint();return}
 if(!approved.includes(req.status)){displayPurchaseHint();return}
 const sums=receivedFor(DEMO,req);
 el('receiptLines').innerHTML='';let count=0;
 for(const [index,l] of req.lines.entries()){
  const remaining=Math.round((Number(l.qty)-(sums.get(index)||0))*1e6)/1e6;
  if(remaining<=1e-7)continue;
  const row=v42ReceiptRow();row.dataset.purchaseIndex=String(index);
  const item=(DEMO.stock||[]).find(x=>lineKey(x.name,x.unit)===lineKey(l.name,l.unit));
  row.querySelector('.v42-material').value=item?item.id:'__new';
  if(!item){row.querySelector('.v42-name').value=l.name;row.querySelector('.v42-unit').value=l.unit;row.querySelector('.v42-price').value='0'}
  row.querySelector('.v42-qty').value=String(remaining).replace('.',',');
  v42ReceiptLineInfo(row);count++;
 }
 if(!count)v42ReceiptRow();
 displayPurchaseHint();v42ReceiptTotal();
}
const oldOpen=v42OpenReceipt;
el('newReceipt').onclick=()=>{oldOpen();receiptSelectable();el('v48ReceiptPurchase').value='';displayPurchaseHint()};
el('v48ReceiptPurchase').onchange=()=>{
 const rows=[...el('receiptLines').children];const modified=rows.some(x=>x.querySelector('.v42-qty')?.value||x.querySelector('.v42-material')?.value);
 if(modified&&!window.confirm('Заменить строки прихода остатком потребности по выбранной заявке? Уже набранные строки формы будут заменены.')){el('v48ReceiptPurchase').value='';displayPurchaseHint();return}
 if(selectedRequest())populatePurchaseLines();else {el('receiptLines').innerHTML='';v42ReceiptRow();displayPurchaseHint()}
};
const baseParse=v42ReceiptParse;
v42ReceiptParse=function(model){
 const req=requestById(model,el('v48ReceiptPurchase').value);
 if(el('v48ReceiptPurchase').value&&!req)throw Error('Выбранная заявка на закупку не найдена');
 if(req&&!approved.includes(req.status))throw Error('По этой заявке нет действующего согласования руководителя. Приход по ней запрещён.');
 const receipt=baseParse(model);
 if(req){
  const sums=receivedFor(model,req),used=new Set();
  const rowNodes=[...el('receiptLines').children];
  for(const [i,l] of receipt.lines.entries()){
   const row=rowNodes[i];let idx=Number(row.dataset.purchaseIndex);
   if(!Number.isInteger(idx)||idx<0||idx>=req.lines.length||lineKey(req.lines[idx].name,req.lines[idx].unit)!==lineKey(l.name,l.unit))idx=req.lines.findIndex(x=>lineKey(x.name,x.unit)===lineKey(l.name,l.unit));
   if(idx<0)throw Error('Товар «'+l.name+'» отсутствует в согласованной закупочной заявке '+req.number+'. Для дополнительных товаров оформите отдельную приходную накладную.');
   if(used.has(idx))throw Error('Строка закупки «'+l.name+'» указана дважды. Объедините количество.');used.add(idx);
   const remaining=Number(req.lines[idx].qty)-(sums.get(idx)||0);
   if(l.qty>remaining+1e-7)throw Error('По заявке '+req.number+' для «'+l.name+'» осталось '+fmt(Math.max(0,remaining))+' '+l.unit+'. Укажите фактически поставленное количество, не превышающее согласованное.');
   l.purchaseLineIndex=idx;l.purchaseRequestId=req.id;
  }
  receipt.purchaseRequestId=req.id;receipt.purchaseRequestNumber=req.number;
  for(const m of model.movements||[])if(m.receiptId===receipt.id){m.purchaseRequestId=req.id;m.purchaseRequestNumber=req.number}
 }
 return receipt;
};
// Show purchase links on receipts; original print and receipt transactions are left untouched.
const baseReceipts=renderReceiptDocuments;
renderReceiptDocuments=function(){baseReceipts();if(warehouseTab!=='receipt')return;
 const box=el('stockReceiptRows'),nodes=[...box.querySelectorAll('.v42-doc')],rs=(DEMO.stockReceipts||[]).slice().reverse();
 nodes.forEach((node,i)=>{const r=rs[i];if(!r)return;const reversed=receiptReversed(DEMO,r.id);
  const first=node.firstElementChild;if(first&&r.purchaseRequestNumber){const d=document.createElement('div');d.className='v42-meta';d.textContent='По заявке на закупку '+r.purchaseRequestNumber;first.append(d)}
  if(reversed){const d=document.createElement('div');d.className='v48-status';d.textContent='Исправлено сторно — исходный документ сохранён';first?.append(d)}
  else{const btn=document.createElement('button');btn.type='button';btn.textContent='Исправить приход';btn.dataset.v48CorrectionReceipt=r.id;node.append(btn)}
 });
};
let target=null;
function error(message){el('v48CorrectionError').textContent=message;el('v48CorrectionError').classList.toggle('hidden',!message)}
function getTargets(model,t){
 if(t.type==='receipt'){
  const r=(model.stockReceipts||[]).find(x=>String(x.id)===String(t.id));if(!r)throw Error('Исходная накладная не найдена');
  if(receiptReversed(model,r.id))throw Error('Эта накладная уже исправлена. Повторное сторно запрещено.');
  const moves=(model.movements||[]).filter(m=>m.receiptId===r.id&&m.type==='receipt');
  if(!moves.length||moves.length!==(r.lines||[]).length)throw Error('Не удалось подтвердить все строки накладной в журнале движений. Нужна ручная сверка.');
  return {moves,label:'Накладная '+r.documentNo+' · '+r.supplier,receipt:r};
 }
 const m=(model.movements||[]).find(x=>String(x.id)===String(t.id));if(!m)throw Error('Исходное движение не найдено');
 if(!['receipt','issue','return'].includes(m.type))throw Error('Для этой операции автоматическое сторно не предусмотрено. Нужна сверка и при необходимости инвентаризация.');
 if(m.receiptId)throw Error('Приход по накладной исправляется целиком через вкладку «Приходные документы».');
 if(movementReversed(model,m.id))throw Error('Это движение уже исправлено. Повторное сторно запрещено.');
 return {moves:[m],label:(MOVE_LABELS[m.type]||m.type)+' · '+(model.stock||[]).find(x=>x.id===m.material)?.name+' · '+fmt(m.qty)};
}
function validateCorrection(model,t,reason){
 if(reason.length<10)throw Error('Укажите понятную причину исправления (не менее 10 символов).');
 const {moves,label,receipt}=getTargets(model,t);
 if((model.stockInventories||[]).some(x=>!['posted','cancelled'].includes(x.status)))throw Error('Есть незавершённая инвентаризация. Сначала завершите или аннулируйте опись, затем исправляйте движения.');
 const checkRight=receipt||moves[0].type==='receipt'?'stock.receive':moves[0].type==='issue'?'materials.issue':'materials.return';
 if(!hasPermission(model,demoRole,checkRight))throw Error('Нет полномочия для исправления данного типа операции. Обратитесь к делопроизводителю службы эксплуатации или уполномоченному заместителю.');
 for(const m of moves){
  const idx=(model.movements||[]).findIndex(x=>String(x.id)===String(m.id));
  if((model.movements||[]).slice(idx+1).some(x=>String(x.material)===String(m.material)))throw Error('После операции по материалу «'+(model.stock.find(x=>x.id===m.material)?.name||m.material)+'» уже были другие движения. Автоматическое сторно заблокировано; требуется сверка и отдельный корректирующий документ.');
  if(m.date>v42Today())throw Error('Дата исходной операции позже текущей даты. Автоматическое исправление запрещено.');
  if(['issue','return'].includes(m.type)){
   const order=model.documents.find(x=>String(x.id)===String(m.order));
   if(!order||order.stage==='closed')throw Error('Нельзя автоматически исправить движение по закрытому или отсутствующему наряду. Требуется документ сверки.');
   if((order.visits||[]).some(v=>v.status==='submitted')||(model.orderHandover||[]).some(x=>String(x.orderId)===String(m.order)&&x.status==='review'))throw Error('По этому наряду есть результат на проверке. Сначала получите решение главного инженера.');
   if((model.materialReports||[]).some(r=>String(r.order)===String(m.order)&&!r.cancelled&&(!r.useConfirmed||!r.returnConfirmed)))throw Error('По наряду есть неподтверждённый отчёт материалов. Сначала завершите проверку или верните отчёт на доработку.');
  }
 }
 return {moves,label,receipt,checkRight};
}
function openCorrection(t){
 try{const found=getTargets(DEMO,t);target={...t};
  el('v48CorrectionSummary').innerHTML='<b>'+safe(found.label)+'</b><div class="v48-fine">Материалов: '+found.moves.map(m=>safe(DEMO.stock.find(x=>x.id===m.material)?.name||m.material)+' — '+fmt(m.qty)+' '+safe(DEMO.stock.find(x=>x.id===m.material)?.unit||'')).join('; ')+'</div><div class="v48-fine">Первоначальная запись останется в истории. Для верного количества оформите новую операцию после сторно.</div>';
  el('v48CorrectionReason').value='';error('');el('v48CorrectionDialog').showModal();
 }catch(e){window.alert(e.message)}
}
function conductCorrection(model,t,reason){
 const check=validateCorrection(model,t,reason),id='corr-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
 const row={id,type:t.type,targetReceiptId:t.type==='receipt'?t.id:null,targetMovementId:t.type==='movement'?t.id:null,movementIds:check.moves.map(x=>x.id),reason,at:stamp(),date:v42Today(),by:staffIdentity(demoRole),role:demoRole,label:check.label,reverseMovementIds:[]};
 for(const [i,m] of check.moves.entries()){
  const reverseType='reverse_'+m.type;
  if(!['reverse_receipt','reverse_issue','reverse_return'].includes(reverseType))throw Error('Тип движения не поддерживает сторно.');
  const rev={id:id+'-'+(i+1),type:reverseType,originalType:m.type,reversalOf:m.id,material:m.material,qty:m.qty,date:v42Today(),employee:m.employee||'',order:m.order||'',supplier:m.supplier||'',basis:'Сторно '+(m.documentNo||m.id)+' · '+reason,performedBy:row.by,correctionId:id};
  model.movements.push(rev);row.reverseMovementIds.push(rev.id);
  const bal=warehouseBalance(model),item=bal.materials.find(x=>x.id===m.material);
  if(!item||item.warehouse<-1e-7||item.held<-1e-7||item.pending<-1e-7)throw Error('Сторно привело бы к отрицательному остатку материала «'+(item?.name||m.material)+'». Необходимо провести сверку.');
  if(bal.holders.some(h=>h.held<-1e-7||h.pending<-1e-7))throw Error('Сторно нарушает остатки материалов у сотрудников. Сначала выполните сверку.');
 }
 model.warehouseCorrections??=[];model.warehouseCorrections.push(row);
 auditOperation(model,'Сторно складской операции: '+reason,demoRole,check.checkRight,id);
 return row;
}
el('v48CorrectionSave').onclick=async()=>{
 try{if(!target)throw Error('Не выбран исходный документ.');const model=structuredClone(DEMO),res=conductCorrection(model,target,el('v48CorrectionReason').value.trim());v42SaveWorking(model);el('v48CorrectionDialog').close();await refresh();el('stockStandardTable')?.scrollIntoView({block:'nearest'});toast('Сторно '+res.id+' проведено. Исходная запись сохранена.');}
 catch(e){error(e.message)}
};
for(const id of ['v48CorrectionCancel','v48CorrectionBack'])el(id).onclick=()=>el('v48CorrectionDialog').close();
el('stockReceiptRows').addEventListener('click',e=>{const b=e.target.closest('[data-v48-correction-receipt]');if(b)openCorrection({type:'receipt',id:b.dataset.v48CorrectionReceipt})});
const oldRenderWarehouse=renderWarehouse;
renderWarehouse=function(){oldRenderWarehouse();
 if(warehouseTab!=='all')return;
 const header=el('stockHead').querySelector('tr');if(header&&!header.querySelector('[data-v48-head]')){const cell=document.createElement('th');cell.dataset.v48Head='1';cell.textContent='Исправление';header.append(cell)}
 const bal=warehouseBalance(DEMO),byId=new Map(bal.materials.map(x=>[x.id,x]));
 const q=el('sq').value.toLowerCase(),sf=el('warehouseMovementTypeFilter').value;
 const matches=x=>!!x&&(!q||[x.name,x.article].join(' ').toLowerCase().includes(q));
 const list=(DEMO.movements||[]).filter(m=>(sf==='all'||sf===m.type)&&matches(byId.get(m.material))).slice().reverse();
 [...el('stockRows').rows].forEach((tr,i)=>{
  const m=list[i];if(!m)return;
  const td=tr.insertCell();td.className='v48-row-action';
  const correction=(DEMO.warehouseCorrections||[]).find(c=>(c.movementIds||[]).includes(m.id));
  if(correction){td.innerHTML='<span class="v48-status">Исправлено · '+safe(correction.id)+'</span>';return}
  if(m.type.startsWith('reverse_')){td.textContent='Сторно к '+(m.reversalOf||'—');return}
  if(!['receipt','issue','return'].includes(m.type)){td.textContent='—';return}
  if(m.receiptId){td.textContent='Исправление через накладную';return}
  td.innerHTML='<button type="button" data-v48-correction-movement="'+safe(m.id)+'">Исправить</button>';
 });
};
el('stockRows').addEventListener('click',e=>{const b=e.target.closest('[data-v48-correction-movement]');if(b)openCorrection({type:'movement',id:b.dataset.v48CorrectionMovement})});
const typ=el('warehouseMovementTypeFilter');for(const [value,label] of [['reverse_receipt','Сторно прихода'],['reverse_issue','Сторно выдачи'],['reverse_return','Сторно возврата']])typ.add(new Option(label,value));
// One-click jump from purchase requests is a convenience, while approvals remain owned by the leader.
for(const id of ['engineerMaterialsRows','directorMaterialsRows'])el(id).addEventListener('click',e=>{
 const button=e.target.closest('[data-v48-to-receipt]');if(!button)return;
 e.stopPropagation();goTab('stock');el('warehouseActionOpen').click();el('warehouseActionDialog').close();el('newReceipt').click();
 el('v48ReceiptPurchase').value=button.dataset.v48ToReceipt;populatePurchaseLines();
});
// Attached procurement request in the receipt document printout.
const oldPrintReceipt=printReceiptDocument;
printReceiptDocument=function(id){return oldPrintReceipt(id)};
})();
// --- end v48 ---
