
// v27 · A single source for order details and a compact executor packet.
// All accounting, permissions, legacy packets and the original workflow are retained.
(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const esc27 = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const css = document.createElement('style');
  css.textContent = `
    #docEditor.v27-order-form { max-width:860px;width:96% }
    #docEditor.v27-order-form #docFields {grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px !important}
    #docEditor.v27-order-form #docFields label:has([data-field="work"]),
    #docEditor.v27-order-form #docFields label:has([data-field="notes"]) {grid-column:1/-1}
    #docEditor.v27-order-form #planBox {padding:14px;margin-top:12px!important}
    #docEditor.v27-order-form #planBox h3 {margin-bottom:9px}
    #docEditor.v27-order-form #docSource {display:none}
    .v27-mini-note{font-size:13px;color:#596e64;line-height:1.4;margin:7px 0 11px}
    #v27ExtraPrint {border-top:1px solid #e1e9e3;margin-top:10px;padding-top:10px;font-size:13px;color:#596e64}
    #v27ExtraPrint summary {cursor:pointer}
    #v27ExtraPrint .filters {margin:8px 0 0}
    #v27RequestDetails summary {cursor:pointer;font-weight:600;color:#355d4a}
    #v27RequestDetails {margin:0}
    #executorPacketDialog .v27-packet-intro {border:1px solid #dce5df;border-radius:9px;padding:12px 14px;margin:12px 0;background:#f7faf8;line-height:1.5}
    #executorPacketDialog .v27-packet-intro h3 {margin:0 0 7px;font-size:16px}
    #executorPacketDialog .v27-packet-intro ul {margin:8px 0 4px;padding-left:22px}
    #executorPacketDialog .v27-packet-intro p {margin:5px 0}
    #v26MaterialsControls > button, #v26ActButtons > button {margin:3px}
    @media(max-width:700px){#docEditor.v27-order-form #docFields{grid-template-columns:1fr}}
  `;
  document.head.append(css);
  document.querySelector('header p')?.append(document.createTextNode(' · v27'));
  // Legacy packet remains readable and issuable; new packets have no repeated task sheet
  // and no premature act of completed work. Extra technical forms are retained as needed.
  const originalSnapshot = packetSnapshot;
  const originalPrepare = prepareExecutorPacket;
  packetSnapshot = function(model, orderId, options) {
    const latest=(model.executorPackets||[]).filter(p=>String(p.order)===String(orderId)).at(-1);
    const compact = !!options?.compact || latest?.packetLayout === 'compact-v27';
    const result = originalSnapshot(model,orderId,options);
    if(compact) result.documents = result.documents.filter(doc=>doc.type!=='task' && doc.type!=='request_completion');
    return result;
  };
  prepareExecutorPacket = function(model,orderId,options) {
    const order=(model.documents||[]).find(d=>d.type==='order'&&String(d.id)===String(orderId));
    // Structured orders take kind/materials only from their saved record; the packet cannot disagree.
    const canonical=(order && PACKET_TYPES[order.workKind] && ['yes','no'].includes(order.materialMode))
      ? {kind:order.workKind,materials:order.materialMode} : {kind:options?.kind,materials:options?.materials};
    const packet=originalPrepare(model,orderId,{...canonical,compact:true});
    packet.packetLayout='compact-v27';
    return packet;
  };
  // A saved order supplies the work category and materials decision.  The user should
  // not enter the same facts again when printing the executor package.
  const packetBox=document.createElement('section');
  packetBox.id='v27PacketSummary';packetBox.className='v27-packet-intro';
  $('#executorPacketDialog .filters').before(packetBox);
  const packetChoiceLabels=[ $('#packetWorkType').closest('label'), $('#packetMaterials').closest('label') ];
  const packetHelp=$('#packetKindHelp');
  const originalShowPacket=showExecutorPackets;
  showExecutorPackets=function(orderId) {
    originalShowPacket(orderId);
    const d=(DEMO.documents||[]).find(x=>x.id===Number(orderId) && x.type==='order');
    if(!d)return;
    const modern=!!(PACKET_TYPES[d.workKind] && ['yes','no'].includes(d.materialMode));
    for(const label of packetChoiceLabels)label.classList.toggle('hidden',modern);
    const mode=modern ? d.materialMode : $('#packetMaterials').value;
    const kind=modern ? d.workKind : $('#packetWorkType').value;
    if(modern) {$('#packetWorkType').value=kind;$('#packetMaterials').value=mode;}
    const set=[ 'Заказ-наряд' ];
    if(kind==='meter')set.push('Ведомость контрольных показаний');
    if(kind==='replacement')set.push('Документы замены и показаний ИПУ');
    if(kind==='inspection')set.push('Лист осмотра');
    if(kind==='flood')set.push('Лист фиксации залива');
    if(mode==='yes')set.push('Ведомость выдачи материалов');
    packetBox.innerHTML=`<h3>${modern?'Пакет формируется из наряда':'Комплект по ранее оформленному наряду'}</h3>`+
      (modern?`<p><b>Вид работ:</b> ${esc27(PACKET_TYPES[kind].name)}<br><b>Материалы:</b> ${mode==='yes'?'Выданы со склада по наряду':'Не требуются / материалы заказчика'}</p>`:
      '<p>В этом наряде не указаны вид работ или решение о материалах. Выберите их ниже один раз.</p>')+
      `<p><b>Документы:</b></p><ul>${set.map(x=>`<li>${esc27(x)}</li>`).join('')}</ul>`+
      '<p class="v27-mini-note">Лист задания не дублирует заказ-наряд. Акт выполненных работ и акт списания оформляются после выполнения.</p>';
    packetHelp.textContent='Ранее подготовленные пакеты остаются доступны ниже вместе со своими версиями.';
    const latest=(DEMO.executorPackets||[]).filter(p=>String(p.order)===String(orderId)).at(-1);
    const already=latest && (latest.kind===kind && latest.materials===mode);
    $('#preparePacket').classList.toggle('hidden',!!already);
    $('#preparePacket').textContent=latest?'Подготовить новую версию пакета':'Подготовить комплект';
  };
  // Keep existing automatic packet workflow. After an explicit preparation, the version
  // history already contains the print/issue controls, so do not offer duplicate creation.
  const beforePrepareClick=$('#preparePacket').onclick;
  $('#preparePacket').onclick=e=>{beforePrepareClick(e);const latest=(DEMO.executorPackets||[]).filter(p=>String(p.order)===String(packetOrderId)).at(-1);
    if(latest && latest.kind===$('#packetWorkType').value && latest.materials===$('#packetMaterials').value)$('#preparePacket').classList.add('hidden');};
  // New order editing: reduce repeated explanations and collapse the imported ADS text.
  const source=$('#requestOriginalBox');
  const sourceDetails=document.createElement('details');sourceDetails.id='v27RequestDetails';
  const sourceSummary=document.createElement('summary');sourceSummary.textContent='Показать исходное обращение АДС';
  sourceDetails.append(sourceSummary);
  while(source.firstChild)sourceDetails.append(source.firstChild);
  source.append(sourceDetails);
  const editorHint=document.createElement('p');editorHint.id='v27EditorHint';editorHint.className='v27-mini-note';
  editorHint.textContent='Выберите заявку АДС — сведения подставятся в наряд. Заполните задание, срок и материалы один раз.';
  $('#docEditor #docSource').before(editorHint);
  // The earlier UI already has a collapsed "Ещё" group: reuse it, do not nest another group.
  const printParent=$('#savePrintDocument').parentElement;
  const extras=printParent.closest('details');
  extras.id='v27ExtraPrint';
  extras.querySelector('summary').textContent='Дополнительно: отдельная печать наряда';
  const planNote=$('#planBox p.note');
  const originalPlanText=planNote?.textContent;
  const originalBuild=buildFields;
  buildFields=function(t,payload={}) {
    const ret=originalBuild(t,payload);
    const isOrder=t.id==='order';
    $('#docEditor').classList.toggle('v27-order-form',isOrder);
    $('#v27EditorHint').classList.toggle('hidden',!isOrder);
    $('#v27ExtraPrint').classList.remove('hidden'); // print access remains for all document types
    if(planNote) planNote.textContent=isOrder?'Материалы указываются только здесь. При выдаче система сформирует ведомость и пакет по сохранённым данным.':originalPlanText;
    $('#saveDocument').textContent=isOrder?'Сохранить проект наряда':'Сохранить проект';
    $('#saveIssueDocument').textContent='Сохранить и выдать наряд → пакет';
    if(isOrder)sourceDetails.open=false;
    // Print controls remain available from their single explicit advanced section.
    extras.open=false;
    extras.querySelector('summary').textContent=isOrder?'Дополнительно: отдельная печать наряда':'Ещё ⋯';
    return ret;
  };
  // The unified order card should not contain a second action toolbar or repeat summary.
  $('#orderCardSummary').classList.add('hidden');
  $('#orderCardRole').classList.add('hidden'); // The role selector immediately below already shows it.
  const persistentMaterialsActions=document.createElement('div');
  persistentMaterialsActions.id='v27MaterialsActions';persistentMaterialsActions.className='filters';
  $('#v26MaterialsControls').after(persistentMaterialsActions);
  const persistentActActions=document.createElement('div');
  persistentActActions.id='v27ActActions';persistentActActions.className='filters';
  $('#v26ActButtons').before(persistentActActions);
  const previousCard=showOrderCard;
  showOrderCard=function(id) {
    previousCard(id);
    // v26 generated proxy buttons, even though the original action buttons still exist.
    // Move original wired buttons into the grouped card instead of duplicating them.
    const buttons=$('#v26MaterialsControls');
    if(buttons){
      buttons.querySelectorAll('[data-v26-tool]').forEach(x=>x.remove());
      for(const key of ['orderExecutorPacket','orderIssueMaterials','orderMaterialSettlement','flowWriteoff']){
        const el=$('#'+key);if(el && el.parentElement!==persistentMaterialsActions)persistentMaterialsActions.append(el);
      }
    }
    const create=$('#createCompletionForOrder');
    if(create && create.parentElement!==persistentActActions)persistentActActions.append(create);
    $('#orderCardSummary').classList.add('hidden');
    $('#orderCardRole').classList.add('hidden');
  };
  // v26 `showOrderCard` is called by click handlers as a live function binding.
  // Preserve all business checks and stock movements unchanged.
  window.SED_v27={compactPacket: true, sourceFromOrder: true};
})();

