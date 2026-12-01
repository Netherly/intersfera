// Consolidated close: one receipt by warehouse, one atomic approval by engineer.
function submitCloseSummary(model,id,input,role,token,received){
 if(!hasPermission(model,role,'materials.return'))throw Error('Итог с приёмом материалов оформляет делопроизводитель или действующий заместитель');
 const w=structuredClone(model),v=returnVisit(w,id,input,'worker',token);v.actor=staffIdentity(role);v.role=role;v.simpleClose=true;
 const report=w.materialReports.find(r=>r.id===v.reportId);
 if(report&&report.lines.some(l=>l.returned>0)&&received){report.receiptAcknowledged={by:staffIdentity(role),role,at:new Date().toISOString()};}
 Object.assign(model,w);return v;
}
function approveAndClose(model,id,vid,role){
 if(role!=='engineer')throw Error('Подтверждает главный инженер');
 const original=model.documents.find(d=>d.id===Number(id));if(original?.stage==='closed')return original;
 const w=structuredClone(model),d=w.documents.find(d=>d.id===Number(id)),v=d?.visits?.find(v=>v.id===vid);if(!v)throw Error('Итог не найден');
 const r=w.materialReports.find(r=>r.id===v.reportId);
 if(r&&!r.returnConfirmed&&r.lines.some(l=>l.returned>0)&&!r.receiptAcknowledged)throw Error('Фактический приём возврата делопроизводителем службы эксплуатации ещё не подтверждён');
 approveVisit(w,id,vid,role);
 if(r&&!r.returnConfirmed){confirmMaterialReport(w,r.id,'return',r.receiptAcknowledged.role);r.returnConfirmedBy=r.receiptAcknowledged.by;}
 if(v.decision==='complete'){
  if(warehouseBalance(w).holders.some(h=>h.order===String(id)&&h.pending>1e-7)){
   let a=w.writeoffActs.find(a=>a.order===String(id)&&a.status==='draft');if(a)refreshWriteoff(w,a.id);else a=prepareWriteoff(w,id);confirmWriteoff(w,a.id);a.confirmedBy=staffIdentity(role);a.history.push({at:new Date().toISOString(),action:'Подтверждено при закрытии: '+staffIdentity(role)});
  }
  transitionOrder(w,id,'closed',role);
 }
 Object.assign(model,w);return model.documents.find(d=>d.id===Number(id));
}
const receipt=document.createElement('label');receipt.id='closeReceipt';receipt.innerHTML='<span><input type="checkbox" id="closeReceiptCheck"> Подтверждаю: указанный возврат фактически принят на склад</span><small>Если материалы ещё у исполнителя, оставьте без отметки. Закрытие будет ждать приёма.</small>';$('#visitSubmit').before(receipt);
$('#visitRole').closest('label').classList.add('hidden');
const closeOpenVisit=openVisit;openVisit=function(id){closeOpenVisit(id);$('#visitTitle').textContent='Итог заявки · '+DEMO.documents.find(d=>d.id===Number(id)).number;$('#closeReceiptCheck').checked=false;$('#visitSubmit').textContent='Передать главному инженеру';$('#visitSubmit').disabled=!hasPermission(DEMO,demoRole,'materials.return')};
$('#visitSubmit').onclick=async()=>{try{
 const decision=$('#visitDecision').value,result=$('#visitResult').value.trim(),reason=$('#simpleReason').value.trim();if(!result)throw Error('Напишите, что выполнено');if(decision==='extend'&&!reason)throw Error('Укажите причину повторного выхода');
 const input={decision,result:result+(decision==='extend'?'\nПричина продолжения: '+reason:''),due:$('#visitDue').value,lines:[...$('#visitRows').querySelectorAll('[data-visit-material]')].map(tr=>({material:tr.dataset.visitMaterial,employee:tr.dataset.employee,used:Number(tr.querySelector('.visitUsed').value),returned:Number(tr.querySelector('.visitReturn').value)}))};
 const w=structuredClone(DEMO);submitCloseSummary(w,openedOrder,input,demoRole,returnToken,$('#closeReceiptCheck').checked);commitFlow(w);$('#visitDialog').close();await flowRefresh();showOrderCard(openedOrder);toast('Передано главному инженеру. Документы и списание оформятся после подтверждения.');
 }catch(e){toast(e.message)}};
const closeReview=openSimpleReview;openSimpleReview=function(id,vid){closeReview(id,vid);const d=DEMO.documents.find(d=>d.id===Number(id)),v=d.visits.find(v=>v.id===vid),r=DEMO.materialReports.find(r=>r.id===v.reportId);$('#simpleApprove').textContent=v.decision==='complete'?'Подтвердить и закрыть':'Подтвердить продление';if(r?.receiptAcknowledged)$('#simpleReviewBody').insertAdjacentHTML('beforeend','<p>✓ Возврат принят: '+esc(r.receiptAcknowledged.by)+'</p>');
 $('#simpleApprove').onclick=async()=>{try{const w=structuredClone(DEMO);approveAndClose(w,id,vid,demoRole);commitFlow(w);$('#simpleReview').close();await flowRefresh();showOrderCard(id);toast(v.decision==='complete'?'Наряд закрыт. Акты и списание оформлены.':'Продление подтверждено.')}catch(e){toast(e.message)}};
};
const closeShowCard=showOrderCard;showOrderCard=function(id){closeShowCard(id);const d=DEMO.documents.find(d=>d.id===Number(id));if(!d||d.stage==='closed')return;const v=(d.visits||[]).find(v=>v.status==='submitted'),packet=DEMO.executorPackets.filter(p=>p.order===String(id)).at(-1);
 if(v?.simpleClose){const r=DEMO.materialReports.find(r=>r.id===v.reportId);if(r&&!r.returnConfirmed&&!r.receiptAcknowledged&&r.lines.some(l=>l.returned>0)){
 $('#simpleNext').hidden=false;$('#simpleNext').textContent='Принять возврат';$('#simpleNext').disabled=!hasPermission(DEMO,demoRole,'materials.return');$('#simpleWait').textContent='После фактического приёма возврата подтвердите его. Затем главный инженер сможет закрыть наряд.';
 simpleAction=async()=>{if(!confirm('Указанные в отчёте материалы действительно получены на склад?'))return;const w=structuredClone(DEMO),report=w.materialReports.find(x=>x.id===r.id);if(!hasPermission(w,demoRole,'materials.return'))throw Error('Нет права приёма возврата');report.receiptAcknowledged={by:staffIdentity(demoRole),role:demoRole,at:new Date().toISOString()};commitFlow(w);showOrderCard(id)};
 }return;}
 if(!v&&['issued','inwork'].includes(d.stage)&&(!d.guidedFlow||packet?.status==='issued')){$('#simpleNext').textContent='Закрыть заявку / оформить итог';$('#simpleNext').disabled=!hasPermission(DEMO,demoRole,'materials.return');$('#simpleWait').textContent=hasPermission(DEMO,demoRole,'materials.return')?'Заполните результат, расход и фактический возврат в одном окне.':'Итог оформляет делопроизводитель службы эксплуатации или заместитель.';simpleAction=()=>openVisit(id);}
};
