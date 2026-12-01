
// v34: Direct issuance navigation from the unified order card and the intake dialog.
// Receipt/closing may not bypass the physical packet issuance requirement.
(() => {
  'use strict';
  const q = s => document.querySelector(s);
  const getOrder=id=> (DEMO.documents||[]).find(o=>o.type==='order' && String(o.id)===String(id));
  const packets=id=>(DEMO.executorPackets||[]).filter(p=>String(p.order)===String(id));
  const needsIssue=id=>{
    const o=getOrder(id);
    return Boolean(o && o.guidedFlow && ['issued','inwork'].includes(o.stage) &&
      !packets(id).some(p=>p.status==='issued'));
  };
  const hasIssueRights=()=>hasPermission(DEMO,demoRole,'orders.issue');
  const css=document.createElement('style');
  css.textContent=`
    .v34-packet-reminder{border:2px solid #cc9b39;background:#fff9ed;border-radius:12px;
      padding:16px 18px;margin:12px 0 20px;color:#573b14;line-height:1.5}
    .v34-packet-reminder h3{margin:0 0 7px;color:#63420a;font-size:18px}
    .v34-packet-reminder p{margin:5px 0 13px;font-size:15px}
    .v34-packet-reminder button{background:#326d52;color:white;border-color:#326d52;min-width:235px}
    .v34-packet-reminder button:disabled{background:#d5ded8;color:#53645a;border-color:#c8d4ca}
    .v34-packet-reminder.v34-ready{border-color:#82b296;background:#f2faf4;color:#245336}
    .v34-packet-reminder.v34-ready h3{color:#245336}
    #v34CardIssue{margin:10px 0;padding:10px 12px;background:#fff8ed;border:1px solid #e3c68e;border-radius:9px}
    #v34CardIssue .note{margin:7px 0 0}
    #executorPacketDialog .v34-packet-guide{margin:12px 0;padding:12px;background:#f0f7f2;border:1px solid #bad4c3;border-radius:8px;line-height:1.5}
  `;
  document.head.append(css);

  // Keep an open intake form in the DOM while a second modal is used for packet issuance.
  const intake=q('#visitDialog');
  const header=intake.querySelector(':scope > .row');
  const panel=document.createElement('section');panel.id='v34IntakePacket';panel.className='v34-packet-reminder';
  panel.hidden=true;
  panel.innerHTML=`<h3>Сначала отметьте выдачу пакета исполнителю</h3>
    <p>Наряд уже выдан, но в СЭД ещё не зарегистрирована выдача бумажного комплекта исполнителю. Без этой отметки принять итог работ нельзя.</p>
    <button type="button" id="v34ToPacket">Перейти к выдаче пакета</button>
    <p id="v34IssueRights" class="note" hidden>Выдачу отмечает делопроизводитель службы эксплуатации или уполномоченный заместитель.</p>
    <p class="note">Заполненные сведения о результате работ и материалах сохранятся в открытой форме. Выдачу отмечайте только если комплект действительно передан исполнителю.</p>`;
  header.after(panel);
  const info=document.createElement('div');info.id='v34AfterIssue';info.className='v34-packet-reminder v34-ready';info.hidden=true;
  info.innerHTML='<h3>Пакет выдан исполнителю</h3><p>Отметка о выдаче сохранена. Можно продолжить оформление итога и передать его главному инженеру.</p>';
  panel.after(info);

  let returnToIntake=null;
  const cardBox=document.createElement('div');cardBox.id='v34CardIssue';cardBox.hidden=true;
  cardBox.innerHTML='<b>Для этого наряда не подтверждена выдача пакета исполнителю.</b><p class="note">Перейдите к пакету, распечатайте необходимые документы и отметьте фактическую выдачу. Затем возвращайтесь к приёму результата.</p>';
  q('#simpleNext')?.closest('.simpleAction')?.append(cardBox);

  const packetDlg=q('#executorPacketDialog');
  const packetHint=document.createElement('p');packetHint.className='v34-packet-guide';
  packetHint.innerHTML='<b>Выдача бумажного комплекта исполнителю.</b> В списке подготовленных пакетов нажмите «Выдать исполнителю» только после фактической передачи документов. При отсутствии актуального комплекта сначала подготовьте и распечатайте его.';
  packetDlg.querySelector('#packetVersions').before(packetHint);

  function setIntakeNotice(){
    if(!intake.open)return;
    const missing=needsIssue(openedOrder);
    panel.hidden=!missing;
    q('#v34ToPacket').disabled=!hasIssueRights();
    q('#v34IssueRights').hidden=hasIssueRights();
    if(missing){info.hidden=true;}
  }
  function openFromIntake(){
    if(!intake.open||!needsIssue(openedOrder))return;
    returnToIntake=String(openedOrder);
    showExecutorPackets(openedOrder);
  }
  q('#v34ToPacket').onclick=openFromIntake;

  const earlierOpen=openVisit;
  openVisit=function(id){
    const result=earlierOpen(id);
    info.hidden=true;
    setIntakeNotice();
    return result;
  };
  const earlierCard=showOrderCard;
  showOrderCard=function(id){
    const result=earlierCard(id);
    const missing=needsIssue(id),action=q('#simpleNext');
    cardBox.hidden=!missing;
    if(missing && action && hasIssueRights()){
      action.hidden=false;
      action.disabled=false;
      action.textContent='Перейти к выдаче пакета';
      action.title='Подготовить / проверить комплект и отметить фактическую выдачу';
      simpleAction=()=>showExecutorPackets(id);
      q('#simpleWait').textContent='Пакет документов подготовлен, но выдача исполнителю ещё не подтверждена.';
    }else if(missing && action){
      action.disabled=true;
      q('#simpleWait').textContent='Выдачу отмечает делопроизводитель службы эксплуатации или уполномоченный заместитель.';
    }
    return result;
  };

  // Existing inline errors are retained. This also reveals the recovery button immediately.
  const beforeSubmit=q('#visitSubmit').onclick;
  q('#visitSubmit').onclick=async function(...args){
    if(needsIssue(openedOrder)){
      panel.hidden=false;
      info.hidden=true;
      panel.scrollIntoView({block:'nearest',behavior:'instant'});
      // The user can correct issuance without losing text, checkboxes or material quantities.
      toast('Сначала отметьте выдачу пакета исполнителю. Нажмите «Перейти к выдаче пакета» выше.');
      return;
    }
    return beforeSubmit?.apply(this,args);
  };
  // When the existing packet handler issues the packet, return to the still-open intake.
  q('#packetVersions').addEventListener('click', e=>{
    const b=e.target.closest('[data-packet-issue]');
    if(!b||!returnToIntake)return;
    const originalOrder=returnToIntake;
    queueMicrotask(()=>{
      const issued=packets(originalOrder).some(p=>p.status==='issued');
      if(!issued){setIntakeNotice();return;}
      returnToIntake=null;
      if(packetDlg.open)packetDlg.close();
      panel.hidden=true;
      info.hidden=false;
      const notice=intake.querySelector(':scope > .v33-notice');
      if(notice)notice.hidden=true;
      if(intake.open){intake.scrollTop=0;info.scrollIntoView({block:'nearest',behavior:'instant'});}
    });
  });
  packetDlg.addEventListener('close',()=>{returnToIntake=null;if(intake.open)setIntakeNotice()});
  intake.addEventListener('close',()=>{returnToIntake=null;panel.hidden=true;info.hidden=true});
  document.title='СЭД ЖИС ТО — v34 · Прямой переход к выдаче пакета';
  document.querySelector('header p')?.append(document.createTextNode(' · v34'));
  window.SED_v34={inlinePacketIssuance:true,preserveIntake:true,packetIssued: id=>!needsIssue(id)};
})();

