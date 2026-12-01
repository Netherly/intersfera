
// v35 — two clear actions in the executor's paper packet: Print and Handed to executor.
// Printing prepares the latest signed-off contents, without PDF download and without
// recording physical handover. The original permission and issue checks stay intact.
(() => {
  'use strict';
  const q = s => document.querySelector(s);
  const packetDialog = q('#executorPacketDialog');
  const versions = q('#packetVersions');
  const prepare = q('#preparePacket');
  if (!packetDialog || !versions || !prepare) return;
  const escapeText = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const css = document.createElement('style');
  css.textContent = `
    /* Hide the obsolete PDF/preparation action even if a legacy extension tries to show it. */
    #executorPacketDialog #preparePacket {display:none!important}
    #executorPacketDialog .v35-packet-actions {display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}
    #executorPacketDialog .v35-packet-actions button {min-width:180px;font-weight:600}
    #executorPacketDialog .v35-packet-note {font-size:14px;color:#526d5b;line-height:1.5}
    #executorPacketDialog .v35-packet-status {padding:12px 14px;border:1px solid #cadcd0;
      background:#f4f9f5;border-radius:9px;margin:12px 0;line-height:1.5}
    #executorPacketDialog .v35-packet-error {border-color:#d1a870;background:#fff8ed;color:#71440b}
    #executorPacketDialog .v35-packet-history summary {cursor:pointer;color:#446653}
    #executorPacketDialog .v35-packet-history {margin:12px 0;color:#51645a;font-size:14px}
    #executorPacketDialog #v35PacketComposition {margin:12px 0;background:#f7faf8;
      border:1px solid #d8e4db;border-radius:9px;padding:10px 14px}
    #executorPacketDialog #v35PacketComposition summary {cursor:pointer;font-weight:600;color:#2f5d43}
    #executorPacketDialog #v35PacketComposition #v27PacketSummary {border:0;background:transparent;padding:6px 0;margin:6px 0}
    #executorPacketDialog .v34-packet-guide,#executorPacketDialog #packetKindHelp {display:none!important}
    @media(max-width:560px){#executorPacketDialog .v35-packet-actions button {flex:1;min-width:145px}}
  `;
  document.head.append(css);

  prepare.classList.add('hidden');
  const message = document.createElement('p');
  message.id = 'v35PacketMessage';
  message.className = 'v35-packet-status';
  message.hidden = true;
  // Put the only two work actions at the top instead of after the long document explanation.
  const initialControls = packetDialog.querySelector(':scope > .filters');
  if (initialControls) {
    initialControls.after(message);
    message.after(versions);
  } else {
    versions.before(message);
  }
  // Long composition details can be consulted when necessary, not on every handover.
  const packetComposition = document.createElement('details');
  packetComposition.id = 'v35PacketComposition';
  packetComposition.innerHTML = '<summary>Состав бумажного комплекта</summary>';
  versions.after(packetComposition);
  const longSummary = q('#v27PacketSummary');
  if (longSummary) packetComposition.append(longSummary);
  function showMessage(text, error = false) {
    message.textContent = text;
    message.hidden = !text;
    message.classList.toggle('v35-packet-error', error);
  }
  function packs() {return (DEMO.executorPackets || []).filter(p => String(p.order) === String(packetOrderId));}
  function latest() {return packs().at(-1);}
  function hasTwoActs(pack) {
    return (pack?.documents || []).filter(d => d.type === 'owner_unsigned_act' && ['owner','uk'].includes(d.copyFor)).length === 2;
  }

  // Replace per-version toolbars with one pair of buttons for the current packet.
  // Earlier versions remain visible as read-only history.
  renderPacketVersions = function() {
    const all = packs();
    const pack = all.at(-1);
    const canIssue = Boolean(pack && pack.status !== 'issued' && hasPermission(DEMO, demoRole, 'orders.issue'));
    const date = pack?.issuedAt ? new Date(pack.issuedAt).toLocaleString('ru-RU') : '';
    const status = !pack ? 'Комплект ещё не распечатан.' :
      pack.status === 'issued' ? `Выдано исполнителю · ${escapeText(pack.issuedBy || '')} · ${escapeText(date)}` :
      'Комплект подготовлен · ожидает передачи исполнителю';
    const currentLabel = pack ?
      `<b>${escapeText(pack.number)} · версия ${escapeText(pack.version)}</b><p>${status}</p>` :
      `<b>Новый комплект</b><p>${status} «Печать» автоматически подготовит документы из наряда.</p>`;
    const old = all.slice(0,-1).reverse();
    const history = old.length ?
      `<details class="v35-packet-history"><summary>История предыдущих комплектов (${old.length})</summary>`+
      old.map(p=>`<p>${escapeText(p.number)} · версия ${escapeText(p.version)} · ${p.status==='issued'?'Выдан':'Подготовлен'}</p>`).join('')+
      '</details>' : '';
    versions.innerHTML = `<div class="panel">${currentLabel}`+
      `<div class="v35-packet-actions">`+
      `<button type="button" data-v35-print="1">Печать</button>`+
      `<button type="button" class="primary" data-packet-issue="${pack?.id ?? ''}" ${canIssue?'':'disabled'}>Выдано исполнителю</button>`+
      `</div><p class="v35-packet-note">Отметку о выдаче ставьте только после фактической передачи бумажных документов.</p></div>`+history;
  };

  // The existing first-version dialog and post-handover navigation continue using the
  // same global showExecutorPackets/renderPacketVersions and data-packet-issue hooks.
  const formerOpen = showExecutorPackets;
  showExecutorPackets = function(id) {
    showMessage('');
    const value = formerOpen(id);
    renderPacketVersions();
    return value;
  };

  function packetForPrint() {
    const order = (DEMO.documents || []).find(d => d.type === 'order' && String(d.id) === String(packetOrderId));
    if (!order) throw Error('Наряд для печати не найден');
    const last = latest();
    if (last?.status === 'issued' && hasTwoActs(last)) return last; // reprint archived handed-over version
    const kind = PACKET_TYPES[order.workKind] ? order.workKind : q('#packetWorkType').value;
    const materials = ['yes','no'].includes(order.materialMode) ? order.materialMode : q('#packetMaterials').value;
    if (!PACKET_TYPES[kind]) throw Error('Укажите вид работ в заказ-наряде');
    if (!['yes','no'].includes(materials)) throw Error('Укажите решение по материалам в заказ-наряде');
    const pack = prepareExecutorPacket(DEMO, packetOrderId, {kind, materials});
    if (!hasTwoActs(pack)) throw Error('В пакете должны быть два экземпляра акта выполненных работ');
    persistDemo();
    return pack;
  }

  // Print in the browser; no PDF file is generated or downloaded.  Keep opening
  // synchronous to a real click so the print window is not blocked as a popup.
  versions.addEventListener('click', event => {
    if (!event.target.closest('[data-v35-print]')) return;
    let printWindow = null;
    try {
      const pack = packetForPrint();
      printWindow = window.open('', '_blank');
      if (!printWindow) throw Error('Браузер заблокировал окно печати. Разрешите всплывающие окна для этой страницы.');
      const html = executorPacketHTML(pack).replace('<button onclick="print()">Распечатать весь пакет</button>', '');
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      renderPacketVersions();
      showMessage('Печатный комплект подготовлен: заказ-наряд, два экземпляра акта и необходимые дополнительные формы. Подтвердите выдачу только после передачи исполнителю.');
      setTimeout(() => {try {printWindow.focus();printWindow.print();} catch {}}, 250);
    } catch (error) {
      try {printWindow?.close();} catch {}
      showMessage(error?.message || 'Не удалось открыть печать', true);
    }
  });

  // Core marks the packet issued and v34 returns to the intake form when appropriate.
  // Show readable confirmation inside the dialog when it remains open.
  versions.addEventListener('click', event => {
    if (!event.target.closest('[data-packet-issue]')) return;
    queueMicrotask(() => {
      if (latest()?.status === 'issued' && packetDialog.open) {
        showMessage('Выдача бумажного комплекта исполнителю зарегистрирована.');
      }
    });
  });

  const guide = q('#executorPacketDialog .v34-packet-guide');
  if (guide) guide.innerHTML = '<b>Выдача исполнителю.</b> Два действия: «Печать» и «Выдано исполнителю». Скачивание PDF не требуется. Вторую кнопку нажимайте только после фактической передачи бумажных документов.';
  const info = q('#executorPacketDialog > p.note');
  if (info) info.textContent = 'Пакет формируется из наряда. В нём два экземпляра акта выполненных работ: собственнику и УК. Выдача фиксируется отдельной отметкой.';
  const help = q('#packetKindHelp');
  if (help) help.textContent = 'Документы выводятся через печать браузера, без скачивания PDF.';
  document.title = 'СЭД ЖИС ТО — v35 · Два действия при выдаче';
  document.querySelector('header p')?.append(document.createTextNode(' · v35'));
  window.SED_v35 = {packetActions:['Печать','Выдано исполнителю'], pdfDownload:false};
})();

