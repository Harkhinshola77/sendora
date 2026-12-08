import { supabase } from "/js/supabase.js";
const form=document.getElementById("track-form"), input=document.getElementById("order-reference"), submit=document.getElementById("track-submit"), errorNode=document.getElementById("track-error"), signin=document.getElementById("track-signin"), result=document.getElementById("track-result");
const money=kobo=>"₦"+(Number(kobo||0)/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=value=>value?new Date(value).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"}):"Not updated yet";
const stages=[["confirmed","Order confirmed","Your payment was received and the order is saved."],["processing","Preparing your order","Your order is being prepared for fulfilment."],["packed","Packed","Your order has been packed and is awaiting dispatch."],["dispatched","Dispatched","Your order has been handed to the courier."],["out_for_delivery","Out for delivery","Your order is with the delivery driver."],["delivered","Delivered","Your order has been delivered."]];
let trackingRefreshTimer=null;
function renderOrder(order){
 const state=order.fulfillment_status||"confirmed";
 const cancelled=order.status==="cancelled"||state==="cancelled";
 const shipment=order.shipment||null;
 const stageState=shipment?.shipment_status&&shipment.shipment_status!=="pending"?shipment.shipment_status:(state==="shipped"?"dispatched":state);
 const activeIndex=cancelled?-1:stages.findIndex(stage=>stage[0]===stageState);
 const active=Math.max(0,activeIndex), items=Array.isArray(order.items)?order.items:[];
 const itemRows=items.map(item=>'<div class="track-item"><div><strong>'+esc(item.name||"Sendora gift")+'</strong><small>Product ID: '+esc(item.product_id||"Not available")+' · Qty '+Number(item.quantity||1)+'</small></div><b>'+money(item.line_total_kobo)+'</b></div>').join("");
 const timeline=cancelled
  ? '<div style="padding:16px;border:1px solid #b9e2ca;background:#e7f7ef;color:#18794e;border-radius:12px;font-size:13px;line-height:1.7"><strong>Order cancelled</strong><br>The full order amount has been refunded to your Sendora wallet. You can use the balance for another purchase.</div>'
  : stages.map((stage,index)=>{
    const complete=index<active, current=index===active;
    const className=complete?"complete":current?"current":"upcoming";
    const marker=complete?"✓":index+1;
    const progressLabel=complete?"Completed":current?"Current step":"Upcoming";
    return '<div class="track-step '+className+'" '+(current?'aria-current="step"':"")+'><span class="track-step-dot">'+marker+'</span><div class="track-step-copy"><div class="track-step-title"><strong>'+stage[1]+'</strong><span class="track-step-state">'+progressLabel+'</span></div><small>'+stage[2]+'</small></div></div>';
  }).join("");
 const updates=Array.isArray(order.updates)?order.updates:[];
 const updateRows=updates.length?updates.slice().reverse().map(update=>'<div class="track-update"><span class="track-update-dot">✓</span><div><strong>'+esc(update.title)+'</strong><p>'+esc(update.message)+'</p>'+(update.carrier||update.tracking_number?'<small>'+esc(update.carrier||"Carrier")+' · '+esc(update.tracking_number||"Tracking pending")+'</small>':"")+'<time>'+date(update.created_at)+'</time></div></div>').join(""):'<p class="track-no-updates">Your order updates will appear here as Sendora processes your delivery.</p>';
 const progressTitle=cancelled?"Order cancelled — wallet refunded":(stages[active]?.[1]||"Preparing your order");
 const cancelReason=cancelled&&order.cancellation_reason?'<p style="font-size:11px;color:#687386;margin:10px 0">Reason: '+esc(order.cancellation_reason)+'</p>':"";
 result.innerHTML='<div class="track-order-head"><div><span class="track-label">ORDER REFERENCE</span><h3>'+esc(order.reference)+'</h3><small>Order ID: '+esc(order.id)+'</small></div><span class="track-paid">'+(cancelled?"Cancelled · refunded":esc(order.status==="successful"?"Payment successful":order.status))+'</span></div>'+
 '<div class="track-meta"><div><small>Order date</small><strong>'+date(order.created_at)+'</strong></div><div><small>Current order status</small><strong>'+esc(progressTitle)+'</strong></div></div>'+
 (cancelled?cancelReason:'<div class="track-progress-heading"><strong>Delivery progress</strong><span>Step '+(active+1)+' of '+stages.length+'</span></div><div class="track-timeline" aria-label="Order delivery progress">'+timeline+'</div>')+
 '<section class="track-updates"><h4>Order updates</h4>'+updateRows+'</section><h4>Items in your order</h4>'+(itemRows||"<p>No item details were saved for this order.</p>")+
 '<div class="track-total"><span>'+(cancelled?"Original order total":"Total paid")+'</span><strong>'+money(order.amount_kobo)+'</strong></div>'+
 (shipment||order.carrier||order.tracking_number?'<div class="track-shipping"><strong>Shipping details</strong><p>'+esc(shipment?.courier_name||order.carrier||"Courier pending")+' · '+esc(shipment?.tracking_number||order.tracking_number||"Tracking number pending")+'</p>'+(shipment?.service_type?'<p>Service: '+esc(shipment.service_type)+'</p>':"")+(shipment?.tracking_url?'<p><a href="'+esc(shipment.tracking_url)+'" target="_blank" rel="noopener noreferrer">Track with courier ↗</a></p>':"")+(shipment?.estimated_delivery_at?'<p>Estimated delivery: '+date(shipment.estimated_delivery_at)+'</p>':"")+(shipment?.delivered_to?'<p>Received by: '+esc(shipment.delivered_to)+'</p>':"")+(shipment?.delivery_confirmation?'<p>Delivery confirmation: '+esc(shipment.delivery_confirmation)+'</p>':"")+(shipment?.proof_note?'<p>Delivery note: '+esc(shipment.proof_note)+'</p>':"")+(shipment?.proof_url?'<p><a href="'+esc(shipment.proof_url)+'" target="_blank" rel="noopener noreferrer">View proof of delivery ↗</a></p>':"")+(shipment?.delivered_at?'<p>Delivered: '+date(shipment.delivered_at)+'</p>':"")+'</div>':"")+
 '<div class="track-updated">Last updated: '+date(order.updated_at)+'</div>';
 result.hidden=false;
}
let lastAutoSubmittedReference = "";
const signInLink = signin.querySelector("a");
function syncSignInReturn(){
 const ref=input.value.trim().toUpperCase();
 if(signInLink&&/^SDR-[A-F0-9]{32}$/.test(ref))signInLink.href="/login.html?returnTo="+encodeURIComponent("/track-order.html?reference="+ref);
}
input.addEventListener("input",syncSignInReturn);
(async()=>{
 const {data:{session}}=await supabase.auth.getSession();
 signin.hidden=Boolean(session);
 const ref=new URLSearchParams(location.search).get("reference");
 if(ref){input.value=ref.toUpperCase();syncSignInReturn();if(session){lastAutoSubmittedReference=input.value;form.requestSubmit();}}
 supabase.auth.onAuthStateChange((event,next)=>{
  signin.hidden=Boolean(next);
  if(next&&event==="SIGNED_IN"&&input.value&&input.value!==lastAutoSubmittedReference){lastAutoSubmittedReference=input.value;form.requestSubmit();}
 });
})();
form.addEventListener("submit",async event=>{
 event.preventDefault();errorNode.textContent="";result.innerHTML="";result.hidden=true;
 const reference=input.value.trim().toUpperCase();
 if(!/^SDR-[A-F0-9]{32}$/.test(reference)){errorNode.textContent="Please enter the full order reference, starting with SDR-.";return;}
 const {data:{session}}=await supabase.auth.getSession();
 if(!session){signin.hidden=false;errorNode.textContent="Please sign in first.";return;}
 submit.disabled=true;submit.textContent="Checking…";
 try{
  const {data,error}=await supabase.functions.invoke("track-order",{body:{reference}});
  if(error){let detail=error.message;try{const body=await error.context?.json();if(body?.error)detail=body.error;}catch{}throw new Error(detail||"We couldn't retrieve this order.");}
  if(!data?.success||!data.order)throw new Error(data?.error||"We couldn't find this order.");
  renderOrder(data.order);
  if(!trackingRefreshTimer)trackingRefreshTimer=setInterval(()=>{if(document.visibilityState==="visible"&&!submit.disabled&&input.value.trim())form.requestSubmit();},45000);
 }catch(error){errorNode.textContent=error?.message||"We couldn't retrieve this order. Please try again.";}
 finally{submit.disabled=false;submit.textContent="Find order";}
});