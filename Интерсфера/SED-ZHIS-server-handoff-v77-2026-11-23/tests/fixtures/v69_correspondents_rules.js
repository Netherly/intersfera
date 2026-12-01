// Shared names identify correspondents; document-specific names and addresses remain on each card.
const V62_CORRESPONDENTS=[
 {id:'owners',name:'Обращения собственников',group:'Собственники',aliases:['жители','заявитель','собственник']},
 ...[['west','Западного'],['karasun','Карасунского'],['prikuban','Прикубанского'],['central','Центрального']].map(([id,district])=>({id:'prosecutor-'+id,name:'Прокуратура '+district+' административного округа г. Краснодара',group:'Прокуратура',aliases:['прокуратура',district]})),
 {id:'nesk',name:'НЭСК',group:'Ресурсоснабжающие организации',aliases:['нэск','электроснабжение']},
 {id:'tns',name:'ТНС',group:'Ресурсоснабжающие организации',aliases:['тнс','электроэнергия']},
 {id:'kalinin-vodokanal',name:'Калининский водоканал',group:'Ресурсоснабжающие организации',aliases:['калининский','водоканал','вода']},
 {id:'vodokanal',name:'Краснодар Водоканал',group:'Ресурсоснабжающие организации',aliases:['водоканал','вода']},
 {id:'mrg',name:'МРГ',group:'Ресурсоснабжающие организации',aliases:['мрг','межрегионгаз']},
 {id:'gorgaz',name:'Краснодаргоргаз',group:'Ресурсоснабжающие организации',aliases:['горгаз','газ']},
 {id:'kti',name:'Кубаньтеплоинжениринг (КТИ)',group:'Ресурсоснабжающие организации',aliases:['кти','тепло','кубаньтеплоинжиниринг']},
 {id:'administration',name:'Администрация МО Краснодар',group:'Органы власти и учреждения',aliases:['администрация','мэрия']},
 {id:'gji',name:'ГЖИ',group:'Органы власти и учреждения',aliases:['гжи','жилищная инспекция']},
 {id:'uzhv',name:'УЖВ',group:'Органы власти и учреждения',aliases:['ужв']}
];
const v62Norm=value=>String(value||'').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[«»"']/g,'').replace(/\s+/g,' ').trim();
function v62Correspondents(s){return [...V62_CORRESPONDENTS,...(s.officeCorrespondents||[])];}
function v62Correspondent(s,id){return v62Correspondents(s).find(x=>x.id===id);}
function v62PartyClass(s,m){return m?.correspondentName||v62Correspondent(s,m?.correspondentId)?.name||'';}
function v62CorrespondentData(s,data,party){
 if(data.correspondentId===undefined)return {};
 let id=v60Clean(data.correspondentId),row=v62Correspondent(s,id);
 if(!row&&id!=='other')throw Error('Выберите корреспондента из списка или вариант «Другой корреспондент»');
 if(!v60Clean(party))throw Error(id==='owners'?'Укажите ФИО собственника или заявителя':'Укажите точное наименование корреспондента');
 if(id==='other'&&data.rememberCorrespondent==='on'){
  row=v62Correspondents(s).find(x=>v62Norm(x.name)===v62Norm(party));
  if(!row){s.officeCorrespondents??=[];let n=s.officeCorrespondents.length+1;while(v62Correspondent(s,'custom-'+n))n++;
   row={id:'custom-'+n,name:v60Clean(party),group:'Другие организации',aliases:[]};s.officeCorrespondents.push(row);
  }
  id=row.id;
 }
 return {correspondentId:id,correspondentName:row?.name||'Другой корреспондент',ownerObject:v60Clean(data.ownerObject)};
}
function v62ReplyCorrespondent(s,m,data,party){
 if(data.correspondentId!==undefined)return v62CorrespondentData(s,data,party);
 return party===m.party?{correspondentId:m.correspondentId||'',correspondentName:m.correspondentName||'',ownerObject:m.ownerObject||''}:{};
}
function v62UpdateCorrespondent(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);
 if(!v60Clerk(actor,s,v60DateAt(at))||!(m.direction==='incoming'&&!['approved','sent','closed','deliveryFailed'].includes(m.flow)||m.direction==='outgoing'&&m.flow==='draft'))throw Error('Корреспондента уточняет Карпенко до утверждения исходящего ответа');
 const party=v60Clean(data.party);if(!party)throw Error('Укажите ФИО или точное наименование');
 const previous=m.party,fields=v62CorrespondentData(s,data,party);Object.assign(m,fields);m.party=party;
 v60Log(m,actor,'Уточнён корреспондент документа',at,previous+' → '+party+' · '+fields.correspondentName,s);return m;
}
