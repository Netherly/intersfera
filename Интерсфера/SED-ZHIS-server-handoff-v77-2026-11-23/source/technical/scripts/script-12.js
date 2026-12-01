
// v30: One internal SED status derived from work-order stages, never a write-back to ADS.
// The imported dispatcher status is preserved verbatim as a separate read-only snapshot.
(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const str=x=>String(x??'');
  const html=x=>str(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const requests=()=>DEMO.requests||[];
  const orders=id=>(DEMO.documents||[]).filter(d=>d.type==='order' && str(d.request_id)===str(id));
  function internal(r){
    const ds=orders(r.id);
    if(!ds.length) return {code:'none',label:r.type==='Платная'?'Без наряда · платная заявка':'Наряд не оформлен',count:0};
    const pending=ds.filter(d=>d.stage!=='closed');
    if(!pending.length)return {code:'closed',label:'Закрыта в СЭД',count:0};
    if(ds.length>1 && pending.length<ds.length)return {code:'mixed',label:`Не закрыты наряды: ${pending.length} из ${ds.length}`,count:pending.length};
    const stages=pending.map(d=>window.SED_v26?.orderStage?.(d)||({'draft':'Оформлен','issued':'Выдан','inwork':'В работе','completed':'Ожидает закрытия'}[d.stage]||'В работе'));
    if(stages.includes('Ожидает проверки'))return {code:'review',label:'Ожидает проверки',count:pending.length};
    if(stages.includes('Ожидает документов'))return {code:'review',label:'Ожидает документов',count:pending.length};
    if(stages.includes('Готов к закрытию'))return {code:'review',label:'Готова к закрытию',count:pending.length};
    if(pending.some(d=>d.stage==='completed'))return {code:'review',label:'Ожидает закрытия',count:pending.length};
    if(pending.some(d=>d.stage==='inwork'))return {code:'active',label:'В работе в СЭД',count:pending.length};
    if(pending.some(d=>d.stage==='issued'))return {code:'active',label:'Наряд выдан',count:pending.length};
    return {code:'none',label:'Наряд оформлен',count:pending.length};
  }
  const style=document.createElement('style');
  style.textContent=`
    .v30-sed-status {font-weight:650;display:inline-block;border-radius:7px;padding:4px 8px;line-height:1.3}
    .v30-sed-closed {background:#e3f4e7;color:#21623a}
    .v30-sed-active {background:#e4f1f2;color:#20575b}
    .v30-sed-review {background:#fff1db;color:#845014}
    .v30-sed-none {background:#eef0ee;color:#485f55}
    .v30-sed-mixed {background:#fff1db;color:#845014}
    .v30-source {display:block;font-size:12px;color:#586f63;margin-top:5px;line-height:1.45}
    .v30-source strong {font-weight:600}
    .v30-status-note {font-size:13px;line-height:1.5;border-left:3px solid #9db9a8;padding:8px 12px;background:#f8fbf9;margin:10px 0 14px}
    @media print {.v30-source {font-size:10px}}
  `;
  document.head.append(style);
  function sedHTML(r){const x=internal(r);return `<span class="v30-sed-status v30-sed-${x.code}" title="Статус автоматически определяется по нарядам в СЭД">${html(x.label)}</span>`}
  function sourceHTML(r){return `<span class="v30-source">АДС на момент загрузки: <strong>${html(r.status||'Не указан')}</strong></span>`}
  const queueHeader=$('#linkedAdsRows')?.closest('table')?.querySelector('thead tr th:nth-child(3)');
  if(queueHeader)queueHeader.textContent='Вид / выполнение в СЭД';
  const queueIntro=$('#linkedAdsBox')?.querySelector('.note');
  if(queueIntro){
    const note=document.createElement('p');note.className='v30-status-note';
    note.innerHTML='<b>Важно:</b> завершение наряда фиксируется только в СЭД. Статус АДС показан справочно по последней загрузке; обратно диспетчеру ничего не отправляется.';
    queueIntro.after(note);
  }
  const adsHead=[...$('#adsRows').closest('table').querySelectorAll('thead th')].find(th=>th.textContent.trim()==='Статус выполнения');
  if(adsHead)adsHead.textContent='Выполнение в СЭД / источник АДС';
  const statusSelect=$('#status');
  if(statusSelect?.parentElement){const node=[...statusSelect.parentElement.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);if(node)node.textContent='Статус из АДС (фильтр)';}
  const adsNote=$('#ads > .note');
  if(adsNote){
    const note=document.createElement('p');note.className='v30-status-note';
    note.innerHTML='Выполнение в СЭД рассчитывается по состоянию заказ-нарядов. <b>Внешний статус АДС не изменяется</b>: он показан отдельно как справочная запись последней загрузки.';
    adsNote.after(note);
  }
  function paintAds(){
    $('#adsRows').querySelectorAll('tr').forEach(tr=>{
      const b=tr.querySelector('[data-open]');if(!b||!tr.cells[2])return;
      const r=requests().find(r=>str(r.id)===str(b.dataset.open));if(!r)return;
      tr.cells[2].innerHTML=sedHTML(r)+sourceHTML(r)+(r.localWorkflow?`<span class="v30-source">Примечание СЭД: ${html(r.localWorkflow)}</span>`:'');
    });
  }
  function paintQueue(){
    $('#linkedAdsRows')?.querySelectorAll('tr').forEach(tr=>{
      const first=tr.cells[0]?.textContent||'';
      const match=first.match(/№\s*([\w-]+)/);
      const id=match?.[1];if(!id||!tr.cells[2])return;
      const r=requests().find(r=>str(r.id)===str(id));if(!r)return;
      tr.cells[2].innerHTML=`<span class="badge ${r.type==='Аварийная'?'urgent':''}">${html(r.type)}</span><div style="margin-top:5px">${sedHTML(r)}</div>${sourceHTML(r)}`;
    });
  }
  const baseRender=render;
  render=function(...a){const result=baseRender(...a);paintAds();return result;};
  const baseDrafts=renderDrafts;
  renderDrafts=function(...a){const result=baseDrafts(...a);paintQueue();return result;};
  const queueSearch=$('#linkedAdsSearch'),queueFilter=$('#linkedAdsFilter');
  [queueSearch,queueFilter].forEach(x=>x?.addEventListener(x===queueSearch?'input':'change',()=>paintQueue()));
  // Keep CSV consistent with what staff sees, without replacing the imported dispatcher status.
  $('#exportAds').onclick=()=>{
    const selected=[...document.querySelectorAll('#adsRows [data-open]')].map(x=>requests().find(r=>str(r.id)===str(x.dataset.open))).filter(Boolean);
    const head=['Номер АДС','Адрес','Вид','Выполнение в СЭД','Статус источника АДС (при загрузке)','Наряд','Этап наряда','Исполнитель наряда','Срок наряда','Исполнитель АДС','Контрольная дата СЭД'];
    const rows=[head];
    for(const r of selected){
      const linked=orders(r.id),sed=internal(r).label;
      if(!linked.length){rows.push([r.id,r.address,r.type,sed,r.status,'','Не оформлен','','',r.executor,r.due]);continue;}
      for(const d of linked){let f={};try{f=JSON.parse(d.payload||'{}').fields||{}}catch{}
        rows.push([r.id,r.address,r.type,sed,r.status,d.number,window.SED_v26?.orderStage?.(d)||d.stage,f.employee||'',f.due||'',r.executor,r.due]);}
    }
    const cell=v=>{let s=str(v);if(/^\s*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
    const textData='\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob([textData],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='SED-ZHIS-TO-ADS-v30-statuses.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  // Standalone work orders: choosing or typing an address also sets a safe house-accounting
  // reference. Unknown manual addresses must remain editable, not be overwritten by a demo house.
  const earlierBuild=buildFields;
  buildFields=function(t,payload={}){
    const result=earlierBuild(t,payload);
    if(t.id!=='order')return result;
    const address=$('#docFields [data-field="address"]'),house=$('#orderHouse');
    if(address && house && !address.dataset.v30HouseSync){
      address.dataset.v30HouseSync='yes';
      address.addEventListener('input',()=>{
        if($('#docRequest').value) return;
        const v=str(address.value).trim().toLocaleLowerCase('ru');
        const known=(DEMO.houseCatalog||[]).find(h=>v===str(h.address).trim().toLocaleLowerCase('ru') || v.startsWith(str(h.address).trim().toLocaleLowerCase('ru')+','));
        house.value=known?.id || '__unknown';
      });
    }
    if(!$('#docRequest').value && address?.value.trim() && house && !house.value){
      address.dispatchEvent(new Event('input',{bubbles:true}));
    }
    return result;
  };
  const editorHint=$('#v27EditorHint');
  if(editorHint)editorHint.textContent='По заявке АДС сведения подставляются автоматически. Без АДС выберите адрес и исполнителя из списка либо введите вручную. Для нового адреса дом учёта материалов отмечается «уточнить».';
  render();renderDrafts();
  window.SED_v30={internal,orders};
})();

