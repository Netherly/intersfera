
// v37: require an explanation for a past-due order at the ONE clerk intake.
// No external ADS writes, no extra confirmation step. The explanation is stored with the
// accepted result in the same atomic local model commit.
(() => {
 'use strict';
 const q=s=>document.querySelector(s);
 const day=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const val=v=>String(v??'').trim();
 const order=id=>(DEMO.documents||[]).find(d=>d.type==='order'&&String(d.id)===String(id));
 const fields=o=>{try{return JSON.parse(o.payload||'{}').fields||{}}catch{return {}}};
 const explainKey=o=>o.request_id?'АДС:'+o.request_id:'Без АДС:'+o.number;
 const earlierReasons=o=>(DEMO.executionExplanations||[]).some(e=>e.key===explainKey(o)) ||
   (o.visits||[]).some(v=>val(v.v31Intake?.reason||v.reason).length>=8);
 const due=o=>o.extensionUntil || fields(o).due || '';
 const box=document.createElement('section');box.id='v37LateIntake';box.hidden=true;
 box.innerHTML=`<label><b>Причина нарушения срока · обязательное пояснение</b><textarea id="v37LateIntakeReason" rows="3" maxlength="1200" placeholder="Почему работа не была завершена в установленный срок?"></textarea></label><p class="note">Запись сохраняется с именем принимающего сотрудника и датой. Если причина ранее зафиксирована в СЭД, повторять её не нужно.</p><p id="v37LateIntakeError" role="alert"></p>`;
 q('#v31PaperWrap').after(box);
 const style=document.createElement('style');style.textContent='#v37LateIntake{background:#fff8ed;border:1px solid #d5af7d;border-radius:9px;padding:13px 16px;margin:13px 0}#v37LateIntake label{font-size:14px}#v37LateIntake textarea{width:100%;margin:7px 0}#v37LateIntakeError{color:#a2431e;font-weight:bold}';document.head.append(style);
 function shouldRequire(o){return Boolean(o&&val(q('#visitDecision').value)==='complete' && /^\d{4}-\d{2}-\d{2}$/.test(due(o)) && due(o)<day() && !earlierReasons(o))}
 function paint(){const o=order(openedOrder),required=shouldRequire(o);box.hidden=!required; q('#v37LateIntakeError').textContent=''; if(required)box.querySelector('b').textContent='Срок '+due(o)+' прошёл · укажите причину просрочки';}
 const oldOpen=openVisit;
 openVisit=function(id){const r=oldOpen(id);q('#v37LateIntakeReason').value='';paint();return r;};
 q('#visitDialog').addEventListener('click',e=>{if(e.target.closest('[data-simple-decision]'))queueMicrotask(paint)});
 let pending=null;
 const previousCommit=commitFlow;
 commitFlow=function(working){
  if(pending){
   const o=(working.documents||[]).find(d=>d.type==='order'&&String(d.id)===String(pending.id));
   if(o&&(o.visits||[]).length>pending.oldVisitCount){
    working.executionExplanations??=[];
    working.executionExplanations.push({key:pending.key,source:pending.source,ident:pending.ident,reason:pending.reason,action:'Результат принят делопроизводителем и направлен на проверку главному инженеру',actor:pending.actor,role:pending.role,at:new Date().toISOString()});
   }
  }
  return previousCommit(working);
 };
 const oldSubmit=q('#visitSubmit').onclick;
 q('#visitSubmit').onclick=async function(...args){
  const o=order(openedOrder);
  const required=shouldRequire(o);
  const reason=val(q('#v37LateIntakeReason').value);
  if(required && reason.length<8){box.hidden=false;q('#v37LateIntakeError').textContent='Для просроченного наряда обязательно укажите причину (не менее 8 символов).';box.scrollIntoView({block:'nearest'});return}
  pending=required?{id:o.id,key:explainKey(o),source:o.request_id?'АДС':'Без АДС',ident:o.request_id||o.number,reason,actor:staffIdentity(demoRole),role:demoRole,oldVisitCount:(o.visits||[]).length}:null;
  try{return await oldSubmit?.apply(this,args)}finally{pending=null}
 };
 window.SED_v37={mandatoryLateIntake:true,reasonRecord:true,neverWriteBackAds:true};
})();

