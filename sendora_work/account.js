import { supabase } from "/js/supabase.js";
const byId = id => document.getElementById(id);
const root = byId("dashboard-error");
let activeUser = null;
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function setFeedback(id, message, kind = "") {
  const node = byId(id);
  if (!node) return;
  node.textContent = message;
  node.dataset.kind = kind;
}
function setBusy(form, busy, label) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || "Save";
  }
}
function render(session) {
  if (!session?.user) {
    location.replace("/login.html?returnTo=%2Faccount.html");
    return;
  }
  activeUser = session.user;
  const user = session.user;
  const meta = user.user_metadata || {};
  const first = meta.first_name || (meta.full_name || "").split(" ")[0] || "";
  const last = meta.last_name || (meta.full_name || "").split(" ").slice(1).join(" ") || "";
  const fullName = [first, last].filter(Boolean).join(" ") || "Sendora customer";
  const initials = fullName.split(/s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "S";
  byId("dashboard-avatar").textContent = initials;
  byId("dashboard-greeting").textContent = "Hello, " + fullName;
  byId("dashboard-email").textContent = user.email || "Email not available";
  byId("dashboard-email-input").textContent = user.email || "Email not available";
  byId("dashboard-first-name").textContent = first || "Not provided";
  byId("dashboard-last-name").textContent = last || "Not provided";
  byId("dashboard-status").textContent = user.email_confirmed_at ? "Verified account" : "Email not verified";
  byId("dashboard-status").dataset.verified = String(Boolean(user.email_confirmed_at));
  byId("dashboard-verification").textContent = user.email_confirmed_at ? "Verified" : "Pending verification";
  byId("dashboard-verification").dataset.verified = String(Boolean(user.email_confirmed_at));
  byId("dashboard-joined").textContent = user.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "Welcome to Sendora";
}
byId("request-account-change").addEventListener("click", async event => {
 const button = event.currentTarget; button.disabled = true; button.textContent = "Sending secure link…"; setFeedback("profile-feedback", "");
 try { const { error } = await supabase.auth.signInWithOtp({ email: activeUser.email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + "/account-change.html" } }); if (error) throw error; setFeedback("profile-feedback", "A secure account-change link has been sent to your registered email. Check your inbox.", "success"); }
 catch (error) { setFeedback("profile-feedback", error.message || "We could not send the link. Please try again.", "error"); }
 finally { button.disabled = false; button.textContent = "Request account information change"; }
});
byId("request-password-change").addEventListener("click", async event => {
 const button = event.currentTarget; button.disabled = true; button.textContent = "Sending reset link…"; setFeedback("password-feedback", "");
 try { const { error } = await supabase.auth.resetPasswordForEmail(activeUser.email, { redirectTo: location.origin + "/reset-password.html" }); if (error) throw error; setFeedback("password-feedback", "A password reset link has been sent to your registered email. Check your inbox.", "success"); }
 catch (error) { setFeedback("password-feedback", error.message || "We could not send the reset link. Please try again.", "error"); }
 finally { button.disabled = false; button.textContent = "Request password change"; }
});
byId("logout-button").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Signing out…";
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    location.assign("/");
  } catch (error) {
    root.textContent = error.message || "We couldn't sign you out. Please try again.";
    button.disabled = false;
    button.textContent = "Sign out";
  }
});
async function loadSupportEmailPreference() {
  const control = byId("support-email-enabled");
  const feedback = byId("support-email-feedback");
  if (!control || !feedback) return;
  control.disabled = true;
  feedback.textContent = "Loading your preference…";
  try {
    const { data, error } = await supabase.functions.invoke("customer-support", { body: { action: "get_support_email_preference" } });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Could not load your preference.");
    control.checked = data.enabled !== false;
    control.disabled = false;
    feedback.textContent = control.checked ? "On — you will receive support ticket emails." : "Off — support replies will remain available in your Sendora notifications.";
  } catch (error) {
    feedback.textContent = error.message || "We could not load this setting. Please refresh and try again.";
    control.disabled = true;
  }
}
byId("support-email-enabled")?.addEventListener("change", async event => {
  const control = event.currentTarget;
  const previous = !control.checked;
  const feedback = byId("support-email-feedback");
  control.disabled = true;
  feedback.textContent = "Saving your preference…";
  try {
    const { data, error } = await supabase.functions.invoke("customer-support", { body: { action: "update_support_email_preference", enabled: control.checked } });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Could not save your preference.");
    control.checked = data.enabled !== false;
    feedback.textContent = control.checked ? "Saved. Support ticket emails are on." : "Saved. Support ticket emails are off.";
  } catch (error) {
    control.checked = previous;
    feedback.textContent = error.message || "We could not save your setting. Please try again.";
  } finally {
    control.disabled = false;
  }
});


async function loadMarketingEmailPreference(){const control=byId("marketing-email-enabled"),feedback=byId("marketing-email-feedback");if(!control||!feedback)return;control.disabled=true;try{const {data,error}=await supabase.functions.invoke("sendora-marketing",{body:{action:"get_preference"}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not load marketing preference.");control.checked=data.enabled===true;control.disabled=false;feedback.textContent=control.checked?"On — promotional emails are enabled.":"Off — promotional emails are disabled.";}catch(e){feedback.textContent=e.message||"Could not load preference.";control.disabled=true;}}
byId("marketing-email-enabled")?.addEventListener("change",async e=>{const c=e.currentTarget,previous=!c.checked,f=byId("marketing-email-feedback");c.disabled=true;f.textContent="Saving preference…";try{const {data,error}=await supabase.functions.invoke("sendora-marketing",{body:{action:"update_preference",enabled:c.checked}});if(error)throw error;if(!data?.success)throw new Error(data?.error||"Could not save preference.");c.checked=data.enabled===true;f.textContent=c.checked?"Saved. Promotional emails are on.":"Saved. Promotional emails are off.";}catch(err){c.checked=previous;f.textContent=err.message||"Could not save preference.";}finally{c.disabled=false;}});

(async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    root.textContent = "We couldn't load your account. Please refresh and try again.";
    return;
  }
  if (!data.session) {
    location.replace("/login.html?returnTo=%2Faccount.html");
    return;
  }
  render(data.session);
  await loadSupportEmailPreference();
  await loadMarketingEmailPreference();
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) render(session);
    else location.replace("/login.html?returnTo=%2Faccount.html");
  });
})();