
// v28: two unsigned field copies of the works-completion act travel with the technician.
// Their presence in the print packet DOES NOT create/approve a completion document in the SED.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const esc28 = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const css = document.createElement('style');
  css.textContent = `
    .v28-packet-advice {background:#edf6ef;border-left:4px solid #327a53;border-radius:6px;padding:10px 12px;margin:12px 0;line-height:1.5;font-size:14px}
    .v28-emergency-note {font-size:13px;color:#78500b;margin-top:4px}
  `;
  document.head.append(css);
  document.querySelector('header p')?.append(document.createTextNode(' · v28'));

  // Work category is distinct from the ADS completion status.  Emergency jobs are a valid category.
  PACKET_TYPES.emergency = {name:'Аварийная', forms:['order']};
  for (const id of ['planKind','packetWorkType']) {
    const sel = $('#'+id);
    if (sel && !sel.querySelector('option[value="emergency"]')) {
      const option = new Option('Аварийная', 'emergency');
      const general = sel.querySelector('option[value="general"]');
      if (general) general.after(option); else sel.append(option);
    }
  }
  // Preselect emergency for a NEW order linked to emergency ADS; never rewrite an existing order.
  $('#docRequest')?.addEventListener('change', () => {
    if (!$('#docEditor').open || editing) return;
    const req = (DEMO.requests || []).find(x => String(x.id) === String($('#docRequest').value));
    const kind = $('#planKind');
    if (req?.type === 'Аварийная' && (!kind.value || kind.value === 'general')) kind.value='emergency';
    else if (req?.type !== 'Аварийная' && kind.value === 'emergency') kind.value='general';
  });
  // Show the saved work kind in the unified card, beside (not instead of) the ADS type.
  const originalCard = showOrderCard;
  showOrderCard = function(id) {
    const response = originalCard(id);
    const d = (DEMO.documents || []).find(x => x.id === Number(id) && x.type === 'order');
    const overview = $('#v26Overview');
    if (d && overview) {
      overview.querySelector('#v28CardKind')?.remove();
      const node = document.createElement('div'); node.id='v28CardKind';
      node.innerHTML = `<span class="v26-label">Вид работ наряда</span><b>${esc28(PACKET_TYPES[d.workKind]?.name || 'Не выбран')}</b>`;
      overview.append(node);
    }
    return response;
  };

  // One unsigned act, printed twice.  Details of actual completion are intentionally left blank.
  // The signed paper copy will be brought back to the UK and handled through the existing act/approval flow.
  function unsignedOwnerAct(model, orderId, copy) {
    const order = (model.documents || []).find(x => x.type==='order' && String(x.id)===String(orderId));
    if (!order) throw Error('Наряд для акта не найден');
    const fields = JSON.parse(order.payload || '{}').fields || {};
    const owner = copy === 'owner';
    return {
      type: 'owner_unsigned_act',
      copyFor: copy,
      title: 'Акт выполненных работ — экземпляр '+(owner?'для собственника':'для УК'),
      fields: [
        ['Экземпляр', owner?'Собственнику (остаётся после подписания)':'Управляющей организации (возврат с исполнителем)'],
        ['Заказ-наряд', order.number || ''],
        ['Заявка АДС', order.request_id || '—'],
        ['Адрес выполнения работ', fields.address || ''],
        ['Исполнитель', fields.employee || ''],
        ['Порученные работы', fields.work || ''],
        ['Дата и время выполнения', '________________________________'],
        ['Фактически выполненные работы', '________________________________\n________________________________\n________________________________'],
        ['Фактически использованные материалы', '________________________________\n________________________________'],
        ['Собственник / представитель (ФИО)', '________________________________'],
        ['Замечания собственника (или отметка об отсутствии)', '________________________________\n________________________________']
      ],
      tables: []
    };
  }

  // Snapshot is used by both preparation and signature check on issue. Never alter saved old packets.
  const snapshotBeforeV28 = packetSnapshot;
  packetSnapshot = function(model,orderId,options) {
    const snapshot = snapshotBeforeV28(model,orderId,{...options,compact:true});
    snapshot.documents = snapshot.documents.filter(d => d.type !== 'task' && d.type !== 'request_completion' && d.type !== 'owner_unsigned_act');
    const acts = [unsignedOwnerAct(model,orderId,'owner'),unsignedOwnerAct(model,orderId,'uk')];
    const orderPos = snapshot.documents.findIndex(d=>d.type==='order');
    snapshot.documents.splice(orderPos >= 0 ? orderPos+1 : snapshot.documents.length, 0, ...acts);
    return snapshot;
  };
  const prepareBeforeV28 = prepareExecutorPacket;
  prepareExecutorPacket = function(model,orderId,options) {
    const packet = prepareBeforeV28(model,orderId,options);
    if(packet.documents?.filter(d=>d.type==='owner_unsigned_act').length===2)packet.packetLayout='compact-v28-two-acts';
    return packet;
  };

  // v27 used merely matching kind/materials to hide the prepare button.  Old packets require
  // one NEW version so the user can print both act copies. The old versions stay printable.
  const prevShowPackets = showExecutorPackets;
  showExecutorPackets = function(id) {
    const answer = prevShowPackets(id);
    const order=(DEMO.documents||[]).find(x=>x.type==='order' && String(x.id)===String(id));
    const all=(DEMO.executorPackets||[]).filter(x=>String(x.order)===String(id));
    const latest=all.at(-1);
    const validNew=latest?.documents?.filter(d=>d.type==='owner_unsigned_act' && (d.copyFor==='owner'||d.copyFor==='uk')).length===2;
    const canonical=Boolean(order && PACKET_TYPES[order.workKind] && ['yes','no'].includes(order.materialMode));
    const kind=canonical?order.workKind:$('#packetWorkType').value;
    const materials=canonical?order.materialMode:$('#packetMaterials').value;
    const matching=validNew && latest.kind===kind && latest.materials===materials;
    const prepare = $('#preparePacket');
    prepare.classList.toggle('hidden',Boolean(matching));
    prepare.textContent = latest && !validNew?'Обновить пакет: добавить 2 экземпляра акта':latest?'Подготовить новую версию пакета':'Подготовить комплект с 2 актами';
    const intro=$('#v27PacketSummary');
    if (intro) {
      const list=intro.querySelector('ul');
      if(list){
        list.querySelectorAll('[data-v28-act]').forEach(n=>n.remove());
        const after=list.querySelector('li');
        const docs=['Акт выполненных работ · для собственника','Акт выполненных работ · для УК'];
        let last=after;
        for(const caption of docs){const li=document.createElement('li');li.dataset.v28Act='1';li.textContent=caption;last?.after(li);last=li;}
      }
      const note=intro.querySelector('.v27-mini-note');
      if(note)note.textContent='Оба экземпляра акта печатаются до выезда без заполненного результата и подписей. Техник заполняет и подписывает акт у собственника: один экземпляр оставляет собственнику, другой возвращает в УК. Служебный акт списания создаётся только после работ.';
      if (!intro.querySelector('.v28-packet-advice')) {
        const n=document.createElement('p'); n.className='v28-packet-advice';
        n.textContent='В комплекте два бумажных акта выполненных работ. Их распечатка не означает, что работы выполнены или наряд закрыт.';
        intro.append(n);
      }
    }
    return answer;
  };
  // When a new version is prepared without closing the dialog, refresh its composition hint.
  $('#preparePacket')?.addEventListener('click',()=>{
    const current=packetOrderId;
    if(current && $('#executorPacketDialog').open) showExecutorPackets(current);
  });
  window.SED_v28={ownerActsInPacket:2,emergencyKind:true};
})();

