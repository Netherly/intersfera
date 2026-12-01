
// v33: Make workflow validation/errors readable INSIDE modal windows.
// The top-right Close only dismisses the card; it does not close a work order.
(() => {
  'use strict';
  const $q=(s)=>document.querySelector(s);
  const style=document.createElement('style');
  style.textContent=`
    dialog .v33-notice{display:block;background:#fff7e9;border:2px solid #bd7a21;border-radius:10px;
      color:#5d3405;padding:15px 18px;margin:14px 0 16px;line-height:1.5;font-size:16px;
      white-space:pre-wrap;box-shadow:0 3px 12px #00000012;outline:none}
    dialog .v33-notice[hidden]{display:none}
    dialog .v33-notice strong{display:block;color:#713b0a;font-size:17px;margin-bottom:5px}
    dialog .v33-notice.v33-ok{background:#edf8f0;color:#204e34;border-color:#66a47e}
    dialog .v33-notice.v33-ok strong{color:#204e34}
    #v33NextStep {padding:13px 16px;line-height:1.55;border:1px solid #b7d2c4;
      border-radius:9px;background:#f7faf8;margin:12px 0 16px;font-size:15px}
    #v33NextStep strong{display:block;font-size:16px;color:#234f40;margin-bottom:4px}
    #v33NextStep .v33-stage{color:#526e60;font-size:13px}
    #orderCardDialog>.row>button{white-space:nowrap}
    @media (max-width:700px){dialog .v33-notice{font-size:15px}#v33NextStep{font-size:14px}}
  `;
  document.head.append(style);

  // Distinguish closing a *window* from closing the actual *order*.
  const orderDismiss=$q('#orderCardDialog>.row>button');
  if(orderDismiss){orderDismiss.textContent='Вернуться к списку';orderDismiss.title='Закрыть только окно. Наряд и данные сохранятся.'}
  const reviewDismiss=$q('#simpleReviewCancel');
  if(reviewDismiss)reviewDismiss.textContent='Вернуться к наряду';

  function activeDialog(){
    const modals=Array.from(document.querySelectorAll('dialog:modal'));
    if(!modals.length)return null;
    const focused=document.activeElement?.closest?.('dialog:modal');
    return focused||modals.at(-1);
  }
  function messagePanel(dialog){
    let panel=dialog.querySelector(':scope > .v33-notice');
    if(panel)return panel;
    panel=document.createElement('div');panel.className='v33-notice';panel.hidden=true;
    panel.setAttribute('role','alert');panel.setAttribute('aria-live','assertive');panel.tabIndex=-1;
    const heading=dialog.querySelector(':scope > .row');
    if(heading)heading.after(panel);else dialog.prepend(panel);
    return panel;
  }
  function isError(t){
    return /(?:нельзя|невозмож|не удалось|не найден|не указан|не заполнен|не подтвержд|укажите|подтвердите|проверьте|сначала|отсутству|заблокир|требуется|не получен|не принято|не принимается|ещё не|уже не|обязател)/i.test(t);
  }
  function showMessage(text){
    const dlg=activeDialog();
    if(!dlg)return false;
    const panel=messagePanel(dlg),bad=isError(String(text));
    panel.classList.toggle('v33-ok',!bad);
    panel.replaceChildren();
    const strong=document.createElement('strong');strong.textContent=bad?'Почему действие не выполнено':'Сообщение СЭД';
    const content=document.createElement('span');content.textContent=String(text);
    panel.append(strong,content);panel.hidden=false;
    // Make sure a message never sits below the fold or behind the modal's backdrop.
    dlg.scrollTop=0;
    panel.scrollIntoView({block:'nearest',behavior:'instant'});
    return true;
  }
  const oldToast=toast;
  toast=function(text){if(!showMessage(text))oldToast(text)};
  // Do not show stale errors after a new action opens a different form.
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>{
    const p=d.querySelector(':scope > .v33-notice');if(p)p.hidden=true;
  }));

  const nextStep=document.createElement('div');nextStep.id='v33NextStep';
  const process=$q('#v31Process');if(process)process.after(nextStep);
  else $q('#simpleStep')?.closest('.simpleAction')?.before(nextStep);

  const prevShow=showOrderCard;
  showOrderCard=function(id){
    const ret=prevShow(id);
    const order=(DEMO.documents||[]).find(d=>d.type==='order'&&Number(d.id)===Number(id));
    if(!order)return ret;
    const pending=(order.visits||[]).find(v=>v.status==='submitted');
    const stage=order.stage;
    const checks=orderChecks(DEMO,id);
    const information=[];
    if(stage==='draft'){
      information.push('Заполните задание и другие обязательные сведения. Затем выдайте наряд и бумажный пакет исполнителю.');
    }else if(stage==='issued'||stage==='inwork'){
      if(pending){
        information.push('Результат получен делопроизводителем и ожидает проверки главного инженера.');
        if(demoRole!=='engineer')information.push('В этой демонстрации выберите в поле «Демонстрационная роль» → «Поляков А.В. — главный инженер»; затем нажмите «Проверить и закрыть» или «Проверить продление».');
        else information.push('Нажмите «Проверить и закрыть» (или «Проверить продление»). Система проверит материалы и бумажный акт.');
      }else{
        information.push('После возвращения исполнителя делопроизводитель выбирает «Принять результат / продлить».');
        if(demoRole!=='hristenko'&&!hasPermission(DEMO,demoRole,'materials.return'))information.push('Для приёма результата требуется роль делопроизводителя службы эксплуатации или утверждённого заместителя.');
        information.push('При завершении требуется подписанный собственником бумажный акт для УК. При продлении — причина и новый срок.');
      }
    }else if(stage==='completed'){
      information.push('Работа отмечена выполненной, но наряд ещё не закрыт.');
      if(!order.paperActReceipt?.signedConfirmed)information.push('Не получен подписанный бумажный акт для УК.');
      if(!checks.hasCompletionAct)information.push('Ожидается подтверждение акта/результата главным инженером.');
      if(checks.held.length)information.push('Часть материалов остаётся у исполнителя.');
      if(checks.pending.length)information.push('Есть расход материалов без подтверждённого списания.');
      if(checks.draftActs.length)information.push('Есть неподтверждённый акт списания.');
      if(pending&&demoRole!=='engineer')information.push('Для подтверждения выберите демонстрационную роль главного инженера.');
    }else if(stage==='closed'){
      information.push('Наряд закрыт в СЭД. Внешний статус АДС не изменялся.');
    }
    nextStep.innerHTML='';
    const head=document.createElement('strong');head.textContent=stage==='closed'?'Наряд завершён':'Что нужно сделать дальше';
    const body=document.createElement('div');
    information.forEach((t,i)=>{
      const p=document.createElement('p');p.style.margin='5px 0';p.textContent=t;
      body.append(p);
    });
    nextStep.append(head,body);
    // The card's main action may be role-restricted. Explain it in place instead of showing no reason.
    const action=$q('#simpleNext'),why=$q('#simpleWait');
    if(action&&!action.hidden&&action.disabled&&(!why?.textContent?.trim())){
      why.textContent='Действие недоступно для текущей роли. Проверьте поле «Демонстрационная роль» выше.';
    }
    return ret;
  };
  // The current card is redrawn during role changes; never erase the context in the modal.
  document.title='СЭД ЖИС ТО — v33 · Понятные ошибки закрытия';
  const hdr=document.querySelector('header p');if(hdr)hdr.append(document.createTextNode(' · v33'));
  window.SED_v33={visibleErrors:true,clarifiedModalDismiss:true,closeGuidance:true};
})();

