
// Direct intake shares the existing paid calculation, order, paper act and payment flow.
(()=>{'use strict';
 const byId=id=>document.getElementById(id);
 const adsButton=byId('paidNew'),actions=document.createElement('div');
 actions.className='v57-paid-actions';adsButton.before(actions);
 const manualButton=document.createElement('button');manualButton.id='paidManualNew';manualButton.type='button';manualButton.className='primary';manualButton.textContent='+ Новая платная заявка';
 adsButton.classList.remove('primary');adsButton.textContent='По заявке АДС';
 actions.append(manualButton,adsButton);
 manualButton.onclick=()=>openPaid();
 const intake=document.createElement('section');intake.id='v57PaidIntake';intake.className='v57-paid-intake';
 intake.innerHTML='<label>Источник обращения<select id="pIntakeChannel"><option value="">Не указан</option><option value="phone">Звонок</option><option value="personal">Личное обращение</option><option value="other">Другое</option></select></label><p class="note">Самостоятельная платная заявка. Номер АДС не требуется. После согласования стоимости здесь оформляется наряд.</p>';
 byId('paidAdsProvenance').after(intake);
 function refreshIntake(){
  const r=paidEditing;if(!r)return;
  intake.hidden=!!r.adsRequestId;
  byId('pIntakeChannel').value=r.intakeChannel||'';
  byId('pIntakeChannel').disabled=!!r.agreed;
  if(!r.adsRequestId)byId('paidAdsProvenance').textContent='Источник: '+v57PaidIntakeLabel(r);
 }
 const oldOpenPaid=openPaid;
 openPaid=function(id){const result=oldOpenPaid(id);if(!id&&!paidEditing.adsRequestId)paidEditing.intakeChannel='phone';refreshIntake();return result};
 const oldPaidDraw=paidDraw;
 paidDraw=function(){oldPaidDraw();refreshIntake()};
 const oldPaidSave=paidSave;
 paidSave=function(agree=false){
  v57RecordPaidIntake(paidEditing,byId('pIntakeChannel').value,staffIdentity(demoRole),new Date().toISOString());
  return oldPaidSave(agree);
 };
 byId('pIntakeChannel').onchange=()=>{if(paidEditing&&!paidEditing.adsRequestId&&!paidEditing.agreed){paidEditing.intakeChannel=byId('pIntakeChannel').value;refreshIntake()}};
 // Return from the shared order/packet dialogs with the current paid-work stage.
 document.addEventListener('close',e=>{if(e.target.id!=='paidDialog'&&byId('paidDialog').open&&paidEditing)paidDraw()},true);
})();

