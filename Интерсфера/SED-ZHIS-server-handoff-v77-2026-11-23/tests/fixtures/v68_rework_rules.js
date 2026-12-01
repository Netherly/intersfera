// Current rework instructions are separate from the chronological request history.
function v68CurrentRework(r){
 if(!r)return null;
 if(r.currentRework)return r.currentRework.active?r.currentRework:null;
 if(['Ответ предоставлен','Ответ принят'].includes(r.status))return null;
 const history=r.history||[];let returned=-1,replied=-1;
 for(let i=0;i<history.length;i++){if(/^Возвращено на доработку:\s*/.test(history[i].text||''))returned=i;if(/^Ответ предоставлен:\s*/.test(history[i].text||''))replied=i;}
 if(returned<0||returned<replied)return null;
 const h=history[returned];return {text:h.text.replace(/^Возвращено на доработку:\s*/,''),actorName:h.actor,at:h.date,active:true,legacy:true};
}
function v68RememberRework(r,text,actor,at){
 const value=String(text||'').trim();if(!value||value.length>3500)throw Error('Укажите, что требуется исправить');
 r.reworkNotes??=[];const note={text:value,actor,at,round:r.reworkNotes.length+1};
 r.reworkNotes.push(structuredClone(note));r.currentRework={...note,active:true};
}
function v68CompleteRework(r,at){if(r.currentRework)r.currentRework={...r.currentRework,active:false,completedAt:at};}
function v68ArchiveReply(r,at){
 if(!r.reply&&!r.replyFiles?.length)return;
 r.replyVersions??=[];r.replyVersions.push({text:r.reply||'',files:structuredClone(r.replyFiles||[]),at,actor:r.recipient});
}

