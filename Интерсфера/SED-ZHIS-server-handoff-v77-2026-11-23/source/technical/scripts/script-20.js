
// v38: a single accountable paid-work process, using the existing ADS, order and payment data.
// Local demonstration only: manual payment notes are not bank confirmations; no automatic billing.
(() => {
  'use strict';
  const $p=s=>document.querySelector(s);
  const safe=v=>esc(String(v??''));
  const iso=()=>new Date().toISOString();
  const tab=name=>document.querySelector('nav [data-tab="'+name+'"]')?.click();
  const active=()=>Array.isArray(DEMO.paidRequests)?DEMO.paidRequests.filter(x=>!x.adsArchived):[];
  const doc=r=>DEMO.documents.find(x=>x.type==='order'&&Number(x.id)===Number(r.orderId))||null;
  const money=n=>num(Math.round((Number(n)||0)*100)/100)+' ₽';
  const balance=r=>Math.max(0,Math.round(((Number(r.agreed?.total)||0)-paidAmount(r))*100)/100);
  const paidState=r=>{
    if(!r.agreed)return doc(r)?.stage==='closed'?'Работы выполнены — стоимость не согласована':r.lines?.length?'Ожидает согласования стоимости':'Расчёт не заполнен';
    const o=doc(r);
    if(!o)return 'Стоимость согласована · наряд не оформлен';
    return ({draft:'Наряд оформлен · ожидает выдачи',issued:'Наряд выдан',inwork:'В работе',completed:'Результат на проверке',closed:'Работы выполнены в СЭД'})[o.stage]||'Наряд оформлен';
  };
  const payState=r=>{
    if(!r.agreed)return 'Расчёт не согласован';
    const remaining=balance(r),captured=paidAmount(r);
    return remaining===0?'Оплата учтена по документам':captured>0?'Частично учтено · '+money(remaining)+' осталось':'Нет отметок об оплате';
  };
  const isDraft=r=>!r.agreed;
  const noOrder=r=>!!r.agreed&&!doc(r);
  const inProgress=r=>!!r.agreed&&doc(r)&&doc(r).stage!=='closed';
  const debt=r=>!!r.agreed&&doc(r)?.stage==='closed'&&balance(r)>0;
  const done=r=>doc(r)?.stage==='closed';
  const filters={all:()=>true,draft:isDraft,noorder:noOrder,active:inProgress,done, debt,settled:r=>!!r.agreed&&balance(r)===0};
  // Keep existing bookmark and filter state where possible.
  const select=$p('#paidFilter');
  select.innerHTML=[
    ['all','Все заявки'],['draft','Не согласована стоимость'],
    ['noorder','Стоимость согласована · нет наряда'],['active','Наряды в работе / на проверке'],
    ['done','Работы выполнены'],['debt','Выполнены · есть остаток оплаты'],
    ['settled','Оплата полностью учтена']
  ].map(([v,label])=>`<option value="${v}">${safe(label)}</option>`).join('');
  $p('#paidSearch').placeholder='Номер АДС, платной заявки, адрес, заказчик, наряд';
  const intro=$p('#paid').querySelector('h2').parentElement.querySelector('.note');
  if(intro)intro.textContent='Обращение по звонку или лично либо заявка АДС → расчёт и согласие заказчика → наряд и бумажные акты → выполнение → учёт оплаты по документу. Обратной передачи в АДС нет.';
  const table=$p('#paidRows').closest('table');
  table.querySelector('thead tr').innerHTML='<th>Заявка / источник</th><th>Заказчик / работы</th><th>Согласование и сумма</th><th>Наряд / выполнение</th><th>Оплата по документам</th><th>Действия</th>';
  const help=document.createElement('p');help.className='note';help.id='paidV38Note';
  help.textContent='Суммы оплаты в этой автономной демоверсии отмечаются сотрудником вручную по документам. Это не банковская сверка и не кассовый чек. Расчёт не создаёт начисление в бухгалтерии и не меняет склад.';
  table.parentElement.after(help);
  const rowActions=r=>{
    const o=doc(r);
    return `<button class="primary" data-v38-paid="${r.id}">Открыть расчёт</button>`+
    (o?` <button data-v38-order="${o.id}">Открыть наряд</button>`:'');
  };
  const render=()=>{
    const all=active();const q=$p('#paidSearch').value.toLowerCase().trim();const f=filters[select.value]||filters.all;
    const counters=[
      {title:'Нужны расчёт / согласование',kind:'draft',items:all.filter(isDraft)},
      {title:'Согласованы · без наряда',kind:'noorder',items:all.filter(noOrder)},
      {title:'Наряды в процессе',kind:'active',items:all.filter(inProgress)},
      {title:'Выполнены · остаток оплаты',kind:'debt',items:all.filter(debt)}
    ];
    $p('#paidMetrics').innerHTML=counters.map(c=>`<button type="button" class="metric paid-v38-kpi ${select.value===c.kind?'paid-v38-active':''}" data-v38-filter="${c.kind}" title="Показать соответствующие заявки"><span>${safe(c.title)}</span><strong>${c.items.length}</strong><span class="paid-v38-tip">Показать заявки</span></button>`).join('');
    const agreedTotal=all.reduce((s,r)=>s+(r.agreed?Number(r.agreed.total)||0:0),0);
    const recordedTotal=all.reduce((s,r)=>s+paidAmount(r),0);
    $p('#paidV38Amounts').textContent='Согласовано: '+money(agreedTotal)+' · Ручные отметки об оплате по документам: '+money(recordedTotal)+' · Без передачи в бухгалтерию';
    const matches=all.filter(r=>f(r)&&(!q||[r.number,r.adsRequestId,r.address,r.client,r.employee,r.note,doc(r)?.number].join(' ').toLowerCase().includes(q)));
    $p('#paidRows').innerHTML=matches.map(r=>{
      const o=doc(r);const ad=safe(v57PaidIntakeLabel(r));
      const parts=(r.lines||[]).map(l=>safe(l.name)+' × '+safe(l.qty)).join('<br>')||'<span class="note">Работы пока не выбраны</span>';
      return `<tr><td><b>${safe(r.number)}</b><br><span class="note">${ad}</span><br>${safe(r.address||r.adsAddress||'Адрес не указан')}</td>`+
        `<td>${safe(r.client||'Заказчик не указан')}<br><span class="note">${parts}</span></td>`+
        `<td><b>${r.agreed?money(r.agreed.total):'Не согласовано'}</b><br><span class="note">${r.agreed?'Цена зафиксирована':'Можно редактировать расчёт'}</span></td>`+
        `<td><span class="badge">${safe(paidState(r))}</span>${o?'<br>'+safe(o.number):''}</td>`+
        `<td>${r.agreed?money(paidAmount(r))+' учтено<br><span class="note">Осталось '+money(balance(r))+'</span>':'—'}<br><span class="note">${safe(payState(r))}</span></td>`+
        `<td class="paid-v38-actions">${rowActions(r)}</td></tr>`;
    }).join('')||'<tr><td colspan="6">По выбранному фильтру заявок нет.</td></tr>';
    $p('#paidV38Count').textContent='Показано '+matches.length+' из '+all.length+' активных карточек. Устаревшие архивные расчёты не включены.';
  };
  const amount=document.createElement('p');amount.id='paidV38Amounts';amount.className='note';
  $p('#paidMetrics').after(amount);
  const count=document.createElement('p');count.id='paidV38Count';count.className='note';
  table.parentElement.before(count);
  // Replace registry rendering, retaining the common SED local data model.
  renderPaid=render;
  $p('#paidMetrics').addEventListener('click',e=>{
    const b=e.target.closest('[data-v38-filter]');if(!b)return;
    select.value=select.value===b.dataset.v38Filter?'all':b.dataset.v38Filter;
    render();
  });
  $p('#paidRows').addEventListener('click',e=>{
    const open=e.target.closest('[data-v38-paid]');if(open){openPaid(Number(open.dataset.v38Paid));return;}
    const ord=e.target.closest('[data-v38-order]');if(ord){tab('documents');showOrderCard(Number(ord.dataset.v38Order));}
  });
  $p('#paidSearch').oninput=render;
  select.onchange=render;

  const dlg=$p('#paidDialog');
  const flow=document.createElement('div');flow.id='paidV38Flow';flow.className='paid-v38-flow';
  $p('#paidAdsProvenance').after(flow);
  const links=document.createElement('div');links.className='filters';links.id='paidV38Links';
  links.innerHTML='<button type="button" id="paidV38Ads">Показать заявку АДС</button><button type="button" id="paidV38Order">Открыть связанный наряд</button>';
  flow.after(links);
  const topHelp=document.createElement('p');topHelp.className='note';topHelp.textContent='Стоимость согласовывается отдельно от классификации АДС. Печать расчёта не означает согласие, оплату или выдачу наряда.';
  links.after(topHelp);
  const oldTitle=$p('#paidTitle').textContent;
  const labels=[
    [$p('#pHouse').closest('.filters'),'1. Адрес, заказчик и задание'],
    [$p('#pLookup').closest('.filters'),'2. Состав и стоимость работ'],
    [$p('#pConsent').closest('.filters'),'3. Согласование стоимости с заказчиком'],
    [$p('#pSave').closest('.filters'),'4. Оформление документов'],
  ];
  labels.forEach(([node,title])=>{if(node){const h=document.createElement('h3');h.className='paid-v38-heading';h.textContent=title;node.before(h);}});
  const actNote=document.createElement('p');actNote.className='note';actNote.id='paidV38ActNote';
  actNote.textContent='Два экземпляра акта выполненных работ печатаются в пакете исполнителя из наряда. Отдельно создавать акт здесь не нужно: бумажный акт принимается делопроизводителем при возврате, главный инженер подтверждает итог.';
  $p('#pOrder').closest('.filters').after(actNote);
  $p('#pAct').hidden=true;
  $p('#pAct').style.display='none';
  $p('#pPrint').textContent='Печать расчёта';
  $p('#pOrder').textContent='Оформить наряд';
  $p('#pPay').textContent='Учесть оплату по документу';
  const payHelp=document.createElement('p');payHelp.className='note';payHelp.textContent='Оплата записывается только по внесённым реквизитам документа. Факт поступления денег необходимо сверять с бухгалтерией отдельно. Запись здесь не является подтверждением банка.';
  $p('#pPay').closest('.filters').after(payHelp);
  $p('#paidClose').textContent='Вернуться к списку';

  function showFlow(){
    const r=paidEditing;if(!r)return;
    const o=doc(r),agreed=!!r.agreed;
    const stages=[
      {name:'Расчёт',state:r.lines?.length?'ok':'todo'},
      {name:'Согласование',state:agreed?'ok':'todo'},
      {name:'Наряд',state:o?'ok':'todo'},
      {name:'Выполнение',state:o?.stage==='closed'?'ok':o?'progress':'todo'},
      {name:'Оплата',state:agreed&&balance(r)===0?'ok':paidAmount(r)>0?'progress':'todo'}
    ];
    flow.innerHTML='<div class="paid-v38-steps">'+stages.map((s,i)=>`<div class="paid-v38-step ${s.state}"><span>${i+1}. ${safe(s.name)}</span><strong>${s.state==='ok'?'✓':s.state==='progress'?'В процессе':'Ожидает'}</strong></div>`).join('')+'</div>'+
      `<p class="note">${safe(paidState(r))} · ${safe(payState(r))}</p>`;
    $p('#paidV38Ads').hidden=!r.adsRequestId;
    $p('#paidV38Order').hidden=!o;
    $p('#pOrder').textContent=o?'Открыть наряд':'Оформить наряд';
    $p('#pOrder').disabled=!agreed&&!o;
    $p('#pState').textContent=paidState(r)+(agreed?' · Согласовано '+money(r.agreed.total)+' · Остаток '+money(balance(r)):'');
  }
  const originalDraw=paidDraw;
  paidDraw=function(){originalDraw();showFlow();};
  const originalOpen=openPaid;
  openPaid=function(id){originalOpen(id);showFlow();};
  // A draft can be saved before client/worker/catalog completeness. Agreement remains strictly validated.
  const originalSave=paidSave;
  paidSave=function(agree=false){
    if(agree||paidEditing?.agreed)return originalSave(agree);
    const r=paidEditing;
    if(!r)throw Error('Карточка платной заявки не открыта');
    if(r.adsRequestId){
      const req=DEMO.requests.find(x=>String(x.id)===String(r.adsRequestId));
      if(!req||req.type!=='Платная')throw Error('Вид исходной заявки АДС больше не «Платная». Проверьте классификацию в АДС.');
    }
    for(const [id,key] of [['pHouse','houseId'],['pFlat','flat'],['pClient','client'],['pPhone','phone'],['pEmployee','employee'],['pNote','note'],['pSource','source'],['pConsent','consent']])r[key]=$p('#'+id).value.trim();
    r.boundary=$p('#pBoundary').checked;
    const mat=Number($p('#pMaterials').value);
    if(!Number.isFinite(mat)||mat<0||Math.round(mat*100)/100!==mat)throw Error('Проверьте стоимость материалов, точность до копеек');
    if(r.source!=='Материалы УК — отдельный расчёт'&&mat!==0)throw Error('При материалах заказчика или их отсутствии сумма материалов должна быть 0');
    r.materials=mat;
    if(r.lines.length)paidCalc(r.lines,mat);
    else if(mat!==0)throw Error('Сначала укажите работы или оставьте стоимость материалов нулевой в проекте');
    const h=DEMO.houseCatalog.find(x=>String(x.id)===String(r.houseId));
    r.address=h?h.address+(r.flat?', кв. '+r.flat:''):(r.adsAddress||r.address||'Адрес не уточнён');
    if(!r.id){r.id=DEMO.nextPaid++;r.number='ПЛ-ДЕМО-'+String(r.id).padStart(4,'0')}
    r.history??=[];
    if(!r.history.some(x=>x.event==='Расчёт сохранён как проект'))r.history.push({at:iso(),event:'Расчёт сохранён как проект'});
    const ix=DEMO.paidRequests.findIndex(x=>Number(x.id)===Number(r.id));
    if(ix>=0)DEMO.paidRequests[ix]=structuredClone(r);else DEMO.paidRequests.push(structuredClone(r));
    persistDemo();render();paidDraw();return r;
  };
  function openLinkedOrder(){
    const r=paidEditing,o=r&&doc(r);if(!o)return toast('Связанный наряд ещё не оформлен');
    dlg.close();tab('documents');showOrderCard(o.id);
  }
  $p('#paidV38Order').onclick=openLinkedOrder;
  // Navigate back to the original imported ADS row without writing anything to ADS.
  $p('#paidV38Ads').onclick=()=>{
    const id=paidEditing?.adsRequestId;if(!id)return;
    dlg.close();tab('ads');$p('#status').value='all';$p('#q').value=String(id);
    if($p('#adsKind'))$p('#adsKind').value='';
    $p('#q').dispatchEvent(new Event('input',{bubbles:true}));
  };
  // Existing order: a direct jump, never a new order. Unsigned drafts retain the original creation flow.
  $p('#pOrder').addEventListener('click',e=>{
    if(paidEditing&&doc(paidEditing)){
      e.stopImmediatePropagation();e.preventDefault();openLinkedOrder();
    }
  },true);
  // Ensure the updated button, stage and ledger are fresh after payment recording.
  const oldPay=$p('#pPay').onclick;
  $p('#pPay').onclick=function(...args){return oldPay(...args)};
  // Print directly; no second act and no downloaded PDF in this workflow.
  $p('#pPrint').onclick=()=>{
    try{
      const r=paidEditing;
      if(!r?.id)throw Error('Сначала сохраните проект расчёта');
      if(!r.lines?.length)throw Error('Для печати расчёта добавьте хотя бы одну работу');
      const c=r.agreed||paidCalc(r.lines,r.materials);
      const lines=r.lines.map((l,i)=>`<tr><td>${i+1}</td><td>${safe(l.code)} · ${safe(l.name)}</td><td>${safe(l.qty)} ${safe(l.unit)}</td><td>${money(l.price)}</td><td>${money(l.qty*l.price)}</td></tr>`).join('');
      const text=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Расчёт ${safe(r.number)}</title><style>body{font:13px 'Times New Roman',serif;color:#111;margin:16mm}h1{font-size:20px;margin-bottom:8px}h2{font-size:14px;margin-top:20px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #888;padding:7px;text-align:left;vertical-align:top}th{background:#eee}.total{font-size:17px;text-align:right;margin-top:16px}.note{font-size:12px;line-height:1.4}p{margin:8px 0}@page{size:A4;margin:12mm}@media print{body{margin:0}}</style></head><body><h1>ООО «ЖилИнтерСфера» · Расчёт платных работ</h1><p><b>Заявка:</b> ${safe(r.number)} ${r.adsRequestId?'· АДС № '+safe(r.adsRequestId):''}</p><p><b>Адрес:</b> ${safe(r.address||r.adsAddress||'—')}</p><p><b>Заказчик:</b> ${safe(r.client||'Не указан')} · <b>Исполнитель:</b> ${safe(r.employee||'Не назначен')}</p><p><b>Статус стоимости:</b> ${r.agreed?'Согласована':'Проект, не согласована'}</p><table><thead><tr><th>№</th><th>Работа</th><th>Количество</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${lines}</tbody></table><p>Стоимость работ: ${money(c.labour)} ${c.mimimumAdjustment?'(корректировка до минимальной стоимости '+money(c.mimimumAdjustment)+')':''}</p><p>Материалы: ${money(r.materials)}</p><p class="total"><b>Итого: ${money(c.total)}</b></p><h2>Основание согласования</h2><p>${safe(r.agreed?.consent||r.consent||'Не указано')}</p><p class="note">Расчёт не является кассовым чеком, платёжным документом, подтверждением оплаты или актом выполненных работ. Перед проведением платных работ необходимы согласие заказчика и проверка границы ответственности.</p></body></html>`;
      const w=window.open('','_blank');
      if(!w)throw Error('Браузер заблокировал окно печати. Разрешите всплывающие окна для этого файла');
      w.document.open();w.document.write(text);w.document.close();
      w.focus();w.setTimeout(()=>w.print(),250);
    }catch(e){toast(e.message)}
  };
  // Do not render the obsolete second completion-act action. The authoritative return/check process is in the work order.
  render();
  document.querySelector('nav [data-tab="paid"]')?.addEventListener('click',render);
  const style=document.createElement('style');style.textContent=`
    #paidMetrics .paid-v38-kpi{text-align:left;color:#203a32;min-width:0;width:100%;display:block;cursor:pointer}
    #paidMetrics .paid-v38-kpi strong{font-size:26px}
    #paidMetrics .paid-v38-kpi:hover,#paidMetrics .paid-v38-kpi:focus-visible{border-color:#326d52;background:#f1f8f3}
    #paidMetrics .paid-v38-kpi.paid-v38-active{border:2px solid #326d52;background:#eef7f0}
    .paid-v38-tip{display:block;font-size:12px;color:#526e60;margin-top:8px}
    .paid-v38-actions{min-width:170px}.paid-v38-actions button{margin:2px 0;display:block;width:100%;padding:8px}
    .paid-v38-flow{padding:12px 14px;border:1px solid #dce5df;border-radius:9px;background:#f7faf8;margin:12px 0}
    .paid-v38-steps{display:grid;grid-template-columns:repeat(5,minmax(85px,1fr));gap:7px}
    .paid-v38-step{padding:9px;border:1px solid #d4e0d8;background:white;border-radius:7px;font-size:12px;display:flex;gap:6px;flex-direction:column}
    .paid-v38-step strong{font-size:11px;color:#5e766a}.paid-v38-step.ok{background:#eaf4ed;border-color:#9fc5ae}
    .paid-v38-step.progress{background:#f7f5ec;border-color:#d3c292}
    .paid-v38-heading{border-top:1px solid #dce5df;padding-top:14px;margin-top:20px;font-size:16px}
    #paidV38Amounts{margin:0 0 16px}#paidV38Links{margin-top:10px}#paidV38Note{padding-top:8px}
    @media(max-width:700px){.paid-v38-steps{grid-template-columns:repeat(2,minmax(100px,1fr))}}
  `;document.head.appendChild(style);
})();

