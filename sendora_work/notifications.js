import { supabase } from "/js/supabase.js";
const list=document.getElementById("notification-list"), summary=document.getElementById("notification-summary"), signin=document.getElementById("notification-signin"), errorNode=document.getElementById("notification-error"), markAll=document.getElementById("mark-all-read"),sendTest=document.getElementById("send-test-notification"),clearTests=document.getElementById("clear-test-notifications"),journeyTest=document.getElementById("run-order-journey-test");
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=value=>value?new Date(value).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"}):"";
let busy=false;
const isTestPreview = new URLSearchParams(location.search).get("test") === "1";
const testBanner=document.getElementById("notification-test-banner");
function render(items,unreadCount){
        summary.textContent=unreadCount+" unread · "+items.length+" recent updates";
        markAll.hidden=isTestPreview||unreadCount===0;
        if(!items.length){
          list.innerHTML='<div class="notifications-empty"><span>🔔</span><h3>You are all caught up</h3><p>New order and delivery updates will appear here.</p><a href="/shop.html">Explore gifts</a></div>';
          return;
        }
        list.innerHTML=items.map(item=>{
          const unread=!item.read_at;
          const preview=Boolean(item.test_preview),test=Boolean(item.test_delivery||item.event_type==="test_notification");
          const tracking=item.order_reference?'/track-order.html?reference='+encodeURIComponent(item.order_reference):'/orders.html';
          const meta=[item.carrier,item.tracking_number].filter(Boolean).map(esc).join(" · ");
          const actions=preview
            ? '<div class="notification-actions"><span>Preview only · no order attached</span></div>'
            : test
              ? '<div class="notification-actions"><span>Test only · no customer order changed</span></div>'
              : '<div class="notification-actions"><button type="button" data-open="'+esc(item.id)+'" data-url="'+esc(tracking)+'">'+(unread?'Mark read & view order':'View order')+' →</button>'+(item.order_reference?'<span>Order '+esc(item.order_reference)+'</span>':'')+'</div>';
          return '<article class="notification-card '+(unread?'is-unread':'')+'"><span class="notification-dot" aria-label="'+(unread?'Unread':'Read')+'"></span><div class="notification-content"><div class="notification-top"><span class="notification-type">'+(preview?'TEST PREVIEW':test?'TEST DELIVERY':esc((item.event_type||"update").replace("_"," ")))+'</span><time>'+date(item.created_at)+'</time></div><h3>'+esc(item.title)+'</h3><p>'+esc(item.message)+'</p>'+(meta?'<small class="notification-shipping">'+meta+'</small>':'')+actions+'</div></article>';
        }).join("");
      }
      async function invoke(body){const {data,error}=await supabase.functions.invoke("customer-notifications",{body});if(error){let message=error.message;try{const result=await error.context?.json();if(result?.error)message=result.error;}catch{}throw new Error(message||"Notification request failed.");}if(!data?.success)throw new Error(data?.error||"Notification request failed.");return data;}
async function load(){errorNode.textContent="";const {data:{session}}=await supabase.auth.getSession();signin.hidden=Boolean(session);if(testBanner)testBanner.hidden=!(session&&isTestPreview);if(!session){summary.textContent="Sign in to view your updates";list.innerHTML="";markAll.hidden=true;sendTest.hidden=true;clearTests.hidden=true;journeyTest.hidden=true;return;}try{const data=await invoke({action:isTestPreview?"test_preview":"list"});render(data.notifications||[],data.unreadCount||0);sendTest.hidden=isTestPreview||!data.isAdmin;journeyTest.hidden=isTestPreview||!data.isAdmin;clearTests.hidden=isTestPreview||!data.isAdmin||!(data.notifications||[]).some(item=>item.event_type==="test_notification");}catch(error){errorNode.textContent=error?.message||"We couldn't load your notifications.";}}
list.addEventListener("click",async event=>{const button=event.target.closest("button[data-open]");if(!button||busy)return;busy=true;button.disabled=true;try{await invoke({action:"mark_read",id:button.dataset.open});location.assign(button.dataset.url);}catch(error){errorNode.textContent=error?.message||"Couldn't update this notification.";button.disabled=false;busy=false;}});
markAll.addEventListener("click",async()=>{if(busy)return;busy=true;markAll.disabled=true;try{await invoke({action:"mark_all_read"});await load();}catch(error){errorNode.textContent=error?.message||"Couldn't mark notifications as read.";}finally{busy=false;markAll.disabled=false;}});
sendTest.addEventListener("click",async()=>{if(busy)return;busy=true;sendTest.disabled=true;errorNode.textContent="";try{await invoke({action:"test_delivery"});await load();}catch(error){errorNode.textContent=error?.message||"Could not send test notification.";}finally{busy=false;sendTest.disabled=false;}});
clearTests.addEventListener("click",async()=>{if(busy)return;busy=true;clearTests.disabled=true;errorNode.textContent="";try{await invoke({action:"clear_test_delivery"});await load();}catch(error){errorNode.textContent=error?.message||"Could not clear test notifications.";}finally{busy=false;clearTests.disabled=false;}});
journeyTest.addEventListener("click",async()=>{if(busy)return;if(!confirm("Run a sample order journey on your administrator account? This adds five clearly labelled test notifications only. It does not change an order, take payment, or email a customer."))return;busy=true;journeyTest.disabled=true;errorNode.textContent="";try{const result=await invoke({action:"test_order_journey"});await load();summary.textContent=(result.createdCount||5)+" test milestones added to your account.";}catch(error){errorNode.textContent=error?.message||"Could not run the test order journey.";}finally{busy=false;journeyTest.disabled=false;}});
load();supabase.auth.onAuthStateChange(()=>load());