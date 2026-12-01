// v67: manual delivery is completed in one transaction. Email is never marked sent here.
// Основа платформы: комфорт труда всех сотрудников, удобство каждого рабочего места
// и понятный контроль всех процессов для Фоменко. Известные данные подставляются;
// повторный ввод и обязательные промежуточные отметки убираются; история и сроки сохраняются.
// Требование к серверной версии: отправка подписанного ответа из карточки с официальной почты УК.
// Для Почты России и вручения нарочно: подписанный скан и закрытие одним действием.
const V67_MANUAL_CHANNELS=['Почта России','Нарочно'];
function v67Out(s,m){return m.direction==='outgoing'?m:v60Mail(s,m.answerOutgoingId);}
function v67ManualAvailable(s,m){
 if(!m)return false;const out=v67Out(s,m);
 if(out)return ['draft','preparing','awaitingSignature','approved','deliveryFailed'].includes(out.flow)&&(!out.dispatch||out.flow==='deliveryFailed');
 return m.direction==='incoming'&&m.flow==='review'&&(m.responseVersions||[]).some(v=>v.id===m.reviewVersionId&&v.status==='review');
}
function v67ReusableScan(m){return !!m?.signedApproval&&(m.files||[]).length>0&&m.files.every(v64IsScan)&&m.signedApproval.fieldsKey===v64FieldsKey(m)&&JSON.stringify(m.signedApproval.fileIds)===JSON.stringify(m.files.map(f=>f.id));}
function v67CompleteManual(s,id,data,actor,at,rev){
 const source=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Ответ завершает Карпенко');
 if(!v67ManualAvailable(s,source))throw Error('Ответ уже завершён либо карточка не готова к завершению');
 let out=v67Out(s,source),parent=source.direction==='incoming'?source:v60Parent(s,out);
 if(out&&parent&&(parent.answerOutgoingId!==out.id||parent.reviewVersionId!==out.responseVersionId))throw Error('Исходящий больше не связан с текущим проектом ответа');
 const channel=v61ReplyChannel(data.channel);if(!V67_MANUAL_CHANNELS.includes(channel))throw Error('Это действие доступно для Почты России и вручения нарочно');
 const date=data.date||v60DateAt(at);if(!v60ISO(date)||date<(out?.date||source.date)||date>v60DateAt(at))throw Error('Проверьте фактическую дату направления');
 const fresh=data.files||[];v60CheckFiles(fresh);const files=fresh.length?fresh:v67ReusableScan(out)?out.files:[];
 if(!files.length||files.some(f=>!v64IsScan(f)))throw Error('Приложите подписанный ответ: PDF или изображения всех страниц');
 const signer=v66ResolveSigner(data,out?.signer||source.signer);
 if(!fresh.length&&signer.name!==out?.signer)throw Error('При изменении подписанта приложите актуальный подписанный скан');
 const version=parent?.responseVersions?.find(v=>v.id===(out?.responseVersionId||parent.reviewVersionId));
 if(!out&&(!data.outgoingId||(s.mail||[]).some(m=>m.id===data.outgoingId)))throw Error('Карточка исходящего уже существует');
 if(!out){
  out={id:data.outgoingId,number:v60NextNumber(s,'outgoing',date),direction:'outgoing',date,documentKind:v66DefaultReplyKind(parent),...v66Recipient(s,parent,{}),
   subject:'Ответ на '+parent.number+' · '+parent.subject,incomingId:parent.id,responseVersionId:version.id,sendBy:parent.due,
   sourceProjectFiles:structuredClone(version.files||[]),sourceProjectActor:version.actor,files:[],events:[],rev:0,office60:true};
  s.mail.unshift(out);parent.answerOutgoingId=out.id;
  v60Log(out,actor,'Исходящий ответ зарегистрирован',at,parent.number,s);
 }
 if(out.dispatch){out.dispatchHistory??=[];out.dispatchHistory.push({dispatch:structuredClone(out.dispatch),delivery:structuredClone(out.delivery||null)});}
 if(fresh.length&&(out.files||[]).length){out.finalDocumentHistory??=[];out.finalDocumentHistory.push({files:structuredClone(out.files),signedApproval:structuredClone(out.signedApproval||null),at,reason:'Сохранён прежний подписанный экземпляр'});}
 const oldChannel=v61ReplyChannel(out.channel||source.replyChannel),contact=v65SuggestedContact(s,out.correspondentId,channel);
 const address=contact?.address||(oldChannel===channel?out.address||source.address:'')||'Адресат указан в подписанном ответе';
 Object.assign(out,{channel,address,signer:signer.name,signerId:signer.id,files:structuredClone(files),flow:'closed',status:'Ответ направлен · закрыто',text:'Подписанный ответ сохранён. Направление и закрытие зарегистрированы Карпенко.'});
 out.signedApproval={mode:'manualScan',date:!fresh.length?out.signedApproval?.date||'':'',at,actor,fileIds:files.map(f=>f.id),fieldsKey:v64FieldsKey(out)};
 out.dispatch={date,at,actor,channel,address,signedFileIds:files.map(f=>f.id),proof:channel==='Нарочно'?'Карпенко зарегистрировала вручение нарочно':'Карпенко зарегистрировала передачу в Почту России',note:v60Clean(data.note),files:[],manual:true};
 out.manualCompletion={at,actor,date,channel};delete out.delivery;
 v60Log(out,actor,'Ответ направлен; документ закрыт',at,channel+' · '+date+(data.note?' · '+v60Clean(data.note):''),s);
 if(parent){
  if(version){version.status='approved';version.review={actor,at,comment:'Карпенко оформила и направила подписанный ответ'};parent.approvedVersionId=version.id;}
  parent.flow='closed';parent.status='Ответ направлен · обращение закрыто';parent.closedAt=at;parent.closedBy=actor;
  v60Log(parent,actor,'Обращение закрыто после направления ответа',at,out.number+' · '+channel+' · '+date,s);
 }
 return out;
}

