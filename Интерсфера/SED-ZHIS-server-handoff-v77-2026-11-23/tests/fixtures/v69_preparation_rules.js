const v64IsWord=f=>/\.(docx|doc)$/i.test(f?.name||'');
const v64IsScan=f=>/\.(pdf|png|jpe?g|webp)$/i.test(f?.name||'');
const v64WordFiles=files=>(files||[]).filter(v64IsWord);
const v64FieldsKey=m=>JSON.stringify([m.number,m.date,m.documentKind,m.party,m.signer,m.address,m.channel]);
function v64Ready(m){if(!v66SignerId(m?.signer))return false;const a=m?.signedApproval,word=m?.formattedWordVersions?.at(-1);return !!a&&!!word&&word.onLetterhead&&word.fieldsKey===v64FieldsKey(m)&&a.fieldsKey===v64FieldsKey(m)&&a.wordVersion===word.version&&(m.files||[]).length>0&&m.files.every(v64IsScan)&&JSON.stringify(a.fileIds)===JSON.stringify(m.files.map(f=>f.id));}
function v64Source(s,m){const p=v60Parent(s,m);if(p&&(p.answerOutgoingId!==m.id||p.reviewVersionId!==m.responseVersionId))throw Error('Этот исходящий больше не связан с текущим проектом ответа');return p;}
function v64Prepare(s,id,data,actor,at,rev,sendToSign=false){
 const m=v60Editable(s,id,actor,rev);
 if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||!(['draft','preparing'].includes(m.flow)||m.flow==='approved'&&!v64Ready(m)))throw Error('Оформление доступно Карпенко до подписи и отправки');
 const parent=v64Source(s,m),files=data.files||[];v60CheckFiles(files);if(files.some(f=>!v64IsWord(f))||files.length>1)throw Error('Загрузите один редактируемый файл Word (.docx или .doc)');
 const signer=v66ResolveSigner(data,m.signer),recipient=v66Recipient(s,m,data),next={...m,...recipient,documentKind:v63ReadKind(data,m.documentKind||''),signer:signer.name,signerId:signer.id,address:v60Clean(data.address??m.address),channel:v61ReplyChannel(data.channel)||m.channel,sendBy:data.sendBy||m.sendBy};
 const letterhead=data.onLetterhead===true||data.onLetterhead==='on',key=v64FieldsKey(next),oldWord=m.formattedWordVersions?.at(-1);
 let word=files.length?{version:(m.formattedWordVersions?.length||0)+1,files:structuredClone(files),fieldsKey:key,onLetterhead:letterhead,at,actor}:oldWord;
 const confirmsExisting=!files.length&&sendToSign&&oldWord&&letterhead&&!oldWord.onLetterhead&&oldWord.fieldsKey===key;
 if(confirmsExisting)word={...structuredClone(oldWord),version:m.formattedWordVersions.length+1,onLetterhead:true,at,actor};
 if(sendToSign&&(!word||!letterhead||!word.onLetterhead||word.fieldsKey!==key||!next.documentKind||!next.signer||!next.address||!V61_REPLY_CHANNELS.includes(next.channel)||!v60ISO(next.sendBy)||next.sendBy<m.date))throw Error('Для подписи загрузите Word с актуальными реквизитами на фирменном бланке, укажите подписанта, адрес, способ и срок направления');
 Object.assign(m,{...recipient,documentKind:next.documentKind,signer:next.signer,signerId:next.signerId,address:next.address,channel:next.channel,sendBy:next.sendBy,onLetterhead:letterhead,preparationComment:v60Clean(data.comment)});
 if(files.length||confirmsExisting){m.formattedWordVersions??=[];m.formattedWordVersions.push(word);}
 m.flow=sendToSign?'awaitingSignature':'preparing';m.status=sendToSign?'На подписи · ожидает скана':'Оформляется Карпенко';
 if(parent){parent.flow=m.flow;parent.status=sendToSign?'Ответ на подписи у Карпенко':'Проект принят · оформляется Карпенко';v60Log(parent,actor,m.status,at,m.number,s);}
 v60Log(m,actor,sendToSign?'Зафиксирована передача документа на подпись':'Сохранено оформление ответа',at,(word?'Word · версия '+word.version:'Word ещё не приложен')+(m.preparationComment?' · '+m.preparationComment:''),s);return m;
}
function v64Finalise(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);
 if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||m.flow!=='awaitingSignature')throw Error('Подписанный скан прикладывает Карпенко после оформления Word и передачи на подпись');
 const parent=v64Source(s,m),word=m.formattedWordVersions?.at(-1),files=data.files||[];
 if(!v66SignerId(m.signer))throw Error('Укажите одного из трёх разрешённых подписантов');
 v60CheckFiles(files);if(!files.length||files.some(f=>!v64IsScan(f)))throw Error('Приложите подписанный скан: PDF или изображения');
 if(!word?.onLetterhead||!m.onLetterhead||word.fieldsKey!==v64FieldsKey(m))throw Error('Реквизиты или оформление изменились. Подготовьте актуальный Word на бланке');
 const checks=['substance','addressee','requisites','signature','attachments'];if(checks.some(k=>data.checks?.[k]!==true))throw Error('Проверьте содержание, реквизиты, подпись и комплектность окончательного документа');
 if(!v60ISO(data.signedDate)||data.signedDate<m.date||data.signedDate>v60DateAt(at))throw Error('Укажите дату подписи не раньше регистрации и не в будущем');
 if((m.files||[]).length){m.finalDocumentHistory??=[];m.finalDocumentHistory.push({files:structuredClone(m.files),signedApproval:structuredClone(m.signedApproval||null),at,reason:'Сохранены ранее приложенные материалы'});}
 m.previousWorkingText??=m.text||'';m.files=structuredClone(files);m.signedApproval={at,actor,date:data.signedDate,checks:structuredClone(data.checks),wordVersion:word.version,fieldsKey:v64FieldsKey(m),fileIds:files.map(f=>f.id)};
 m.flow='approved';m.status='Подписан · готов к отправке';m.text='Окончательный ответ подготовлен Карпенко. Для направления используются подписанные сканы.';
 if(parent){const version=(parent.responseVersions||[]).find(v=>v.id===m.responseVersionId);if(version){version.status='approved';version.review={actor,at,checks:structuredClone(data.checks),comment:'Окончательный ответ оформлен Карпенко и подписан'};}parent.approvedVersionId=m.responseVersionId;parent.flow='approved';parent.status='Ответ подписан · ожидает отправки';v60Log(parent,actor,'Подписанный ответ готов к направлению',at,m.number,s);}
 v60Log(m,actor,'Загружен и проверен подписанный скан ответа',at,files.map(f=>f.name).join(', '),s);return m;
}
function v64Reedit(s,id,actor,at,rev,reason){
 const m=v60Editable(s,id,actor,rev);if(!v60Clerk(actor,s,v60DateAt(at))||m.direction!=='outgoing'||!['approved','awaitingSignature'].includes(m.flow)||m.dispatch||v60Clean(reason).length<5)throw Error('Вернуть к оформлению можно ещё не отправленный документ; укажите причину');
 const parent=v64Source(s,m);m.finalDocumentHistory??=[];if((m.files||[]).length||m.signedApproval)m.finalDocumentHistory.push({files:structuredClone(m.files||[]),signedApproval:structuredClone(m.signedApproval||null),at,reason});
 delete m.signedApproval;m.files=[];m.flow='preparing';m.status='Повторное оформление Карпенко';if(parent){parent.flow='preparing';parent.status='Ответ снова на оформлении';v60Log(parent,actor,m.status,at,reason,s);}v60Log(m,actor,'Документ возвращён к оформлению до отправки',at,reason,s);return m;
}
