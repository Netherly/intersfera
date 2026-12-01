
// v24: Edit ADS classification inline in the Kind column. Orders, acts and paid cases remain linked.
// Local demonstration only: no dispatch system writeback, no automatic billing, no warehouse movements.
(function(){
  'use strict';
  const typeNames=['Аварийная','Текущая','Платная'];
  const safe=s=>esc(String(s??''));
  const now=()=>new Date().toISOString();
  const findAds=id=>DEMO.requests.find(r=>String(r.id)===String(id));
  const findPaid=id=>(DEMO.paidRequests||[]).find(p=>String(p.adsRequestId||'')===String(id));
  const linkedDocs=id=>DEMO.documents.filter(d=>{
    if(String(d.request_id||'')===String(id))return true;
    const parent=DEMO.documents.find(x=>String(x.id)===String(d.order_id||''));
    return parent&&String(parent.request_id||'')===String(id);
  });
  const houseOf=r=>DEMO.houseCatalog.find(h=>String(r.address||'').startsWith(h.address))||null;
  const flatOf=r=>String(r.address||'').match(/(?:кв\.?|квартира)\s*([\dА-Яа-я-]+)/i)?.[1]||'';
  const tab=name=>document.querySelector('nav [data-tab="'+name+'"]')?.click();
  const getType=id=>findAds(id)?.type||'';
  const paidStatus=r=>r?.adsArchived?'Переведена в текущую/аварийную':r?.agreed?'Стоимость согласована':'Расчёт не согласован';
  // The existing paid workbook accepts separately initiated demonstration examples.
  // A reclassified ADS request must not be silently treated as a paid contract.
  function ensurePaidDraft(r){
    paidInit();
    let p=findPaid(r.id);
    if(p){
      if(p.adsArchived)p.adsArchived=false;
      p.adsAddress=r.address; p.adsDescription=r.description;
      p.history??=[];
      p.history.push({at:now(),event:'Вид заявки АДС №'+r.id+' изменён на «Платная». Подтверждение платности и цены требуется отдельно.'});
      return p;
    }
    const n=DEMO.nextPaid++;
    const house=houseOf(r);
    p={id:n,number:'ПЛ-ДЕМО-'+String(n).padStart(4,'0'),adsRequestId:String(r.id),
      adsAddress:r.address,adsDescription:r.description,adsArchived:false,
      houseId:house?.id||'', address:r.address,flat:flatOf(r),client:'',phone:'',
      employee:r.executor||'',note:'Основание: АДС №'+r.id+'\n'+String(r.description||''),
      materials:0,source:'Материалы УК — отдельный расчёт',consent:'',boundary:false,
      agreed:null,lines:[],payments:[],history:[{at:now(),event:'Создан проект по заявке АДС №'+r.id+'. Оплата не согласована.'}]};
    // If a work order was created for the ADS request earlier, reuse it. Never duplicate issued orders.
    const associated=DEMO.documents.find(d=>d.type==='order'&&String(d.request_id||'')===String(r.id));
    if(associated){p.orderId=associated.id;p.existingOrderAtConversion=true;associated.paidRequestId=p.id;}
    DEMO.paidRequests.push(p);
    return p;
  }
  function guardChange(r,newType){
    const p=findPaid(r.id);
    if(r.type==='Платная'&&newType!=='Платная'&&p&&!p.adsArchived){
      const related=DEMO.documents.some(d=>Number(d.id)===Number(p.actId)||(!p.existingOrderAtConversion&&Number(d.id)===Number(p.orderId)));
      if(p.agreed||(p.payments||[]).length||related){
        throw Error('Нельзя просто снять платность: уже согласована стоимость, внесена оплата или оформлен связанный наряд. Потребуется отдельная отмена с сохранением финансовой истории.');
      }
    }
  }
  const mayClassify=()=>['hristenko','engineer','director'].includes(demoRole);
  function changeType(id,newType,reason){
    const r=findAds(id);if(!r)throw Error('Заявка АДС не найдена');
    if(!mayClassify())throw Error('Изменить вид заявки может только уполномоченная должность');
    if(!typeNames.includes(newType))throw Error('Выберите вид заявки');
    if(r.type===newType)throw Error('Выберите другой вид заявки');
    reason=String(reason||'').trim();if(reason.length<5)throw Error('Укажите причину изменения (не менее 5 символов)');
    guardChange(r,newType);
    const prev=r.type,at=now();
    if(!r.adsOriginalType)r.adsOriginalType=prev;
    r.type=newType;r.classifiedAt=at;r.classifiedReason=reason;
    (DEMO.history[r.id]??=[]).unshift({at,kind:'classification_change',detail:JSON.stringify({from:prev,to:newType,reason,actor:staffIdentity(demoRole),role:demoRole,origin:'СЭД (локальная демонстрация)'})});
    if(newType==='Платная')ensurePaidDraft(r);
    if(prev==='Платная'&&newType!=='Платная'){
      const p=findPaid(r.id);
      if(p){p.adsArchived=true;p.history??=[];p.history.push({at,event:'Вид АДС изменён: '+prev+' → '+newType+'. '+reason});}
    }
    persistDemo();
    // Refresh copies and all linked views. No document stage, stock movement or ADS execution status is changed.
    refresh();renderDrafts();renderPaid();
    window.renderDirectorPult?.();window.renderEngineerPult?.();
    return r;
  }
  function openTypeDialog(id,preferredType=''){
    const r=findAds(id);if(!r)return toast('Заявка АДС не найдена');
    if(!mayClassify())return toast('Недостаточно полномочий для изменения вида заявки');
    $('#adsTypeRequest').textContent='№ '+r.id+' · '+r.address;
    $('#adsTypeCurrent').textContent='Сейчас: '+r.type+' · Статус выполнения в АДС: '+r.status;
    $('#adsTypeValue').value=typeNames.includes(preferredType)?preferredType:r.type;
    $('#adsTypeSelector').classList.toggle('hidden',Boolean(preferredType));
    $('#adsTypeChoice').classList.toggle('hidden',!preferredType);
    $('#adsTypeChoice').textContent=preferredType?'Новый вид: '+preferredType:'';
    $('#adsTypeError').textContent='';
    $('#adsTypeReason').value='';
    $('#adsTypeTip').textContent=r.type==='Аварийная'?'Изменение вида аварийной заявки не закрывает её и не снимает обязанности устранить аварию.':'Изменяется только вид работ; статус выполнения в АДС не изменяется.';
    $('#adsTypeDialog').dataset.adsId=String(id);
    $('#adsTypeDialog').showModal();
  }
  const dialog=document.createElement('dialog');dialog.id='adsTypeDialog';dialog.style.maxWidth='710px';
  dialog.innerHTML=`<div class="row"><h2>Изменить вид заявки АДС</h2><button id="adsTypeClose" type="button">Закрыть</button></div>
    <p id="adsTypeRequest" style="font-weight:600"></p><p class="note" id="adsTypeCurrent"></p>
    <div class="filters" id="adsTypeSelector"><label>Новый вид заявки<select id="adsTypeValue">${typeNames.map(t=>`<option>${t}</option>`).join('')}</select></label></div>
    <p id="adsTypeChoice" style="font-weight:650"></p>
    <label>Причина изменения (обязательно)<textarea id="adsTypeReason" rows="3" maxlength="1500" placeholder="Например: аварийная ситуация устранена, дальнейшие работы выполняются в плановом порядке"></textarea></label>
    <p class="error" id="adsTypeError" role="alert" aria-live="polite"></p>
    <p class="note" id="adsTypeTip"></p>
    <p class="note">Вид заявки и ход выполнения — разные поля. Перевод в платную создаёт только проект расчёта, без согласования стоимости и без начисления платежа. Уже оформленные документы не удаляются.</p>
    <div class="filters"><button class="primary" id="adsTypeCommit">Сохранить изменение</button><button id="adsTypeCancel">Отмена</button></div>`;
  document.body.appendChild(dialog);
  $('#adsTypeClose').onclick=$('#adsTypeCancel').onclick=()=>dialog.close();
  $('#adsTypeCommit').onclick=()=>{
    try{const r=changeType(dialog.dataset.adsId,$('#adsTypeValue').value,$('#adsTypeReason').value);dialog.close();toast('АДС № '+r.id+': вид изменён на «'+r.type+'». Обновлены связанные разделы.');}
    catch(e){$('#adsTypeError').textContent=e.message;}
  };
  // ADS: all tickets, classification filter, and direct entrypoints to the linked workspaces.
  const ads=$('#ads');
  ads.querySelector('h2').textContent='Все заявки АДС';
  ads.querySelector('h2').insertAdjacentHTML('afterend','<p class="note">Вид работ меняется прямо в столбце «Вид». Выберите значение, укажите причину и подтвердите — связанные разделы обновятся. Статус выполнения при этом не изменяется.</p>');
  const statusSelect=$('#status');statusSelect.previousElementSibling;statusSelect.parentElement.firstChild.textContent='Статус выполнения';
  statusSelect.value='all';
  const typeLabel=document.createElement('label');typeLabel.textContent='Вид заявки';
  typeLabel.innerHTML='Вид заявки<select id="adsKind"><option value="">Все виды</option>'+typeNames.map(t=>`<option value="${t}">${t}</option>`).join('')+'</select>';
  $('#focus').closest('label').after(typeLabel);
  $('#adsKind').onchange=()=>render();
  const adsHead=$('#adsRows').closest('table').querySelector('thead tr');
  adsHead.querySelector('th:nth-child(3)').textContent='Статус выполнения';
  adsHead.insertBefore(Object.assign(document.createElement('th'),{textContent:'Вид'}),adsHead.children[3]);
  adsHead.insertBefore(Object.assign(document.createElement('th'),{textContent:'Связанные разделы'}),adsHead.lastElementChild);
  const baseRender=render;
  render=function(){
    baseRender();
    const k=$('#adsKind').value;
    if(k)visible=visible.filter(x=>x.type===k);
    const shown=new Set(visible.map(x=>String(x.id)));
    $('#adsRows').querySelectorAll('tr').forEach(row=>{
      const b=row.querySelector('[data-open]');
      if(!b){const td=row.querySelector('td');if(td?.colSpan===7)td.colSpan=9;return;}
      if(!shown.has(b.dataset.open)){row.remove();return;}
      const r=findAds(b.dataset.open),ds=linkedDocs(r.id),p=findPaid(r.id);
      // Keep execution status separate from classification. The selected value is NOT saved until confirmation.
      row.cells[2].innerHTML=`<span class="badge ${r.type==='Аварийная'?'urgent':''}">${safe(r.status)}</span>`+
        (r.localWorkflow?`<br><span class="note">СЭД: ${safe(r.localWorkflow)}</span>`:'');
      const kind=document.createElement('td');kind.className='ads-kind-cell';
      kind.innerHTML=`<select class="ads-inline-kind" data-ads-kind="${safe(r.id)}" aria-label="Изменить вид заявки АДС № ${safe(r.id)}" ${mayClassify()?'':'disabled title="Нет права изменить вид заявки"'}>`+
        typeNames.map(t=>`<option value="${t}" ${t===r.type?'selected':''}>${t}</option>`).join('')+
        `</select><span class="ads-kind-print">${safe(r.type)}</span>`;
      row.insertBefore(kind,row.cells[3]);
      const c=document.createElement('td');
      c.innerHTML=`<span class="note">${ds.length?'Документов: '+ds.length:'Наряд не оформлен'}</span>`+
        (r.type==='Платная'?`<br><span class="badge">${p?paidStatus(p):'Проект платной заявки не создан'}</span>`:'')+
        `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px"><button data-ads-doc="${safe(r.id)}">Наряды</button>`+
        (r.type==='Платная'?`<button data-ads-paid="${safe(r.id)}">Платная</button>`:'')+'</div>';
      row.insertBefore(c,row.lastElementChild);
    });
    $('#adsCount').textContent='Показано: '+visible.length+' из '+S.requests.length+' заявок (включая завершённые при выборе «Все статусы»).';
  };
  $('#adsRows').addEventListener('change',e=>{
    const input=e.target.closest('[data-ads-kind]');if(!input)return;
    const id=input.dataset.adsKind,r=findAds(id),preferred=input.value;
    // Undo the unconfirmed visual selection; only an approved change updates the row.
    input.value=r?.type||'';
    if(r&&preferred!==r.type)openTypeDialog(id,preferred);
  });
  $('#adsRows').addEventListener('click',e=>{
    const b=e.target.closest('[data-ads-paid],[data-ads-doc]');if(!b)return;
    e.preventDefault();e.stopPropagation();
    if(b.dataset.adsPaid)gotoPaid(b.dataset.adsPaid);
    if(b.dataset.adsDoc)gotoDocuments(b.dataset.adsDoc);
  },true);
  $('#demoRole').addEventListener('change',()=>render());
  $('#exportAds').onclick=()=>{
    const rows=[['Номер АДС','Адрес','Вид','Статус выполнения','Исполнитель','Следующее действие','Контрольная дата','Ответственный'],
      ...visible.map(r=>[r.id,r.address,r.type,r.status,r.executor,r.action,r.due,r.responsible])];
    const cell=v=>{let str=String(v??'');if(/^[=+@\-]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"'};
    const data='\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
    const uri=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
    a.href=uri;a.download='SED-ZHIS-TO-ADS-v24.csv';a.click();setTimeout(()=>URL.revokeObjectURL(uri),1000);
  };
  // Detailed ADS dialog: an explicit classification action, no editing original dispatcher fields.
  const bar=document.createElement('div');bar.className='filters';
  bar.innerHTML='<button id="adsDocumentsFromCard">Связанные наряды и акты</button><button id="adsPaidFromCard">Платная заявка</button>';
  $('#detail').after(bar);
  $('#adsDocumentsFromCard').onclick=()=>{const id=currentId;$('#requestDialog').close();gotoDocuments(id)};
  $('#adsPaidFromCard').onclick=()=>{const id=currentId;$('#requestDialog').close();gotoPaid(id)};
  const detailOld=$('#adsRows').onclick;
  $('#adsRows').onclick=async e=>{
    await detailOld(e);
    if($('#requestDialog').open){
      const r=findAds(currentId);
      $('#adsPaidFromCard').disabled=r?.type!=='Платная';
      $('#history').querySelectorAll('summary').forEach(x=>{
        if(x.textContent.includes('Изменение из АДС')&&x.parentNode.querySelector('pre')?.textContent.includes('"from"'))x.textContent=x.textContent.replace('Изменение из АДС','Изменение вида заявки');
      });
    }
  };
  function gotoDocuments(id){
    tab('documents');$('#documentSearch').value=String(id);$('#documentHouse').value='';$('#documentStatus').value='';renderDrafts();
    $('#linkedAdsSearch').value=String(id);renderAdsDocQueue();
  }
  function gotoPaid(id){
    const r=findAds(id);
    if(!r||r.type!=='Платная')return toast('Сначала измените вид заявки на «Платная» в АДС');
    const p=findPaid(id);if(!p||p.adsArchived)return toast('Нет активного проекта платной заявки');
    tab('paid');renderPaid();openPaid(p.id);
  }
  // Paid list presents ADS provenance; archived drafts are kept in data for audit, but not shown as active.
  const paidBase=renderPaid;
  renderPaid=function(){
    const listBackup=DEMO.paidRequests;
    try{DEMO.paidRequests=listBackup.filter(p=>!p.adsArchived);paidBase();}
    finally{DEMO.paidRequests=listBackup;}
    $('#paidRows').querySelectorAll('tr').forEach(tr=>{
      const b=tr.querySelector('[data-paid-open]');if(!b)return;
      const p=DEMO.paidRequests.find(x=>x.id===Number(b.dataset.paidOpen));
      if(p?.adsArchived){tr.remove();return;}
      if(p?.adsRequestId){tr.cells[0].insertAdjacentHTML('beforeend',`<br><span class="badge">АДС № ${safe(p.adsRequestId)} · ${safe(getType(p.adsRequestId))}</span>`);}
    });
    const count=$('#paidRows').querySelectorAll('[data-paid-open]').length;
    const p=$('#paidRows').closest('.scroll').nextElementSibling;
    $('#paidAdSNote').textContent='Для звонка или личного обращения нажмите «Новая платная заявка». Для зарегистрированного обращения — «По заявке АДС». Активных карточек в списке: '+count+'. Стоимость, согласие собственника и оплата подтверждаются отдельно.';
  };
  document.querySelector('nav [data-tab="paid"]').addEventListener('click',()=>renderPaid());
  $('#paidSearch').oninput=renderPaid;$('#paidFilter').onchange=renderPaid;
  const note=document.createElement('p');note.id='paidAdSNote';note.className='note';
  $('#paidMetrics').before(note);
  // An ADS-linked paid draft cannot be silently assigned to a different building;
  // selecting the correct house and flat is required before saving any calculation.
  const originalOpenPaid=openPaid;
  openPaid=function(id){
    originalOpenPaid(id);
    const r=paidEditing;
    $('#paidAdsProvenance').innerHTML=r?.adsRequestId
      ?`<b>Источник: АДС № ${safe(r.adsRequestId)}</b> · ${safe(r.adsAddress)}<br>${safe(r.adsDescription)}<br><span class="note">Вид заявки меняется только в АДС. Ни платность, ни стоимость не считаются согласованными автоматически.</span>`
      :'<span class="note">Ранее созданная самостоятельная демонстрационная платная заявка, без привязки к АДС.</span>';
    if(r?.adsRequestId&&!r.houseId){
      const opt=document.createElement('option');opt.value='';opt.textContent='— Выберите дом по адресу из АДС —';$('#pHouse').prepend(opt);$('#pHouse').value='';
    }
  };
  const provenance=document.createElement('p');provenance.id='paidAdsProvenance';provenance.className='note';
  $('#paidTitle').parentElement.after(provenance);
  const originalPaidDraw=paidDraw;
  paidDraw=function(){originalPaidDraw();if(paidEditing?.adsRequestId&&!paidEditing.agreed)$('#pAct').disabled=true;};
  const originalActClick=$('#pAct').onclick;
  $('#pAct').onclick=(...args)=>{if(paidEditing?.adsRequestId&&!paidEditing.agreed)return toast('Сначала согласуйте стоимость платных работ и зафиксируйте основание согласования.');return originalActClick(...args);};
  const originalPaidSave=paidSave;
  paidSave=function(agree=false){
    const r=paidEditing;
    if(r?.adsRequestId){
      const x=findAds(r.adsRequestId);
      if(!x||x.type!=='Платная')throw Error('Эта заявка больше не классифицирована как платная в АДС');
      if(!DEMO.houseCatalog.some(h=>h.id===$('#pHouse').value))throw Error('Укажите дом по адресу из АДС');
      if(!$('#pFlat').value.trim())throw Error('Укажите квартиру по данным обращения');
    }
    return originalPaidSave(agree);
  };
  // Linked paid order must reference the original ADS record as well.
  $('#pOrder').addEventListener('click',()=>{
    const id=paidEditing?.adsRequestId,paidId=paidEditing?.id;
    if(!id)return;
    // The original async creation handler runs first; reconcile when completed without creating duplicates.
    setTimeout(()=>{
      const p=DEMO.paidRequests.find(x=>x.id===paidId);
      const o=p?.orderId&&DEMO.documents.find(d=>d.id===p.orderId&&d.type==='order');
      if(o&&o.request_id!==String(id)){
        o.request_id=String(id);
        (DEMO.history[id]??=[]).unshift({at:now(),kind:'document_draft',detail:JSON.stringify({number:o.number,type:'order',state:'linked-to-ads'})});
        persistDemo();loadDocuments();
      }
    },80);
  });
  // Route the paid [+] action through ADS so new cases are not duplicated.
  const chooseDlg=document.createElement('dialog');chooseDlg.id='paidAdsChooseDialog';
  chooseDlg.innerHTML='<div class="row"><h2>Платная заявка из АДС</h2><button id="paidAdsChooseClose">Закрыть</button></div><p class="note">Выберите ранее зарегистрированную заявку АДС. Если она пока аварийная или текущая, измените её вид в АДС с указанием причины.</p><label>Заявка АДС<select id="paidAdsChoose"></select></label><div class="filters"><button class="primary" id="paidAdsChooseGo">Перейти к заявке</button></div>';
  document.body.append(chooseDlg);
  $('#paidAdsChooseClose').onclick=()=>chooseDlg.close();
  $('#paidNew').textContent='+ По заявке АДС';
  $('#paidNew').onclick=()=>{
    $('#paidAdsChoose').innerHTML=DEMO.requests.map(r=>`<option value="${safe(r.id)}">№ ${safe(r.id)} · ${safe(r.type)} · ${safe(r.address)}</option>`).join('');
    chooseDlg.showModal();
  };
  $('#paidAdsChooseGo').onclick=()=>{
    const r=findAds($('#paidAdsChoose').value);chooseDlg.close();
    if(r?.type==='Платная')gotoPaid(r.id);
    else{tab('ads');$('#q').value=String(r?.id||'');$('#status').value='all';$('#adsKind').value='';render();if(r){const inline=$('#adsRows [data-ads-kind="'+CSS.escape(String(r.id))+'"]');inline?.focus();inline?.scrollIntoView({block:'center',behavior:'smooth'});toast('Выберите нужный вариант непосредственно в столбце «Вид» заявки АДС.');}}
  };
  // The documents workspace is also a queue of all ADS requests awaiting work-order treatment.
  const box=document.createElement('details');box.id='linkedAdsBox';box.open=true;
  box.style.margin='16px 0';
  box.innerHTML=`<summary style="cursor:pointer;font-weight:700">Заявки АДС и связанные наряды / акты</summary>
  <p class="note">Это общие заявки АДС, а не второй независимый журнал. Изменение вида в АДС сразу отображается здесь. Кнопка «Открыть наряд» открывает существующий наряд (при наличии нескольких — предлагает выбрать) либо открывает форму его оформления. До сохранения новый наряд не создаётся. Выдача заказ-наряда остаётся за уполномоченным делопроизводителем; система сама не выдаёт наряд.</p>
  <div class="filters"><label>Поиск в АДС<input type="search" id="linkedAdsSearch" placeholder="№ АДС или адрес"></label>
  <label>Вид<select id="linkedAdsFilter"><option value="">Все виды</option>${typeNames.map(t=>`<option>${t}</option>`).join('')}</select></label></div>
  <div class="scroll" style="max-height:390px"><table><thead><tr><th>АДС</th><th>Адрес / описание</th><th>Вид / выполнение</th><th>Наряды / акты</th><th>Действия</th></tr></thead><tbody id="linkedAdsRows"></tbody></table></div>`;
  $('#documentViews').before(box);
  function renderAdsDocQueue(){
    const q=$('#linkedAdsSearch').value.toLowerCase(),kind=$('#linkedAdsFilter').value;
    const rows=DEMO.requests.filter(r=>(!kind||r.type===kind)&&(!q||[r.id,r.address,r.description].join(' ').toLowerCase().includes(q)));
    $('#linkedAdsRows').innerHTML=rows.map(r=>{
      const ds=linkedDocs(r.id),orders=ds.filter(d=>d.type==='order'),p=findPaid(r.id);
      const state=orders.length?orders.map(d=>safe(d.number)+' · '+safe(ORDER_STATES[d.stage]||'Проект')).join('<br>'):'Ожидает оформления наряда';
      return `<tr><td><b>№ ${safe(r.id)}</b></td><td>${safe(r.address)}<br><span class="note">${safe(r.description)}</span></td><td><span class="badge ${r.type==='Аварийная'?'urgent':''}">${safe(r.type)}</span><br>${safe(r.status)}</td>
      <td>${state}<br><span class="note">Актов: ${ds.filter(d=>d.type!=='order').length}</span></td>
      <td><button data-linked-open="${safe(r.id)}">АДС</button> ${orders.length?`<button class="primary" data-linked-doc="${safe(r.id)}" title="Открыть существующую карточку наряда">Открыть наряд</button>`:r.type==='Платная'?`<button data-linked-paid="${safe(r.id)}">${p?'Платная заявка':'Расчёт'}</button>`:`<button class="primary" data-linked-create="${safe(r.id)}" title="Открыть форму нового наряда. Документ создаётся только после сохранения">Открыть наряд</button>`}</td></tr>`;
    }).join('')||'<tr><td colspan="5">Заявки не найдены</td></tr>';
  }
  $('#linkedAdsSearch').oninput=renderAdsDocQueue;
  $('#linkedAdsFilter').onchange=renderAdsDocQueue;
  // A single ADS request may legitimately have several work orders. Do not silently pick one.
  const orderChooser=document.createElement('dialog');orderChooser.id='adsOrderChooser';
  orderChooser.innerHTML='<div class="row"><h2>Наряды по заявке АДС</h2><button type="button" id="adsOrderChooserClose">Закрыть</button></div><p class="note" id="adsOrderChooserIntro"></p><div id="adsOrderChooserItems"></div>';
  document.body.append(orderChooser);
  $('#adsOrderChooserClose').onclick=()=>orderChooser.close();
  $('#adsOrderChooserItems').onclick=e=>{const button=e.target.closest('[data-choice-order]');if(!button)return;orderChooser.close();showOrderCard(Number(button.dataset.choiceOrder));};
  $('#linkedAdsRows').onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.dataset.linkedPaid)gotoPaid(btn.dataset.linkedPaid);
    else if(btn.dataset.linkedDoc){
      const id=btn.dataset.linkedDoc;
      const orders=linkedDocs(id).filter(d=>d.type==='order');
      if(!orders.length){toast('Для этой заявки АДС наряд ещё не оформлен.');return;}
      if(orders.length===1){showOrderCard(orders[0].id);return;}
      $('#adsOrderChooserIntro').textContent='Заявка АДС № '+id+' · связанных нарядов: '+orders.length+'. Выберите нужный наряд.';
      $('#adsOrderChooserItems').innerHTML=orders.map(d=>`<div class="row" style="border-bottom:1px solid #dce5df;padding:12px 0;gap:14px"><div><b>${safe(d.number)}</b><br><span class="note">${safe(ORDER_STATES[d.stage]||'Оформляется')}</span></div><button type="button" class="primary" data-choice-order="${Number(d.id)}">Открыть</button></div>`).join('');
      orderChooser.showModal();
    }
    else if(btn.dataset.linkedOpen){tab('ads');$('#q').value=btn.dataset.linkedOpen;$('#status').value='all';$('#adsKind').value='';render();$('#adsRows [data-open="'+CSS.escape(btn.dataset.linkedOpen)+'"]')?.click();}
    else if(btn.dataset.linkedCreate){
      const id=btn.dataset.linkedCreate;
      if(linkedDocs(id).some(d=>d.type==='order'))return toast('Для этой АДС уже есть наряд. Откройте существующий документ.');
      if(demoRole!=='hristenko'&&!hasPermission(DEMO,demoRole,'orders.issue'))return toast('Проект и выдачу наряда оформляет делопроизводитель службы эксплуатации или уполномоченный заместитель');
      $('#documentType').value='order';$('#createDocument').click();$('#docRequest').value=String(id);$('#docRequest').dispatchEvent(new Event('change',{bubbles:true}));
      const house=houseOf(findAds(id));if(house)$('#orderHouse').value=house.id;
      toast('Открыта форма оформления наряда по АДС № '+id+'. Наряд появится в реестре только после сохранения.');
    }
  };
  const renderDraftsBefore=renderDrafts;
  renderDrafts=function(){
    renderDraftsBefore();renderAdsDocQueue();
    // Any existing order/act always reads the CURRENT ADS type, not its obsolete historical label.
    $('#draftList').querySelectorAll('tr').forEach(row=>{
      const first=row.querySelector('[data-order-card],[data-edit]');if(!first)return;
      const id=Number(first.dataset.orderCard||first.dataset.edit);
      const d=DEMO.documents.find(x=>x.id===id);if(!d)return;
      const parent=DEMO.documents.find(x=>String(x.id)===String(d.order_id||''));
      const adsId=String(d.request_id||parent?.request_id||'');
      const r=findAds(adsId);if(!r)return;
      row.cells[2]?.insertAdjacentHTML('beforeend',`<br><span class="badge ${r.type==='Аварийная'?'urgent':''}">АДС № ${safe(adsId)} · ${safe(r.type)}</span>`);
    });
  };
  // Keep the ADS table visible after a new version opens; update the linked queue.
  render();renderDrafts();renderPaid();tab('ads');
  window.SED_ADS_v24={changeType,findAds,findPaid,linkedDocs};
})();

