import { supabase } from "/js/supabase.js";
const list=document.getElementById("orders-list"), count=document.getElementById("orders-count"), signin=document.getElementById("orders-signin"), errorNode=document.getElementById("orders-error");
const money=kobo=>"₦"+(Number(kobo||0)/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=value=>value?new Date(value).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"}):"Date unavailable";
function statusLabel(value){return ({confirmed:"Confirmed",processing:"Processing",packed:"Packed",dispatched:"Dispatched",out_for_delivery:"Out for delivery",shipped:"Shipped",delivered:"Delivered",cancelled:"Cancelled",refunded:"Refunded"})[value]||"Order update pending";}
function render(orders){
 count.textContent=orders.length+" "+(orders.length===1?"purchase":"purchases");
 if(!orders.length){list.innerHTML='<div class="orders-empty"><span>🎁</span><h3>Your order history is empty</h3><p>When you place an order, it will appear here.</p><a href="/shop.html">Find a thoughtful gift</a></div>';return;}
 list.innerHTML=orders.map(order=>{
  const items=Array.isArray(order.items)?order.items:[];
  const preview=items.slice(0,3).map(item=>'<div class="orders-item"><span>'+esc(item.name||"Sendora gift")+' <small>× '+Number(item.quantity||1)+'</small></span><b>'+money(item.line_total_kobo)+'</b></div>').join("");
  const extra=items.length>3?'<p class="orders-more">+'+(items.length-3)+' more item(s)</p>':"";
  const state=order.fulfillment_status||"confirmed";
  const trackingUrl="/track-order.html?reference="+encodeURIComponent(order.reference);
  const canCancel=order.status==="successful"&&["confirmed","processing"].includes(state);
  const cancelControl=canCancel
    ? '<div style="margin-top:13px"><button type="button" data-cancel-order="'+esc(order.id)+'" style="border:0;background:#fff0ed;color:#b54139;border-radius:22px;padding:10px 14px;font-weight:800;cursor:pointer;font-size:11px">Cancel order & refund to wallet</button></div>'
    : order.status==="cancelled"
      ? '<p style="font-size:11px;line-height:1.6;color:#18794e;margin:12px 0 0;padding:10px 12px;background:#e7f7ef;border-radius:9px">Cancelled. The full refund has been credited to your Sendora wallet.</p>'
      : "";
  return '<article class="orders-card"><div class="orders-card-top"><div><small class="orders-ref-label">ORDER REFERENCE</small><strong class="orders-ref">'+esc(order.reference)+'</strong><span class="orders-date">'+date(order.created_at)+'</span></div><span class="orders-status status-'+esc(state)+'">'+statusLabel(state)+'</span></div><div class="orders-items">'+preview+extra+'</div><div class="orders-card-bottom"><div><small>'+(order.status==="cancelled"?"Original order total":"Total paid")+'</small><strong>'+money(order.amount_kobo)+'</strong></div><a href="'+trackingUrl+'">View order & track →</a></div>'+(order.carrier||order.tracking_number?'<p class="orders-shipping">'+esc(order.carrier||"Carrier")+' · '+esc(order.tracking_number||"Tracking number pending")+'</p>':"")+cancelControl+'</article>';
 }).join("");
}
async function load(){
 errorNode.textContent="";
 const {data:{session}}=await supabase.auth.getSession();
 signin.hidden=Boolean(session);
 if(!session){count.textContent="Sign in to see your purchases";return;}
 try{
  const {data,error}=await supabase.functions.invoke("order-history",{body:{}});
  if(error){let detail=error.message;try{const body=await error.context?.json();if(body?.error)detail=body.error;}catch{}throw new Error(detail||"Could not load order history.");}
  if(!data?.success)throw new Error(data?.error||"Could not load order history.");
  render(data.orders||[]);
  if(data.hasMore)count.textContent+=" · Showing your 100 most recent orders";
 }catch(err){errorNode.textContent=err?.message||"Could not load order history. Please try again.";}
}
list.addEventListener("click",async event=>{
 const button=event.target.closest("[data-cancel-order]");
 if(!button)return;
 const orderId=button.dataset.cancelOrder;
 if(!window.confirm("Cancel this order?\n\nThe order can only be cancelled before dispatch. The full amount will be refunded to your Sendora wallet, not your bank account."))return;
 button.disabled=true;
 button.textContent="Cancelling and refunding…";
 try{
  const {data,error}=await supabase.functions.invoke("cancel-sendora-order",{body:{orderId,reason:"Cancelled by customer"}});
  if(error){let detail=error.message;try{const body=await error.context?.json();if(body?.error)detail=body.error;}catch{}throw new Error(detail||"Could not cancel this order.");}
  if(!data?.success)throw new Error(data?.error||"Could not cancel this order.");
  window.alert(data.alreadyCancelled?"This order was already cancelled and refunded.":"Order cancelled. "+money(data.order?.amount_kobo)+" has been refunded to your Sendora wallet.");
  await load();
 }catch(err){
  errorNode.textContent=err?.message||"Could not cancel this order. Please try again.";
  button.disabled=false;
  button.textContent="Cancel order & refund to wallet";
 }
});
load();
supabase.auth.onAuthStateChange(()=>load());