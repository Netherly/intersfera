const V66_SIGNERS=[{id:'director',name:'Фоменко М. Г.',title:'Исполнительный директор'},{id:'engineer',name:'Поляков А. В.',title:'Главный инженер'},{id:'kashuba',name:'Кашуба Ю. Б.',title:''}];
function v66SignerId(value){const key=String(value||'').replace(/\s*·\s*ДЕМО\s*$/i,'').toLocaleLowerCase('ru').replace(/[.\s]/g,'');return V66_SIGNERS.find(x=>x.id===value||x.name.toLocaleLowerCase('ru').replace(/[.\s]/g,'')===key)?.id||'';}
function v66ResolveSigner(data,previous=''){
 const id=data.signerId!==undefined?data.signerId:v66SignerId(data.signer!==undefined?data.signer:previous),signer=V66_SIGNERS.find(x=>x.id===id);
 if(!signer)throw Error('Выберите подписанта: Фоменко, главный инженер Поляков или Кашуба');return signer;
}
function v66DefaultReplyKind(m){return m.documentKind==='Исковое заявление'?'Отзыв на иск':['Запрос','Требование'].includes(m.documentKind)?'Ответ на запрос':'Ответ на обращение';}
function v66Recipient(s,m,data){
 if(data.changeAddressee==='on'||data.changeAddressee===true){
  const party=v60Clean(data.addresseeName);if(!party)throw Error('Укажите нового адресата');
  return {party,...v62CorrespondentData(s,data,party)};
 }
 return {party:m.party,correspondentId:m.correspondentId||'',correspondentName:m.correspondentName||'',ownerObject:m.ownerObject||''};
}
