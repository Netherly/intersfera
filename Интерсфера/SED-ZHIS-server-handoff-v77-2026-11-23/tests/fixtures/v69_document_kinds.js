const V63_DOCUMENT_KINDS=['Заявление','Жалоба','Запрос','Требование','Представление','Предписание','Уведомление','Претензия','Исковое заявление','Ответ на обращение','Ответ на запрос','Отзыв на иск','Сопроводительное письмо','Акт','Договор','Протокол'];
function v63ReadKind(data,fallback=''){
 if(data.documentKindChoice===undefined)return fallback;
 const choice=v60Clean(data.documentKindChoice),kind=choice==='other'?v60Clean(data.documentKindCustom):choice;
 if(!kind||kind.length>120||choice!=='other'&&!V63_DOCUMENT_KINDS.includes(choice))throw Error('Выберите вид документа или укажите его вручную (до 120 символов)');
 return kind;
}
function v63SetKind(s,id,data,actor,at,rev){
 const m=v60Editable(s,id,actor,rev);
 if(!v60Clerk(actor,s,v60DateAt(at))||!(m.direction==='incoming'&&!['approved','sent','closed','deliveryFailed'].includes(m.flow)||m.direction==='outgoing'&&m.flow==='draft'))throw Error('Вид документа уточняет Карпенко до утверждения исходящего ответа');
 const previous=m.documentKind||'Не указан',kind=v63ReadKind(data);m.documentKind=kind;
 v60Log(m,actor,'Уточнён вид документа',at,previous+' → '+kind,s);return m;
}
function v63KindFields(value=''){
 const custom=!!value&&!V63_DOCUMENT_KINDS.includes(value);
 return `<label>Вид документа<select name="documentKindChoice" data-o63-kind required><option value="" disabled ${!value?'selected':''}>Выберите вид документа</option>${V63_DOCUMENT_KINDS.map(kind=>`<option value="${esc(kind)}" ${kind===value?'selected':''}>${esc(kind)}</option>`).join('')}<option value="other" ${custom?'selected':''}>Другой вид — указать вручную</option></select></label><label data-o63-custom-label ${custom?'':'hidden'}>Вид документа вручную<input name="documentKindCustom" maxlength="120" placeholder="Введите название вида документа" value="${custom?esc(value):''}" ${custom?'required':'disabled'}></label>`;
}
function v63SyncKind(form){
 const select=form.querySelector('[data-o63-kind]');if(!select)return;
 const custom=select.value==='other',input=form.querySelector('[name=documentKindCustom]');
 form.querySelector('[data-o63-custom-label]').hidden=!custom;input.disabled=!custom;input.required=custom;
}
