
// v39: paid work type in the order and clear, role-restricted manual approvals.
// Only a local demo: role switching in a browser is NOT server authorization.
(() => {
 'use strict';
 const $39 = s => document.querySelector(s);
 const clean39 = s => String(s??'').trim();
 const html39 = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const paidActors = () => demoRole==='hristenko'||demoRole==='engineer';
 const actorLabel = () => typeof staffIdentity==='function'?staffIdentity(demoRole):({'hristenko':'Делопроизводитель службы эксплуатации','engineer':'Главный инженер'}[demoRole]||demoRole);
 
 // Same identifier is reused in the document editor, the packet editor and the unified order card.
 PACKET_TYPES.paid={name:'Платная',forms:['order']};
 for(const id of ['planKind','packetWorkType']){
   const select=$39('#'+id);if(!select||select.querySelector('option[value="paid"]'))continue;
   const item=new Option('Платная','paid');
   const emergency=select.querySelector('option[value="emergency"]');
   if(emergency)emergency.after(item);else select.append(item);
 }
 let autoPaid=false;
 $39('#docRequest')?.addEventListener('change',()=>{
   if(!$39('#docEditor')?.open||$39('#documentType')?.value!=='order'||(editing&&editing.stage!=='draft'))return;
   const id=$39('#docRequest').value;
   const r=(DEMO.requests||[]).find(x=>String(x.id)===String(id));
   const kind=$39('#planKind');
   if(r?.type==='Платная'){
     kind.value='paid';autoPaid=true;
   }else if(autoPaid){
     if(kind.value==='paid')kind.value='general';
     autoPaid=false;
   }
 });
 $39('#createDocument')?.addEventListener('click',()=>{autoPaid=false});

 // A paid order created directly from the approved calculation must retain its paid type.
 // This does not issue materials or assume a payment.
 const apiBefore39=api;
 api=async function(path,body){
   const isPaidNew=path==='document'&&body?.type==='order'&&!$39('#docEditor')?.open&&
     $39('#paidDialog')?.open&&!!paidEditing?.id&&!!paidEditing?.agreed&&
     clean39(body.fields?.notes).includes(clean39(paidEditing.number));
   const result=await apiBefore39(path,body);
   if(isPaidNew){
     const d=(DEMO.documents||[]).find(x=>String(x.id)===String(result.id)&&x.type==='order');
     if(d&&d.stage==='draft'){
       d.workKind='paid';
       d.paidRequestId=paidEditing.id;
       // Customer-owned/no materials means there is nothing to issue from the UK stock.
       // UK-supplied materials remain intentionally unspecified until a clerk plans the quantities.
       if(/материалы заказчика|без материалов|не требуются/i.test(clean39(paidEditing.source)) && Number(paidEditing.materials||0)===0){
         d.materialMode='no';d.plannedMaterials=[];
       }
       persistDemo();
     }
   }
   return result;
 };
 // The historical work-order kind cannot be silently rewritten after issue.
 // In the card, always show a separate paid-source label when linked to a paid calculation.
 const oldCard39=showOrderCard;
 showOrderCard=function(id){
   const result=oldCard39(id);
   const d=(DEMO.documents||[]).find(x=>x.type==='order'&&String(x.id)===String(id));
   const overview=$39('#v26Overview');
   overview?.querySelector('#v39PaidSource')?.remove();
   if(!d||!overview)return result;
   const p=v56PaidForDocument(DEMO,d);
   const ads=(DEMO.requests||[]).find(x=>String(x.id)===String(d.request_id));
   if(p||ads?.type==='Платная'){
     const el=document.createElement('div');el.id='v39PaidSource';
     el.innerHTML='<span class="v26-label">Классификация заявки</span><b>Платная</b>'+
       (p?'<small style="display:block;color:#5a7466;margin-top:3px">Расчёт '+html39(p.number||'')+'</small>':
         '<small style="display:block;color:#5a7466;margin-top:3px">АДС: требуется отдельный расчёт стоимости</small>');
     overview.append(el);
   }
   return result;
 };

 // Only the clerk and chief engineer may record the customer's agreement and the
 // documentary payment note. A note is not confirmation of money arriving in the bank.
 const previousPaidSave39=paidSave;
 paidSave=function(agree=false){
   if(agree&&!paidActors())throw Error('Согласие собственника фиксируют делопроизводитель службы эксплуатации или главный инженер.');
   const before=!!paidEditing?.agreed;
   const r=previousPaidSave39(agree);
   if(agree&&!before&&r?.agreed){
     const who=actorLabel();
     r.agreed.recordedBy=who;
     r.history??=[];
     r.history.push({at:new Date().toISOString(),event:'Согласие собственника зафиксировано: '+who});
     const i=(DEMO.paidRequests||[]).findIndex(x=>String(x.id)===String(r.id));
     if(i>=0)DEMO.paidRequests[i]=structuredClone(r);
     persistDemo();
     renderPaid();paidDraw();
   }
   return r;
 };
 for(const id of ['pAgree','pPay']){
   $39('#'+id)?.addEventListener('click',e=>{
     if(paidActors())return;
     e.preventDefault();e.stopImmediatePropagation();
     toast('Действие доступно только делопроизводителю службы эксплуатации или главному инженеру.');
   },true);
 }
 const oldPayment39=$39('#pPay').onclick;
 $39('#pPay').onclick=async function(...args){
   if(!paidActors())return toast('Отметку об оплате вносят Христенко или Поляков по подтверждающему документу.');
   const before=paidEditing?.payments?.length||0;
   const result=await oldPayment39.apply(this,args);
   if(paidEditing?.payments?.length>before){
     const p=paidEditing.payments.at(-1);
     if(p){
       p.recordedBy=actorLabel();
       const record=(DEMO.paidRequests||[]).find(x=>String(x.id)===String(paidEditing.id));
       if(record)record.payments=structuredClone(paidEditing.payments);
       persistDemo();
       paidDraw();renderPaid();
     }
   }
   return result;
 };
 const oldPaidDraw39=paidDraw;
 paidDraw=function(){
   oldPaidDraw39();
   $39('#pAgree').disabled=$39('#pAgree').disabled||!paidActors();
   $39('#pPay').disabled=$39('#pPay').disabled||!paidActors();
   $39('#pAgree').title=paidActors()?'Зафиксировать согласие':'Только делопроизводитель или главный инженер';
   $39('#pPay').title=paidActors()?'Ручная отметка по платёжному документу':'Только делопроизводитель или главный инженер';
   const p=$39('#pHistory');
   if(p&&paidEditing?.payments?.length){
     const known=paidEditing.payments.filter(x=>x.recordedBy);
     if(known.length){
       const note=document.createElement('div');note.id='v39PaymentActors';note.className='note';
       note.innerHTML=known.map(x=>'<p>Отметку по документу '+html39(x.ref)+' внёс: '+html39(x.recordedBy)+'</p>').join('');
       p.append(note);
     }
   }
 };
 $39('#demoRole')?.addEventListener('change',()=>{if($39('#paidDialog')?.open&&paidEditing)paidDraw()});
 const roleInfo=document.createElement('p');roleInfo.id='v39PaidRoleInfo';roleInfo.className='note';
 roleInfo.textContent='Согласие собственника и отметки об оплате по документам фиксируют делопроизводитель службы эксплуатации или главный инженер. Отметка об оплате не подтверждает поступление средств в банк; требуется сверка с бухгалтерией. В демо права проверяются только в браузере.';
 $39('#paidV38Links')?.after(roleInfo);
 // Keep a clearly identifiable local demonstration version.
 document.title='СЭД ЖИС ТО · v39 (демо)';
 const head=$39('header p');if(head)head.append(document.createTextNode(' · v39'));
 window.SED_v39={paidKind:true,paidActors:['hristenko','engineer']};
})();
