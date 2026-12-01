
// v26. Unified ADS/order visibility and a single work-order workspace.
// Runs after the existing v25 modules. The demo's local records remain the source of truth.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const text = v => String(v ?? '');
  const safe = v => text(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ordersFor = id => (DEMO.documents || []).filter(d => d.type === 'order' && text(d.request_id) === text(id));
  const fieldsOf = d => { try { return JSON.parse(d.payload).fields || {}; } catch { return {}; } };
  const day = () => new Date().toLocaleDateString('sv-SE'); // live local date, not the last demonstration import snapshot
  const niceDate = s => s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4) : (s || 'не указан');
  const late = (s,d) => Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s) && s < day() && d.stage !== 'closed');
  const v25Checks = orderChecks;
  orderChecks = function(model,id) {
    const check = v25Checks(model,id);
    const order = model.documents.find(d => d.type === 'order' && d.id === Number(id));
    if (!order) return check;
    const visits = order.visits || [];
    check.pendingEngineerReview = visits.some(v => v.status === 'submitted');
    check.approvedFinalResult = visits.some(v => v.decision === 'complete' && v.status === 'approved');
    check.finalResultRequired = Boolean(order.guidedFlow);
    check.canClose = check.canClose && !check.pendingEngineerReview && (!check.finalResultRequired || check.approvedFinalResult);
    return check;
  };
  const v25Transition = transitionOrder;
  transitionOrder = function(model,id,next,role,result) {
    if (next === 'closed') {
      const c = orderChecks(model,id);
      if (c.pendingEngineerReview) throw Error('Нельзя закрыть наряд: результат выезда ожидает проверки главного инженера.');
      if (c.finalResultRequired && !c.approvedFinalResult) throw Error('Нельзя закрыть наряд: главный инженер ещё не подтвердил итог выполненных работ.');
      if (!c.canClose) throw Error('Нельзя закрыть наряд: проверьте акт, возврат и списание материалов. Причины показаны в карточке наряда.');
    }
    return v25Transition(model,id,next,role,result);
  };
  function orderStage(d) {
    if (d.stage === 'draft') return 'Оформлен · не выдан';
    if (d.stage === 'issued') return 'Выдан';
    if (d.stage === 'inwork') return 'В работе';
    if (d.stage === 'closed') return 'Закрыт';
    if (d.stage === 'completed') {
      const c = orderChecks(DEMO,d.id);
      if (c.pendingEngineerReview || (c.finalResultRequired && !c.approvedFinalResult)) return 'Ожидает проверки';
      return c.canClose ? 'Готов к закрытию' : 'Ожидает документов';
    }
    return ORDER_STATES[d.stage] || 'Не определён';
  }
  function toBadge(stage) { return stage==='Закрыт'?'v26-done':stage==='Ожидает проверки'||stage==='Ожидает документов'?'v26-alert':stage==='Оформлен · не выдан'?'v26-neutral':'v26-progress'; }
  const css = document.createElement('style');
  css.textContent = `
    #adsRows tr.v26-overdue {border-left:4px solid #bd7123}
    #adsRows tr.v26-overdue td:first-child {padding-left:8px}
    .v26-status {display:inline-block;border-radius:6px;padding:3px 8px;font-size:12px;line-height:1.5;margin:2px 0}
    .v26-done {background:#e2f3e7;color:#225b38}.v26-alert {background:#fff0dc;color:#874500}
    .v26-neutral {background:#edf0ed;color:#465e52}.v26-progress {background:#e4f1f2;color:#20575b}
    .v26-order-btn {border:0;background:none;text-decoration:underline;text-align:left;padding:2px 0;color:#245d45;font-size:13px}
    .v26-mini {color:#596e64;font-size:12px;display:block;margin-top:3px}
    .v26-overdue-note {color:#9d4d13;font-weight:700;font-size:12px;display:block;margin-top:3px}
    #orderCardDialog {max-width:1040px;width:95%}
    .v26-overview {display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:12px 0 18px}
    .v26-overview>div {padding:12px;border:1px solid #dce5df;background:#f7faf8;border-radius:10px;min-width:0;overflow-wrap:anywhere}
    .v26-overview .v26-label {display:block;font-size:12px;color:#526a60;margin-bottom:5px}
    .v26-group {border:1px solid #dce5df;border-radius:10px;padding:16px;margin:12px 0;background:white}
    .v26-group>h3 {margin:0 0 12px;font-size:18px}
    .v26-group p {line-height:1.45}
    .v26-check {border-bottom:1px solid #e8eeea;padding:7px 0;display:flex;gap:10px;align-items:baseline}
    .v26-check:last-child {border-bottom:0}
    .v26-check .v26-ok {color:#28734d;font-weight:700}.v26-check .v26-missing {color:#a34d25;font-weight:700}
    .v26-action-note {border-left:3px solid #b57929;background:#fffaf0;padding:9px 11px;margin:8px 0}
    .v26-group button {margin:3px}
    @media print {.v26-order-btn,.v26-group button {display:none!important} #orderCardDialog {max-height:none}}
  `;
  document.head.append(css);
  const version=document.createElement('small');version.textContent=' · v26 (локальная демоверсия)';document.querySelector('header p')?.append(version);
  // A single new column: linked work-order stage; the existing Executor column also shows its due date.
  const adsHead = $('#adsRows').closest('table').querySelector('thead tr');
  const kindHead = [...adsHead.cells].find(x => x.textContent.trim() === 'Вид');
  if (kindHead) {
    const th = document.createElement('th');th.textContent = 'Наряд / этап';th.id='v26OrderHeader';
    kindHead.after(th);
  }
  const executorHead = [...adsHead.cells].find(x => x.textContent.trim() === 'Исполнитель');
  if (executorHead) executorHead.textContent = 'Исполнитель / срок';
  function decorateAds() {
    const all = $('#adsRows').querySelectorAll('tr');
    all.forEach(tr => {
      const button = tr.querySelector('[data-open]');
      if (!button) {
        if(tr.cells.length) tr.cells[0].colSpan=adsHead.cells.length;
        return;
      }
      const r = (DEMO.requests || []).find(r => text(r.id) === text(button.dataset.open));
      if (!r) return;
      const orders = ordersFor(r.id);
      const td = document.createElement('td');td.className = 'v26-order-cell';
      td.innerHTML = orders.length ? orders.map(d => `
        <div><button class="v26-order-btn" type="button" data-v26-card="${Number(d.id)}" title="Открыть наряд ${safe(d.number)}">${safe(d.number)}</button><br>
        <span class="v26-status ${toBadge(orderStage(d))}">${safe(orderStage(d))}</span></div>`).join('') :
        '<span class="v26-status v26-neutral">Не оформлен</span>'+(r.type==='Платная'?'<span class="v26-mini">Платная заявка ведётся отдельно</span>':'');
      const kind = tr.querySelector('.ads-kind-cell');
      if (kind) kind.after(td);
      const index = [...adsHead.cells].findIndex(x => x.textContent.trim() === 'Исполнитель / срок');
      const executorCell = tr.cells[index];
      if (executorCell) {
        const values = orders.map(d => {
          const f = fieldsOf(d);const due=f.due || '';
          return `<div><b>${safe(f.employee || r.executor || 'Не назначен')}</b><span class="v26-mini">Наряд ${safe(d.number)} · срок: ${safe(niceDate(due))}</span>${late(due,d)?'<span class="v26-overdue-note">Внутренний срок наряда истёк</span>':''}</div>`;
        });
        executorCell.innerHTML = values.length ? values.join('<hr style="border:0;border-top:1px solid #e0e7e2;margin:7px 0">') :
          `<b>${safe(r.executor || 'Не назначен')}</b><span class="v26-mini">Контроль СЭД: ${safe(niceDate(r.due))}</span>`+
          (r.due && r.due < day() && r.status !== 'Закрыта'?'<span class="v26-overdue-note">Внутренняя контрольная дата прошла</span>':'');
      }
      const hasLate=orders.some(d=>late(fieldsOf(d).due,d)) || (!orders.length&&r.due&&r.due<day()&&r.status!=='Закрыта');
      tr.classList.toggle('v26-overdue',Boolean(hasLate));
    });
  }
  const originalRender = render;
  render = function(...args) { const result = originalRender(...args); decorateAds(); return result; };
  $('#adsRows').addEventListener('click', e => {
    const b = e.target.closest('[data-v26-card]');
    if (!b) return;
    e.stopPropagation();e.preventDefault();showOrderCard(Number(b.dataset.v26Card));
  });
  // A single order card: assignment, work, material plan and returns, field reports, acts, history and closure checks.
  const card = $('#orderCardDialog');
  const overview = document.createElement('div');overview.id='v26Overview';overview.className='v26-overview';
  $('#orderCardRole').after(overview);
  const main = document.createElement('div');main.id='v26Unified';
  const group = (id,title) => {
    const section=document.createElement('section');section.className='v26-group';section.id=id;
    const h=document.createElement('h3');h.textContent=title;section.append(h);
    main.append(section);return section;
  };
  const materials=group('v26Materials','Материалы и склад');
  const materialsControls=document.createElement('div');materialsControls.id='v26MaterialsControls';materialsControls.className='filters';materials.append($('#flowPlanSummary'),materialsControls);
  const visits=group('v26Results','Отчёт исполнителя и проверка');
  visits.append($('#flowVisits'),$('#flowCloseHint'));
  const acts=group('v26Acts','Акты и связанные документы');
  const actButtons=document.createElement('div');actButtons.id='v26ActButtons';acts.append($('#orderCardDocs'),actButtons);
  const checking=group('v26Closure','Контроль закрытия наряда');
  const blockIntro=document.createElement('div');blockIntro.id='v26BlockIntro';checking.append(blockIntro,$('#orderCardChecks'));
  const history=group('v26History','История действий');
  history.append($('#orderCardHistory'),$('#flowHistory'));
  const action=$('#simpleStep').closest('.simpleAction');action.after(main);
  const oldCard = showOrderCard;
  function closureLines(d) {
    const c=orderChecks(DEMO,d.id);
    return [
      ['Итог работ оформлен', ['completed','closed'].includes(d.stage)],
      ['Результат проверен главным инженером', !c.pendingEngineerReview && (c.approvedFinalResult || (!c.finalResultRequired && c.hasCompletionAct))],
      ['Акт выполненных работ проверен', c.hasCompletionAct],
      ['Материалы возвращены или учтены', !c.held.length],
      ['Фактический расход списан', !c.pending.length],
      ['Нет неподтверждённых актов списания', !c.draftActs.length]
    ];
  }
  showOrderCard = function(id) {
    oldCard(id);
    if ($('#simpleNext').textContent === 'Закрыть заявку / оформить итог') $('#simpleNext').textContent='Оформить итог работ';
    const d=DEMO.documents.find(x=>x.type==='order'&&x.id===Number(id));if(!d)return;
    const f=fieldsOf(d);const ads=(DEMO.requests||[]).find(r=>text(r.id)===text(d.request_id));
    overview.innerHTML = [
      ['Этап наряда',orderStage(d)],
      ['Заявка АДС',d.request_id?'№ '+text(d.request_id)+(ads?' · '+text(ads.type):''):'Без связи с АДС'],
      ['Исполнитель',f.employee || 'Не назначен'],
      ['Срок наряда',niceDate(f.due)+(late(f.due,d)?' · СРОК ИСТЁК':'')],
      ['Поступление АДС',ads?.received?niceDate(text(ads.received).slice(0,10)):'—']
    ].map(([label,value])=>`<div><span class="v26-label">${safe(label)}</span><b>${safe(value)}</b></div>`).join('');
    const tools=[];
    if(d.stage!=='closed'){
      tools.push('<button type="button" data-v26-tool="packet">Пакет исполнителю</button>');
      tools.push('<button type="button" data-v26-tool="settlement">Использование и возврат</button>');
      if(['completed','inwork'].includes(d.stage))tools.push('<button type="button" data-v26-tool="writeoff">Акт списания</button>');
    }
    materialsControls.innerHTML=tools.join('')+'<p class="note">Фактический возврат принимает делопроизводитель службы эксплуатации или уполномоченный заместитель; списание отражается только по подтверждённому акту.</p>';
    actButtons.innerHTML=(DEMO.documents||[]).filter(x=>text(x.order_id)===text(id)).map(x=>`<div class="filters" style="align-items:center;border-top:1px solid #e7ece8;padding:7px 0"><b>${safe(x.number)}</b><span class="v26-mini">${safe(x.approval==='checked'?'Проверен главным инженером':'Ожидает проверки')}</span><button type="button" data-v26-act="${Number(x.id)}">Открыть акт</button><button type="button" data-v26-print="${Number(x.id)}">Печать</button></div>`).join('') || '<p class="note">Акт пока не оформлен.</p>';
    const lines=closureLines(d);
    blockIntro.innerHTML = d.stage==='closed'?'<p class="v26-status v26-done">Наряд закрыт после выполнения контрольных условий</p>':
      d.stage!=='completed'?'<p class="note">Закрытие станет доступно после оформления результата, проверки главным инженером и необходимых документов.</p>':
      orderChecks(DEMO,id).canClose?'<p class="v26-status v26-done">Все проверки пройдены — наряд можно закрывать уполномоченной ролью</p>':
      '<p class="v26-action-note">Закрытие заблокировано до устранения замечаний. Ниже указаны недостающие подтверждения.</p>';
    $('#orderCardChecks').innerHTML=lines.map(([label,ok])=>`<div class="v26-check"><span class="${ok?'v26-ok':'v26-missing'}">${ok?'✓':'○'}</span><span>${safe(label)}</span></div>`).join('');
    const blocked=d.stage==='completed'&&!orderChecks(DEMO,id).canClose;
    if(blocked && $('#simpleNext').textContent==='Закрыть наряд'){
      $('#simpleNext').disabled=true;$('#simpleWait').textContent='Закрытие недоступно: проверьте контрольный список ниже.';
    }
  };
  materialsControls.onclick=e=>{
    const b=e.target.closest('[data-v26-tool]');if(!b)return;
    const target={packet:'#orderExecutorPacket',settlement:'#orderMaterialSettlement',writeoff:'#flowWriteoff'}[b.dataset.v26Tool];
    const original=$(target);if(!original)return;
    if(original.disabled)return toast('Операция пока недоступна на данном этапе или для выбранной роли.');
    original.click();
  };
  actButtons.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const id=Number(b.dataset.v26Act||b.dataset.v26Print);const doc=DEMO.documents.find(d=>d.id===id);if(!doc)return;
    if(b.dataset.v26Print){
      const win=window.open('','_blank');if(!win)return toast('Разрешите открытие окна для печати акта');
      win.document.open();win.document.write(demoPrintDocument(id));win.document.close();return;
    }
    card.close();document.querySelector('nav [data-tab="documents"]').click();
    $('#documentViews [data-doc-view="all"]').click();
    $('#documentSearch').value=doc.number;renderDrafts();
    const edit=[...$('#draftList [data-edit]')].find(btn=>btn.dataset.edit===String(id));
    if(edit)edit.click();else toast('Акт доступен в общем реестре документов.');
  };
  // Keep the linked ADS queue as transparent as the ADS register: who performs each order and by when.
  const beforeDrafts=renderDrafts;
  renderDrafts=function(...args){const result=beforeDrafts(...args);
    $('#linkedAdsRows')?.querySelectorAll('tr').forEach(tr=>{
      const b=tr.querySelector('[data-linked-doc],[data-linked-create],[data-linked-paid]');if(!b)return;
      const id=b.dataset.linkedDoc||b.dataset.linkedCreate||b.dataset.linkedPaid;
      const docs=ordersFor(id);if(!docs.length)return;
      const cell=tr.cells[3];
      if(cell&&!cell.querySelector('.v26-linked-meta')){
        const info=document.createElement('div');info.className='v26-linked-meta v26-mini';
        info.innerHTML=docs.map(d=>{const f=fieldsOf(d);return `${safe(d.number)}: ${safe(f.employee||'без исполнителя')} · срок ${safe(niceDate(f.due))}`}).join('<br>');
        cell.append(info);
      }
    });return result;
  };
  // CSV mirrors visible operational columns; Excel injection protection is preserved.
  $('#exportAds').onclick=()=>{
    const visibleRequests=[...document.querySelectorAll('#adsRows [data-open]')].map(b=>(DEMO.requests||[]).find(r=>text(r.id)===text(b.dataset.open))).filter(Boolean);
    const header=['Номер АДС','Адрес','Вид','Статус выполнения АДС','Наряд','Этап наряда','Исполнитель наряда','Срок наряда','Исполнитель АДС','Контрольная дата СЭД'];
    const rows=[header];
    for(const r of visibleRequests){const docs=ordersFor(r.id);if(!docs.length){rows.push([r.id,r.address,r.type,r.status,'','Не оформлен','', '',r.executor,r.due]);continue}
      for(const d of docs){const f=fieldsOf(d);rows.push([r.id,r.address,r.type,r.status,d.number,orderStage(d),f.employee,f.due,r.executor,r.due]);}}
    const cell=v=>{let s=text(v);if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
    const blob=new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SED-ZHIS-TO-ADS-v26.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  render();renderDrafts();
  window.SED_v26={ordersFor,orderStage,closureLines};
})();

