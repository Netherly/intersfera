
// v31. One acceptance by the exploitation clerk and one review by the chief engineer.
// This is local demonstration workflow only; external ADS is never modified.
(() => {
  'use strict';
  const q=s=>document.querySelector(s);
  document.title='СЭД ЖИС ТО — v31 · Возврат и закрытие нарядов';
  document.querySelector('header p')?.append(document.createTextNode(' · v31'));
  const nowDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  const getOrder=id=>(DEMO.documents||[]).find(d=>d.type==='order'&&String(d.id)===String(id));
  const write=(o,event,comment,role)=>{o.workflowHistory??=[];o.workflowHistory.push({at:new Date().toISOString(),event,comment:comment||'',role});};
  const style=document.createElement('style');
  style.textContent=`#v31PaperWrap{border:1px solid #c6dccd;background:#f4faf5;padding:15px;border-radius:10px;margin:14px 0}
    #v31PaperWrap>label{display:flex;gap:10px;align-items:flex-start;font-size:15px}
    #v31PaperWrap input{margin-top:4px;flex-shrink:0}
    #v31Process{margin:15px 0;padding:12px 15px;border-radius:9px;background:#f0f5f2;border:1px solid #d7e4da}
    #v31Process strong{display:block;margin-bottom:6px}
    #v31Process p{font-size:14px;color:#45685b;margin:5px 0}
    #visitDialog #closeReceipt{border-top:1px solid #e2ebe5;padding-top:10px}
    #visitDialog #visitSubmit{padding:12px 20px;min-width:220px}`;
  document.head.append(style);
  // Put the physical-paper confirmation into the SAME acceptance dialog as the result and materials.
  const box=document.createElement('section');box.id='v31PaperWrap';
  box.innerHTML=`<label><input type="checkbox" id="v31PaperConfirmed"><span><b>Подписанный бумажный акт для УК получен</b><br>
  <span class="note">Подтверждает делопроизводитель службы эксплуатации после возврата исполнителя. Один экземпляр остаётся у собственника, второй принимается в УК. Скан и повторный ввод сведений о подписанте не требуются.</span></span></label>
  <p class="note" id="v31PaperHint" style="margin:9px 0 0">При завершении работ это обязательное условие передачи на проверку.</p></section>`;
  const source=q('#visitResult')?.closest('label');
  if(source)source.after(box);
  const materialLabel=q('#closeReceipt');
  if(materialLabel){
    materialLabel.querySelector('span').lastChild.textContent=' Подтверждаю: указанный неиспользованный материал фактически возвращён на склад';
    materialLabel.querySelector('small').textContent='Отмечается только если в таблице указан фактический возврат. При продлении материалы могут оставаться у исполнителя.';
  }
  const materialHelp=q('#visitRows')?.closest('.scroll')?.nextElementSibling;
  if(materialHelp)materialHelp.textContent='Укажите фактический расход и возврат. При завершении весь полученный материал должен быть распределён. При продлении часть материала может остаться у исполнителя. Подтверждение главного инженера проведёт расход и необходимые складские операции.';
  const orderedText={complete:'Работа выполнена — принять подписанный акт, расход и возврат',extend:'Требуется продление — указать причину и новый срок'};
  const previousOpen=openVisit;
  openVisit=function(id){
    previousOpen(id);
    const o=getOrder(id);if(!o)return;
    q('#visitTitle').textContent='Приём результата исполнителя · '+o.number;
    q('#visitSubmit').textContent='Передать главному инженеру';
    q('#visitSubmit').disabled=!hasPermission(DEMO,demoRole,'materials.return');
    q('#visitResult').closest('label').firstChild.textContent='Фактически выполненные работы';
    q('#visitResult').placeholder='Кратко укажите, что сделал исполнитель. При продлении можно оставить поле пустым.';
    q('#simpleReasonBox').firstChild.textContent='Почему требуется продление и что осталось выполнить';
    q('#closeReceiptCheck').checked=false;
    q('#v31PaperConfirmed').checked=!!o.paperActReceipt?.signedConfirmed;
    const update=()=>{
      const ext=q('#visitDecision').value==='extend';
      box.classList.toggle('hidden',ext);
      if(ext)q('#v31PaperConfirmed').checked=false;
      q('#v31PaperHint').textContent=ext?'При продлении акт выполненных работ не требуется. Обязателен комментарий с причиной и новым сроком.':
       o.paperActReceipt?.signedConfirmed?'Бумажный акт уже зарегистрирован ранее.':'Христенко подтверждает получение подписанного бумажного экземпляра одним действием.';
      const anyReturn=[...q('#visitRows').querySelectorAll('.visitReturn')].some(x=>Number(x.value)>0);
      if(materialLabel){materialLabel.classList.toggle('hidden',!anyReturn);if(!anyReturn)q('#closeReceiptCheck').checked=false}
    };
    // v31 dynamic hints run after the prior simpleDecision() handler updates suggested quantities.
    q('#visitDialog').dataset.v31Open='1';
    update();
  };
  q('#visitDialog').addEventListener('click',e=>{
    if(e.target.closest('[data-simple-decision]'))queueMicrotask(()=>{
      const ext=q('#visitDecision').value==='extend';box.classList.toggle('hidden',ext);if(ext)q('#v31PaperConfirmed').checked=false;
      if(materialLabel){const ret=[...q('#visitRows').querySelectorAll('.visitReturn')].some(x=>Number(x.value)>0);materialLabel.classList.toggle('hidden',!ret);if(!ret)q('#closeReceiptCheck').checked=false;}
    });
  });
  q('#visitRows').addEventListener('input',()=>queueMicrotask(()=>{
    if(!materialLabel)return;
    const ret=[...q('#visitRows').querySelectorAll('.visitReturn')].some(x=>Number(x.value)>0);
    materialLabel.classList.toggle('hidden',!ret);if(!ret)q('#closeReceiptCheck').checked=false;
  }));
  q('#visitSubmit').onclick=async()=>{
    try{
      const id=openedOrder,order=getOrder(id);
      if(!order||!['issued','inwork'].includes(order.stage))throw Error('Наряд ещё не выдан или уже передан на проверку');
      if(!hasPermission(DEMO,demoRole,'materials.return'))throw Error('Приём оформляет делопроизводитель службы эксплуатации или уполномоченный заместитель');
      if((order.visits||[]).some(v=>v.status==='submitted'))throw Error('Предыдущий итог ещё не рассмотрен главным инженером');
      const decision=q('#visitDecision').value,completed=decision==='complete';
      const result=q('#visitResult').value.trim(),reason=q('#simpleReason').value.trim();
      if(completed&&!result)throw Error('Укажите фактически выполненные работы');
      if(!completed&&!reason)throw Error('При продлении обязательна причина и перечень оставшихся работ');
      if(completed&&!order.paperActReceipt?.signedConfirmed&&!q('#v31PaperConfirmed').checked)
        throw Error('Подтвердите получение бумажного акта с подписью собственника');
      const lines=[...q('#visitRows').querySelectorAll('[data-visit-material]')].map(tr=>({
        material:tr.dataset.visitMaterial,employee:tr.dataset.employee,
        used:Number(tr.querySelector('.visitUsed').value.replace(',','.')),
        returned:Number(tr.querySelector('.visitReturn').value.replace(',','.'))
      }));
      const anyReturn=lines.some(l=>l.returned>0);
      if(anyReturn&&!q('#closeReceiptCheck').checked)
        throw Error('Подтвердите фактический приём указанного возврата материалов');
      const message=completed?result:`${result?result+'\n':''}Причина продления: ${reason}`;
      const input={decision,result:message,due:q('#visitDue').value,lines};
      const working=structuredClone(DEMO);
      const v=submitCloseSummary(working,id,input,demoRole,returnToken,anyReturn);
      const o=working.documents.find(x=>x.id===Number(id));
      const at=new Date().toISOString();
      const report=working.materialReports.find(r=>r.id===v.reportId);
      if(report){report.submittedRole=demoRole;report.submittedBy=staffIdentity(demoRole);report.history.push({at,event:'Делопроизводитель принял отчёт исполнителя, расход и возврат материалов',actor:staffIdentity(demoRole)});}
      v.v31Intake={at,acceptedBy:staffIdentity(demoRole),decision,paperActAccepted:completed,
        materialReturnAccepted:anyReturn,reason:completed?'':reason};
      if(completed&&!o.paperActReceipt?.signedConfirmed){
        const p=(working.executorPackets||[]).filter(p=>String(p.order)===String(id)&&p.status==='issued').at(-1);
        o.paperActReceipt={receivedAt:nowDay(),registeredAt:at,registeredBy:staffIdentity(demoRole),
          role:demoRole,signedBy:'См. подпись в бумажном акте',note:'Принято вместе с результатом выезда',
          signedConfirmed:true,packetId:p?.id??null};
        o.paperActHistory??=[];o.paperActHistory.push({at,action:'Получен бумажный акт с подписью собственника',actor:staffIdentity(demoRole),receivedAt:o.paperActReceipt.receivedAt});
      }
      write(o,completed?'Делопроизводитель принял подписанный акт, расход и результат; направлено главному инженеру':
        'Делопроизводитель направил продление главному инженеру',completed?message:`До ${input.due}. ${reason}`,demoRole);
      commitFlow(working);q('#visitDialog').close();await flowRefresh();showOrderCard(id);
      toast(completed?'Бумажный акт и результат приняты. Передано главному инженеру.':'Продление с причиной передано главному инженеру.');
    }catch(e){toast(e.message)}
  };
  // Preserve existing atomic engineer approval: check result and used quantities, confirm return,
  // create/write off the material act, and close when the outcome is complete.
  const originalReview=openSimpleReview;
  openSimpleReview=function(id,visitId){
    originalReview(id,visitId);
    const d=getOrder(id),v=d?.visits?.find(v=>v.id===visitId),r=DEMO.materialReports.find(x=>x.id===v?.reportId);
    if(!v)return;
    const paper=d.paperActReceipt?.signedConfirmed;
    q('#simpleReviewBody').insertAdjacentHTML('beforeend',`<div id="v31ReviewFacts" class="v29Status ${v.decision==='complete'?(paper?'ok':'wait'):'ok'}">
      <b>${v.decision==='complete'?(paper?'✓ Бумажный акт с подписью собственника получен':'⚠ Не зарегистрирован бумажный акт'):'Продление — бумажный акт на этом этапе не требуется'}</b>
      <p>Приём оформил: ${esc(v.v31Intake?.acceptedBy||v.actor||'—')}</p>
      ${r?`<p>Расход и возврат материалов: ${r.lines.length} поз.; возврат ${r.receiptAcknowledged?'фактически принят':'ожидает приёма или не требуется'}.</p>`:''}
      ${v.decision==='extend'?`<p><b>Новый срок:</b> ${esc(v.due||'—')} · <b>Причина:</b> ${esc(v.v31Intake?.reason||v.result)}</p>`:''}
      <p class="note">Подтверждение главного инженера ${v.decision==='complete'?'автоматически закроет наряд после всех проверок и списания':'сохранит продление, оставив наряд в работе'}.</p>
    </div>`);
    if(v.decision==='complete'&&!paper)q('#simpleApprove').disabled=true;
  };
  const previousShowCard=showOrderCard;
  showOrderCard=function(id){
    const result=previousShowCard(id);
    const d=getOrder(id);if(!d)return result;
    const waiting=(d.visits||[]).some(v=>v.status==='submitted');
    const button=q('#simpleNext');
    if(['issued','inwork'].includes(d.stage)&&!waiting){
      button.textContent='Принять результат / продлить';
      button.hidden=false;button.disabled=!hasPermission(DEMO,demoRole,'materials.return');
      q('#simpleWait').textContent=button.disabled?'Приём результата оформляет делопроизводитель службы эксплуатации или уполномоченный заместитель.':
        'Одна форма: бумажный акт либо причина продления, фактический расход и возврат материалов.';
      simpleAction=()=>openVisit(id);
    }
    if(waiting){
      const v=(d.visits||[]).find(v=>v.status==='submitted');
      if(demoRole==='engineer')button.textContent=v.decision==='complete'?'Проверить и закрыть':'Проверить продление';
      q('#simpleWait').textContent='Результат принят делопроизводителем. Ожидает решения главного инженера.';
    }
    if(d.stage==='closed')q('#simpleWait').textContent='Главный инженер подтвердил результат; наряд закрыт в СЭД. Статус внешней АДС не менялся.';
    const paperBtn=q('#v29RegisterAct');
    // The normal workflow confirms the signed paper act in the single intake form.
    // Keep legacy separate-registration available only for older already-submitted/finished orders.
    if(paperBtn&&['issued','inwork'].includes(d.stage)&&!waiting)paperBtn.classList.add('hidden');
    const legacyNote=q('#v29PaperAct>.note');
    if(legacyNote)legacyNote.textContent='Бумажный акт принимается одной отметкой при оформлении итога выезда. Отдельная регистрация нужна только для ранее оформленных возвратов.';
    const results=q('#v26Results > h3');if(results)results.textContent='Приём результата и проверка главным инженером';
    // Avoid giving a second prominent route to the same stock accounting operation.
    q('#v26MaterialsControls [data-v26-tool="settlement"]')?.classList.add('hidden');
    return result;
  };
  // Unconditionally block closure without paper receipt, including older demo orders with packets
  // generated before the two-copy act was added. Do not infer that printing equals receiving.
  const priorChecks=orderChecks;
  orderChecks=function(model,id){const c=priorChecks(model,id);const d=model.documents.find(x=>x.type==='order'&&String(x.id)===String(id));
    if(!d)return c;
    c.paperActRequired=true;c.paperActReceived=Boolean(d.paperActReceipt?.signedConfirmed);
    if(!c.paperActReceived)c.canClose=false;
    return c;};
  const priorTransition=transitionOrder;
  transitionOrder=function(model,id,next,role,result){
    if(next==='closed'){
      const d=model.documents.find(x=>x.type==='order'&&String(x.id)===String(id));
      if(!d?.paperActReceipt?.signedConfirmed)throw Error('Нельзя закрыть без подтверждения получения подписанного бумажного акта в УК');
    }
    return priorTransition(model,id,next,role,result);
  };
  // A small process label visible inside the unified card, without duplicating forms or actions.
  const process=document.createElement('div');process.id='v31Process';
  q('#v26Overview')?.after(process);
  const beforeStatusShow=showOrderCard;
  showOrderCard=function(id){const result=beforeStatusShow(id);const o=getOrder(id);if(!o)return result;
    const visit=(o.visits||[]).filter(v=>v.status==='submitted').at(-1);
    const label=o.stage==='closed'?'Завершено: подтверждено главным инженером':visit?'Этап 2 из 2: проверка главным инженером':
      ['issued','inwork'].includes(o.stage)?'Этап 1 из 2: приём результата делопроизводителем':o.stage==='draft'?'Наряд ещё не выдан':'Ожидается проверка';
    process.innerHTML=`<strong>${esc(label)}</strong><p>Приём бумажного акта или продление с причиной → расход и возврат материалов → решение главного инженера.</p>`;
    return result;
  };
  window.SED_v31={singleIntake:true,autoCloseOnEngineerApproval:true,returnToAds:false};
})();

