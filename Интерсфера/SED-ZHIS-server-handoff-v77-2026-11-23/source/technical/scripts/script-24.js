
// --- v44: one warehouse action button, read-only movement filtering ---
const v44RenderWarehouse=renderWarehouse;
renderWarehouse=function(){v44RenderWarehouse();$('#warehouseMovementTypeLabel').classList.toggle('hidden',warehouseTab!=='all')};
$('#warehouseMovementTypeFilter').addEventListener('change',()=>{if(warehouseTab==='all')renderWarehouse()});
$('#warehouseActionOpen').onclick=()=>$('#warehouseActionDialog').showModal();
$('#warehouseActionClose').onclick=()=>$('#warehouseActionDialog').close();
$('#warehouseActionDialog').addEventListener('click',e=>{
 const b=e.target.closest('[data-warehouse-action]'); if(!b)return;
 const kind=b.dataset.warehouseAction;$('#warehouseActionDialog').close();
 if(kind==='receipt'){$('#newReceipt').click();return}
 if(kind==='catalog'){$('#newCatalogItem').click();return}
 if(kind==='issue'||kind==='return'){$('#newMovement').click();$('#moveType').value=kind;$('#moveType').dispatchEvent(new Event('change',{bubbles:true}));return}
});
// --- end v44 ---
