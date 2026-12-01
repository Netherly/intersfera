
// v40: paid work can be processed in its own section without switching tabs.
// Reuses the canonical order / packet / intake / engineering-review logic, never makes duplicate acts.
(() => {
  'use strict';
  const q=s=>document.querySelector(s);
  const esc40=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paidDlg=q('#paidDialog');
  const oldButton=q('#pOrder');
  const button=oldButton.cloneNode(true); // removes old listeners that switched tabs / hid the result
  oldButton.replaceWith(button);
  let creating=false;
  const orderOf=r=>r&&(DEMO.documents.find(d=>d.type==='order'&&Number(d.id)===Number(r.orderId))||DEMO.documents.find(d=>d.type==='order'&&String(d.paidRequestId)===String(r.id)))||null;
  const packets=id=>(DEMO.executorPackets||[]).filter(p=>String(p.order)===String(id));
  const ready=id=>packets(id).some(p=>p.status==='issued');
  const pending=o=>(o?.visits||[]).find(v=>v.status==='submitted');
  const periodInfo=()=>({hristenko:'Делопроизводитель службы эксплуатации',engineer:'Главный инженер',director:'Руководитель',worker:'Исполнитель'})[demoRole]||demoRole;
  const note=document.createElement('section');note.id='v40PaidNext';note.className='v40-paid-next';
  q('#paidV38Links').after(note);
  const feedback=document.createElement('div');feedback.id='v40PaidFeedback';feedback.hidden=true;feedback.setAttribute('role','status');
  note.before(feedback);
  const action=document.createElement('button');action.type='button';action.className='primary';action.id='v40PaidAction';
  const roleSelect=document.createElement('select');roleSelect.id='v40PaidRole';
  roleSelect.innerHTML='<option value="hristenko">Делопроизводитель службы эксплуатации</option><option value="engineer">Главный инженер</option><option value="director">Руководитель</option><option value="worker">Исполнитель</option>';
  let actionFn=null;
  function message(s,bad=false){feedback.textContent=s;feedback.classList.toggle('v40-bad',bad);feedback.hidden=!s;if(s&&paidDlg.open){feedback.scrollIntoView({block:'nearest',behavior:'instant'});}}
  const current=()=>orderOf(paidEditing);
  function orderCard(id){
    showOrderCard(id); // no navigation: the paid card remains open underneath
    const back=q('#orderCardDialog > .row > button');
    if(back)back.textContent='Вернуться к платной заявке';
  }
  function outline(){
    const r=paidEditing;if(!r)return;
    const o=current(),v=pending(o);
    let title='',description='',label='',handler=null;
    if(!r.agreed){
      title='Следующий шаг: согласовать стоимость';
      description='Проверьте состав работ и материалы. Зафиксируйте согласие собственника на стоимость, затем здесь же оформите наряд.';
      label='Перейти к согласованию';handler=()=>{q('#pConsent').scrollIntoView({block:'center'});q('#pConsent').focus()};
    }else if(!o){
      title='Следующий шаг: оформить заказ-наряд';
      description='Наряд создаётся из согласованного расчёта. После создания его карточка откроется сразу здесь, без перехода в другой раздел.';
      label='Оформить наряд';handler=()=>button.click();
    }else if(o.stage==='draft'){
      title='Наряд оформлен · ожидает выдачи';
      description='Заполните обязательные данные, выберите материалы и выдайте наряд. После этого распечатайте комплект с двумя экземплярами акта и отметьте его выдачу.';
      label='Заполнить и выдать наряд';handler=()=>orderCard(o.id);
    }else if(v){
      title='Результат передан на проверку главному инженеру';
      description=demoRole==='engineer'?'Откройте проверку результата: подтверждение закрывает выполненный наряд в СЭД либо фиксирует продление.':'Для решения выберите демонстрационную роль «Главный инженер» (в рабочей версии будут персональные права).';
      label='Проверить результат';handler=()=>openSimpleReview(o.id,v.id);
    }else if(['issued','inwork'].includes(o.stage)&&!ready(o.id)){
      title='Следующий шаг: распечатать и выдать пакет исполнителю';
      description='Комплект содержит заказ-наряд и два бумажных акта. Здесь же отметьте фактическую выдачу — затем станет доступен приём результата.';
      label='Печать / выдача пакета';handler=()=>showExecutorPackets(o.id);
    }else if(['issued','inwork'].includes(o.stage)){
      title='Пакет выдан · ожидается результат исполнителя';
      description='После возвращения исполнителя делопроизводитель примет подписанный акт и расход материалов либо оформит продление с причиной.';
      label='Принять результат / продлить';handler=()=>openVisit(o.id);
    }else if(o.stage==='completed'){
      title='Работы завершены · требуется проверка';
      description='Проверьте карточку наряда и необходимые документы. Наряд не считается закрытым до подтверждения главного инженера.';
      label='Открыть проверку наряда';handler=()=>orderCard(o.id);
    }else if(o.stage==='closed'){
      title='Работы завершены и закрыты в СЭД';
      description='Два экземпляра бумажного акта оформляются при выдаче. Сведения об оплате ведутся здесь отдельно по документам, без автоматического начисления.';
      label='Посмотреть закрытый наряд';handler=()=>orderCard(o.id);
    }
    const state=o?({draft:'Не выдан',issued:'Выдан',inwork:'В работе',completed:'На проверке',closed:'Закрыт'})[o.stage]||o.stage:'Наряд не оформлен';
    note.replaceChildren();
    const h=document.createElement('h3');h.textContent=title;
    const p=document.createElement('p');p.textContent=description;
    const stat=document.createElement('p');stat.className='v40-mini';stat.textContent='Расчёт: '+(r.number||'номер присвоится после сохранения')+' · Наряд: '+(o?.number||'не создан')+' · Этап: '+state;
    const roles=document.createElement('label');roles.textContent='Действующая роль (только демо)';roles.append(roleSelect);
    roleSelect.value=demoRole;
    action.textContent=label;
    actionFn=handler;
    action.disabled=(!handler)||(!r.agreed&&demoRole!=='hristenko'&&demoRole!=='engineer');
    note.append(h,p,stat,roles,action);
    button.textContent=o?'Открыть наряд':'Оформить наряд';
    button.disabled=!r.agreed;
    button.hidden=true; // only the contextual next-step action stays visible
    q('#paidV38Order').hidden=true; // no second competing order button
    q('#paidV38ActNote').textContent='Бумажные акты (2 экз.) включены в пакет исполнителя. Все шаги оформления и возврата доступны выше, в платной карточке; второй акт здесь не создаётся.';
  }
  roleSelect.addEventListener('change',()=>{
    demoRole=roleSelect.value;
    q('#demoRole').value=demoRole;
    q('#orderRoleChoice').value=demoRole;
    renderDrafts();
    paidDraw();
    message('Демонстрационная роль: '+periodInfo()+'. В рабочей системе права будут назначаться по учётной записи.');
  });
  action.addEventListener('click',()=>{try{actionFn?.()}catch(e){message(e.message,true)}});
  button.addEventListener('click',async()=>{
    if(creating)return;
    const r=paidEditing;
    if(!r?.agreed)return message('Сначала сохраните и согласуйте расчёт стоимости.',true);
    if(current()){if(!r.orderId){r.orderId=current().id;paidStore();}return orderCard(current().id);}
    if(r.adsRequestId){
      const ads=(DEMO.requests||[]).find(x=>String(x.id)===String(r.adsRequestId));
      if(!ads||ads.type!=='Платная')return message('Исходная заявка АДС больше не относится к платным. Проверьте вид в реестре АДС перед оформлением наряда.',true);
    }
    if(!hasPermission(DEMO,demoRole,'orders.issue'))return message('Оформление наряда доступно делопроизводителю службы эксплуатации или уполномоченному заместителю. Выберите соответствующую роль в этой форме.',true);
    creating=true;button.disabled=true;message('Оформляем заказ-наряд из согласованной платной заявки…');
    try{
      // One canonical work order linked to the paid calculation and, if present, its ADS source.
      const out=await api('document',{type:'order',house_id:r.houseId,request_id:r.adsRequestId||'',fields:{date:DEMO.today,address:r.address,employee:r.employee,work:r.lines.map(l=>l.code+' '+l.name+' × '+l.qty).join('\n'),due:'',materials:r.source+'; стоимость материалов для заказчика '+r.materials+' ₽',notes:r.number+' · Заказчик: '+r.client+' · '+r.phone+' · Согласовано '+r.agreed.total+' ₽. '+r.consent},tables:{}});
      const order=DEMO.documents.find(d=>Number(d.id)===Number(out.id));
      if(!order)throw Error('СЭД не смогла открыть созданный наряд');
      order.paidRequestId=r.id;order.workKind='paid';
      if(/материалы заказчика|без материалов|не требуются/i.test(String(r.source||''))&&Number(r.materials||0)===0){order.materialMode='no';order.plannedMaterials=[]}
      r.orderId=out.id;r.history??=[];
      r.history.push({at:new Date().toISOString(),event:'Оформлен заказ-наряд '+out.number+' из платного расчёта'});
      ensureWorkflow(DEMO);paidStore();persistDemo();
      await loadDocuments();
      message('Создан '+out.number+'. Сейчас откроется карточка: проверьте срок и материалы, затем выдайте наряд.');
      outline();
      orderCard(out.id);
    }catch(e){message('Наряд не оформлен: '+(e?.message||String(e)),true)}
    finally{creating=false;button.disabled=!paidEditing?.agreed;}
  });
  // Existing row buttons were routed to another tab; keep them in the paid section.
  q('#paidRows').addEventListener('click',event=>{
    const b=event.target.closest('[data-v38-order]');if(!b)return;
    event.preventDefault();event.stopImmediatePropagation();orderCard(Number(b.dataset.v38Order));
  },true);
  q('#paidV38Order').onclick=()=>{const o=current();if(o)orderCard(o.id);};
  // One flow; keep paid context current when an operation in a nested dialog finishes.
  for(const id of ['orderCardDialog','executorPacketDialog','visitDialog','simpleReview','docEditor']){
    q('#'+id)?.addEventListener('close',()=>{
      if(paidDlg.open&&paidEditing){paidDraw();renderPaid();}
    });
  }
  const prevDraw=paidDraw;
  paidDraw=function(){prevDraw();outline()};
  const prevOpen=openPaid;
  openPaid=function(id){prevOpen(id);message('');outline()};
  q('#paidClose').textContent='Вернуться к платным заявкам';
  const style=document.createElement('style');style.textContent=`
   #v40PaidNext{border:2px solid #8ab59a;background:#f1f8f3;border-radius:12px;padding:16px 18px;margin:14px 0 22px;line-height:1.5}
   #v40PaidNext h3{margin:0 0 8px;font-size:18px;color:#234f40}#v40PaidNext p{margin:5px 0 10px}
   #v40PaidNext .v40-mini{font-size:13px;color:#567165}
   #v40PaidNext label{max-width:420px;margin:10px 0}#v40PaidNext button{font-weight:650;padding:12px 18px}
   #v40PaidFeedback:not([hidden]){border:2px solid #79a98c;border-radius:9px;padding:12px 15px;margin:14px 0;background:#f4fbf5;font-weight:600}
   #v40PaidFeedback.v40-bad{border-color:#c68d36;background:#fff5e5;color:#7d440e}
   #paidV38Links #paidV38Order,#paidDialog #pOrder{display:none!important}
   @media(max-width:650px){#v40PaidNext{padding:12px}#v40PaidNext button{width:100%}}
  `;document.head.append(style);
  document.title='СЭД ЖИС ТО · v40 — платные заявки в одном разделе';
  q('header p')?.append(document.createTextNode(' · v40'));
  window.SED_v40={oneSection:true,paidOrderDirect:true,noDuplicateAct:true};
})();

