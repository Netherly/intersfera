
// Independent facts: agreement, execution and documentary payment.
function v76PaidFacts(r, documents = []) {
  const same = (a, b) => a != null && b != null && String(a) === String(b);
  const orders = documents.filter(d => d.type === 'order' && (
    same(d.id, r.orderId) || same(d.paidRequestId, r.id) ||
    (!r.conversion && r.adsRequestId && same(d.request_id, r.adsRequestId))
  ));
  const total = r.agreed ? Math.round((Number(r.agreed.total) || 0) * 100) : null;
  const paid = (r.payments || []).reduce((sum, p) => sum + Math.round((Number(p.sum) || 0) * 100), 0);
  const remaining = total == null ? null : Math.max(0, total - paid);
  const complete = orders.length > 0 && orders.every(o => o.stage === 'closed');
  const missing = r.orderId != null && !orders.some(o => same(o.id, r.orderId));
  const pendingOrder = orders.find(o => (o.visits || []).some(v => v.status === 'submitted'));
  const nextOrder = pendingOrder || orders.find(o => o.stage !== 'closed') || orders[0] || null;
  return {orders, nextOrder, pendingOrder, missing, complete, agreed: !!r.agreed,
    total: total == null ? null : total / 100, paid: paid / 100,
    remaining: remaining == null ? null : remaining / 100,
    settled: total != null && remaining === 0, finished: complete && total != null && remaining === 0};
}
function v76PaidNext(r, documents = []) {
  const f = v76PaidFacts(r, documents);
  if (f.missing) return 'missing';
  if (!f.agreed) return 'calculation';
  if (!f.orders.length) return 'create';
  if (f.complete) return f.settled ? 'finished' : 'payment';
  if (f.pendingOrder) return 'review';
  if (f.nextOrder.stage === 'draft') return 'issue';
  if (f.nextOrder.stage === 'completed') return 'review';
  return 'execution';
}
function v76PaymentRef(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru-RU');
}

// Compact presentation over the existing order, packet, return and approval handlers.
(() => {
  'use strict';
  const q = s => document.querySelector(s), dialog = q('#paidDialog');
  const safe = s => esc(String(s ?? ''));
  const money = n => num(n || 0) + ' ₽';
  const actors = () => ['hristenko', 'engineer'].includes(demoRole);
  const facts = () => v76PaidFacts(paidEditing, DEMO.documents);
  function group(id, title, first, last) {
    const box = document.createElement('details'); box.id = id; box.className = 'v76-section';
    const summary = document.createElement('summary'); summary.textContent = title; box.append(summary);
    first.before(box);
    let node = first;
    while (node) { const next = node.nextSibling; box.append(node); if (node === last) break; node = next; }
    return box;
  }
  const headings = [...dialog.querySelectorAll('.paid-v38-heading')];
  const calc = group('v76Calculation', 'Заявка и расчёт', headings[0], q('#paidV38ActNote'));
  const payHeading = [...dialog.querySelectorAll('h3')].find(e => e.textContent === 'Контроль оплаты');
  const payFields = q('#pPay').closest('.filters');
  const pay = group('v76Payment', 'Оплата', payHeading, payFields.nextElementSibling);
  const history = group('v76History', 'История и платёжные документы', q('#pHistory'), q('#pHistory'));
  const paymentSummary = document.createElement('p'); paymentSummary.id = 'v76PaymentSummary';
  pay.querySelector('summary').after(paymentSummary);
  const paymentHint = document.createElement('p'); paymentHint.id = 'v76PaymentHint'; paymentHint.className = 'note';
  paymentSummary.after(paymentHint);
  q('#pPaySum').closest('label').firstChild.textContent = 'Сумма по документу, ₽';
  q('#pFlat').closest('label').firstChild.textContent = 'Квартира / помещение';
  q('#pSave').textContent = 'Сохранить заявку';
  q('#pAgree').textContent = 'Зафиксировать согласие заказчика';
  headings.forEach((h, i) => h.textContent = ['Адрес и заказчик', 'Работы и стоимость', 'Согласие заказчика', 'Сохранение и печать'][i]);
  // Repeated explanations remain available without obscuring the current action.
  const help = document.createElement('details'); help.className = 'v76-help';
  help.innerHTML = '<summary>Порядок оформления и полномочия</summary>';
  dialog.append(help);
  for (const p of [...dialog.children].filter(e => e.tagName === 'P' && !e.id)) help.append(p);
  help.append(q('#v39PaidRoleInfo'));
  help.append(q('#paidV38ActNote'));
  const separator = [...dialog.children].find(e => e.tagName === 'HR'); if (separator) separator.hidden = true;
  // A converted order describes exactly which work is chargeable. Keep that instruction visible.
  const conversion = document.createElement('p'); conversion.id = 'v76PaidScope'; conversion.className = 'v76-scope';
  q('#paidAdsProvenance').after(conversion);
  function reveal(box, target) {
    box.open = true; const node = target || box;
    node.scrollIntoView({block: 'center', behavior: 'instant'});
    if (target?.matches('input,select,textarea')) target.focus();
  }
  function orderCard(o) {
    if (!o) return;
    showOrderCard(o.id);
    const back = q('#orderCardDialog > .row > button'); if (back) back.textContent = 'Вернуться к платной заявке';
  }
  function workAction(f) {
    const o = f.nextOrder; if (!o) return;
    const pending = (o.visits || []).find(v => v.status === 'submitted');
    if (pending && demoRole === 'engineer') return openSimpleReview(o.id, pending.id);
    if (['issued', 'inwork'].includes(o.stage) && !pending && hasPermission(DEMO, demoRole, 'materials.return')) {
      const issued = (DEMO.executorPackets || []).some(p => String(p.order) === String(o.id) && p.status === 'issued');
      return issued ? openVisit(o.id) : showExecutorPackets(o.id);
    }
    return orderCard(o);
  }
  let lastStage = null;
  function paint(reset = false) {
    const r = paidEditing; if (!r) return;
    const f = facts(), stage = v76PaidNext(r, DEMO.documents), note = q('#v40PaidNext');
    q('#paidTitle').textContent = r.number || 'Новая платная заявка';
    q('#v57PaidIntake').hidden = !!r.adsRequestId || f.agreed;
    if (r.adsRequestId && q('#paidAdsProvenance .note')) q('#paidAdsProvenance .note').textContent = 'Стоимость и согласие заказчика подтверждаются отдельно. Изменение условий после выезда оформляется в связанном наряде.';
    if (f.orders.length) q('#v40PaidFeedback').hidden = true;
    // Keep the old elements mounted: historical wrappers refer to them on every redraw.
    q('#v40PaidAction').hidden = true;
    note.querySelector('label')?.setAttribute('hidden', '');
    let next = q('#v76NextAction');
    if (!next) { next = document.createElement('button'); next.id = 'v76NextAction'; next.className = 'primary'; next.type = 'button'; note.append(next); }
    let secondary = q('#v76OpenOrder');
    if (!secondary) { secondary = document.createElement('button'); secondary.id = 'v76OpenOrder'; secondary.type = 'button'; note.append(secondary); }
    secondary.textContent = f.orders.length > 1 ? 'Наряды по заявке' : 'Посмотреть наряд';
    secondary.hidden = !f.orders.length;
    secondary.onclick = () => f.orders.length > 1 ? reveal(q('#v41Orders')) : orderCard(f.nextOrder);
    let title, description, label, action, disabled = false;
    if (stage === 'missing') {
      title = 'Не найден связанный наряд'; description = 'Восстановите наряд из резервной копии. Создание второго наряда заблокировано.'; label = 'Нужна проверка связи'; disabled = true;
    } else if (stage === 'calculation') {
      title = f.complete ? 'Работы закрыты · осталось согласовать стоимость' : 'Подготовьте расчёт и согласие заказчика';
      description = r.conversion ? 'Ранее выданный наряд сохраняется. В расчёт включается только согласованная платная часть; до согласования суммы остаток оплаты не определяется.' : 'Укажите заказчика, работы и материалы. Заявку можно сохранить до уточнения расчёта и назначения исполнителя.';
      label = r.lines?.length ? 'Проверить расчёт и согласие' : 'Заполнить заявку и расчёт';
      action = () => reveal(calc, !q('#pClient').value.trim() ? q('#pClient') : !r.lines?.length ? q('#pLookup') : q('#pConsent'));
    } else if (stage === 'create') {
      const can = hasPermission(DEMO, demoRole, 'orders.issue');
      title = 'Стоимость согласована · оформите наряд'; description = can ? 'Адрес, исполнитель и работы перенесутся из расчёта. Дополните срок и материалы в карточке наряда.' : 'Наряд оформляет делопроизводитель технического отдела или уполномоченный заместитель.';
      label = can ? 'Оформить наряд' : 'Ожидает оформления наряда'; disabled = !can; action = () => q('#pOrder').click();
    } else if (stage === 'payment') {
      title = 'Работы закрыты · остаток оплаты ' + money(f.remaining); description = 'Внесите сумму, дату и реквизиты документа об оплате. Повторно закрывать наряд не требуется.';
      label = actors() ? 'Учесть оплату' : 'Посмотреть сведения об оплате'; action = () => reveal(pay, actors() ? q('#pPaySum') : null);
    } else if (stage === 'finished') {
      title = 'Заявка завершена'; description = 'Все связанные наряды закрыты, согласованная сумма полностью учтена по платёжным документам.';
      label = 'Посмотреть историю'; action = () => reveal(history);
    } else if (stage === 'review') {
      title = 'Результат ожидает главного инженера'; description = 'Главный инженер подтверждает выполнение либо продолжение и изменение условий. Оплата учитывается отдельно.';
      label = demoRole === 'engineer' ? 'Проверить результат' : 'Посмотреть наряд'; action = () => workAction(f);
    } else if (stage === 'issue') {
      title = 'Наряд оформлен · подготовьте выдачу'; description = 'Проверьте срок и материалы, распечатайте пакет с двумя экземплярами акта и отметьте выдачу исполнителю.';
      label = 'Открыть наряд'; action = () => orderCard(f.nextOrder);
    } else {
      const issued = (DEMO.executorPackets || []).some(p => String(p.order) === String(f.nextOrder.id) && p.status === 'issued');
      const can = hasPermission(DEMO, demoRole, 'materials.return');
      title = issued ? 'Ожидается итог выезда исполнителя' : 'Подготовьте и выдайте пакет исполнителю';
      description = issued ? 'Примите акт и фактический расход материалов. Здесь можно оформить продолжение, продление или перевод работ в платные.' : 'В пакете — наряд и два экземпляра акта. Отметьте фактическую выдачу до приёма результата.';
      label = can ? issued ? 'Принять итог выезда' : 'Печать и выдача пакета' : 'Посмотреть наряд'; action = () => workAction(f);
    }
    note.querySelector('h3').textContent = title;
    note.querySelector('p').textContent = description;
    next.textContent = label; next.disabled = disabled;
    next.onclick = () => { try { action?.(); } catch (e) { toast(e.message); } };
    const flow = q('#paidV38Flow');
    const work = f.complete ? 'Закрыты' : f.orders.length ? 'В процессе' : 'Наряд не создан';
    flow.innerHTML = '<div class="v76-facts">' + [
      ['Стоимость', f.agreed ? 'Согласовано ' + money(f.total) : 'Не согласована'],
      ['Работы', work],
      ['Оплата по документам', !f.agreed ? 'После согласования стоимости' : f.settled ? 'Учтено полностью' : 'Остаток ' + money(f.remaining)]
    ].map(([a,b]) => '<div><span>' + safe(a) + '</span><strong>' + safe(b) + '</strong></div>').join('') + '</div>';
    paymentSummary.textContent = f.agreed ? 'Согласовано ' + money(f.total) + ' · Учтено ' + money(f.paid) + ' · Остаток ' + money(f.remaining) : 'Сумма оплаты появится после согласования стоимости.';
    paymentHint.textContent = !f.agreed ? 'Сначала заполните расчёт и зафиксируйте согласие заказчика.' : f.settled ? f.complete ? 'Оплата полностью учтена.' : 'Оплата учтена. Выполнение и проверка наряда ещё необходимы.' : 'Можно учесть частичную оплату или предоплату по документу. Это не завершает работы.';
    payFields.hidden = !f.agreed || f.settled || !actors();
    payHeading.hidden = true;
    q('#pPay').disabled = q('#pPay').disabled || f.settled;
    pay.querySelector('summary').textContent = 'Оплата' + (f.agreed ? ' · ' + (f.settled ? 'учтена полностью' : 'остаток ' + money(f.remaining)) : ' · стоимость не согласована');
    calc.querySelector('summary').textContent = 'Заявка и расчёт' + (f.agreed ? ' · согласовано ' + money(f.total) : ' · можно редактировать');
    history.querySelector('summary').textContent = 'История и платёжные документы · ' + ((r.history || []).length + (r.payments || []).length);
    // v58 keeps the requested paid scope on the conversion record.
    const scope = r.conversion?.paidWork || r.conversion?.work || '';
    conversion.hidden = !scope; conversion.textContent = scope ? 'Платная часть: ' + scope : '';
    if (reset || stage !== lastStage) {
      calc.open = !f.agreed; pay.open = stage === 'payment'; history.open = false;
    }
    lastStage = stage;
  }
  // v41's multiple-order section is a section rather than details; scroll, don't toggle.
  const oldDraw = paidDraw;
  paidDraw = function() { oldDraw(); paint(); };
  const oldOpen = openPaid;
  openPaid = function(id) { lastStage = null; const out = oldOpen(id); q('#pQty').value = '1'; paint(true); dialog.scrollTop = 0; return out; };
  const oldOrderCard = showOrderCard;
  showOrderCard = function(id) {
    const out = oldOrderCard(id);
    if (dialog.open) {
      const back = q('#orderCardDialog > .row > button');
      if (back) back.textContent = 'Вернуться к платной заявке';
    }
    return out;
  };
  const oldRender = renderPaid;
  renderPaid = function() {
    oldRender();
    q('#paidRows').querySelectorAll('[data-v38-paid]').forEach(b => b.textContent = 'Открыть заявку');
    q('#paidRows').querySelectorAll('[data-v38-order]').forEach(b => b.hidden = true);
  };
  q('#paidSearch').oninput = renderPaid; q('#paidFilter').onchange = renderPaid;
  const oldSave = paidSave;
  paidSave = function(agree = false) { const out = oldSave(agree); renderPaid(); return out; };
  q('#paidMetrics').addEventListener('click', () => queueMicrotask(renderPaid), true);
  document.querySelector('nav [data-tab="paid"]').addEventListener('click', renderPaid);
  // Printing a draft must use the fields currently on screen, not the last saved clone.
  const oldPrint = q('#pPrint').onclick;
  q('#pPrint').onclick = function() {
    try { if (!paidEditing?.agreed) paidSave(false); return oldPrint.call(this); } catch (e) { toast(e.message); }
  };
  q('#pPay').addEventListener('click', e => {
    const ref = v76PaymentRef(q('#pPayRef').value);
    if (ref && (paidEditing?.payments || []).some(p => v76PaymentRef(p.ref) === ref)) {
      e.preventDefault(); e.stopImmediatePropagation(); toast('Этот платёжный документ уже учтён. Проверьте историю оплаты.');
    }
  }, true);
  const style = document.createElement('style');
  style.textContent = `
    #paidDialog .v76-section{border:1px solid #cddbd2;border-radius:10px;margin:12px 0;padding:0 16px;background:#fff}
    #paidDialog .v76-section>summary{padding:16px 0;font-weight:650;font-size:16px;color:#2e5744;cursor:pointer}
    #paidDialog .v76-section[open]{padding-bottom:16px}
    #paidDialog .v76-help{font-size:13px;line-height:1.5;margin:18px 0;color:#62766b}
    #paidDialog .v76-help>summary{cursor:pointer}
    #paidDialog #v40PaidAction,#paidDialog #v40PaidNext label,#paidRows [data-v38-order]{display:none!important}
    #paidDialog #v76OpenOrder{margin-left:8px}
    #paidDialog .v76-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    #paidDialog .v76-facts>div{display:flex;flex-direction:column;gap:5px;min-width:0}
    #paidDialog .v76-facts span{font-size:12px;color:#63766a}
    #paidDialog .v76-facts strong{font-size:15px;color:#2c5140}
    #paidDialog .v76-scope{padding:10px 12px;background:#fff7e9;border:1px solid #dfc79f;border-radius:8px}
    #paidDialog #pState{display:none}
    @media(max-width:650px){#paidDialog .v76-facts{grid-template-columns:1fr}#paidDialog #v76OpenOrder{margin:8px 0 0}}
  `;
  document.head.append(style); renderPaid();
})();

