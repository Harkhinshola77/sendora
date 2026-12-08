import { supabase } from "/js/supabase.js";
window.__sendoraAdminBooted = true;
const $=id=>document.getElementById(id);
const money=kobo=>"₦"+(Number(kobo||0)/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dt=v=>{if(!v)return "—";const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"}):"—";};
const lagosToday=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),12));};
let orders=[],customers=[],suppliers=[],procurement=[],promos=[],auditLogs=[],auditOffset=0,auditHasMore=false,currentUser=null,couriers=[],shipments=[];
let notificationTimer=null,notificationItems=[],notificationSeen=new Set();
const notificationDismissKey="sendora-admin-dismissed-v1",notificationSeenKey="sendora-admin-seen-v1";
const statuses={pending:"Awaiting packing",confirmed:"Confirmed",processing:"Preparing",packed:"Packed",dispatched:"Dispatched",out_for_delivery:"Out for delivery",shipped:"Dispatched",delivered:"Delivered",cancelled:"Cancelled"};
const sourcing={not_sourced:"Not sourced",sourcing:"Sourcing",supplier_ordered:"Supplier ordered",received:"Received",cancelled:"Cancelled"};
function showAuth(){ $("admin-loading").hidden=true;$("admin-auth").hidden=false;$("admin-app").hidden=true;$("admin-denied").hidden=true; }
function showDenied(message){$("admin-loading").hidden=true;$("admin-auth").hidden=true;$("admin-app").hidden=true;$("admin-denied").hidden=false;$("admin-denied-message").textContent=message;}
function emailBadge(o){const s=o.confirmation_email_status||"pending";const label=s==="sent"?"Sent":s==="failed"?"Failed":s==="sending"?"Sending":"Pending";return '<span class="admin-badge '+esc(s)+'">'+label+'</span>';}

function readStoredSet(key){try{return new Set(JSON.parse(localStorage.getItem(key)||"[]"));}catch{return new Set();}}
function writeStoredSet(key,set){try{localStorage.setItem(key,JSON.stringify(Array.from(set).slice(-300)));}catch{}}
function renderAdminNotifications(){
 const panel=$("admin-notification-panel"),list=$("admin-notification-list"),badge=$("admin-notification-count");
 if(!panel||!list||!badge)return;
 const dismissed=readStoredSet(notificationDismissKey);
 const visible=notificationItems.filter(x=>!dismissed.has(x.key));
 badge.textContent=visible.length>99?"99+":String(visible.length);badge.hidden=visible.length===0;
 $("admin-notification-summary").textContent=visible.length?visible.length+" item"+(visible.length===1?"":"s")+" need your attention":"You're all caught up";
 list.innerHTML=visible.length?visible.map(x=>'<button type="button" class="admin-notification-item '+(x.type==="support"?"support":"order")+'" data-notification="'+esc(x.key)+'"><span class="admin-notification-icon">'+(x.type==="support"?"✉":"▤")+'</span><span class="admin-notification-copy"><b>'+esc(x.title)+'</b><small>'+esc(x.detail)+'</small><time>'+dt(x.created_at)+'</time></span><span class="admin-notification-arrow">›</span></button>').join(""):'<p class="admin-notification-empty">No new orders or unread support messages.</p>';
}
async function refreshAdminNotifications(){
 const since=new Date(Date.now()-24*60*60*1000).toISOString();
 const [ordersResult,supportResult]=await Promise.all([
  api({action:"recent_activity",since}),
  supabase.functions.invoke("customer-support",{body:{action:"admin_notifications"}})
 ]);
 if(supportResult.error)throw supportResult.error;
 if(!supportResult.data?.success)throw new Error(supportResult.data?.error||"Could not check support messages.");
 const next=[
  ...(ordersResult.orders||[]).map(o=>({key:"order:"+o.id,type:"order",id:o.id,title:"New customer order",detail:(o.reference||"Order")+" · "+money(o.amount_kobo)+" · "+String(o.status||"pending"),created_at:o.created_at})),
  ...(supportResult.data.notifications||[]).map(m=>({key:"support:"+m.id,type:"support",id:m.conversation_id,messageId:m.id,title:"New support message",detail:(m.customer_email||"Customer")+" · "+(m.subject||"Support request"),created_at:m.created_at,message:m.message}))
 ].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 const dismissed=readStoredSet(notificationDismissKey),seen=readStoredSet(notificationSeenKey);
 if(!window.__sendoraNotificationsInitialised){
  next.forEach(x=>seen.add(x.key));window.__sendoraNotificationsInitialised=true;
 }else{
  next.forEach(x=>{
   if(!seen.has(x.key)&&typeof Notification!=="undefined"&&Notification.permission==="granted"){
    try{new Notification(x.title,{body:x.detail,tag:x.key});}catch{}
   }
   seen.add(x.key);
  });
 }
 writeStoredSet(notificationSeenKey,seen);
 notificationItems=next.filter(x=>!dismissed.has(x.key));
 renderAdminNotifications();
}
function startNotificationPolling(){
 if(notificationTimer)return;
 refreshAdminNotifications().catch(()=>{$("admin-notification-summary").textContent="Activity check unavailable. We'll try again shortly.";});
 notificationTimer=setInterval(()=>{if(!document.hidden)refreshAdminNotifications().catch(()=>{});},45000);
}
function dismissAdminNotifications(){
 const dismissed=readStoredSet(notificationDismissKey);notificationItems.forEach(x=>dismissed.add(x.key));writeStoredSet(notificationDismissKey,dismissed);notificationItems=[];renderAdminNotifications();
}
function openAdminNotification(key){
 const item=notificationItems.find(x=>x.key===key);if(!item)return;
 $("admin-notification-panel").hidden=true;$("admin-notification-toggle").setAttribute("aria-expanded","false");
 if(item.type==="order"){const dismissed=readStoredSet(notificationDismissKey);dismissed.add(item.key);writeStoredSet(notificationDismissKey,dismissed);notificationItems=notificationItems.filter(x=>x.key!==item.key);renderAdminNotifications();$("admin-orders").scrollIntoView({behavior:"smooth"});openOrder(item.id);}
 else{$("admin-support").scrollIntoView({behavior:"smooth"});const frame=document.querySelector(".admin-support-frame");if(frame?.contentWindow)frame.contentWindow.postMessage({type:"sendora:open-support",conversationId:item.id},location.origin);}
}
$("admin-notification-toggle").addEventListener("click",()=>{const panel=$("admin-notification-panel"),open=panel.hidden;panel.hidden=!open;$("admin-notification-toggle").setAttribute("aria-expanded",String(open));if(open)refreshAdminNotifications().catch(()=>{});});
$("admin-notification-clear").addEventListener("click",dismissAdminNotifications);
$("admin-notification-list").addEventListener("click",e=>{const b=e.target.closest("[data-notification]");if(b)openAdminNotification(b.dataset.notification);});
$("admin-desktop-alerts").addEventListener("click",async()=>{if(typeof Notification==="undefined"){ $("admin-notification-summary").textContent="Desktop notifications are not supported by this browser.";return;}const permission=await Notification.requestPermission();$("admin-notification-summary").textContent=permission==="granted"?"Desktop alerts enabled while the dashboard is open.":"Desktop alerts were not enabled.";});

function renderAnalytics(){
 const dayKey=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
 const now=new Date();
 const today=lagosToday();
 const days=[];for(let i=6;i>=0;i--){const d=new Date(today);d.setUTCDate(d.getUTCDate()-i);days.push(d);}
 const keys=days.map(dayKey),paid=orders.filter(o=>o.status==="successful");
 const totals=keys.map(k=>paid.filter(o=>o.created_at&&Number.isFinite(Date.parse(o.created_at))&&dayKey(new Date(o.created_at))===k).reduce((s,o)=>s+Number(o.amount_kobo||0),0));
 const max=Math.max(1,...totals);
 $("analytics-revenue-total").textContent=money(totals.reduce((a,b)=>a+b,0));
 $("analytics-revenue-count").textContent=paid.filter(o=>o.created_at&&Number.isFinite(Date.parse(o.created_at))&&keys.includes(dayKey(new Date(o.created_at)))).length+" successful payments";
 $("analytics-revenue-chart").innerHTML=days.map((d,i)=>'<div class="admin-revenue-day"><div class="admin-revenue-track"><div class="admin-revenue-bar" style="height:'+Math.max(totals[i]>0?4:0,Math.round(totals[i]/max*100))+'%" title="'+money(totals[i])+'"></div></div><span>'+d.toLocaleDateString("en-NG",{weekday:"short",timeZone:"Africa/Lagos"})+'</span><small>'+(totals[i]?money(totals[i]):"—")+'</small></div>').join("");
 const labels=[["confirmed","Confirmed"],["processing","Processing"],["shipped","Shipped"],["delivered","Delivered"]];
 const counts=labels.map(([key,label])=>({key,label,count:orders.filter(o=>o.fulfillment_status===key).length}));
 const total=counts.reduce((s,x)=>s+x.count,0);
 $("analytics-fulfilment-total").textContent=total+" orders";
 $("analytics-status-chart").innerHTML=counts.map(x=>'<div class="admin-status-row"><div><span>'+x.label+'</span><strong>'+x.count+'</strong></div><div class="admin-status-track"><i class="status-'+x.key+'" style="width:'+(total?Math.round(x.count/total*100):0)+'%"></i></div></div>').join("")+(total===0?'<p class="admin-empty">No fulfilment records to chart yet.</p>':"");
}


function renderCustomerInsights(){
 const paid=orders.filter(o=>o.status==="successful");
 const byCustomer=new Map();
 paid.forEach(o=>{if(!o.user_id)return;const entry=byCustomer.get(o.user_id)||{count:0,first:null};entry.count++;const time=o.created_at?new Date(o.created_at).getTime():null;if(Number.isFinite(time)&&(entry.first===null||time<entry.first))entry.first=time;byCustomer.set(o.user_id,entry);});
 const buyerCount=byCustomer.size,repeatCount=Array.from(byCustomer.values()).filter(x=>x.count>1).length;
 const rate=buyerCount?Math.round(repeatCount/buyerCount*100):0;
 $("insight-repeat-rate").textContent=rate+"%";
 $("insight-repeat-caption").textContent=repeatCount+" of "+buyerCount+" paying customers have placed more than one successful order";
 $("insight-repeat-bar").style.width=rate+"%";
 const dayKey=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
 const today=lagosToday(),days=[];
 for(let i=6;i>=0;i--){const d=new Date(today);d.setUTCDate(d.getUTCDate()-i);days.push(d);}
 const keys=days.map(dayKey);
 const firstByDay=keys.map(k=>Array.from(byCustomer.values()).filter(x=>x.first!==null&&dayKey(new Date(x.first))===k).length);
 $("insight-new-customers").textContent=firstByDay.reduce((a,b)=>a+b,0);
 const max=Math.max(1,...firstByDay);
 $("insight-acquisition-chart").innerHTML=days.map((d,i)=>'<div class="admin-acquisition-day"><i style="height:'+Math.max(firstByDay[i]?5:0,Math.round(firstByDay[i]/max*100))+'%" title="'+firstByDay[i]+' new paying customers"></i><span>'+d.toLocaleDateString("en-NG",{weekday:"short",timeZone:"Africa/Lagos"})+'</span></div>').join("");
 const gifts=new Map();
 paid.forEach(o=>(Array.isArray(o.items)?o.items:[]).forEach(item=>{
  const name=String(item.name||"Gift").trim()||"Gift";
  const key=String(item.product_id||name).toLowerCase();
  const x=gifts.get(key)||{name,quantity:0};
  x.quantity+=Math.max(0,Number(item.quantity)||0);
  gifts.set(key,x);
 }));
 const top=Array.from(gifts.values()).sort((a,b)=>b.quantity-a.quantity).slice(0,5),topMax=Math.max(1,...top.map(x=>x.quantity));
 $("insight-top-gifts").innerHTML=top.length?top.map((x,i)=>'<div class="admin-top-gift"><div class="admin-top-gift-head"><span><b>'+ (i+1)+'.</b> '+esc(x.name)+'</span><strong>'+x.quantity+' sold</strong></div><div class="admin-insight-track"><i style="width:'+Math.round(x.quantity/topMax*100)+'%"></i></div></div>').join(""):'<p class="admin-chart-foot">No successful order items to rank yet.</p>';
}

function renderStats(stats){$("stat-orders").textContent=stats.orderCount;$("stat-revenue").textContent=money(stats.revenueKobo);$("stat-paid").textContent=stats.successfulPayments+" successful payments";$("stat-customers").textContent=stats.customerCount;$("stat-source").textContent=procurement.filter(p=>!["received","cancelled"].includes(p.procurement_status)).length;$("stat-profit").textContent=money(stats.confirmedProfitKobo);$("stat-profit-caption").textContent=Number(stats.completeCostOrders||0)+" of "+Number(stats.profitOrderCount||0)+" paid orders have complete costs";
const labels=[["confirmed","Confirmed"],["processing","Processing"],["shipped","Shipped"],["delivered","Delivered"]];
$("admin-progress").innerHTML=labels.map(([key,label])=>'<div class="admin-progress-item"><span>'+label+'</span><strong>'+Number(stats.byStatus?.[key]||0)+'</strong></div>').join("");}
function renderOrders(){
 const query=$("order-search").value.trim().toLowerCase(),filter=$("order-filter").value;
 const rows=orders.filter(o=>{const shipment=shipments.find(s=>s.order_id===o.id);const stage=shipment?.shipment_status||o.fulfillment_status||"confirmed";return (filter==="all"||stage===filter||(filter==="dispatched"&&stage==="shipped"&&!shipment))&&(!query||[o.reference,o.customer_email,o.id].some(v=>String(v||"").toLowerCase().includes(query)));});
 $("orders-body").innerHTML=rows.map(o=>{const shipment=shipments.find(s=>s.order_id===o.id);const stage=shipment?.shipment_status||o.fulfillment_status||"confirmed";return '<tr><td><strong>'+esc(o.reference)+'</strong><small>'+dt(o.created_at)+'</small></td><td>'+esc(o.customer_email)+'</td><td><strong>'+money(o.amount_kobo)+'</strong></td><td>'+(o.cost_complete?'<strong>'+money(o.estimated_profit_kobo)+'</strong>':'<span class="admin-muted">Incomplete</span>')+'</td><td><span class="admin-badge '+(o.status==="successful"?"sent":"failed")+'">'+esc(o.status)+'</span></td><td><span class="admin-badge status-'+esc(stage)+'">'+esc(statuses[stage]||stage)+'</span></td><td><button class="admin-manage" type="button" data-order="'+esc(o.id)+'">Manage</button></td></tr>';}).join("");
 $("orders-empty").hidden=rows.length>0;$("orders-limit").hidden=!window.adminTruncated;
}
function renderCustomers(){const q=$("customer-search").value.trim().toLowerCase();const rows=customers.filter(c=>[c.email,c.user_id].some(v=>String(v||"").toLowerCase().includes(q)));$("customers-body").innerHTML=rows.map(c=>'<tr><td><strong>'+esc(c.email||"Customer") +'</strong><small>'+esc(c.user_id)+'</small></td><td>'+Number(c.order_count||0)+'</td><td><strong>'+money(c.total_spent_kobo)+'</strong></td><td>'+money(c.wallet_balance_kobo)+'</td><td><button class="admin-manage" type="button" data-customer="'+esc(c.user_id)+'">View profile</button></td></tr>').join("")||'<tr><td colspan="5">No customers match this search.</td></tr>';$("customers-empty").hidden=rows.length>0;$("customers-limit").hidden=!window.adminTruncated;}
function openCustomer(id){const c=customers.find(x=>x.user_id===id);if(!c)return;const history=orders.filter(o=>o.user_id===id).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));const paid=history.filter(o=>o.status==="successful");const last=history[0];$("customer-modal-title").textContent=c.email||"Customer profile";$("customer-profile-summary").innerHTML='<div><span>Customer email</span><strong>'+esc(c.email||"—")+'</strong></div><div><span>Total orders</span><strong>'+Number(c.order_count||0)+'</strong></div><div><span>Total spent</span><strong>'+money(c.total_spent_kobo)+'</strong></div><div><span>Wallet balance</span><strong>'+money(c.wallet_balance_kobo)+'</strong></div><div><span>Successful orders in loaded history</span><strong>'+paid.length+'</strong></div><div><span>Most recent order</span><strong>'+(last?dt(last.created_at):"—")+'</strong></div>';$("customer-history-count").textContent=history.length+" loaded order"+(history.length===1?"":"s");$("customer-history").innerHTML=history.map(o=>{const items=(Array.isArray(o.items)?o.items:[]).map(i=>esc(i.name||"Gift")+" × "+Number(i.quantity||1)).join(", ")||"Order items unavailable";return '<article class="admin-customer-order"><div class="admin-customer-order-head"><strong>'+esc(o.reference||"Order")+'</strong><span class="admin-badge '+(o.status==="successful"?"sent":"failed")+'>'+esc(o.status||'unknown')+'</span></div><div class="admin-customer-order-meta"><span>'+dt(o.created_at)+'</span><strong>'+money(o.amount_kobo)+'</strong></div><p>'+items+'</p><small>Delivery: '+esc(statuses[o.fulfillment_status]||o.fulfillment_status||"—")+'</small></article>';}).join("")||'<p class="admin-empty">No order history is available in the currently loaded records.</p>';$("customer-history-note").textContent=window.adminTruncated?"This profile uses customer totals from the admin summary. The order list shows only matching orders within the latest 500 loaded records.":"Order history shown here is limited to records returned by the secured admin dashboard."; $("customer-modal").hidden=false;}
function renderPromos(){
  $("promos-body").innerHTML=promos.map(p=>{
    const expired=p.expires_at&&new Date(p.expires_at).getTime()<=Date.now();
    const exhausted=Number(p.redemption_count)>=Number(p.max_redemptions);
    const active=Boolean(p.is_active)&&!expired&&!exhausted;
    const state=active?"Active":expired?"Expired":exhausted?"Limit reached":"Inactive";
    return '<tr><td><strong>'+esc(p.code)+'</strong></td><td>'+money(p.reward_kobo)+'</td><td>'+Number(p.redemption_count||0)+' / '+Number(p.max_redemptions)+'</td><td>'+esc(p.expires_at?dt(p.expires_at):"No expiry")+'</td><td><span class="admin-badge '+(active?"sent":"failed")+'">'+state+'</span></td><td><button class="admin-manage" type="button" data-toggle-promo="'+esc(p.id)+'" data-active="'+String(active)+'" '+(exhausted||expired?"disabled":"")+'>'+(active?"Deactivate":"Activate")+'</button></td></tr>';
  }).join("");
  $("promos-empty").hidden=promos.length>0;
}
function renderAuditLogs(){
 const q=$("audit-search").value.trim().toLowerCase(),filter=$("audit-filter").value;
 const rows=auditLogs.filter(x=>(filter==="all"||x.entity_type===filter)&&(!q||[x.actor_email,x.action,x.entity_type,x.entity_reference,x.entity_id,JSON.stringify(x.details||{})].some(v=>String(v||"").toLowerCase().includes(q))));
 const labels={order_cancelled:"Order cancelled",order_fulfilment_updated:"Order fulfilment updated",promo_created:"Promo code created",promo_updated:"Promo code updated",paystack_deposit_reconciled:"Deposit reconciled",paystack_deposit_marked_failed:"Deposit marked failed",supplier_created:"Supplier created",supplier_updated:"Supplier updated",supplier_status_changed:"Supplier status changed",order_costs_updated:"Order costs updated",procurement_updated:"Procurement updated",inventory_item_saved:"Inventory item saved",inventory_stock_adjusted:"Inventory stock adjusted",fulfilment_email_test_sent:"Fulfilment email test sent"};
 $("audit-logs-body").innerHTML=rows.map(x=>{
  const details=x.details&&typeof x.details==="object"?x.details:{};
  const detailText=Object.entries(details).map(([k,v])=>k.replace(/_/g," ")+": "+(typeof v==="object"?JSON.stringify(v):String(v))).join(" · ");
  return '<tr><td>'+esc(dt(x.created_at))+'</td><td><strong>'+esc(x.actor_email||"Unknown admin")+'</strong><small>'+esc(x.actor_role||"")+'</small></td><td>'+esc(labels[x.action]||x.action.replace(/_/g," "))+'</td><td><strong>'+esc(x.entity_reference||x.entity_id||"—")+'</strong><small>'+esc(x.entity_type||"")+'</small></td><td><small class="audit-detail">'+esc(detailText||"—")+'</small></td></tr>';
 }).join("")||'<tr><td colspan="5">No matching activity found.</td></tr>';
 $("audit-logs-empty").hidden=rows.length>0;
 $("audit-load-more").hidden=!auditHasMore;
 $("audit-logs-status").textContent="Loaded "+auditLogs.length+" activity record"+(auditLogs.length===1?"":"s")+". Times are shown in Nigeria time.";
}
async function loadAuditLogs(reset=true){
 if(reset){auditLogs=[];auditOffset=0;auditHasMore=false;$("audit-logs-body").innerHTML='<tr><td colspan="5">Loading activity log…</td></tr>';}
 $("audit-refresh").disabled=true;
 try{
  const data=await api({action:"audit_logs",limit:50,offset:auditOffset});
  const batch=data.logs||[];
  auditLogs=reset?batch:auditLogs.concat(batch);
  auditOffset+=batch.length;auditHasMore=batch.length===50;
  renderAuditLogs();
 }catch(error){$("audit-logs-body").innerHTML='<tr><td colspan="5">Could not load the activity log. '+esc(error.message||"Please try again.")+'</td></tr>';$("audit-logs-status").textContent="Activity log unavailable.";}
 finally{$("audit-refresh").disabled=false;}
}
function renderSuppliers(){$("suppliers-body").innerHTML=suppliers.map(s=>'<tr><td><strong>'+esc(s.name)+'</strong><small>'+(s.website?'<a href="'+esc(s.website)+'" target="_blank" rel="noopener">Open supplier website ↗</a>':esc(s.contact_name||""))+'</small></td><td>'+esc(s.contact_name||"—")+'<small>'+esc(s.email||s.phone||"")+'</small></td><td>'+esc(s.marketplace||"—")+'</td><td>'+esc(s.country||"—")+'</td><td><span class="admin-badge '+(s.is_active?"sent":"failed")+'">'+(s.is_active?"Active":"Inactive")+'</span></td><td><button class="admin-manage" data-edit-supplier="'+esc(s.id)+'" type="button">Edit</button> <button class="admin-manage" data-toggle-supplier="'+esc(s.id)+'" data-active="'+String(s.is_active)+'" type="button">'+(s.is_active?"Disable":"Enable")+'</button></td></tr>').join("");
$("suppliers-empty").hidden=suppliers.length>0;}
function renderProcurement(){const q=$("procurement-search").value.trim().toLowerCase(),f=$("procurement-filter").value;
const rows=procurement.filter(p=>(f==="all"||p.procurement_status===f)&&(!q||[p.product_name,p.order_reference,p.customer_email,p.product_id].some(v=>String(v||"").toLowerCase().includes(q))));
$("procurement-body").innerHTML=rows.map(p=>'<tr><td><strong>'+esc(p.product_name)+'</strong><small>'+esc(p.order_reference)+' · '+esc(p.customer_email)+'</small><small>Product ID: '+esc(p.product_id||"—")+'</small></td><td>'+Number(p.quantity)+'</td><td>'+esc(p.supplier?.name||"Not assigned")+'</td><td>'+ (p.supplier_cost_kobo===null?"—":money(p.supplier_cost_kobo))+'</td><td><span class="admin-badge status-'+esc(p.procurement_status)+'">'+esc(sourcing[p.procurement_status]||p.procurement_status)+'</span></td><td><button class="admin-manage" type="button" data-procurement="'+esc(p.id)+'">Manage</button></td></tr>').join("");
$("procurement-empty").hidden=rows.length>0;
$("stat-source").textContent=procurement.filter(p=>!["received","cancelled"].includes(p.procurement_status)).length;}
async function api(body){const {data,error}=await supabase.functions.invoke("sendora-admin",{body});if(error){let message=error.message;try{const b=await error.context?.json();if(b?.error)message=b.error;}catch{}throw new Error(message);}if(!data?.success)throw new Error(data?.error||"Request failed.");return data;}

let inventoryItems=[],inventoryAlerts=[],inventoryMovements=[];
async function inventoryApi(body){const {data,error}=await supabase.functions.invoke("sendora-inventory",{body});if(error){let message=error.message;try{const b=await error.context?.json();if(b?.error)message=b.error;}catch{}throw new Error(message);}if(!data?.success)throw new Error(data?.error||"Inventory request failed.");return data;}
function renderInventory(){
 const q=$("inventory-search").value.trim().toLowerCase();
 const rows=inventoryItems.filter(x=>[x.product_name,x.product_id,x.variant_id,x.sku].some(v=>String(v||"").toLowerCase().includes(q)));
 $("inventory-items-body").innerHTML=rows.map(x=>'<tr><td><strong>'+esc(x.product_name)+'</strong><small>'+esc(x.product_id)+'</small>'+(x.variant_id?'<small>Variant: '+esc(x.variant_id)+'</small>':'<small>Product-wide stock</small>')+(x.sku?'<small>SKU: '+esc(x.sku)+'</small>':'')+'</td><td><strong>'+Number(x.on_hand).toLocaleString()+'</strong></td><td>'+Number(x.low_stock_threshold).toLocaleString()+'</td><td><span class="admin-badge '+(x.tracking_enabled?"sent":"pending")+'">'+(x.tracking_enabled?"Enabled":"Not tracked")+'</span></td><td><span class="admin-badge '+(x.status==="active"?"sent":"failed")+'">'+(x.status==="active"?"Active":"Inactive")+'</span></td><td><button class="admin-manage" type="button" data-edit-inventory="'+esc(x.id)+'">Edit</button> <button class="admin-manage" type="button" data-stock-add="'+esc(x.id)+'">Add stock</button> <button class="admin-manage" type="button" data-stock-return="'+esc(x.id)+'">Record return</button> <button class="admin-manage" type="button" data-stock-out="'+esc(x.id)+'">Mark out</button></td></tr>').join("")||'<tr><td colspan="6">No inventory items match this search.</td></tr>';
 $("inventory-empty").hidden=rows.length>0;
 const tracked=inventoryItems.filter(x=>x.tracking_enabled&&x.status==="active");
 $("inventory-tracked-count").textContent=tracked.length.toLocaleString();
 $("inventory-units-count").textContent=tracked.reduce((n,x)=>n+Number(x.on_hand||0),0).toLocaleString();
 $("inventory-low-count").textContent=inventoryAlerts.filter(x=>x.alert_type==="low_stock").length.toLocaleString();
 $("inventory-out-count").textContent=inventoryAlerts.filter(x=>x.alert_type==="out_of_stock").length.toLocaleString();
 $("inventory-alerts-body").innerHTML=inventoryAlerts.map(a=>'<tr><td><strong>'+esc(a.item?.product_name||"Product")+'</strong><small>'+esc(a.item?.product_id||"")+'</small></td><td><span class="admin-badge failed">'+(a.alert_type==="out_of_stock"?"Out of stock":"Low stock")+'</span></td><td>'+Number(a.current_quantity)+'</td><td>'+Number(a.threshold_quantity)+'</td><td>'+dt(a.created_at)+'</td></tr>').join("")||'<tr><td colspan="5">No open stock alerts.</td></tr>';
 $("inventory-alerts-empty").hidden=inventoryAlerts.length>0;
 $("inventory-movements-body").innerHTML=inventoryMovements.map(m=>'<tr><td>'+dt(m.created_at)+'</td><td><strong>'+esc(m.item?.product_name||"Product")+'</strong><small>'+esc(m.item?.product_id||"")+'</small></td><td>'+esc(m.movement_type.replace(/_/g," "))+'</td><td><strong class="'+(m.quantity_delta>0?"inventory-positive":"inventory-negative")+'">'+(m.quantity_delta>0?"+":"")+Number(m.quantity_delta)+'</strong></td><td>'+Number(m.new_quantity)+'</td><td><small>'+esc(m.order_reference||m.reason||m.actor_email||"—")+'</small></td></tr>').join("")||'<tr><td colspan="6">No stock movements recorded yet.</td></tr>';
}
async function loadInventory(){ $("inventory-status").textContent="Loading stock records and alerts…";const data=await inventoryApi({action:"admin_list"});inventoryItems=data.items||[];inventoryAlerts=data.alerts||[];inventoryMovements=data.movements||[];renderInventory();$("inventory-status").textContent="Inventory refreshed. Checkout deductions and eligible cancellation returns are automatic.";}
function resetInventoryForm(){$("inventory-form").reset();$("inventory-edit-id").value="";$("inventory-on-hand").value="0";$("inventory-threshold").value="3";$("inventory-tracking").checked=false;$("inventory-status-select").value="active";$("inventory-form-title").textContent="Add inventory item";$("inventory-save").textContent="Save inventory item";$("inventory-form-message").textContent="";$("inventory-product-id").disabled=false;$("inventory-variant-id").disabled=false;}
function editInventoryItem(id){const x=inventoryItems.find(i=>i.id===id);if(!x)return;$("inventory-edit-id").value=x.id;$("inventory-product-id").value=x.product_id;$("inventory-variant-id").value=x.variant_id||"";$("inventory-product-name").value=x.product_name;$("inventory-sku").value=x.sku||"";$("inventory-on-hand").value=String(x.on_hand);$("inventory-threshold").value=String(x.low_stock_threshold);$("inventory-tracking").checked=!!x.tracking_enabled;$("inventory-status-select").value=x.status;$("inventory-form-title").textContent="Edit inventory item";$("inventory-save").textContent="Save stock and settings";$("inventory-product-id").disabled=true;$("inventory-variant-id").disabled=true;$("inventory-form").scrollIntoView({behavior:"smooth",block:"center"});}
$("inventory-form").addEventListener("submit",async e=>{e.preventDefault();$("inventory-save").disabled=true;$("inventory-save").textContent="Saving…";$("inventory-form-message").textContent="";try{await inventoryApi({action:"admin_save_item",productId:$("inventory-product-id").value,variantId:$("inventory-variant-id").value,productName:$("inventory-product-name").value,sku:$("inventory-sku").value,onHand:Number($("inventory-on-hand").value),lowStockThreshold:Number($("inventory-threshold").value),trackingEnabled:$("inventory-tracking").checked,status:$("inventory-status-select").value});$("inventory-form-message").textContent="Inventory saved. A stock movement was recorded.";resetInventoryForm();await loadInventory();}catch(error){$("inventory-form-message").textContent=error.message||"Could not save inventory.";}finally{$("inventory-save").disabled=false;$("inventory-save").textContent=$("inventory-edit-id").value?"Save stock and settings":"Save inventory item";}});
$("inventory-reset").addEventListener("click",resetInventoryForm);
$("inventory-refresh").addEventListener("click",async()=>{const b=$("inventory-refresh");b.disabled=true;try{await loadInventory();}catch(e){$("inventory-status").textContent=e.message||"Could not refresh inventory.";}finally{b.disabled=false;}});
$("inventory-search").addEventListener("input",renderInventory);
$("inventory-items-body").addEventListener("click",async e=>{
 const edit=e.target.closest("[data-edit-inventory]"),add=e.target.closest("[data-stock-add]"),ret=e.target.closest("[data-stock-return]"),out=e.target.closest("[data-stock-out]");
 if(edit){editInventoryItem(edit.dataset.editInventory);return;}
 const itemId=add?.dataset.stockAdd||ret?.dataset.stockReturn||out?.dataset.stockOut;if(!itemId)return;
 const item=inventoryItems.find(x=>x.id===itemId);if(!item)return;
 try{
  if(add||ret){
   const raw=window.prompt("How many units "+(ret?"are being returned for ":"are being added to ")+item.product_name+"?","1");if(raw===null)return;
   const delta=Number(raw);if(!Number.isSafeInteger(delta)||delta<1){alert("Enter a positive whole number.");return;}
   const reason=window.prompt("Reason for this stock movement (optional):",ret?"Customer return received":"New stock received")||(ret?"Returned goods received":"Stock added by administrator");
   await inventoryApi({action:"admin_adjust_stock",itemId,delta,reason,movementType:ret?"return":"restock"});
  }else if(out){
   if(!window.confirm("Mark "+item.product_name+" as out of stock? This sets its quantity to zero and enables stock tracking."))return;
   await inventoryApi({action:"admin_save_item",productId:item.product_id,variantId:item.variant_id,productName:item.product_name,sku:item.sku,onHand:0,lowStockThreshold:item.low_stock_threshold,trackingEnabled:true,status:"active"});
  }
  await loadInventory();
 }catch(error){alert(error.message||"Could not update stock.");}
});

let businessAnalyticsReport = null;
let analyticsHandlersBound = false;
function analyticsDate(d){return d.toISOString().slice(0,10);}
function setAnalyticsPreset(value){
 const end=lagosToday();
 if(value==="custom")return;
 const days=Math.max(1,Number(value)||30);
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-(days-1));
 $("analytics-start").value=analyticsDate(start);
 $("analytics-end").value=analyticsDate(end);
}
function bindBusinessAnalytics(){
 if(analyticsHandlersBound)return;
 analyticsHandlersBound=true;
 $("analytics-preset").addEventListener("change",e=>setAnalyticsPreset(e.target.value));
 $("analytics-apply").addEventListener("click",loadBusinessAnalytics);
 $("analytics-export-pdf").addEventListener("click",()=>downloadBusinessReport("export_pdf"));
 $("analytics-export-xlsx").addEventListener("click",()=>downloadBusinessReport("export_excel"));
 const end=lagosToday();const start=new Date(end);start.setUTCDate(start.getUTCDate()-29);
 if(!$("analytics-start").value){$("analytics-start").value=analyticsDate(start);$("analytics-end").value=analyticsDate(end);}
}
async function invokeAnalytics(body){
 const {data,error}=await supabase.functions.invoke("sendora-analytics",{body});
 if(error){let message=error.message;try{const b=await error.context?.json();if(b?.error)message=b.error;}catch{}throw new Error(message);}
 if(!data?.success)throw new Error(data?.error||"Analytics request failed.");
 return data;
}
function renderBusinessAnalytics(report){
 businessAnalyticsReport=report;
 const s=report.summary||{};
 $("analytics-range-label").textContent=report.range.startDate+" — "+report.range.endDate;
 $("analytics-gross").textContent=money(s.grossSalesKobo);
 $("analytics-refunds").textContent=money(s.refundsKobo);
 $("analytics-net").textContent=money(s.netSalesKobo);
 $("analytics-orders").textContent=Number(s.paidOrderCount||0).toLocaleString();
 $("analytics-refunded-orders").textContent=Number(s.refundedOrderCount||0).toLocaleString()+" refunded orders";
 $("analytics-profit").textContent=money(s.profitOnCompleteOrdersKobo);
 $("analytics-cost-coverage").textContent=Number(s.completeCostOrders||0)+" of "+Number(s.profitOrderCount||0)+" orders fully costed ("+Number(s.costCoveragePercent||0)+"%)";
 $("analytics-costs").textContent=money(s.knownCostsKobo);
 $("analytics-today").textContent=money(s.dailySalesKobo);
 $("analytics-week").textContent=money(s.weeklySalesKobo);
 $("analytics-month").textContent=money(s.monthlySalesKobo);
 $("analytics-new-customers").textContent=Number(s.newCustomers||0).toLocaleString();
 $("analytics-returning-customers").textContent=Number(s.returningCustomers||0).toLocaleString();
 $("analytics-repeat-customers").textContent=Number(s.repeatCustomers||0).toLocaleString();
 $("analytics-customer-count").textContent=Number(s.totalCustomers||0).toLocaleString();
 const trend=report.trend||[],max=Math.max(1,...trend.map(x=>Math.max(0,Number(x.netKobo||0))));
 $("analytics-trend-title").textContent=(report.trendLabel||"Sales")+" sales";
 $("analytics-trend-count").textContent=trend.reduce((n,x)=>n+Number(x.orders||0),0)+" paid orders";
 $("analytics-trend-chart").innerHTML=trend.length?trend.map(x=>'<div class="admin-revenue-day"><div class="admin-revenue-track"><div class="admin-revenue-bar" style="height:'+Math.max(Number(x.netKobo)>0?3:0,Math.round(Math.max(0,Number(x.netKobo||0))/max*100))+'%" title="'+esc(money(x.netKobo))+'"></div></div><span>'+esc(x.key)+'</span><small>'+esc(money(x.netKobo))+'</small></div>').join(""):'<p class="admin-empty">No sales in this date range.</p>';
 const finance=[["Supplier costs",s.knownSupplierCostsKobo],["Fulfilment costs",s.knownDeliveryCostsKobo],["Total recorded costs",s.knownCostsKobo],["Profit on fully costed orders",s.profitOnCompleteOrdersKobo]];
 $("analytics-finance-breakdown").innerHTML=finance.map(x=>'<div class="admin-finance-row"><span>'+x[0]+'</span><strong>'+esc(money(x[1]))+'</strong></div>').join("")+'<div class="admin-finance-note">'+Number(s.missingCostOrders||0)+' order(s) excluded from profit because one or more costs are missing.</div>';
 const customers=report.topCustomers||[];
 $("analytics-customers-body").innerHTML=customers.length?customers.map(c=>'<tr><td><strong>'+esc(c.email||"Customer")+'</strong><small>'+esc(c.userId)+'</small></td><td>'+Number(c.orders||0)+'</td><td>'+money(c.grossSpendKobo)+'</td><td>'+money(c.refundsKobo)+'</td><td><strong>'+money(c.netSpendKobo)+'</strong></td><td><span class="admin-badge">'+(c.isNew?"New":c.isReturning?"Returning":"Repeat")+'</span></td><td>'+Number(c.lifetimeOrders||0)+'</td></tr>').join(""):'<tr><td colspan="7">No paying customers in this period.</td></tr>';
 const products=report.topProducts||[];
 $("analytics-products-body").innerHTML=products.length?products.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.productId)+'</small></td><td>'+Number(p.units||0)+'</td><td>'+money(p.revenueKobo)+'</td><td>'+money(p.supplierCostKobo)+'</td><td>'+Number(p.costedUnits||0)+' costed / '+Number(p.uncostedUnits||0)+' missing</td></tr>').join(""):'<tr><td colspan="5">No product sales in this period.</td></tr>';
 const slow=report.slowProducts||[];
 $("analytics-slow-body").innerHTML=slow.length?slow.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.productId)+'</small></td><td>'+Number(p.periodUnits||0)+'</td><td>'+Number(p.lifetimeUnits||0)+'</td><td>'+esc(p.lastSoldAt?dt(p.lastSoldAt):"—")+'</td></tr>').join(""):'<tr><td colspan="4">No historic products to compare.</td></tr>';
 const profitable=report.profitableProducts||[];
 $("analytics-profitable-body").innerHTML=profitable.length?profitable.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.productId)+'</small></td><td>'+Number(p.units||0)+'</td><td>'+money(p.revenueKobo)+'</td><td>'+money(p.supplierCostKobo)+'</td><td><strong>'+money(p.contributionKobo)+'</strong></td><td>'+Number(p.marginPercent||0).toFixed(2)+'%</td></tr>').join(""):'<tr><td colspan="6">No product has complete supplier-cost records for this period yet.</td></tr>';
}
async function loadBusinessAnalytics(){
 const message=$("analytics-message"),button=$("analytics-apply");
 const startDate=$("analytics-start").value,endDate=$("analytics-end").value;
 if(!startDate||!endDate||startDate>endDate){message.textContent="Choose a valid date range. The start date must not be after the end date.";return;}
 button.disabled=true;button.textContent="Loading…";message.textContent="Loading verified sales, refunds, customer and product data…";
 try{const data=await invokeAnalytics({action:"report",startDate,endDate});renderBusinessAnalytics(data.report);message.textContent="Report updated from verified payment, refund and recorded cost data. All dates use Nigeria time.";}
 catch(error){message.textContent=error.message||"Could not load analytics.";}
 finally{button.disabled=false;button.textContent="Apply dates";}
}
async function downloadBusinessReport(action){
 const startDate=$("analytics-start").value,endDate=$("analytics-end").value;
 if(!startDate||!endDate||startDate>endDate){$("analytics-message").textContent="Choose a valid date range before exporting.";return;}
 const button=$(action==="export_pdf"?"analytics-export-pdf":"analytics-export-xlsx");
 const original=button.textContent;button.disabled=true;button.textContent="Preparing…";
 try{
  const data=await invokeAnalytics({action,startDate,endDate});
  const file=data.file;if(!file?.base64)throw new Error("The report file was not returned.");
  const binary=atob(file.base64),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const blob=new Blob([bytes],{type:file.contentType});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=file.filename;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1500);
  $("analytics-message").textContent=(action==="export_pdf"?"PDF":"Excel")+" report prepared for "+startDate+" to "+endDate+".";
 }catch(error){$("analytics-message").textContent=error.message||"Could not export report.";}
 finally{button.disabled=false;button.textContent=original;}
}

async function loadLoyaltyAdmin(){const {data,error}=await supabase.functions.invoke("customer-loyalty",{body:{action:"admin_overview"}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not load loyalty settings.");const s=data.settings,m=data.metrics||{};$("loyalty-admin-accounts").textContent=Number(m.accounts||0).toLocaleString();$("loyalty-admin-referrals").textContent=Number(m.referrals||0).toLocaleString();$("loyalty-admin-orders").textContent=Number(m.successfulOrders||0).toLocaleString();$("loyalty-admin-outstanding").textContent=Number(m.pointsOutstanding||0).toLocaleString();$("loyalty-admin-redeemed").textContent=Number(m.pointsRedeemed||0).toLocaleString();$("loyalty-admin-reversed").textContent=Number(m.pointsReversed||0).toLocaleString();$("loyalty-admin-enabled").checked=s.enabled;$("loyalty-admin-earn").value=s.earn_points_per_1000_ngn;$("loyalty-admin-inviter").value=s.referral_inviter_points;$("loyalty-admin-friend").value=s.referral_friend_points;$("loyalty-admin-rate").value=s.points_per_naira;$("loyalty-admin-minimum").value=s.min_redeem_points;}

async function marketingInvoke(body){const {data,error}=await supabase.functions.invoke("sendora-marketing",{body});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Marketing request failed.");return data;}
async function loadMarketingAdmin(){
 const d=await marketingInvoke({action:"admin_list"});
 $("marketing-subscribers").textContent=Number(d.subscribers||0).toLocaleString();
 $("marketing-abandoned").textContent=Number((d.abandonedCarts||[]).length).toLocaleString();
 $("marketing-campaign-count").textContent=Number((d.campaigns||[]).length).toLocaleString();
 $("marketing-campaigns-body").innerHTML=(d.campaigns||[]).map(c=>'<tr><td><strong>'+esc(c.name)+'</strong><small>'+esc(c.subject)+'</small></td><td>'+esc(c.audience.replace(/_/g," "))+'</td><td>'+esc(c.status)+'</td><td>'+Number(c.sent_count||0)+'</td><td>'+Number(c.failed_count||0)+'</td><td>'+(c.status==="draft"?'<button class="admin-manage" type="button" data-marketing-test="'+esc(c.id)+'">Test preview</button> <button class="admin-manage" type="button" data-marketing-send="'+esc(c.id)+'">Send</button>':c.status==="failed"?'<button class="admin-manage" type="button" data-marketing-send="'+esc(c.id)+'">Retry send</button>':'—')+'</td></tr>').join("")||'<tr><td colspan="6">No campaigns created yet.</td></tr>';
 $("marketing-status").textContent="Loaded "+d.campaigns.length+" campaign(s) · "+d.subscribers+" opted-in subscriber(s).";
}
function marketingEscape(value){return String(value||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function openMarketingPreview(){
 const name=$("marketing-name").value.trim()||"Your campaign";
 const preheader=$("marketing-preheader").value.trim()||"Thoughtful gifts, delivered with care.";
 const subject=$("marketing-subject").value.trim()||"Campaign subject preview";
 const body=$("marketing-body").value.trim()||"<p>Your email message will appear here.</p>";
 const frame=$("marketing-preview-frame");
 const doc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+marketingEscape(subject)+'</title><style>body{margin:0;padding:24px;background:#fff8f1;font-family:Arial,sans-serif;color:#17243a}.mail{max-width:620px;margin:0 auto;background:#fff;border:1px solid #eee2d8;border-radius:16px;overflow:hidden}.head{background:#17243a;color:#fff;padding:26px}.brand{letter-spacing:3px;color:#f6b9a8;font-weight:bold}.head h1{font-size:24px;margin:18px 0 8px}.pre{color:#e6eaf0;margin:0}.content{padding:26px;line-height:1.7;overflow-wrap:anywhere}.foot{padding:16px 26px;color:#777;font-size:12px;border-top:1px solid #eee}</style></head><body><main class="mail"><header class="head"><div class="brand">SENDORA</div><h1>'+marketingEscape(name)+'</h1><p class="pre">'+marketingEscape(preheader)+'</p></header><section class="content">'+body+'</section><footer class="foot">You are receiving this email because you opted in to Sendora marketing updates.</footer></main></body></html>';
 frame.srcdoc=doc;
 const dlg=$("marketing-preview-dialog");
 if(typeof dlg.showModal==="function")dlg.showModal();else dlg.setAttribute("open","");
}
$("marketing-preview")?.addEventListener("click",openMarketingPreview);
$("marketing-preview-close")?.addEventListener("click",()=>{$("marketing-preview-dialog").close();});
$("marketing-preview-dialog")?.addEventListener("click",e=>{if(e.target===$("marketing-preview-dialog"))$("marketing-preview-dialog").close();});
const marketingForm=$("marketing-campaign-form");if(marketingForm)marketingForm.addEventListener("submit",async e=>{e.preventDefault();const b=$("marketing-create"),m=$("marketing-form-message");b.disabled=true;m.textContent="Saving campaign draft…";try{const d=await marketingInvoke({action:"create_campaign",name:$("marketing-name").value,subject:$("marketing-subject").value,preheader:$("marketing-preheader").value,bodyHtml:$("marketing-body").value,audience:$("marketing-audience").value});marketingForm.reset();m.textContent="Campaign draft saved. Review it in the campaign list before sending.";await loadMarketingAdmin();}catch(err){m.textContent=err.message||"Could not save campaign.";}finally{b.disabled=false;}});

$("marketing-referral-send")?.addEventListener("click",async()=>{if(!window.confirm("Send each opted-in customer an email containing their own referral code?"))return;const b=$("marketing-referral-send"),m=$("marketing-special-message");b.disabled=true;m.textContent="Sending referral invitations…";try{const d=await marketingInvoke({action:"send_referral_campaign"});m.textContent="Referral campaign finished. Sent: "+d.sent+" · Failed: "+d.failed+" · Skipped: "+d.skipped+".";}catch(e){m.textContent=e.message||"Referral campaign failed.";}finally{b.disabled=false;}});
$("marketing-promo-send")?.addEventListener("click",async()=>{const code=$("marketing-promo-code").value.trim().toUpperCase(),b=$("marketing-promo-send"),m=$("marketing-special-message");if(!code){m.textContent="Enter an active promo code first.";return;}if(!window.confirm("Email this promo code and its wallet reward to opted-in customers?"))return;b.disabled=true;m.textContent="Sending promo campaign…";try{const d=await marketingInvoke({action:"send_promo_campaign",promoCode:code});m.textContent="Promo campaign finished. Sent: "+d.sent+" · Failed: "+d.failed+" · Skipped: "+d.skipped+".";}catch(e){m.textContent=e.message||"Promo campaign failed.";}finally{b.disabled=false;}});
$("marketing-refresh")?.addEventListener("click",async()=>{const b=$("marketing-refresh");b.disabled=true;try{await loadMarketingAdmin();}catch(e){$("marketing-status").textContent=e.message||"Could not refresh marketing.";}finally{b.disabled=false;}});
$("marketing-campaigns-body")?.addEventListener("click",async e=>{
 const test=e.target.closest("[data-marketing-test]");
 if(test){
  if(!window.confirm("Send a TEST preview of this saved draft only to your signed-in administrator email? No customers will be emailed."))return;
  test.disabled=true;test.textContent="Sending test…";
  try{
   const d=await marketingInvoke({action:"test_campaign_email",campaignId:test.dataset.marketingTest});
   window.alert("Test preview sent to "+d.recipient+". Customers emailed: "+d.customersEmailed+".");
  }catch(err){window.alert(err.message||"Test preview could not be sent.");test.disabled=false;test.textContent="Test preview";}
  return;
 }
 const b=e.target.closest("[data-marketing-send]");
 if(!b)return;
 if(!window.confirm("Send this campaign to the selected opted-in audience now? This sends real emails and cannot be undone."))return;
 b.disabled=true;b.textContent="Sending…";
 try{const d=await marketingInvoke({action:"send_campaign",campaignId:b.dataset.marketingSend});window.alert("Campaign send finished. Sent: "+d.sent+" · Failed: "+d.failed+" · Skipped: "+d.skipped);await loadMarketingAdmin();}
 catch(err){window.alert(err.message||"Campaign could not be sent.");b.disabled=false;b.textContent="Send";}
});
$("marketing-send-recovery")?.addEventListener("click",async()=>{const b=$("marketing-send-recovery"),m=$("marketing-recovery-message");if(!window.confirm("Send abandoned-basket reminder emails to all eligible opted-in customers?"))return;b.disabled=true;m.textContent="Sending eligible reminders…";try{const d=await marketingInvoke({action:"send_recovery"});m.textContent="Finished. Sent: "+d.sent+" · Failed: "+d.failed+" · Skipped: "+d.skipped+".";await loadMarketingAdmin();}catch(e){m.textContent=e.message||"Recovery emails could not be sent.";}finally{b.disabled=false;}});

let securityEvents=[];let securityRestrictions=[];
function renderSecurityEvents(){const q=$("security-search").value.trim().toLowerCase(),severity=$("security-severity-filter").value;const rows=securityEvents.filter(x=>(severity==="all"||x.severity===severity)&&(!q||[x.event_code,x.summary,x.user_id,x.source,JSON.stringify(x.details||{})].some(v=>String(v||"").toLowerCase().includes(q))));const labels={rapid_deposit_attempts:"Rapid deposit attempts",repeated_failed_deposits:"Repeated failed deposits",high_value_deposit:"High-value deposit",rapid_order_activity:"Rapid order activity",high_value_order:"High-value order",referral_burst:"Referral burst",invalid_referral_code_attempt:"Invalid referral code attempts",self_referral_attempt:"Self-referral attempt"};$("security-events-body").innerHTML=rows.map(x=>{const controls=x.status==="resolved"||x.status==="false_positive"?'<small>'+esc(x.status.replace(/_/g," "))+'</small>':'<div class="security-row-actions"><button type="button" data-security-status="reviewing" data-event-id="'+esc(x.id)+'">Review</button><button type="button" data-security-status="resolved" data-event-id="'+esc(x.id)+'">Resolve</button><button type="button" data-security-status="false_positive" data-event-id="'+esc(x.id)+'">False positive</button></div>';return '<tr><td>'+esc(dt(x.last_seen_at))+'<small>'+esc(x.occurrences>1?"First: "+dt(x.first_seen_at):x.source)+'</small></td><td><span class="security-severity '+esc(x.severity)+'">'+esc(x.severity)+'</span></td><td><strong>'+esc(labels[x.event_code]||x.event_code.replace(/_/g," "))+'</strong><small>'+esc(x.summary)+'</small></td><td><button type="button" class="security-user-link" data-security-fill-user="'+esc(x.user_id||"")+'">'+esc(x.user_id||"System event")+'</button></td><td>'+Number(x.occurrences||1).toLocaleString()+'</td><td>'+controls+'</td></tr>';}).join("")||'<tr><td colspan="6">No security alerts match this filter.</td></tr>';$("security-events-empty").hidden=rows.length>0;}
function renderSecurityRestrictions(){const active=securityRestrictions.filter(x=>x.status==="active"&&Date.parse(x.expires_at)>Date.now());$("security-restrictions-body").innerHTML=active.map(x=>'<tr><td><small>'+esc(x.user_id)+'</small></td><td>'+esc(x.scope==="all_financial"?"Purchases + rewards":x.scope==="purchases"?"Purchases / checkout":"Promo + loyalty rewards")+'</td><td>'+esc(x.reason)+'</td><td>'+esc(dt(x.expires_at))+'</td><td><button type="button" class="admin-manage" data-security-release="'+esc(x.id)+'">Release</button></td></tr>').join("")||'<tr><td colspan="5">No active account restrictions.</td></tr>';$("security-restrictions-empty").hidden=active.length>0;}
async function loadSecurityCenter(){const data=await api({action:"security_overview"});securityEvents=data.events||[];securityRestrictions=data.restrictions||[];const m=data.metrics||{};$("security-open-count").textContent=Number(m.openEvents||0).toLocaleString();$("security-review-count").textContent=Number(m.reviewingEvents||0).toLocaleString();$("security-high-count").textContent=Number(m.highRiskEvents||0).toLocaleString();$("security-critical-count").textContent=Number(m.criticalEvents||0).toLocaleString();$("security-restriction-count").textContent=Number(m.activeRestrictions||0).toLocaleString();renderSecurityEvents();renderSecurityRestrictions();$("security-status").textContent="Loaded "+securityEvents.length+" recent security alert(s). Review every alert before applying restrictions.";}
async function load(){ $("admin-loading").hidden=false;$("admin-app").hidden=true;
try{const data=await api({action:"overview"});orders=data.orders||[];customers=data.customers||[];suppliers=data.suppliers||[];procurement=data.procurement||[];promos=data.promos||[];window.adminTruncated=Boolean(data.truncated);
$("admin-email").textContent=data.admin?.email||currentUser?.email||"Administrator";
renderStats(data.stats||{});renderOrders();bindBusinessAnalytics();await loadBusinessAnalytics();renderCustomers();renderSuppliers();renderProcurement();renderPromos();try{await loadInventory();}catch(inventoryError){$("inventory-status").textContent=inventoryError.message||"Inventory is temporarily unavailable.";}try{await loadShippingAdmin();renderOrders();}catch(shippingError){$("delivery-status-message").textContent=shippingError.message||"Delivery management is temporarily unavailable.";renderOrders();}await loadAuditLogs(true);await loadLoyaltyAdmin();try{await loadMarketingAdmin();}catch(marketingError){$("marketing-status").textContent=marketingError.message||"Marketing is temporarily unavailable.";}try{await loadSecurityCenter();}catch(securityError){$("security-status").textContent=securityError.message||"Security Center is temporarily unavailable. Use Refresh security to retry.";}
$("admin-loading").hidden=true;$("admin-auth").hidden=true;$("admin-denied").hidden=true;$("admin-app").hidden=false;startNotificationPolling();
}catch(e){$("admin-loading").hidden=true;showDenied(e?.message||"Unable to load dashboard.");}}

async function loadShippingAdmin(){
 const {data,error}=await supabase.functions.invoke("sendora-admin",{body:{action:"shipping_overview"}});
 if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not load delivery management.");
 couriers=data.couriers||[];shipments=data.shipments||[];
 const active=couriers.filter(c=>c.is_active);
 $("delivery-couriers-body").innerHTML=couriers.map(c=>'<tr><td><strong>'+esc(c.name)+'</strong><small>'+esc(c.website||"")+'</small></td><td>'+esc(c.service_area||"Not specified")+'</td><td>'+esc(c.phone||c.email||"Not provided")+'</td><td><span class="admin-badge '+(c.is_active?"sent":"failed")+'">'+(c.is_active?"Active":"Inactive")+'</span></td><td><button class="admin-manage" type="button" data-edit-courier="'+esc(c.id)+'">Edit</button> <button class="admin-manage" type="button" data-toggle-courier="'+esc(c.id)+'" data-active="'+String(c.is_active)+'">'+(c.is_active?"Disable":"Enable")+'</button></td></tr>').join("")||'<tr><td colspan="5">No courier companies added yet.</td></tr>';
 $("shipment-courier").innerHTML='<option value="">Select courier</option>'+active.map(c=>'<option value="'+esc(c.id)+'" data-tracking-template="'+esc(c.tracking_url_template||"")+'">'+esc(c.name)+'</option>').join("");
 const list=orders.filter(o=>o.status==="successful"&&o.fulfillment_status!=="cancelled"),get=o=>shipments.find(s=>s.order_id===o.id)||null,count=s=>list.filter(o=>(get(o)?.shipment_status||"pending")===s).length;
 $("delivery-pending").textContent=count("pending");$("delivery-packed").textContent=count("packed");$("delivery-transit").textContent=list.filter(o=>["dispatched","out_for_delivery"].includes(get(o)?.shipment_status)).length;$("delivery-delivered").textContent=count("delivered");
 $("delivery-orders-body").innerHTML=list.map(o=>{const s=get(o),stage=s?.shipment_status||"pending";return '<tr><td><strong>'+esc(o.reference)+'</strong><small>'+dt(o.created_at)+'</small></td><td>'+esc(o.customer_email||"")+'</td><td>'+esc(s?.courier_name||"Not assigned")+'</td><td><span class="admin-badge status-'+esc(stage)+'">'+esc(statuses[stage]||stage.replace(/_/g," "))+'</span></td><td>'+esc(s?.estimated_delivery_at?dt(s.estimated_delivery_at):"Not set")+'</td><td><button class="admin-manage" type="button" data-order="'+esc(o.id)+'">Manage</button></td></tr>';}).join("")||'<tr><td colspan="6">No paid orders are waiting for delivery.</td></tr>';
 $("delivery-status-message").textContent=list.length+" paid order(s) in the delivery queue · "+active.length+" active courier(s).";
}
function openOrder(id){const o=orders.find(x=>x.id===id);if(!o)return;const shipment=shipments.find(x=>x.order_id===o.id)||{};$("modal-order-id").value=o.id;$("modal-title").textContent=o.reference;
const items=Array.isArray(o.items)?o.items:[];const itemHtml=items.map(i=>'<p><strong>'+esc(i.name||"Gift")+'</strong> · Qty '+Number(i.quantity||1)+' · '+money(i.line_total_kobo)+'<br><small>Product ID: '+esc(i.product_id||"—")+'</small></p>').join("");
$("modal-info").innerHTML='<div><b>Customer</b><span>'+esc(o.customer_email)+'</span></div><div><b>Payment</b><span>'+esc(o.status)+' · '+money(o.amount_kobo)+'</span></div><div><b>Placed</b><span>'+dt(o.created_at)+'</span></div><div><b>Order ID</b><span>'+esc(o.id)+'</span></div><div class="modal-full"><b>Items</b>'+itemHtml+'</div><div class="modal-full"><b>Delivery instructions</b><p>'+esc(o.delivery_note||"No delivery note saved.")+'</p></div><div class="modal-full"><b>Confirmation email</b><p>'+esc(o.confirmation_email_status||"pending")+(o.confirmation_email_error?" · "+esc(o.confirmation_email_error):"")+'</p></div>';
$("shipment-courier").value=shipment.courier_id||"";$("shipment-service").value=shipment.service_type||"";$("shipment-status").value=shipment.shipment_status||"pending";$("shipment-tracking").value=shipment.tracking_number||o.tracking_number||"";$("shipment-tracking-url").value=shipment.tracking_url||"";$("shipment-cost").value=shipment.shipping_cost_kobo===null||shipment.shipping_cost_kobo===undefined?"":(Number(shipment.shipping_cost_kobo)/100).toFixed(2);$("shipment-eta").value=shipment.estimated_delivery_at?new Date(shipment.estimated_delivery_at).toISOString().slice(0,16):"";$("shipment-delivered-to").value=shipment.delivered_to||"";$("shipment-confirmation").value=shipment.delivery_confirmation||"";$("shipment-proof-note").value=shipment.proof_note||"";$("shipment-proof-url").value=shipment.proof_url||"";$("shipment-error").textContent="";$("modal-status").value=o.fulfillment_status||"confirmed";$("modal-carrier").value=o.carrier||"";$("modal-tracking").value=o.tracking_number||"";$("modal-error").textContent="";$("order-shipping-cost").value=o.shipping_cost_kobo===null?"":(Number(o.shipping_cost_kobo)/100).toFixed(2);$("order-packaging-cost").value=o.packaging_cost_kobo===null?"":(Number(o.packaging_cost_kobo)/100).toFixed(2);$("order-other-cost").value=o.other_cost_kobo===null?"":(Number(o.other_cost_kobo)/100).toFixed(2);$("order-cost-notes").value=o.internal_cost_notes||"";const supplierCost=Number(o.supplier_cost_total_kobo||0);$("order-cost-summary").innerHTML='<div><span>Customer paid</span><strong>'+money(o.amount_kobo)+'</strong></div><div><span>Supplier costs (items)</span><strong>'+money(supplierCost)+'</strong></div><div><span>Shipping</span><strong>'+(o.shipping_cost_kobo===null?"Not entered":money(o.shipping_cost_kobo))+'</strong></div><div><span>Packaging</span><strong>'+(o.packaging_cost_kobo===null?"Not entered":money(o.packaging_cost_kobo))+'</strong></div><div><span>Other costs</span><strong>'+(o.other_cost_kobo===null?"Not entered":money(o.other_cost_kobo))+'</strong></div><div class="admin-cost-profit"><span>'+(o.cost_complete?"Gross profit":"Profit (incomplete costs)") +'</span><strong>'+(o.cost_complete?money(o.estimated_profit_kobo):"Add all costs first") +'</strong></div><small>'+(o.cost_complete?"All recorded cost fields are complete.":"Enter supplier cost for each item and all three delivery-cost fields to calculate profit accurately.")+'</small>';$("order-cost-error").textContent="";$("order-modal").hidden=false;}
function openSupplier(id){const s=suppliers.find(x=>x.id===id);$("supplier-modal-title").textContent=s?"Edit supplier":"Add supplier";$("supplier-id").value=s?.id||"";$("supplier-name").value=s?.name||"";$("supplier-contact").value=s?.contact_name||"";$("supplier-email").value=s?.email||"";$("supplier-phone").value=s?.phone||"";$("supplier-country").value=s?.country||"";$("supplier-marketplace").value=s?.marketplace||"";$("supplier-website").value=s?.website||"";$("supplier-notes").value=s?.notes||"";$("supplier-error").textContent="";$("supplier-modal").hidden=false;}
function openProcurement(id){const p=procurement.find(x=>x.id===id);if(!p)return;$("procurement-id").value=p.id;$("procurement-title").textContent=p.product_name;
$("procurement-info").innerHTML='<div><b>Order</b><span>'+esc(p.order_reference)+'</span></div><div><b>Customer</b><span>'+esc(p.customer_email)+'</span></div><div><b>Quantity</b><span>'+Number(p.quantity)+'</span></div><div><b>Product ID</b><span>'+esc(p.product_id||"—")+'</span></div>';
$("procurement-supplier").innerHTML='<option value="">Not assigned</option>'+suppliers.filter(s=>s.is_active).map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("");
$("procurement-supplier").value=p.supplier_id||"";$("procurement-status").value=p.procurement_status||"not_sourced";$("procurement-cost").value=p.supplier_cost_kobo===null?"":(Number(p.supplier_cost_kobo)/100).toFixed(2);$("procurement-link").value=p.supplier_product_url||"";$("procurement-ref").value=p.supplier_order_reference||"";$("procurement-notes").value=p.supplier_notes||"";$("procurement-error").textContent="";$("procurement-modal").hidden=false;}

$("delivery-refresh").addEventListener("click",async()=>{try{await loadShippingAdmin();}catch(e){$("delivery-status-message").textContent=e.message;}});
function applyCourierTrackingTemplate(){const c=couriers.find(x=>x.id===$("shipment-courier").value),code=$("shipment-tracking").value.trim();if(c?.tracking_url_template&&code)$("shipment-tracking-url").value=c.tracking_url_template.replaceAll("{tracking_number}",encodeURIComponent(code));}
$("shipment-courier").addEventListener("change",applyCourierTrackingTemplate);$("shipment-tracking").addEventListener("change",applyCourierTrackingTemplate);
$("delivery-courier-reset").addEventListener("click",()=>{$("delivery-courier-form").reset();$("delivery-courier-id").value="";$("delivery-courier-message").textContent="";$("delivery-courier-save").textContent="Save courier";});
$("delivery-courier-form").addEventListener("submit",async e=>{e.preventDefault();const b=$("delivery-courier-save");b.disabled=true;b.textContent="Saving…";$("delivery-courier-message").textContent="";try{const {data,error}=await supabase.functions.invoke("sendora-admin",{body:{action:"courier_save",courierId:$("delivery-courier-id").value,name:$("delivery-courier-name").value,contactName:$("delivery-courier-contact").value,email:$("delivery-courier-email").value,phone:$("delivery-courier-phone").value,website:$("delivery-courier-website").value,trackingUrlTemplate:$("delivery-courier-tracking").value,serviceArea:$("delivery-courier-area").value}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not save courier.");$("delivery-courier-form").reset();$("delivery-courier-id").value="";$("delivery-courier-message").textContent="Courier saved.";await loadShippingAdmin();}catch(err){$("delivery-courier-message").textContent=err.message||"Could not save courier.";}finally{b.disabled=false;b.textContent="Save courier";}});
$("delivery-couriers-body").addEventListener("click",async e=>{const edit=e.target.closest("[data-edit-courier]"),toggle=e.target.closest("[data-toggle-courier]");if(edit){const c=couriers.find(x=>x.id===edit.dataset.editCourier);if(!c)return;$("delivery-courier-id").value=c.id;$("delivery-courier-name").value=c.name||"";$("delivery-courier-contact").value=c.contact_name||"";$("delivery-courier-email").value=c.email||"";$("delivery-courier-phone").value=c.phone||"";$("delivery-courier-website").value=c.website||"";$("delivery-courier-tracking").value=c.tracking_url_template||"";$("delivery-courier-area").value=c.service_area||"";$("delivery-courier-save").textContent="Update courier";$("delivery-courier-name").focus();}if(toggle){toggle.disabled=true;try{const {data,error}=await supabase.functions.invoke("sendora-admin",{body:{action:"courier_toggle",courierId:toggle.dataset.toggleCourier,isActive:toggle.dataset.active!=="true"}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not update courier.");await loadShippingAdmin();}catch(err){alert(err.message);}finally{toggle.disabled=false;}}});
$("delivery-orders-body").addEventListener("click",e=>{const b=e.target.closest("[data-order]");if(b)openOrder(b.dataset.order);});
$("shipment-update-form").addEventListener("submit",async e=>{e.preventDefault();const b=$("shipment-save");b.disabled=true;b.textContent="Saving…";$("shipment-error").textContent="";try{const {data,error}=await supabase.functions.invoke("sendora-admin",{body:{action:"shipment_update",orderId:$("modal-order-id").value,courierId:$("shipment-courier").value,serviceType:$("shipment-service").value,shipmentStatus:$("shipment-status").value,trackingNumber:$("shipment-tracking").value,trackingUrl:$("shipment-tracking-url").value,shippingCostNaira:$("shipment-cost").value,estimatedDeliveryAt:$("shipment-eta").value?new Date($("shipment-eta").value).toISOString():null,deliveredTo:$("shipment-delivered-to").value,deliveryConfirmation:$("shipment-confirmation").value,proofNote:$("shipment-proof-note").value,proofUrl:$("shipment-proof-url").value}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not save shipment.");$("shipment-error").textContent="Shipment saved. Customer tracking and notifications updated.";await load();openOrder($("modal-order-id").value);}catch(err){$("shipment-error").textContent=err.message||"Could not save shipment.";}finally{b.disabled=false;b.textContent="Save shipment update";}});
$("orders-body").addEventListener("click",e=>{const b=e.target.closest("[data-order]");if(b)openOrder(b.dataset.order);});
$("customers-body").addEventListener("click",e=>{const b=e.target.closest("[data-customer]");if(b)openCustomer(b.dataset.customer);});$("customer-search").addEventListener("input",renderCustomers);$("customer-modal-close").addEventListener("click",()=>$("customer-modal").hidden=true);$("customer-modal").addEventListener("click",e=>{if(e.target===$("customer-modal"))$("customer-modal").hidden=true;});
$("order-search").addEventListener("input",renderOrders);$("order-filter").addEventListener("change",renderOrders);$("refresh-btn").addEventListener("click",load);
$("modal-close").addEventListener("click",()=>$("order-modal").hidden=true);$("order-modal").addEventListener("click",e=>{if(e.target===$("order-modal"))$("order-modal").hidden=true;});
$("order-update-form").addEventListener("submit",async e=>{e.preventDefault();$("modal-error").textContent="";const status=$("modal-status").value,tracking=$("modal-tracking").value.trim();if(status==="shipped"&&!tracking){$("modal-error").textContent="Enter a tracking number before marking this order as shipped.";return;}
const statusLabel=statuses[status]||status;const order=orders.find(o=>o.id===$("modal-order-id").value);const previousStatus=statuses[order?.fulfillment_status]||order?.fulfillment_status||"unknown";const message="Save this order update?\n\nCurrent status: "+previousStatus+"\nNew status: "+statusLabel+(tracking?"\nTracking number: "+tracking:"")+"\n\nThe customer may receive an email and an in-app tracking update.";if(!window.confirm(message))return;$("modal-save").disabled=true;$("modal-save").textContent="Saving…";try{await api({action:"update_order",orderId:$("modal-order-id").value,fulfillmentStatus:status,carrier:$("modal-carrier").value,trackingNumber:tracking});$("order-modal").hidden=true;await load();}catch(err){$("modal-error").textContent=err.message||"Update failed.";}finally{$("modal-save").disabled=false;$("modal-save").textContent="Save order update";}});
$("order-cost-form").addEventListener("submit",async e=>{e.preventDefault();$("order-cost-error").textContent="";const fields=[["order-shipping-cost","Shipping cost"],["order-packaging-cost","Packaging cost"],["order-other-cost","Other cost"]];for(const [id,label] of fields){const value=$(id).value;if(value===""||!Number.isFinite(Number(value))||Number(value)<0){$("order-cost-error").textContent="Enter a valid "+label.toLowerCase()+", or 0 if it does not apply.";return;}}$("order-cost-save").disabled=true;$("order-cost-save").textContent="Saving…";try{await api({action:"update_order_costs",orderId:$("modal-order-id").value,shippingCostNaira:$("order-shipping-cost").value,packagingCostNaira:$("order-packaging-cost").value,otherCostNaira:$("order-other-cost").value,internalCostNotes:$("order-cost-notes").value});await load();const id=$("modal-order-id").value;openOrder(id);}catch(err){$("order-cost-error").textContent=err.message||"Could not save order costs.";}finally{$("order-cost-save").disabled=false;$("order-cost-save").textContent="Save costs & calculate profit";}});
$("add-supplier").addEventListener("click",()=>openSupplier());$("suppliers-body").addEventListener("click",async e=>{const edit=e.target.closest("[data-edit-supplier]"),toggle=e.target.closest("[data-toggle-supplier]");if(edit)openSupplier(edit.dataset.editSupplier);if(toggle){toggle.disabled=true;try{await api({action:"toggle_supplier",supplierId:toggle.dataset.toggleSupplier,isActive:toggle.dataset.active!=="true"});await load();}catch(err){alert(err.message);}finally{toggle.disabled=false;}}});
$("supplier-close").addEventListener("click",()=>$("supplier-modal").hidden=true);$("supplier-modal").addEventListener("click",e=>{if(e.target===$("supplier-modal"))$("supplier-modal").hidden=true;});
$("supplier-form").addEventListener("submit",async e=>{e.preventDefault();$("supplier-error").textContent="";$("supplier-save").disabled=true;$("supplier-save").textContent="Saving…";try{await api({action:"save_supplier",supplierId:$("supplier-id").value,name:$("supplier-name").value,contactName:$("supplier-contact").value,email:$("supplier-email").value,phone:$("supplier-phone").value,country:$("supplier-country").value,marketplace:$("supplier-marketplace").value,website:$("supplier-website").value,notes:$("supplier-notes").value});$("supplier-modal").hidden=true;await load();}catch(err){$("supplier-error").textContent=err.message||"Could not save supplier.";}finally{$("supplier-save").disabled=false;$("supplier-save").textContent="Save supplier";}});
$("procurement-search").addEventListener("input",renderProcurement);$("procurement-filter").addEventListener("change",renderProcurement);$("procurement-body").addEventListener("click",e=>{const b=e.target.closest("[data-procurement]");if(b)openProcurement(b.dataset.procurement);});
$("procurement-close").addEventListener("click",()=>$("procurement-modal").hidden=true);$("procurement-modal").addEventListener("click",e=>{if(e.target===$("procurement-modal"))$("procurement-modal").hidden=true;});
$("procurement-form").addEventListener("submit",async e=>{e.preventDefault();$("procurement-error").textContent="";$("procurement-save").disabled=true;$("procurement-save").textContent="Saving…";try{await api({action:"update_procurement",itemId:$("procurement-id").value,supplierId:$("procurement-supplier").value,procurementStatus:$("procurement-status").value,supplierCostNaira:$("procurement-cost").value,supplierProductUrl:$("procurement-link").value,supplierOrderReference:$("procurement-ref").value,supplierNotes:$("procurement-notes").value});$("procurement-modal").hidden=true;await load();}catch(err){$("procurement-error").textContent=err.message||"Could not save sourcing details.";}finally{$("procurement-save").disabled=false;$("procurement-save").textContent="Save sourcing details";}});
(async()=>{let timer;try{const authListener=supabase.auth.onAuthStateChange(async(_event,next)=>{if(!next){currentUser=null;showAuth();$("admin-email").textContent="Signed out";}else if(next.user.id!==currentUser?.id){currentUser=next.user;await load();}});const result=await Promise.race([supabase.auth.getSession(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("The sign-in check timed out. Please reopen the dashboard and try again.")),12000);})]);clearTimeout(timer);if(result.error)throw result.error;const session=result.data?.session;if(!session){showAuth();return;}currentUser=session.user;await load();}catch(error){clearTimeout(timer);showDenied("We could not secure the dashboard: "+(error?.message||"Authentication could not be checked.")+" Please sign in again or reopen this page.");}})();
// Safe test-order simulator: creates labelled timeline milestones only for the administrator's own account.
const simulatorButton = document.getElementById("run-order-simulator");
if (simulatorButton) simulatorButton.addEventListener("click", async () => {
  const result = document.getElementById("order-simulator-result");
  if (!window.confirm("Run the Sendora test order journey?\n\nThis creates five TEST notifications on your administrator account's existing order timeline only. It does not create an order, change any order status, take payment, or email customers.")) return;
  simulatorButton.disabled = true;
  simulatorButton.textContent = "Creating test milestones…";
  result.textContent = "Creating five sample milestones for your administrator account…";
  try {
    const { data, error } = await supabase.functions.invoke("customer-notifications", { body: { action: "test_order_journey" } });
    if (error) {
      let message = error.message;
      try { const body = await error.context?.json(); if (body?.error) message = body.error; } catch {}
      throw new Error(message);
    }
    if (!data?.success) throw new Error(data?.error || "The test journey could not be created.");
    result.textContent = "Success: " + data.createdCount + " TEST milestones created for " + (data.orderReference || "your administrator order") + ". Open your notifications to review them. No order status, payment or customer email was changed.";
  } catch (error) {
    result.textContent = error?.message || "The test journey could not be created.";
  } finally {
    simulatorButton.disabled = false;
    simulatorButton.textContent = "▷ Run test order journey";
  }
});

// Safe SMTP test: this action sends only to the signed-in admin and never touches an order.
const testEmailButton = document.getElementById("send-test-email");
if (testEmailButton) testEmailButton.addEventListener("click", async () => {
  const result = document.getElementById("test-email-result");
  const status = document.getElementById("test-email-status").value;
  testEmailButton.disabled = true;
  testEmailButton.textContent = "Sending test email…";
  result.textContent = "Sending a sample email to your administrator account…";
  try {
    const sent = status === "order_confirmation" ? await api({ action: "test_order_confirmation_email" }) : await api({ action: "test_fulfilment_email", status });
    result.textContent = "Test email sent successfully to " + sent.sentTo + ". Check your inbox and spam folder. No order was changed.";
  } catch (error) {
    result.textContent = error?.message || "The test email could not be sent.";
  } finally {
    testEmailButton.disabled = false;
    testEmailButton.textContent = "Send test email to my admin email";
  }
});

$("promo-form").addEventListener("submit",async e=>{
  e.preventDefault();$("promo-form-error").textContent="";
  const code=$("promo-code").value.trim().toUpperCase(),reward=$("promo-reward").value,limit=$("promo-limit").value,expiry=$("promo-expiry").value;
  if(!/^[A-Z0-9_-]{3,32}$/.test(code)){$("promo-form-error").textContent="Use 3–32 letters, numbers, hyphens or underscores.";return;}
  $("promo-save").disabled=true;$("promo-save").textContent="Creating…";
  try{
    await api({action:"create_promo",code,rewardNaira:reward,maxRedemptions:limit,expiresAt:expiry?new Date(expiry).toISOString():null,isActive:$("promo-active").checked});
    $("promo-form").reset();$("promo-limit").value="1";$("promo-active").checked=true;
    await load();$("promo-form-error").textContent="Promo code created successfully.";
  }catch(err){$("promo-form-error").textContent=err.message||"Could not create promo code.";}
  finally{$("promo-save").disabled=false;$("promo-save").textContent="＋ Create promo code";}
});
$("promos-body").addEventListener("click",async e=>{
  const button=e.target.closest("[data-toggle-promo]");if(!button)return;
  const next=button.dataset.active!=="true",promo=promos.find(p=>p.id===button.dataset.togglePromo);if(!promo)return;
  if(!window.confirm("Are you sure you want to "+(next?"activate":"deactivate")+" promo code "+promo.code+"?"))return;
  button.disabled=true;
  try{await api({action:"toggle_promo",promoId:promo.id,isActive:next});await load();}
  catch(err){window.alert(err.message||"Could not update promo code.");button.disabled=false;}
});

$("audit-refresh").addEventListener("click",()=>loadAuditLogs(true));
$("audit-search").addEventListener("input",renderAuditLogs);
$("audit-filter").addEventListener("change",renderAuditLogs);
$("audit-load-more").addEventListener("click",()=>loadAuditLogs(false));

$("loyalty-admin-form").addEventListener("submit",async e=>{e.preventDefault();const b=$("loyalty-admin-save"),m=$("loyalty-admin-message");b.disabled=true;m.textContent="Saving reward rules…";try{const {data,error}=await supabase.functions.invoke("customer-loyalty",{body:{action:"admin_update_settings",enabled:$("loyalty-admin-enabled").checked,earn_points_per_1000_ngn:Number($("loyalty-admin-earn").value),referral_inviter_points:Number($("loyalty-admin-inviter").value),referral_friend_points:Number($("loyalty-admin-friend").value),points_per_naira:Number($("loyalty-admin-rate").value),min_redeem_points:Number($("loyalty-admin-minimum").value)}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not save reward rules.");m.textContent="Reward settings saved.";await loadLoyaltyAdmin();}catch(err){m.textContent=err.message||"Could not save reward rules.";}finally{b.disabled=false;}});

const securityTestButton=document.getElementById("security-test-email"); if(securityTestButton) securityTestButton.addEventListener("click",async()=>{const result=document.getElementById("security-test-email-result");securityTestButton.disabled=true;securityTestButton.textContent="Sending…";result.textContent="Sending a test to your administrator email…";try{const {data,error}=await supabase.functions.invoke("sendora-security-notifications",{body:{action:"test_email"}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Test email could not be sent.");result.textContent="Test email sent. Check your administrator inbox and spam folder.";}catch(err){result.textContent=err?.message||"Test email could not be sent.";}finally{securityTestButton.disabled=false;securityTestButton.textContent="Send test security email";}});
$("security-refresh").addEventListener("click",async()=>{const b=$("security-refresh");b.disabled=true;try{await loadSecurityCenter();}catch(e){$("security-status").textContent=e.message||"Could not refresh security alerts.";}finally{b.disabled=false;}});
$("security-search").addEventListener("input",renderSecurityEvents);$("security-severity-filter").addEventListener("change",renderSecurityEvents);
$("security-events-body").addEventListener("click",async e=>{const userButton=e.target.closest("[data-security-fill-user]");if(userButton){$("security-user-id").value=userButton.dataset.securityFillUser||"";$("security-scope").value="purchases";$("security-reason").value="Temporary review restriction pending investigation of a security alert.";$("security-user-id").scrollIntoView({behavior:"smooth",block:"center"});return;}const button=e.target.closest("[data-security-status]");if(!button)return;const status=button.dataset.securityStatus;let resolution="Reviewed by Sendora administrator.";if(status!=="reviewing"){resolution=window.prompt(status==="resolved"?"Add a resolution note":"Why is this alert a false positive?");if(!resolution||resolution.trim().length<5)return;}if(!window.confirm("Update this security alert to "+status.replace(/_/g," ")+"?"))return;button.disabled=true;try{const result=await api({action:"security_update_event",eventId:button.dataset.eventId,status,resolution});await loadSecurityCenter();}catch(err){window.alert(err.message||"Could not update security alert.");button.disabled=false;}});
$("security-restriction-form").addEventListener("submit",async e=>{e.preventDefault();const button=$("security-restrict-button"),message=$("security-restriction-message"),userId=$("security-user-id").value.trim(),scope=$("security-scope").value,reason=$("security-reason").value.trim(),durationHours=Number($("security-duration").value);if(!window.confirm("Apply a "+scope.replace(/_/g," ")+" restriction to this customer for "+durationHours+" hours? This does not suspend sign-in or deposits."))return;button.disabled=true;message.textContent="Applying temporary restriction…";try{const result=await api({action:"security_restrict_account",userId,scope,reason,durationHours});message.textContent=result.message||"Restriction applied.";$("security-reason").value="";await loadSecurityCenter();}catch(err){message.textContent=err.message||"Could not apply restriction.";}finally{button.disabled=false;}});
$("security-restrictions-body").addEventListener("click",async e=>{const button=e.target.closest("[data-security-release]");if(!button)return;const resolution=window.prompt("Add a note explaining why this restriction is being released:");if(!resolution||resolution.trim().length<5)return;if(!window.confirm("Release this account restriction now?"))return;button.disabled=true;try{await api({action:"security_release_restriction",restrictionId:button.dataset.securityRelease,resolution});await loadSecurityCenter();}catch(err){window.alert(err.message||"Could not release restriction.");button.disabled=false;}});
