// Keep dashboard, open order card and packet dialog on the same next step.
(() => {
  const q=s=>document.querySelector(s);
  const order=id=>(DEMO.documents||[]).find(o=>o.type==='order'&&String(o.id)===String(id));
  function openNext(id) {
    const o=order(id); if(!o)return toast('Наряд не найден');
    const next=v77ClerkOrderStep(DEMO,o);
    const packet=q('#executorPacketDialog');if(packet.open)packet.close();
    if(next.kind==='intake') {
      if(!hasPermission(DEMO,demoRole,'materials.return'))return toast('Приём результата доступен делопроизводителю ТО или уполномоченному заместителю.');
      return openVisit(o.id);
    }
    return showOrderCard(o.id);
  }
  const beforeVersions=renderPacketVersions;
  renderPacketVersions=function() {
    const result=beforeVersions();
    const o=order(packetOrderId), button=q('#packetVersions [data-packet-issue]');
    if(o&&button) {
      const current=(DEMO.executorPackets||[]).find(p=>String(p.id)===button.dataset.packetIssue);
      const next=v77ClerkOrderStep(DEMO,o);
      if(current?.status==='issued'&&['intake','review','closed'].includes(next.kind)) {
        button.removeAttribute('data-packet-issue');button.dataset.v77PacketNext=String(o.id);
        button.textContent=next.label;
        button.disabled=next.kind==='intake'&&!hasPermission(DEMO,demoRole,'materials.return');
        let status=q('#v77PacketStatus');
        if(!status){status=document.createElement('p');status.id='v77PacketStatus';status.setAttribute('role','status');q('#packetVersions .panel').append(status);}
        status.textContent=next.status;
      }
    }
    window.renderClerk?.();return result;
  };
  q('#packetVersions').addEventListener('click',e=>{const b=e.target.closest('[data-v77-packet-next]');if(b)openNext(b.dataset.v77PacketNext);});
  for(const id of ['executorPacketDialog','visitDialog','simpleReview','orderCardDialog'])q('#'+id)?.addEventListener('close',()=>{
    window.renderClerk?.();
    if(id==='executorPacketDialog'&&q('#orderCardDialog').open&&order(openedOrder))showOrderCard(openedOrder);
  });
  window.renderClerk?.();
})();
