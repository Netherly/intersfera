// A correspondence record owns its assignment, response revisions and dispatch evidence.
function v60Clean(x){return String(x??'').trim()}
const V61_REPLY_CHANNELS=['Электронная почта','Почта России','Нарочно'];
function v61ReplyChannel(value){return value==='Лично под подпись'?'Нарочно':v60Clean(value)}
function v61ReplyDetails(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);
 if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='incoming'||['approved','sent','closed','deliveryFailed'].includes(m.flow))throw Error('Реквизиты ответа изменяет Карпенко до проверки исходящего');
 const channel=v61ReplyChannel(data.replyChannel);
 if(!V61_REPLY_CHANNELS.includes(channel))throw Error('Выберите способ ответа');
 m.replyChannel=channel;m.address=v60Clean(data.address);
 v60Log(m,actor,'Уточнены способ и адрес ответа',at,channel+' · '+(m.address||'адрес уточняется'),s);return m;
}
function v60ISO(x){return /^\d{4}-\d{2}-\d{2}$/.test(x||'')&&!isNaN(Date.parse(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x}
function v60DateAt(at){return new Date(new Date(at).getTime()+3*60*60*1000).toISOString().slice(0,10)}
function v60Clerk(actor,s=null,today=null){if(actor==='secretary')return true;const snapshot=s||(typeof state==='undefined'?{}:state),day=today||v60DateAt(new Date().toISOString());return !!v69Deputy(snapshot,actor,day);}
function v60FullRegister(actor,s=null,today=null){return actor==='director'||v60Clerk(actor,s,today)}
function v60Mail(s,id){return (s.mail||[]).find(m=>m.id===id)}
function v60Parent(s,m){return m?.direction==='outgoing'&&m.incomingId?v60Mail(s,m.incomingId):null}
function v60MayRead(s,m,actor){
 if(!m)return false;if(v60FullRegister(actor,s))return true;
 const p=m.direction==='incoming'?m:v60Parent(s,m);
 return !!p&&!!p.assignedAt&&(p.assignee===actor||(p.coAssignees||[]).includes(actor));
}
function v60Visible(s,actor){return (s.mail||[]).filter(m=>v60FullRegister(actor,s)||m.direction==='incoming'&&v60MayRead(s,m,actor))}
function v60Editable(s,id,actor,rev){const m=v60Mail(s,id);if(!m||!v60MayRead(s,m,actor))throw Error('Документ недоступен выбранной должности');if(rev!=null&&m.rev!==Number(rev))throw Error('Карточка уже изменилась. Откройте её заново');return m}
function v60Log(m,actor,event,at,detail='',s=null){m.events??=[];const grant=v69Deputy(s||(typeof state==='undefined'?{}:state),actor,v60DateAt(at));m.events.push({at,actor,event,detail,...(grant?{authority:{delegationId:grant.id,representedProfile:'secretary',actorProfile:actor}}:{})});m.rev=(m.rev||0)+1}
function v60NextNumber(s,direction,date){const p=(direction==='incoming'?'ВХ':'ИСХ')+'-'+date.slice(0,4)+'-';const ns=(s.mail||[]).filter(m=>String(m.number||'').startsWith(p)).map(m=>Number(m.number.slice(p.length))||0);return p+String(Math.max(0,...ns)+1).padStart(4,'0')}
function v60CheckFiles(files){if(!Array.isArray(files)||files.length>5)throw Error('Можно приложить до 5 файлов за один раз');for(const f of files){if(!f.id||!f.name||!f.blobKey||!Number.isFinite(f.size)||f.size<=0||f.size>10*1024*1024)throw Error('Проверьте вложения: до 10 МБ на файл');}}
function v60Register(s,data,actor,at){
 if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Документы регистрирует Карпенко');
 if(!['incoming','outgoing'].includes(data.direction)||!v60ISO(data.date)||data.date>v60DateAt(at)||!v60Clean(data.party)||!v60Clean(data.subject))throw Error('Заполните направление, отправителя или адресата и тему; дата регистрации не должна быть в будущем');
 const number=v60Clean(data.number)||v60NextNumber(s,data.direction,data.date);
 if((s.mail||[]).some(m=>v60Clean(m.number).toLocaleUpperCase('ru')===number.toLocaleUpperCase('ru')))throw Error('Такой регистрационный номер уже используется');
 if(data.requiresAnswer&&(!v60ISO(data.due)||data.due<data.date))throw Error('Укажите срок ответа не раньше даты регистрации');
 v60CheckFiles(data.files||[]);
 const m={id:data.id,number,date:data.date,direction:data.direction,documentKind:v63ReadKind(data),party:v60Clean(data.party),...v62CorrespondentData(s,data,data.party),subject:v60Clean(data.subject),
  externalNumber:v60Clean(data.externalNumber),externalDate:data.externalDate||'',channel:data.direction==='outgoing'?(v61ReplyChannel(data.replyChannel)||data.channel||'Электронная почта'):data.channel||'Бумажный документ',replyChannel:v61ReplyChannel(data.replyChannel),address:v60Clean(data.address),
  requiresAnswer:data.direction==='incoming'&&!!data.requiresAnswer,due:data.requiresAnswer?data.due:'',initialDue:data.requiresAnswer?data.due:'',flow:data.direction==='incoming'?'registered':'draft',
  status:data.direction==='incoming'?'Зарегистрировано':'Проект исходящего',files:structuredClone(data.files||[]),responseVersions:[],events:[],rev:0,registeredBy:actor,registeredAt:at,office60:true};
 if(!m.id||(s.mail||[]).some(x=>x.id===m.id))throw Error('Не удалось сформировать уникальный номер карточки');
 s.mail??=[];s.mail.unshift(m);v60Log(m,actor,'Документ зарегистрирован',at,number,s);return m;
}
function v60Assign(s,id,data,actor,at,rev,actors){
 const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Исполнителя назначает Карпенко');
 if(m.direction!=='incoming'||['sent','closed'].includes(m.flow))throw Error('Назначение недоступно на этом этапе');
 if(!actors.includes(data.assignee)||['secretary','substitute'].includes(data.assignee))throw Error('Выберите исполнителя');
 if(v60Clean(data.task).length<5||!v60ISO(data.due)||data.due<m.date)throw Error('Укажите поручение и срок не раньше даты регистрации');
 if(m.due&&m.due!==data.due&&v60Clean(data.changeReason).length<5)throw Error('Укажите причину изменения первоначального срока');
 if(m.answerOutgoingId)throw Error('Сначала верните утверждённый ответ на доработку');
 const assignment=v69AssignmentFields(m,data,actors);const old=m.assignee;m.assignmentHistory??=[];
 if(!m.initialDue)m.initialDue=m.due||data.due;
 if(m.due&&m.due!==data.due){m.deadlineHistory??=[];m.deadlineHistory.push({from:m.due,to:data.due,actor,at,reason:v60Clean(data.changeReason)});}
 if(m.flow==='review')for(const v of m.responseVersions||[])if(v.status==='review')v.status='superseded';
 m.assignmentHistory.push({from:old||'',to:data.assignee,at,actor,task:v60Clean(data.task),oldDue:m.due||'',due:data.due,changeReason:v60Clean(data.changeReason)});
 m.assignee=data.assignee;m.recipient=data.assignee;m.assignedAt=at;m.assignedBy=actor;m.task=v60Clean(data.task);m.due=data.due;m.requiresAnswer=true;m.flow='assigned';m.status='Назначен исполнитель';Object.assign(m,assignment);
 v60Log(m,actor,old&&old!==data.assignee?'Исполнитель изменён':'Документ направлен исполнителю',at,m.task+(data.changeReason?' · Изменение срока: '+data.changeReason:''),s);return m;
}
function v60Take(s,id,actor,at,rev){const m=v60Editable(s,id,actor,rev);if(m.assignee!==actor||!['assigned','revision'].includes(m.flow))throw Error('Принять обращение может назначенный исполнитель');m.flow='inwork';m.status='В работе';v60Log(m,actor,'Принято в работу',at,'',s);return m}
function v60Respond(s,id,data,actor,at,rev,submit){
 const m=v60Editable(s,id,actor,rev);
 if(m.assignee!==actor||!['assigned','inwork','revision'].includes(m.flow))throw Error('Проект готовит назначенный исполнитель по своему обращению');
 const fresh=data.files||[];v60CheckFiles(fresh);if(v64WordFiles(fresh).length>1)throw Error('Выберите один Word как проект ответа');
 const draft=m.responseDraft?.actor===actor?m.responseDraft:null;
 const files=[...(draft?.files||[]).filter(f=>!v64WordFiles(fresh).length||!v64IsWord(f)),...fresh];
 if(files.length>10)throw Error('В проекте уже 10 файлов');
 if(!v60Clean(data.text)&&!files.length)throw Error('Добавьте комментарий или файл проекта');
 if(submit&&v64WordFiles(files).length!==1)throw Error('Для передачи Карпенко приложите один проект ответа в Word (.docx или .doc)');
 if(submit&&(!v60Clean(data.versionId)||(m.responseVersions||[]).some(v=>v.id===data.versionId)))throw Error('Не удалось сформировать уникальный номер версии проекта');
 if(draft&&v64WordFiles(fresh).length){m.workerDraftHistory??=[];m.workerDraftHistory.push(structuredClone(draft));}
 const response={text:v60Clean(data.text),files,actor,at,wordProject:true};
 if(submit){const version={...structuredClone(response),id:data.versionId,version:(m.responseVersions?.length||0)+1,status:'review'};
  m.responseVersions??=[];m.responseVersions.push(version);delete m.responseDraft;m.reviewVersionId=version.id;m.flow='review';m.status='Проект Word передан Карпенко';v60Log(m,actor,'Проект Word передан Карпенко для оформления',at,'Версия '+version.version,s);
 }else{m.responseDraft=response;m.flow=m.flow==='revision'?'revision':'inwork';m.status=m.flow==='revision'?'Проект на доработке':'Готовится проект Word';v60Log(m,actor,'Рабочий проект исполнителя сохранён',at,'',s);}
 return m;
}
function v60Review(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Проект принимает Карпенко');
 if(m.flow!=='review')throw Error('Проект ещё не передан Карпенко');
 const v=(m.responseVersions||[]).find(v=>v.id===m.reviewVersionId&&v.status==='review');if(!v)throw Error('Версия проекта не найдена');
 if(data.decision==='return'){
  if(v60Clean(data.comment).length<5)throw Error('Укажите, какие сведения необходимо уточнить');
  v.status='returned';v.review={actor,at,comment:v60Clean(data.comment)};m.flow='revision';m.status='Проект на доработке';m.responseDraft={text:v.text,files:structuredClone(v.files),actor:m.assignee,at};v60Log(m,actor,'Проект возвращён исполнителю для уточнения',at,data.comment,s);return m;
 }
 if(data.decision!=='approve')throw Error('Выберите решение');
 if(v64WordFiles(v.files).length!==1)throw Error('В прежнем проекте нет одного файла Word. Верните его исполнителю для загрузки Word');
 const signer=v66ResolveSigner(data),recipient=v66Recipient(s,m,data),channel=v61ReplyChannel(data.channel)||m.replyChannel,address=v60Clean(data.address??m.address),date=data.date||v60DateAt(at),sendBy=data.sendBy||m.due;
 if(!address||!v60ISO(date)||date<m.date||date>v60DateAt(at)||!v60ISO(sendBy)||sendBy<date||!V61_REPLY_CHANNELS.includes(channel))throw Error('Проверьте адрес, способ и срок направления');
 const number=v60Clean(data.number)||v60NextNumber(s,'outgoing',date);
 if((s.mail||[]).some(x=>v60Clean(x.number).toLocaleUpperCase('ru')===number.toLocaleUpperCase('ru')))throw Error('Исходящий номер уже используется');
 if(m.answerOutgoingId)throw Error('Исходящий ответ уже зарегистрирован');
 const out={id:data.outgoingId,number,direction:'outgoing',date,documentKind:v63ReadKind(data,v66DefaultReplyKind(m)),...recipient,subject:'Ответ на '+m.number+' · '+m.subject,
 address,channel,signer:signer.name,signerId:signer.id,sendBy,incomingId:m.id,responseVersionId:v.id,
 sourceProjectFiles:structuredClone(v.files),sourceProjectActor:v.actor,files:[],text:'Проект исполнителя принят Карпенко. Окончательный документ ещё не оформлен и не подписан.',flow:'preparing',status:'Оформляется Карпенко',events:[],rev:0,office60:true};
 if(!out.id||(s.mail||[]).some(x=>x.id===out.id))throw Error('Карточка исходящего уже существует');
 v.status='accepted';v.review={actor,at,comment:v60Clean(data.comment)};m.answerOutgoingId=out.id;m.flow='preparing';m.status='Проект принят · оформляется Карпенко';
 s.mail.unshift(out);v60Log(out,actor,'Проект принят в оформление; исходящий номер присвоен',at,m.number,s);v60Log(m,actor,'Карпенко приняла проект Word в оформление',at,number,s);return out;
}
function v60Dispatch(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Факт отправки регистрирует Карпенко');
 if(m.direction!=='outgoing'||m.flow!=='approved')throw Error('Отправка доступна после проверки и регистрации исходящего');
 if(!v64Ready(m))throw Error('Отправка доступна только после оформления Word на бланке и загрузки проверенного подписанного скана');
 if(!v60ISO(data.date)||data.date<m.date||data.date>v60DateAt(at)||!v60Clean(data.address)||!v60Clean(data.channel)||v60Clean(data.proof).length<3)throw Error('Укажите фактическую дату не в будущем, способ, адрес и подтверждение отправки');
 if(!data.addressConfirmed)throw Error('Подтвердите сверку адресата и адреса направления');
 if((v60Clean(data.address)!==v60Clean(m.address)||v61ReplyChannel(data.channel)!==v61ReplyChannel(m.channel))&&v60Clean(data.addressReason).length<5)throw Error('Поясните изменение адреса относительно проверенного ответа');
 v60CheckFiles(data.files||[]);
 const parent=v60Parent(s,m);if(parent&&(parent.answerOutgoingId!==m.id||parent.approvedVersionId!==m.responseVersionId))throw Error('Исходящий больше не является утверждённым ответом');
 m.dispatch={signedFileIds:m.files.map(f=>f.id),signedWordVersion:m.signedApproval.wordVersion,date:data.date,at,actor,address:v60Clean(data.address),channel:v61ReplyChannel(data.channel),proof:v60Clean(data.proof),addressConfirmed:true,addressChangeReason:v60Clean(data.addressReason),files:structuredClone(data.files||[])};
 m.flow='sent';m.status='Отправлено';v60Log(m,actor,'Отправка подтверждена',at,data.proof,s);
 if(parent){parent.flow='sent';parent.status='Ответ направлен';v60Log(parent,actor,'Ответ направлен адресату',at,m.number+' · '+data.proof,s);}
 return m;
}
function v60Delivery(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||!m.dispatch||!(['sent','deliveryFailed'].includes(m.flow)||m.flow==='closed'&&m.manualCompletion))throw Error('Результат доставки регистрируется после отправки');
 if(!['delivered','failed'].includes(data.result)||v60Clean(data.note).length<3)throw Error('Укажите результат доставки и основание');
 m.delivery={result:data.result,note:v60Clean(data.note),at,actor};m.flow=data.result==='delivered'?'delivered':'deliveryFailed';m.status=data.result==='delivered'?'Доставлено':'Не доставлено';
 const p=v60Parent(s,m);if(p){p.flow=data.result==='delivered'?'closed':'deliveryFailed';p.status=data.result==='delivered'?'Ответ доставлен · завершено':'Ответ не доставлен';v60Log(p,actor,m.status,at,data.note,s);}
 v60Log(m,actor,m.status,at,data.note,s);return m;
}
function v60ReopenDispatch(s,id,actor,at,rev,reason){const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||m.flow!=='deliveryFailed'||v60Clean(reason).length<5)throw Error('Укажите основание повторной отправки недоставленного письма');m.dispatchHistory??=[];m.dispatchHistory.push({dispatch:structuredClone(m.dispatch),delivery:structuredClone(m.delivery)});delete m.dispatch;delete m.delivery;m.flow=v64Ready(m)?'approved':'preparing';m.status=v64Ready(m)?'Готов к повторной отправке':'Требуется оформить и подписать ответ';const p=v60Parent(s,m);if(p){p.flow=m.flow;p.status='Требуется повторная отправка';v60Log(p,actor,'Назначена повторная отправка',at,reason,s)}v60Log(m,actor,'Назначена повторная отправка',at,reason,s);return m}
function v60Withdraw(s,id,actor,at,rev,reason){
 const m=v60Editable(s,id,actor,rev),out=v60Mail(s,m.answerOutgoingId);
 if(!v60Clerk(actor,s,v60DateAt(at))||!['preparing','awaitingSignature','approved'].includes(m.flow)||!out||out.dispatch||v60Clean(reason).length<5)throw Error('На уточнение можно вернуть ещё не отправленный ответ; укажите причину');
 const v=(m.responseVersions||[]).find(v=>v.id===m.reviewVersionId);if(!v)throw Error('Версия проекта не найдена');
 out.flow='cancelled';out.status='Отменён до отправки';v60Log(out,actor,'Оформление исходящего прекращено до отправки',at,reason,s);
 v.status='returned';v.review={actor,at,comment:reason};m.responseDraft={text:v.text,files:structuredClone(v.files),actor:m.assignee,at};delete m.answerOutgoingId;delete m.approvedVersionId;m.flow='revision';m.status='Проект на доработке';v60Log(m,actor,'Проект возвращён исполнителю для уточнения',at,reason,s);return m;
}
function v60ApproveStandalone(){throw Error('Оформите Word на фирменном бланке и загрузите подписанный скан через карточку исходящего');}
function v60IsLate(s,m,today){
 if(m.direction==='incoming')return !!m.requiresAnswer&&!!m.due&&m.due<today&&(!m.answerOutgoingId||!v60Mail(s,m.answerOutgoingId)?.dispatch||m.flow==='deliveryFailed');
 return !!m.sendBy&&m.sendBy<today&&!m.dispatch;
}
function v60DeadlineLabel(s,m,today){
 if(m.direction==='outgoing')return m.flow==='deliveryFailed'?'Повторить отправку':m.dispatch?'Отправлено '+m.dispatch.date:m.sendBy?'Направить до '+m.sendBy:'Срок не указан';
 if(m.flow==='deliveryFailed')return 'Не доставлено · повторить отправку';
 const out=v60Mail(s,m.answerOutgoingId);if(out?.dispatch){const late=m.due&&out.dispatch.date>m.due;return (late?'Направлен с нарушением срока · ':'Ответ направлен · ')+out.dispatch.date;}
 return m.requiresAnswer?(m.due?(m.due<today?'Просрочено · ':'Ответ до ')+m.due:'Требуется назначить срок'):'Ответ не требуется';
}
