import { supabase } from "/js/supabase.js";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dt=s=>s?new Date(s).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"}):"";
const labels={open:"Open",waiting_customer:"Waiting for customer",waiting_support:"Waiting for support",resolved:"Resolved",closed:"Closed"};
const priorities={low:"Low",normal:"Normal",high:"High",urgent:"Urgent"};
const label=s=>labels[s]||"Open";
const priorityLabel=s=>priorities[s]||"Normal";
let threads=[],msgs=[],feedbacks=[],adminThreads=[],adminMsgs=[],adminUsers=[],adminFeedback=[],selected="",busy=false,isAdmin=false;
async function api(action,extra={}){const {data,error}=await supabase.functions.invoke("customer-support",{body:{action,...extra}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Support request failed");return data}
function renderMsgs(id,list){$(id).innerHTML=list.map(m=>'<article class="bubble '+(m.sender_role==="support"?"support":"customer")+'"><b>'+(m.sender_role==="support"?"Sendora Support":isAdmin?"Customer":"You")+'</b><p>'+esc(m.message).replace(/\n/g,"<br>")+'</p><small>'+dt(m.created_at)+'</small></article>').join("");$(id).scrollTop=$(id).scrollHeight}
function customerList(){
  $("threads").innerHTML=threads.map(c=>{
    const last=msgs.filter(m=>m.conversation_id===c.id).at(-1);
    const unread=msgs.filter(m=>m.conversation_id===c.id&&m.sender_role==="support"&&!m.read_at).length;
    return '<button class="thread '+(selected===c.id?"chosen":"")+'" data-id="'+esc(c.id)+'"><b>'+esc(c.subject)+'</b>'+(unread?'<i>'+unread+'</i>':'')+'<small>'+esc(last?.message||"No messages yet")+'</small><small>'+dt(c.last_message_at)+' · '+label(c.status)+' · '+priorityLabel(c.priority)+'</small></button>';
  }).join("")||"<p>No conversations yet. Start a new message when you need help.</p>";
}
function renderCustomerFeedback(c){
  const panel=$("customerFeedback");const existing=feedbacks.find(f=>f.conversation_id===c.id);
  if(c.status!=="resolved"){panel.hidden=true;panel.innerHTML="";return;}
  panel.hidden=false;panel.innerHTML=existing?'<div class="feedback-thanks"><b>Thank you for your feedback!</b><div class="feedback-stars">'+"★".repeat(existing.rating)+"☆".repeat(5-existing.rating)+'</div><p>'+esc(existing.feedback||"Your rating has been saved.")+'</p><small>Submitted '+dt(existing.submitted_at)+'</small></div>':'<form id="customerFeedbackForm"><b>How was your support experience?</b><p>Rate your experience with Sendora Support.</p><label for="feedbackRating">Your rating</label><select id="feedbackRating" required><option value="">Choose a star rating</option><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Good</option><option value="3">★★★☆☆ — Okay</option><option value="2">★★☆☆☆ — Poor</option><option value="1">★☆☆☆☆ — Very poor</option></select><label for="feedbackText">Optional comments</label><textarea id="feedbackText" rows="3" maxlength="2000" placeholder="Tell us what went well or what we can improve…"></textarea><button class="primary">Submit feedback</button><p id="feedbackError"></p></form>';
  const form=$("customerFeedbackForm");if(form)form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector("button");button.disabled=true;try{await api("submit_feedback",{conversationId:c.id,rating:Number($("feedbackRating").value),feedback:$("feedbackText").value});await loadCustomer();}catch(error){$("feedbackError").textContent=error.message;button.disabled=false;}};
}
function selectCustomer(id){
  selected=id;const c=threads.find(x=>x.id===id);if(!c)return;
  $("subject").textContent=c.subject;$("status").textContent=label(c.status).toUpperCase();$("priorityLabel").textContent="PRIORITY: "+priorityLabel(c.priority).toUpperCase();
  $("state").textContent=label(c.status);$("order").textContent=c.order_reference?"Order: "+c.order_reference:"Sendora support";
  renderMsgs("messages",msgs.filter(m=>m.conversation_id===id));renderCustomerFeedback(c);$("empty").hidden=true;$("active").hidden=false;customerList();
  api("mark_read",{conversationId:id}).then(loadCustomer).catch(()=>{});
}
async function loadCustomer(){
  const d=await api("list");threads=d.conversations||[];msgs=d.messages||[];feedbacks=d.feedback||[];customerList();
  if(selected&&threads.some(c=>c.id===selected)){
    const c=threads.find(c=>c.id===selected);$("status").textContent=label(c.status).toUpperCase();$("state").textContent=label(c.status);
    $("priorityLabel").textContent="PRIORITY: "+priorityLabel(c.priority).toUpperCase();renderMsgs("messages",msgs.filter(m=>m.conversation_id===selected));renderCustomerFeedback(c);
  }else if(threads.length)selectCustomer(threads[0].id);
}
function newTicket(){
  $("empty").innerHTML='<h2>Send a message</h2><form id="newForm" class="newform"><label>Subject</label><input id="newSubject" required minlength="3" maxlength="160" placeholder="Question about my order"><label>Order reference (optional)</label><input id="newOrder" maxlength="80" placeholder="SDR-…"><label>Your message</label><textarea id="newMessage" required maxlength="4000" rows="5" placeholder="How can we help?"></textarea><button class="primary">Send to Sendora</button><p id="newErr"></p></form>';
  $("active").hidden=true;$("empty").hidden=false;
  $("newForm").addEventListener("submit",async e=>{
    e.preventDefault();const b=e.currentTarget.querySelector("button");b.disabled=true;
    try{const d=await api("create",{subject:$("newSubject").value,orderReference:$("newOrder").value,message:$("newMessage").value});selected=d.conversation.id;await loadCustomer();selectCustomer(selected)}
    catch(x){$("newErr").textContent=x.message;b.disabled=false}
  });
}
$("new").onclick=$("start").onclick=newTicket;
$("threads").onclick=e=>{const b=e.target.closest("[data-id]");if(b)selectCustomer(b.dataset.id)};
$("reply").onsubmit=async e=>{
  e.preventDefault();if(!selected||busy)return;busy=true;$("err").textContent="";
  try{await api("send",{conversationId:selected,message:$("replyText").value});$("replyText").value="";await loadCustomer()}
  catch(x){$("err").textContent=x.message}finally{busy=false}
};
function formatDuration(minutes){if(minutes==null)return "—";const m=Math.max(0,Math.round(minutes));if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;if(h<24)return h+"h "+r+"m";return Math.floor(h/24)+"d "+(h%24)+"h"}
function renderSla(metrics){$("slaOpen").textContent=metrics.open??0;$("slaOverdue").textContent=metrics.overdue??0;$("slaEscalated").textContent=metrics.escalated??0;$("slaResolved").textContent=metrics.resolved??0;$("slaFirstResponse").textContent=formatDuration(metrics.avgFirstResponseMinutes);$("slaResolution").textContent=formatDuration(metrics.avgResolutionMinutes);$("slaOverdue").classList.toggle("sla-alert",!!metrics.overdue);$("slaEscalated").classList.toggle("sla-alert",!!metrics.escalated)}
function adminList(){
  const q=$("adminSearch").value.trim().toLowerCase(),p=$("adminPriorityFilter").value,s=$("adminStatusFilter").value;
  const rows=adminThreads.filter(c=>(p==="all"||c.priority===p)&&(s==="all"||c.status===s)&&(!q||[c.subject,c.customer_email,c.order_reference,c.assigned_email].some(v=>String(v||"").toLowerCase().includes(q))));
  $("adminThreads").innerHTML=rows.map(c=>{
    const last=adminMsgs.filter(m=>m.conversation_id===c.id).at(-1);
    const overdue=["open","waiting_support"].includes(c.status)&&c.next_response_due_at&&new Date(c.next_response_due_at)<new Date();const escalated=!!c.escalated_at;
    return '<button class="thread '+(selected===c.id?"chosen":"")+'" data-admin="'+esc(c.id)+'"><b>'+esc(c.subject)+'</b><small>'+esc(c.customer_email)+' · '+esc(last?.message||"")+'</small><small>'+dt(c.last_message_at)+' · '+label(c.status)+'</small><small><span class="ticket-priority priority-'+esc(c.priority)+'">'+priorityLabel(c.priority)+'</span> · '+esc(c.assigned_email||"Unassigned")+'</small>'+(overdue?'<small class="sla-overdue">OVERDUE · Due '+dt(c.next_response_due_at)+'</small>':escalated?'<small class="sla-escalated">ESCALATED · '+dt(c.escalated_at)+'</small>':'')+'</button>';
  }).join("")||"<p>No tickets match these filters.</p>";
}
function selectAdmin(id){
  selected=id;const c=adminThreads.find(x=>x.id===id);if(!c)return;
  api("admin_mark_read",{conversationId:id}).then(()=>{
    const stamp=new Date().toISOString();adminMsgs=adminMsgs.map(m=>m.conversation_id===id&&m.sender_role==="customer"&&!m.read_at?{...m,read_at:stamp}:m);
  }).catch(()=>{});
  $("customerEmail").textContent=c.customer_email;$("adminSubject").textContent=c.subject;
  $("adminOrder").textContent=c.order_reference?"Order: "+c.order_reference:"No order reference";
  $("adminStatus").value=c.status;$("adminPriority").value=c.priority||"normal";
  $("adminAssignee").innerHTML='<option value="">Unassigned</option>'+adminUsers.map(a=>'<option value="'+esc(a.user_id)+'">'+esc(a.email)+' ('+esc(a.role)+')</option>').join("");
  $("adminAssignee").value=c.assigned_to||"";
  const resolver=adminUsers.find(a=>a.user_id===c.resolved_by);$("adminResolution").textContent=c.resolved_at?"Resolved by "+(resolver?.email||"Sendora admin")+" · "+dt(c.resolved_at):"Not resolved";
  const overdue=["open","waiting_support"].includes(c.status)&&c.next_response_due_at&&new Date(c.next_response_due_at)<new Date();$("adminSlaInfo").textContent=c.next_response_due_at?((overdue?"OVERDUE · ":"Response due · ")+dt(c.next_response_due_at)+(c.escalated_at?" · ESCALATED":"")):(c.first_responded_at?"First response sent · "+dt(c.first_responded_at):"No active response deadline");$("adminSlaInfo").className="ticket-resolution"+(overdue||c.escalated_at?" sla-overdue":"");
  renderMsgs("adminMessages",adminMsgs.filter(m=>m.conversation_id===id));
  $("adminEmpty").hidden=true;$("adminActive").hidden=false;adminList();
}
function renderFeedback(metrics){$("feedbackTotal").textContent=metrics.total??0;$("feedbackAverage").textContent=metrics.average==null?"—":metrics.average+" / 5 ★";$("feedbackSatisfaction").textContent=metrics.satisfactionPercent==null?"—":metrics.satisfactionPercent+"%";$("feedbackCount").textContent=adminFeedback.length+" ratings";$("feedbackRows").innerHTML=adminFeedback.map(f=>'<article class="feedback-row"><div class="feedback-row-head"><b>'+esc(f.subject)+'</b><span class="feedback-stars">'+"★".repeat(f.rating)+"☆".repeat(5-f.rating)+'</span></div><small>'+esc(f.customer_email)+' · '+dt(f.submitted_at)+' · '+esc(f.ticket_status)+'</small><p>'+esc(f.feedback||"No written comment")+'</p><small>Ticket: '+esc(f.conversation_id)+'</small></article>').join("")||"<p>No customer ratings yet. Ratings will appear here after customers review resolved tickets.</p>"}
async function loadAdmin(){
  const [d,sla,settings,feedbackMetrics,feedbackData]=await Promise.all([api("admin_list"),api("admin_sla_dashboard"),api("admin_sla_settings"),api("admin_feedback_dashboard"),api("admin_feedback_list")]);isAdmin=true;adminThreads=d.conversations||[];adminMsgs=d.messages||[];adminUsers=d.admins||[];adminFeedback=feedbackData.feedback||[];renderSla(sla.metrics||{});renderFeedback(feedbackMetrics.metrics||{});
  $("slaUrgent").value=settings.settings.urgent_hours;$("slaHigh").value=settings.settings.high_hours;$("slaNormal").value=settings.settings.normal_hours;$("slaLow").value=settings.settings.low_hours;
  $("customer").hidden=true;$("admin").hidden=false;adminList();
  if(selected&&adminThreads.some(c=>c.id===selected))selectAdmin(selected);else if(adminThreads.length)selectAdmin(adminThreads[0].id);
}
$("adminThreads").onclick=e=>{const b=e.target.closest("[data-admin]");if(b)selectAdmin(b.dataset.admin)};
window.addEventListener("message",e=>{
  if(e.origin!==location.origin||!embeddedAdmin||e.data?.type!=="sendora:open-support")return;
  const id=String(e.data.conversationId||"");if(adminThreads.some(c=>c.id===id))selectAdmin(id);
});
$("supportEmailTest").onclick=async()=>{const button=$("supportEmailTest");button.disabled=true;button.textContent="Sending…";try{const result=await api("test_support_email");alert("Support test email sent to "+result.sentTo+". Check your inbox.");}catch(e){alert(e.message||"Support email test failed.");}finally{button.disabled=false;button.textContent="Test email";}};
$("refresh").onclick=()=>loadAdmin().catch(e=>alert(e.message));
$("slaSettingsForm").onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector("button");b.disabled=true;$("slaSettingsMessage").textContent="Saving…";try{await api("admin_update_sla_settings",{urgent_hours:Number($("slaUrgent").value),high_hours:Number($("slaHigh").value),normal_hours:Number($("slaNormal").value),low_hours:Number($("slaLow").value)});$("slaSettingsMessage").textContent="SLA targets saved.";await loadAdmin()}catch(x){$("slaSettingsMessage").textContent=x.message}finally{b.disabled=false}};
$("adminSearch").oninput=adminList;$("adminPriorityFilter").onchange=adminList;$("adminStatusFilter").onchange=adminList;
async function updateTicket(fields,control){
  if(!selected||busy)return;busy=true;control.disabled=true;
  try{await api("admin_ticket_update",{conversationId:selected,...fields});await loadAdmin()}
  catch(e){alert(e.message);await loadAdmin().catch(()=>{})}
  finally{busy=false;control.disabled=false}
}
$("adminStatus").onchange=e=>updateTicket({status:e.target.value},e.target);
$("adminPriority").onchange=e=>updateTicket({priority:e.target.value},e.target);
$("adminAssignee").onchange=e=>updateTicket({assignedTo:e.target.value||null},e.target);
$("adminReply").onsubmit=async e=>{
  e.preventDefault();if(!selected||busy)return;busy=true;$("adminErr").textContent="";
  try{await api("admin_reply",{conversationId:selected,message:$("adminReplyText").value});$("adminReplyText").value="";await loadAdmin()}
  catch(x){$("adminErr").textContent=x.message}finally{busy=false}
};
const embeddedAdmin=new URLSearchParams(location.search).get("embed")==="admin";
if(embeddedAdmin)document.body.classList.add("support-embedded");
(async()=>{
  try{
    const {data:{session}}=await supabase.auth.getSession();$("loading").hidden=true;
    if(!session){$("auth").hidden=false;return}
    if(embeddedAdmin){
      try{await loadAdmin()}catch(e){$("loading").textContent=e.message;$("loading").hidden=false;return}
    }else{
      $("customer").hidden=false;await loadCustomer();try{await loadAdmin()}catch{}
    }
    setInterval(()=>{if(document.hidden)return;isAdmin?loadAdmin().catch(()=>{}):loadCustomer().catch(()=>{})},20000);
  }catch(e){$("loading").textContent=e.message;$("loading").hidden=false}
})();