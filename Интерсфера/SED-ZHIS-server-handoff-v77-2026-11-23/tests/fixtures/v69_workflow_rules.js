// v69: less manual work, personal responsibilities, preserved history.
const V69_SITE_FOLDER='Обращения с сайта';
const V69_TASK_TEMPLATES=[
 ['word','Подготовить проект ответа','Подготовить проект ответа Word по существу обращения и приложить необходимые материалы.'],
 ['inspection','Предоставить акт осмотра','Провести осмотр, предоставить акт, дату осмотра и сведения о выполненных работах.'],
 ['calculation','Проверить расчёт','Проверить расчёт и период, предоставить пояснения и подтверждающие документы.'],
 ['facts','Предоставить сведения','Предоставить проверенные сведения и материалы для подготовки общего ответа.']
];
function v69Norm(x){return v62Norm(x).replace(/[.,;:№()\-]/g,'').replace(/\s+/g,' ').trim();}
function v69Shift(day,days){return new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);}
function v69ProjectDue(m,due=m.due){return due&&v60ISO(due)?[m.date||due,v69Shift(due,-2)].sort().at(-1):'';}
function v69Deputy(s,actor,today){return (s.officeDeputies||[]).find(g=>g.employee===actor&&!g.endedAt&&g.from<=today&&g.to>=today)||null;}
function v69SetDeputy(s,data,actor,at,employees){
 if(actor!=='director')throw Error('Замещение назначает Фоменко');
 if(!employees.includes(data.employee)||['secretary','director','substitute'].includes(data.employee)||!v60ISO(data.from)||!v60ISO(data.to)||data.to<data.from||!v60Clean(data.reason))throw Error('Укажите сотрудника, период и основание замещения');
 if((s.officeDeputies||[]).some(g=>!g.endedAt&&g.from<=data.to&&g.to>=data.from))throw Error('На этот период уже назначен замещающий Карпенко');
 s.officeDeputies??=[];const g={id:data.id,employee:data.employee,from:data.from,to:data.to,reason:v60Clean(data.reason),grantedBy:actor,at};
 if(!g.id||s.officeDeputies.some(x=>x.id===g.id))throw Error('Назначение уже существует');
 s.officeDeputies.push(g);return g;
}
function v69EndDeputy(s,id,actor,at){if(actor!=='director')throw Error('Замещение завершает Фоменко');const g=s.officeDeputies?.find(x=>x.id===id);if(!g||g.endedAt)throw Error('Назначение уже завершено');g.endedAt=at;g.endedBy=actor;return g;}
function v69AssignmentFields(m,data,actors){
 const co=[...new Set(data.coAssignees===undefined?m.coAssignees||[]:data.coAssignees)].filter(x=>x!==data.assignee);
 if(co.some(x=>!actors.includes(x)||['secretary','substitute'].includes(x)))throw Error('Выберите соисполнителей из списка сотрудников');
 const projectDue=data.projectDue||v69ProjectDue(m,data.due),coDue=data.coDue||projectDue;
 if(!v60ISO(projectDue)||projectDue<m.date||projectDue>data.due||co.length&&(!v60ISO(coDue)||coDue<m.date||coDue>projectDue))throw Error('Срок сведений должен быть не позже проекта, срок проекта — не позже ответа');
 return {coAssignees:co,projectDue,coDue:co.length?coDue:'',coTask:v60Clean(data.coTask)||'Предоставить сведения и материалы ответственному исполнителю для общего ответа.'};
}
function v69Contribute(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);if(!(m.coAssignees||[]).includes(actor)||['closed','sent','approved','cancelled'].includes(m.flow))throw Error('Сведения предоставляет назначенный соисполнитель до завершения ответа');
 v60CheckFiles(data.files||[]);if(!v60Clean(data.text)&&!data.files?.length)throw Error('Добавьте сведения или материалы');
 m.contributions??={};const old=m.contributions[actor];if(old){m.contributionHistory??=[];m.contributionHistory.push(structuredClone(old));}
 m.contributions[actor]={actor,at,text:v60Clean(data.text),files:structuredClone(data.files||[]),status:'provided',version:(old?.version||0)+1};
 v60Log(m,actor,'Соисполнитель предоставил сведения',at,v60Clean(data.text),s);return m;
}
function v69PendingCo(m){return (m.coAssignees||[]).filter(p=>m.contributions?.[p]?.status!=='provided');}
function v69Similar(s,data,exclude=''){
 const party=v69Norm(data.party),subject=v69Norm(data.subject),external=v69Norm(data.externalNumber);
 if(!party&&!subject&&!external)return [];
 return (s.mail||[]).filter(m=>m.id!==exclude&&m.direction===(data.direction||'incoming')).map(m=>{
  const sameParty=party&&v69Norm(m.party)===party,sameExternal=external&&v69Norm(m.externalNumber)===external,sameSubject=subject&&v69Norm(m.subject)===subject;
  return {m,score:(sameParty?2:0)+(sameExternal?5:0)+(sameSubject?3:0)};
 }).filter(x=>x.score>=5).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.m);
}
function v69LinkMail(s,m,id,actor,at){
 if(!id)return;if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Документы связывает делопроизводитель');
 const other=v60Mail(s,id);if(!other||other.id===m.id||!v60MayRead(s,other,actor))throw Error('Связанный документ недоступен');
 m.relatedMailIds=[...new Set([...(m.relatedMailIds||[]),id])];other.relatedMailIds=[...new Set([...(other.relatedMailIds||[]),m.id])];
 v60Log(m,actor,'Связано с ранее зарегистрированным документом',at,other.number,s);v60Log(other,actor,'Добавлено связанное обращение',at,m.number,s);
}
function v69HouseKey(value){return v69Norm(String(value||'').replace(/[,;]?\s+(?:квартира|кв\.?|помещение|пом\.?|подъезд)\s*.*$/iu,''));}
function v69ContextHistory(s,m,actor,kind='party'){
 const parent=v60Parent(s,m)||m,key=kind==='house'?v69HouseKey(parent.ownerObject):v69Norm(parent.party);if(!key)return [];
 return (s.mail||[]).filter(x=>v60MayRead(s,x,actor)).filter(x=>{const p=v60Parent(s,x)||x;return (kind==='house'?v69HouseKey(p.ownerObject):v69Norm(p.party))===key;}).sort((a,b)=>b.date.localeCompare(a.date));
}
function v69SiteCandidates(messages){return messages.filter(m=>m.folder===V69_SITE_FOLDER);}
function v69QueueSiteMail(s,message,files,actor,at){
 if(!v60Clerk(actor,s,v60DateAt(at)))throw Error('Папку обрабатывает делопроизводитель');
 if(message.folder!==V69_SITE_FOLDER)throw Error('Разрешена только папка «Обращения с сайта»');
 if(!message.id||!v60Clean(message.subject)||!v60Clean(message.party))throw Error('Проверьте письмо');
 const existing=(s.officeSiteDrafts||[]).find(d=>d.sourceId===message.id);if(existing)return existing;
 v60CheckFiles(files);s.officeSiteDrafts??=[];const draft={id:'САЙТ-'+message.id,sourceId:message.id,folder:message.folder,party:message.party,email:message.email,subject:message.subject,text:message.text||'',ownerObject:message.ownerObject||'',received:message.received||at,files:structuredClone(files),status:'draft',importedAt:at,importedBy:actor};
 s.officeSiteDrafts.push(draft);return draft;
}
function v69SiteDraft(s,id){return (s.officeSiteDrafts||[]).find(d=>d.id===id);}
function v69DraftFile(s,id,fileId){return !!v69SiteDraft(s,id)?.files.some(f=>f.id===fileId);}
function v69RegisterSiteDraft(s,id,m,actor,at){
 const d=v69SiteDraft(s,id);if(!v60Clerk(actor,s,v60DateAt(at))||!d||d.status!=='draft'||m.direction!=='incoming')throw Error('Черновик уже зарегистрирован либо недоступен');
 m.sourceEmail={messageId:d.sourceId,folder:d.folder,received:d.received,email:d.email,text:d.text,files:structuredClone(d.files)};
 m.ownerObject=d.ownerObject||m.ownerObject;m.importedSiteDraftId=d.id;d.status='registered';d.mailId=m.id;d.registeredAt=at;
 v60Log(m,actor,'Зарегистрировано письмо из папки «Обращения с сайта»',at,d.subject,s);return m;
}
function v69CoverText(s,m,style='answer'){
 const parent=v60Parent(s,m),reference=parent?' на '+parent.number+' от '+parent.date:'';
 return style==='attachments'?'Добрый день! Направляем документы'+reference+'. Перечень приложений приведён в подписанном ответе. Просим подтвердить получение.':'Добрый день! Направляем ответ '+m.number+' от '+m.date+reference+'. Подписанный ответ и приложения — во вложении.';
}
function v69SaveCover(s,id,data,actor,at,rev){const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||!v60Clean(data.text))throw Error('Сопроводительный текст сохраняет делопроизводитель');m.coverLetter={text:v60Clean(data.text),at,actor};v60Log(m,actor,'Сохранён сопроводительный текст',at,'',s);return m;}
function v69Alerts(s,actor,today){
 const tomorrow=v69Shift(today,1),items=[];
 const add=(m,due,title,kind='mail')=>{if(due&&due<=tomorrow)items.push({id:m.id,kind,title,number:m.number||m.id,due,late:due<today});};
 for(const m of s.mail||[]){
  if(m.direction!=='incoming'||['closed','sent','cancelled'].includes(m.flow))continue;
  if(m.assignee===actor&&['assigned','inwork','revision'].includes(m.flow))add(m,m.projectDue||m.due,m.flow==='revision'?'Уточнить проект ответа':'Подготовить проект ответа');
  if((m.coAssignees||[]).includes(actor)&&m.contributions?.[actor]?.status!=='provided')add(m,m.coDue||m.projectDue||m.due,'Предоставить сведения ответственному');
  if(v60Clerk(actor,s,today)&&m.requiresAnswer&&m.due&&['review','preparing','awaitingSignature','approved','registered','deliveryFailed'].includes(m.flow))add(m,m.due,'Завершить обработку обращения');
 }
 for(const r of s.requests||[])if(r.recipient===actor||v60Clerk(actor,s,today)&&r.recipient==='secretary'){
  if(!['Ответ принят','Ответ предоставлен'].includes(r.status)){const rework=v68CurrentRework(r);if(rework)items.push({id:r.id,kind:'request',title:'Доработать ответ',number:r.id,due:r.due,late:r.due<today});else add(r,r.due,'Ответить на запрос','request');}
 }
 return items.sort((a,b)=>Number(b.late)-Number(a.late)||(a.due||'9999').localeCompare(b.due||'9999'));
}
function v69Overview(s,today){
 const incoming=(s.mail||[]).filter(m=>m.direction==='incoming'),active=incoming.filter(m=>m.requiresAnswer&&!['closed','sent','cancelled'].includes(m.flow));
 const late=active.filter(m=>v60IsLate(s,m,today)),internal=active.filter(m=>['assigned','inwork','revision'].includes(m.flow)&&m.projectDue&&m.projectDue<today),waiting=active.filter(m=>v69PendingCo(m).length),unassigned=active.filter(m=>m.requiresAnswer&&(!m.assignee||!m.due)),todayRows=active.filter(m=>m.due===today);
 const completed=incoming.filter(m=>v60Mail(s,m.answerOutgoingId)?.dispatch),closedLate=completed.filter(m=>m.due&&v60Mail(s,m.answerOutgoingId).dispatch.date>m.due),onTime=completed.filter(m=>m.due&&v60Mail(s,m.answerOutgoingId).dispatch.date<=m.due);
 const people=[...new Set(active.flatMap(m=>[m.assignee,...(m.coAssignees||[])]).filter(Boolean))].map(person=>({person,main:active.filter(m=>m.assignee===person).length,co:active.filter(m=>(m.coAssignees||[]).includes(person)&&m.contributions?.[person]?.status!=='provided').length,late:active.filter(m=>m.assignee===person&&v60IsLate(s,m,today)).length}));
 return {active,late,internal,waiting,unassigned,todayRows,completed,closedLate,onTime,people};
}

