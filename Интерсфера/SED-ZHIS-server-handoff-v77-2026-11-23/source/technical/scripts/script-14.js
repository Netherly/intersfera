
// v32. Prevent offering issuance of incomplete work orders; make the missing task editable.
// Existing authorization, warehouse and close controls remain untouched.
(() => {
  'use strict';
  const q = (selector) => document.querySelector(selector);
  const styles = document.createElement('style');
  styles.textContent = `
    #v32DraftActions {margin:10px 0 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    #v32DraftActions[hidden] {display:none}
    #v32DraftHint {font-size:14px;color:#725025;line-height:1.5;margin:0}
    #orderCardWork.v32-missing {color:#94372f;font-weight:600}
    #v31Process.v32-before-issue {background:#fff9ed;border:1px solid #ecd7af;border-radius:9px;padding:14px 16px;margin:12px 0}
  `;
  document.head.append(styles);
  const actions = document.createElement('div');
  actions.id = 'v32DraftActions';
  actions.hidden = true;
  actions.innerHTML = '<button type="button" id="v32EditDraft">Редактировать наряд</button><p id="v32DraftHint"></p>';
  q('#orderCardWork').after(actions);

  function requiredFields(order) {
    let fields={};
    try { fields=JSON.parse(order.payload||'{}').fields||{}; } catch {}
    const missing=[];
    if (!String(fields.address||'').trim()) missing.push('адрес');
    if (!String(fields.employee||'').trim()) missing.push('исполнителя');
    if (!String(fields.work||'').trim()) missing.push('задание');
    if (!PACKET_TYPES[order.workKind]) missing.push('вид работ');
    if (!['yes','no'].includes(order.materialMode)) missing.push('решение по материалам');
    return missing;
  }
  q('#v32EditDraft').onclick = () => {
    const order = DEMO.documents.find(d=>d.type==='order'&&d.id===Number(openedOrder));
    if (!order || order.stage!=='draft') return toast('Редактировать можно только невыданный наряд');
    const form = templates.find(t=>t.id==='order');
    if (!form) return toast('Форма заказ-наряда недоступна');
    editing = drafts.find(d=>d.id===order.id)||order;
    q('#docEditTitle').textContent='Редактирование проекта '+order.number;
    q('#docRequest').value=order.request_id||'';
    buildFields(form,JSON.parse(order.payload));
    updateOrderSelect(order.order_id||'');
    q('#orderCardDialog').close();
    q('#docEditor').showModal();
    const field=q('#docFields [data-field="work"]');
    if (field && !field.value.trim()) field.focus();
  };

  const originalShow = showOrderCard;
  showOrderCard = function(id) {
    const result=originalShow(id);
    const order=DEMO.documents.find(d=>d.type==='order'&&d.id===Number(id));
    if (!order) return result;
    const draft=order.stage==='draft';
    actions.hidden=!draft;
    const task=q('#orderCardWork');
    const missing=draft?requiredFields(order):[];
    task.classList.toggle('v32-missing',draft&&missing.includes('задание'));
    if (draft) {
      q('#orderCardTitle').textContent='Проект наряда '+order.number;
      q('#simpleStep').textContent='Оформлен · не выдан';
      q('#v32DraftHint').textContent=missing.length
        ? 'Перед выдачей нужно заполнить: '+missing.join(', ')+'.'
        : 'Перед выдачей можно проверить и исправить сведения в наряде.';
      q('#v32EditDraft').textContent=missing.length?'Заполнить / исправить наряд':'Редактировать наряд';
      const issue=q('#simpleNext');
      issue.disabled=issue.disabled||missing.length>0;
      issue.title=missing.length?'Нельзя выдать незаполненный наряд: '+missing.join(', '):'';
      q('#simpleWait').textContent=missing.length
        ? 'Выдача заблокирована до заполнения обязательных сведений.'
        : q('#simpleWait').textContent;
      const p=q('#v31Process');
      if (p) {
        p.classList.add('v32-before-issue');
        p.innerHTML='<strong>Наряд ещё не выдан исполнителю</strong><p>Проверьте задание, адрес, исполнителя, вид работ и материалы. После выдачи появятся действия по возврату бумажного акта или продлению.</p>';
      }
    } else {
      q('#v31Process')?.classList.remove('v32-before-issue');
    }
    return result;
  };
  window.SED_v32={draftOrderValidation:true,directDraftEdit:true};
})();

