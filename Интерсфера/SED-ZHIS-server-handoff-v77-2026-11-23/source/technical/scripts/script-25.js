
// --- v46: simplified warehouse intake, issue, and return ---
document.title='СЭД ЖИС ТО · v59';
(function(){
 const byId=id=>document.getElementById(id);
 const dialog=byId('movementDialog'),orderSelect=byId('moveOrder'),materialSelect=byId('moveMaterial'),
  employee=byId('moveEmployee'),employeeHolder=byId('moveHolderEmployee'),holderLabel=byId('moveHolderLabel');
 const quantity=byId('moveQty'),stockMessage=byId('moveAvailability'),error=byId('moveError');
 const showError=message=>{error.textContent=message||'';error.classList.toggle('hidden',!message);if(message)error.scrollIntoView({block:'nearest'});};
 const mode=()=>byId('moveType').value;
 const currentOrder=()=>DEMO.documents.find(d=>d.type==='order'&&String(d.id)===orderSelect.value);
 const orderEmployee=order=>{try{return String(JSON.parse(order.payload).fields.employee||'').trim()}catch{return ''}};
 const moveBalance=()=>warehouseBalance(DEMO);
 const stockMaterial=id=>DEMO.stock.find(x=>String(x.id)===String(id));
 const returnableHolders=()=>moveBalance().holders.map(h=>({...h,reserved:reportReservations(DEMO,String(h.order),h.material,h.employee),available:Math.max(0,h.held-reportReservations(DEMO,String(h.order),h.material,h.employee))})).filter(h=>h.available>0.0000001);
 function refreshMaterialChoices(){
  const order=currentOrder(),m=mode(),balances=moveBalance();
  stockMessage.textContent='';employee.value=order?orderEmployee(order):'';
  holderLabel.classList.add('hidden');employeeHolder.innerHTML='';
  if(!order){materialSelect.innerHTML='<option value="">Сначала выберите наряд</option>';return}
  if(m==='return'){
   const holders=returnableHolders().filter(h=>String(h.order)===String(order.id))
     .sort((a,b)=>String(stockMaterial(a.material)?.name||'').localeCompare(String(stockMaterial(b.material)?.name||''),'ru'));
   const materials=[...new Set(holders.map(h=>String(h.material)))];
   materialSelect.innerHTML='<option value="">Выберите возвращаемый материал</option>'+materials.map(id=>{
    const item=stockMaterial(id);return `<option value="${esc(id)}">${esc(item?.name||id)} · ${esc(item?.unit||'')}</option>`
   }).join('');
   if(!materials.length)stockMessage.textContent='По этому наряду нет свободных материалов для возврата: остатки уже учтены в отчётах на проверке либо отсутствуют на руках.';
  }else{
   const items=balances.materials.filter(x=>x.warehouse>0.0000001).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
   materialSelect.innerHTML='<option value="">Выберите материал</option>'+items.map(x=>`<option value="${esc(x.id)}">${esc(x.name)} · ${num(x.warehouse)} ${esc(x.unit)} на складе</option>`).join('');
   if(!items.length)stockMessage.textContent='На складе нет материалов для выдачи. Сначала оформите приход.';
  }
 }
 function refreshAvailability(){
  const m=mode(),order=currentOrder(),material=materialSelect.value,mat=stockMaterial(material);
  if(!order||!material||!mat){if(order&&m==='return'&&!material){const any=moveBalance().holders.some(h=>String(h.order)===String(order.id)&&h.held>0);stockMessage.textContent=any?'Выберите материал, который возвращает исполнитель.':'По этому наряду нет материалов на руках.'}return}
  if(m==='return'){
   const holders=returnableHolders().filter(h=>String(h.order)===String(order.id)&&String(h.material)===material);
   const previous=employeeHolder.value;
   holderLabel.classList.toggle('hidden',holders.length<=1);
   employeeHolder.innerHTML=holders.map(h=>`<option value="${esc(h.employee)}">${esc(h.employee)} · свободно ${num(h.available)} ${esc(mat.unit)}</option>`).join('');
   employeeHolder.value=holders.some(h=>h.employee===previous)?previous:(holders[0]?.employee||'');
   employee.value=employeeHolder.value;
   const holder=holders.find(h=>h.employee===employee.value);
   stockMessage.textContent=holder?'Можно принять: '+num(holder.available)+' '+mat.unit+' от '+holder.employee+(holder.reserved>0?' (ещё '+num(holder.reserved)+' '+mat.unit+' уже в отчёте на проверке).':'.'):'Материал не числится свободным у выбранного исполнителя.';
  }else{
   employee.value=orderEmployee(order);
   const bal=moveBalance().materials.find(x=>String(x.id)===material);
   stockMessage.textContent='На складе доступно '+num(bal?.warehouse||0)+' '+mat.unit+'. Выдача увеличивает количество у исполнителя и не считается расходом. Проверьте, не выдавали ли этот материал ранее.';
  }
 }
 function refreshOrders(){
  const m=mode(),orders=DEMO.documents.filter(d=>d.type==='order'&&(
   m==='return' ? d.stage!=='draft'&&d.stage!=='closed' : ['issued','inwork'].includes(d.stage)
  ));
  const valid=m==='return'?orders.filter(d=>moveBalance().holders.some(h=>String(h.order)===String(d.id)&&h.held>0.0000001)):orders;
  orderSelect.innerHTML='<option value="">Выберите наряд</option>'+valid.map(d=>{
   let addr='';try{addr=JSON.parse(d.payload).fields.address||''}catch{}
   return `<option value="${d.id}">${esc(d.number)} · ${esc(addr)}</option>`
  }).join('');
  refreshMaterialChoices();
  if(!valid.length)stockMessage.textContent=m==='return'?'Нет свободных остатков к возврату: возможно, они уже включены в отчёт на проверке.':'Нет выданных нарядов для оформления выдачи. Сначала выдайте заказ-наряд.';
 }
 function redraw(){
  const m=mode();
  byId('moveTitle').textContent=m==='return'?'Возврат материала на склад':'Выдача материала исполнителю';
  byId('moveHelp').textContent=m==='return'?'Выберите наряд и материал, фактически возвращённый сотрудником.':'Выберите выданный наряд и материал. Получатель подставится из наряда автоматически.';
  byId('saveMovement').textContent=m==='return'?'Подтвердить возврат':'Подтвердить выдачу';
  quantity.value='';byId('moveBasis').value='';byId('moveDate').value=v42Today();
  showError('');refreshOrders();
 }
 byId('newMovement').onclick=()=>{byId('moveType').value='issue';redraw();dialog.showModal();};
 // The top-level warehouse action selector sets moveType after opening dialog.
 byId('moveType').onchange=redraw;
 orderSelect.onchange=()=>{quantity.value='';showError('');refreshMaterialChoices()};
 materialSelect.onchange=()=>{quantity.value='';showError('');refreshAvailability()};
 employeeHolder.onchange=()=>{employee.value=employeeHolder.value;quantity.value='';refreshAvailability()};
 byId('moveCancel').onclick=()=>dialog.close();
 const oldWholeUnits=v42WholeUnits;
 v42WholeUnits=function(unit,qty){oldWholeUnits(unit,qty);if(['упак','упаковка','комплект','штука','штук','шт.'].includes(String(unit).trim().toLowerCase())&&!Number.isInteger(qty))throw Error('Для единицы «'+unit+'» количество должно быть целым числом');};
 const oldValidateMove=validateMove;
 validateMove=function(model,entry){
  const item=model.stock.find(x=>String(x.id)===String(entry.material));if(item)v42WholeUnits(item.unit,entry.qty);
  if(entry.type==='return'&&Number.isFinite(entry.qty)){
   const holder=warehouseBalance(model).holders.find(h=>h.material===entry.material&&h.employee===entry.employee&&h.order===entry.order);
   if(entry.qty>(holder?.held||0)+0.0000001)throw Error('Нельзя вернуть '+num(entry.qty)+' '+(item?.unit||'')+': у исполнителя по этому наряду всего '+num(holder?.held||0)+' '+(item?.unit||'')+'.');
  }
  return oldValidateMove(model,entry)
 };
 byId('saveMovement').onclick=async()=>{
  showError('');
  try{
   const m=mode(),order=currentOrder();
   if(!['issue','return'].includes(m))throw Error('Для этой операции используйте процесс приёма результата работ по наряду');
   if(!hasPermission(DEMO,demoRole,m==='issue'?'materials.issue':'materials.return'))throw Error('Нет полномочий на эту складскую операцию. Выберите уполномоченную роль.');
   if(!order)throw Error('Сначала выберите заказ-наряд');
   if(!materialSelect.value)throw Error('Выберите материал');
   if(m==='issue'&&!['issued','inwork'].includes(order.stage))throw Error('Выдача доступна только по выданному наряду в работе');
   if(m==='return'&&order.stage==='closed')throw Error('Закрытый наряд не позволяет проводить возврат без корректировки');
   if(m==='return')employee.value=employeeHolder.value;
   if(!employee.value.trim())throw Error('Не определён получатель материалов по наряду');
   const qty=v42Number(quantity.value,'Количество');
   const orderNumber=order.number||String(order.id);
   const basis=byId('moveBasis').value.trim()||((m==='return'?'Возврат':'Выдача')+' по наряду '+orderNumber);
   const entry={id:'move-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),type:m,material:materialSelect.value,qty,date:byId('moveDate').value,employee:employee.value.trim(),order:String(order.id),supplier:'',basis};
   const working=structuredClone(DEMO);
   validateMove(working,entry);
   entry.performedBy=staffIdentity(demoRole);
   entry.authority=auditOperation(working,'Складская операция '+m,demoRole,m==='issue'?'materials.issue':'materials.return',entry.id);
   working.movements.push(entry);
   v42SaveWorking(working);
   dialog.close();
   warehouseTab=m==='return'?'holders':'balances';
   await refresh();
   toast(m==='return'?'Возврат проведён. Остатки склада обновлены.':'Выдача проведена. Материал учтён у исполнителя.');
  }catch(e){showError(e.message||'Не удалось сохранить складскую операцию')}
 };
 // Only relevant filters appear in each stock view.
 const existingRender=renderWarehouse;
 renderWarehouse=function(){
  existingRender();
  const tab=warehouseTab;
  byId('stockStandardFilters').classList.toggle('hidden',!['balances','holders','all'].includes(tab));
  byId('stockFilter').closest('label').classList.toggle('hidden',tab!=='balances');
 };
})();
// --- end v46 ---

// --- v47: period-based accountable-person report, without adding a warehouse navigation tab ---
(()=>{
 const by=id=>document.getElementById(id);
 const round=x=>Math.round((Number(x)||0)*1000000)/1000000;
 const todayLocal=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const now=todayLocal();by('v47MolFrom').value=now.slice(0,8)+'01';by('v47MolTo').value=now;
 const delta=(balance,m)=>{const q=Number(m.qty)||0;switch(m.type){
  case 'receipt':case 'inventory_gain':balance.wh+=q;break;
   case 'reverse_receipt':balance.wh-=q;break;
   case 'reverse_issue':balance.wh+=q;balance.held-=q;break;
   case 'reverse_return':balance.wh-=q;balance.held+=q;break;
  case 'inventory_loss':balance.wh-=q;break;
  case 'issue':balance.wh-=q;balance.held+=q;break;
  case 'return':balance.wh+=q;balance.held-=q;break;
  case 'use':balance.held-=q;balance.pending+=q;break;
  case 'writeoff':balance.pending-=q;break;
 }};
 function calculate(from,to){
  if(!from||!to)throw Error('Укажите обе даты отчётного периода.');
  if(from>to)throw Error('Дата начала периода не может быть позже даты окончания.');
  const allowed=['receipt','issue','return','use','writeoff','inventory_gain','inventory_loss','reverse_receipt','reverse_issue','reverse_return'];
  const orderNames=new Map((DEMO.documents||[]).filter(x=>x.type==='order').map(x=>[String(x.id),x.number]));
  const lines=[];
  const byMaterial=new Map();
  for(const mat of DEMO.stock||[]){const item={id:mat.id,name:mat.name,article:mat.article||'',unit:mat.unit||'',initial:round(mat.qty),begin:{wh:Number(mat.qty)||0,held:0,pending:0},end:{wh:Number(mat.qty)||0,held:0,pending:0},flows:{receipt:0,issue:0,return:0,use:0,writeoff:0,inventory_gain:0,inventory_loss:0}};lines.push(item);byMaterial.set(mat.id,item)}
  const holders=new Map();
  const events=(DEMO.movements||[]).filter(m=>allowed.includes(m.type)&&byMaterial.has(m.material)&&typeof m.date==='string').slice();
  for(const m of events){const l=byMaterial.get(m.material);if(m.date<from)delta(l.begin,m);if(m.date<=to){delta(l.end,m);
    if(['issue','return','use','writeoff','reverse_issue','reverse_return'].includes(m.type)){
     const key=JSON.stringify([m.material,m.employee||'Исполнитель не указан',String(m.order||'')]);
     let h=holders.get(key);
     if(!h){h={material:m.material,employee:m.employee||'Исполнитель не указан',order:String(m.order||''),held:0,pending:0};holders.set(key,h)}
     const q=Number(m.qty)||0;
     if(m.type==='issue')h.held+=q;
      if(m.type==='reverse_issue')h.held-=q;
      if(m.type==='reverse_return')h.held+=q;
     if(m.type==='return')h.held-=q;
     if(m.type==='use'){h.held-=q;h.pending+=q}
     if(m.type==='writeoff')h.pending-=q;
    }
  }
   if(m.date>=from&&m.date<=to){const target={reverse_receipt:'receipt',reverse_issue:'issue',reverse_return:'return'}[m.type]||m.type;l.flows[target]+=(m.type.startsWith('reverse_')?-1:1)*(Number(m.qty)||0)}
  }
  const out=lines.sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(l=>({
   ...l,begin:{wh:round(l.begin.wh),held:round(l.begin.held),pending:round(l.begin.pending)},
   end:{wh:round(l.end.wh),held:round(l.end.held),pending:round(l.end.pending)},
   flows:Object.fromEntries(Object.entries(l.flows).map(([k,v])=>[k,round(v)]))
  }));
  const byHolder=[...holders.values()].filter(h=>Math.abs(h.held)>1e-7||Math.abs(h.pending)>1e-7)
   .map(h=>({...h,held:round(h.held),pending:round(h.pending),orderName:orderNames.get(h.order)||h.order||'Без наряда',mat:byMaterial.get(h.material)}))
   .sort((a,b)=>a.employee.localeCompare(b.employee,'ru')||a.mat.name.localeCompare(b.mat.name,'ru'));
  return {from,to,rows:out,holders:byHolder,eventsCount:events.filter(m=>m.date>=from&&m.date<=to).length,
   negative:out.filter(x=>x.end.wh < -1e-7||x.end.held < -1e-7||x.end.pending < -1e-7).length};
 }
 let report=null, reportSignature='';
 const dataSignature=()=>JSON.stringify({stock:(DEMO.stock||[]).map(x=>[x.id,x.qty,x.name,x.unit]),moves:(DEMO.movements||[]).map(m=>[m.id,m.material,m.type,m.qty,m.date,m.employee,m.order])});
 const nf=x=>String(round(x)).replace('.',',');
 const htmlEscape=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const cells=r=>[r.name+(r.article?' · '+r.article:''),r.unit,nf(r.begin.wh),nf(r.flows.receipt),nf(r.flows.issue),nf(r.flows.use),nf(r.flows.return),nf(r.flows.writeoff),nf(r.flows.inventory_gain)+' / '+nf(r.flows.inventory_loss),nf(r.end.wh),nf(r.end.held),nf(r.end.pending)];
 const holdersCells=h=>[h.employee,h.orderName,h.mat.name,h.mat.unit,nf(h.held),nf(h.pending)];
 const mainHeaders=['Материал','Ед.','На начало: склад','Приход (нетто)','Выдача (нетто)','Использовано','Возврат (нетто)','Списание','Инв. + / −','На конец: склад','На конец: у сотрудников','Использовано, не списано'];
 const holderHeaders=['Исполнитель','Наряд','Материал','Ед.','На руках','Использовано, не списано'];
 function render(r){by('v47MolError').textContent='';by('v47MolResult').classList.remove('hidden');by('v47MolCSV').disabled=false;by('v47MolPrint').disabled=false;
  by('v47MolSummary').textContent='Период: '+r.from+' — '+r.to+' включительно. За период зарегистрировано '+r.eventsCount+' складских движений.';
  by('v47MolCount').textContent='Позиций: '+r.rows.length+'. Материалов у исполнителей по нарядам: '+r.holders.length+'.'+(r.negative?' Внимание: обнаружены отрицательные остатки ('+r.negative+'); требуется сверка журнала.':'');
  by('v47MolRows').innerHTML=r.rows.map(x=>'<tr>'+cells(x).map(v=>'<td>'+htmlEscape(v)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="12">Позиции не найдены</td></tr>';
  by('v47MolHolders').innerHTML=r.holders.map(x=>'<tr>'+holdersCells(x).map(v=>'<td>'+htmlEscape(v)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="6">На конец периода материалы у сотрудников не числятся.</td></tr>';
 }
 function ensureCurrent(){if(!report)throw Error('Сначала сформируйте отчёт.');if(report.from!==by('v47MolFrom').value||report.to!==by('v47MolTo').value)throw Error('Даты изменены. Сформируйте отчёт заново.');return report}
 by('v47MolBuild').onclick=()=>{try{report=calculate(by('v47MolFrom').value,by('v47MolTo').value);reportSignature=dataSignature();render(report)}catch(e){report=null;by('v47MolError').textContent=e.message;by('v47MolResult').classList.add('hidden');by('v47MolCSV').disabled=true;by('v47MolPrint').disabled=true}};
 for(const id of ['v47MolFrom','v47MolTo'])by(id).addEventListener('change',()=>{report=null;by('v47MolCSV').disabled=true;by('v47MolPrint').disabled=true;by('v47MolResult').classList.add('hidden')});
 function csvCell(v){let s=String(v??'');if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
 by('v47MolCSV').onclick=()=>{try{const r=ensureCurrent();const rows=[['СЭД ЖИС ТО · ДЕМОНСТРАЦИЯ · Отчёт МОЛ'],['Период',r.from,r.to],[],mainHeaders,...r.rows.map(cells),[],['Материалы у сотрудников на конец периода'],holderHeaders,...r.holders.map(holdersCells),[],['Примечание','Статус оплаты и бухгалтерские оценки данный отчёт не подтверждает']];
   const csv='\ufeff'+rows.map(x=>x.map(csvCell).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='SED-ZHIS-TO-MOL-'+r.from+'_'+r.to+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }catch(e){by('v47MolError').textContent=e.message}};
 by('v47MolPrint').onclick=()=>{try{const r=ensureCurrent();const sheet=(headers,data)=>'<table><thead><tr>'+headers.map(h=>'<th>'+htmlEscape(h)+'</th>').join('')+'</tr></thead><tbody>'+data.map(row=>'<tr>'+row.map(v=>'<td>'+htmlEscape(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const doc='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Отчёт МОЛ '+r.from+' — '+r.to+'</title><style>@page{size:A3 landscape;margin:12mm}body{font:11pt "Times New Roman",serif;color:#111}h1{font-size:17pt}h2{font-size:13pt}table{border-collapse:collapse;width:100%;font-size:9.5pt;margin:10px 0 20px}th,td{border:1px solid #999;padding:5px;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}button{margin:12px 0;padding:9px}@media print{button{display:none}}</style></head><body><button onclick="window.print()">Печать</button><p>ООО «ЖилИнтерСфера» · ДЕМОНСТРАЦИЯ</p><h1>Складской отчёт материально ответственного лица</h1><p>Период: '+htmlEscape(r.from)+' — '+htmlEscape(r.to)+' включительно; за период зарегистрировано '+r.eventsCount+' движений.</p>'+sheet(mainHeaders,r.rows.map(cells))+'<h2>Материалы у сотрудников на конец периода</h2>'+sheet(holderHeaders,r.holders.map(holdersCells))+'<p>Составлено: __________________ / ____________________ &nbsp; Проверено: __________________ / ____________________</p><p>Отчёт сформирован по демонстрационному журналу. Остатки разных единиц не суммируются. Бумажная форма не заменяет бухгалтерский учёт.</p></body></html>';
  const win=window.open('','_blank');if(!win)throw Error('Разрешите всплывающие окна для печати.');win.document.open();win.document.write(doc);win.document.close();win.focus();setTimeout(()=>{try{win.print()}catch{}},350);
 }catch(e){by('v47MolError').textContent=e.message}};
 // Invalidate the on-screen report when stock records are changed while it is open.
 const oldRender=renderWarehouse;
 renderWarehouse=function(){oldRender();if(report && reportSignature!==dataSignature()){report=null;by('v47MolCSV').disabled=true;by('v47MolPrint').disabled=true;by('v47MolResult').classList.add('hidden');by('v47MolError').textContent='Складские данные изменились. Для актуальных остатков сформируйте отчёт повторно.'}};
})();
// --- end v47 ---

