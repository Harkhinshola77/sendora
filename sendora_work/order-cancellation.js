import { supabase } from "/js/supabase.js";

const modal=document.getElementById("order-modal");
const form=document.getElementById("order-update-form");
const orderId=document.getElementById("modal-order-id");
const status=document.getElementById("modal-status");
const info=document.getElementById("modal-info");
const errorNode=document.getElementById("modal-error");

if(modal&&form&&orderId&&status&&info){
  const filter=document.getElementById("order-filter");
  if(filter&&!filter.querySelector('option[value="cancelled"]')){
    const option=document.createElement("option");
    option.value="cancelled";
    option.textContent="Cancelled";
    filter.appendChild(option);
  }

  const cancelButton=document.createElement("button");
  cancelButton.type="button";
  cancelButton.id="admin-cancel-order";
  cancelButton.textContent="Cancel order & refund wallet";
  cancelButton.hidden=true;
  cancelButton.style.cssText="width:100%;border:1px solid #b94b43;background:#3a2021;color:#ffb4aa;border-radius:9px;padding:12px;font:800 12px 'DM Sans',sans-serif;margin-top:10px;cursor:pointer";
  const saveButton=document.getElementById("modal-save");
  if(saveButton)saveButton.insertAdjacentElement("afterend",cancelButton);

  function syncButton(){
    if(modal.hidden){cancelButton.hidden=true;return;}
    const paymentText=(info.children[1]?.textContent||"").trim().toLowerCase();
    const currentStatus=status.value;
    cancelButton.hidden=!(paymentText.startsWith("successful")&&["confirmed","processing"].includes(currentStatus));
  }

  new MutationObserver(syncButton).observe(modal,{attributes:true,attributeFilter:["hidden"]});
  status.addEventListener("change",syncButton);
  const observer=new MutationObserver(syncButton);
  observer.observe(info,{childList:true,subtree:true,characterData:true});
  syncButton();

  cancelButton.addEventListener("click",async()=>{
    const id=orderId.value;
    if(!id)return;
    const reference=document.getElementById("modal-title")?.textContent||"this order";
    if(!window.confirm("Cancel "+reference+" and refund the full amount to the customer's Sendora wallet?\n\nThis cannot be reversed. Orders that have shipped or been delivered are not eligible."))return;
    cancelButton.disabled=true;
    cancelButton.textContent="Cancelling and refunding…";
    if(errorNode)errorNode.textContent="";
    try{
      const {data,error}=await supabase.functions.invoke("cancel-sendora-order",{
        body:{orderId:id,reason:"Cancelled by Sendora administrator"}
      });
      if(error){
        let detail=error.message;
        try{const body=await error.context?.json();if(body?.error)detail=body.error;}catch{}
        throw new Error(detail||"Could not cancel this order.");
      }
      if(!data?.success)throw new Error(data?.error||"Could not cancel this order.");
      window.alert(data.alreadyCancelled?"This order was already cancelled and refunded.":"Order cancelled. The full amount has been refunded to the customer's Sendora wallet.");
      modal.hidden=true;
      document.getElementById("refresh-btn")?.click();
    }catch(err){
      if(errorNode)errorNode.textContent=err?.message||"Could not cancel this order.";
    }finally{
      cancelButton.disabled=false;
      cancelButton.textContent="Cancel order & refund wallet";
      syncButton();
    }
  });
}