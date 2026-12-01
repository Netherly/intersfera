function v65WordPrepared(m){const w=m.formattedWordVersions?.at(-1);return !!w&&w.onLetterhead&&m.onLetterhead&&w.fieldsKey===v64FieldsKey(m);}
function v65Contact(s,id){return s.officeContactProfiles?.[id]||null;}
function v65SaveContact(s,id,data,actor,at,rev){
 if(!v60Clerk(actor,s,v60DateAt(at))||!v62Correspondent(s,id)||['owners','other'].includes(id))throw Error('Реквизиты организации сохраняет Карпенко');
 const old=v65Contact(s,id);if(Number(old?.rev||0)!==Number(rev))throw Error('Реквизиты уже изменились. Откройте карточку организации заново');
 const verified=data.verified===true||data.verified==='on',email=v60Clean(data.email),postal=v60Clean(data.postal),handover=v60Clean(data.handover),channel=v61ReplyChannel(data.preferredChannel);
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Проверьте электронный адрес');
 if(!V61_REPLY_CHANNELS.includes(channel))throw Error('Выберите обычный способ направления');
 const address=channel==='Электронная почта'?email:channel==='Почта России'?postal:handover;
 if(verified&&(!address||!v60Clean(data.verificationSource)))throw Error('Для подтверждения укажите адрес выбранного способа и источник проверки');
 const row={fullName:v60Clean(data.fullName)||v62Correspondent(s,id).name,email,postal,handover,preferredChannel:channel,verified,verificationSource:v60Clean(data.verificationSource),at,actor,rev:(old?.rev||0)+1,history:[...(old?.history||[]),...(old?[{...structuredClone(old),history:undefined}]:[])]};
 s.officeContactProfiles??={};s.officeContactProfiles[id]=row;return row;
}
function v65SuggestedContact(s,id,channel){const c=v65Contact(s,id);if(!c?.verified)return null;const way=channel||c.preferredChannel,address=way==='Электронная почта'?c.email:way==='Почта России'?c.postal:c.handover;return address?{party:c.fullName,channel:way,address,rev:c.rev,source:c.verificationSource}:null;}
const V65_QUEUE_GROUPS=[['all','Все действия'],['distribute','Распределить'],['projects','Принять проекты'],['format','Оформить ответ'],['sign','Получить сканы'],['send','Отправить'],['failed','Не доставлено'],['delivery','Проверить доставку'],['control','Проверить исполнение']];
function v65Queue(s,today){
 const rows=[];
 for(const m of s.mail||[]){let group='',action='',due=m.due||m.sendBy||'';
  if(m.direction==='incoming'){
   if(m.answerOutgoingId||['closed','sent'].includes(m.flow))continue;
   if(m.requiresAnswer&&(!m.assignee||!m.due)){group='distribute';action=!m.assignee?'Назначить исполнителя и срок':'Указать срок ответа';}
   else if(m.flow==='review'){group='projects';action='Принять проект Word в оформление';}
   else if(m.requiresAnswer&&m.due&&m.due<=new Date(Date.parse(today+'T12:00:00Z')+2*86400000).toISOString().slice(0,10)&&['assigned','inwork','revision'].includes(m.flow)){group='control';action='Проверить готовность проекта исполнителя';}
  }else{
   const p=v60Parent(s,m);if(p?.due)due=due?[due,p.due].sort()[0]:p.due;
   if(['draft','preparing'].includes(m.flow)||m.flow==='approved'&&!v64Ready(m)){group='format';action=V67_MANUAL_CHANNELS.includes(v61ReplyChannel(m.channel))?'Приложить подписанный ответ и закрыть':v65WordPrepared(m)?'Проверить Word и передать на подпись':'Оформить ответ или приложить подписанный скан';}
   else if(m.flow==='awaitingSignature'){group='sign';action='Получить и приложить подписанный скан';}
   else if(m.flow==='approved'&&v64Ready(m)){group='send';action='Зафиксировать отправку подписанного ответа';}
   else if(m.flow==='deliveryFailed'){group='failed';action='Уточнить причину и повторить отправку';}
   else if(m.flow==='sent'){group='delivery';action='Проверить результат доставки';due='';}
  }
  if(!group)continue;
  const priority=group==='failed'?0:!due&&group!=='delivery'?1:due&&due<today?2:due===today?3:group==='delivery'?5:4;
  rows.push({id:m.id,number:m.number,subject:m.subject,party:m.party,assignee:m.assignee||'',group,action,due,priority});
 }
 return rows.sort((a,b)=>a.priority-b.priority||(a.due||'9999').localeCompare(b.due||'9999')||a.number.localeCompare(b.number));
}
