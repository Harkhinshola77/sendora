import { supabase } from "/js/supabase.js";
const link = document.getElementById("member-link");
const createAccountLink = document.getElementById("create-account-nav");
const loginPageCreateLink = document.querySelector(".myus-header-cta");
const bottomAccountSection = document.getElementById("create-account");
const loginPageBottomCta = document.querySelector(".myus-final");
const walletLink = document.getElementById("sendora-wallet-nav");
const balanceNode = document.getElementById("sendora-wallet-balance");
const naira = kobo => "₦" + (Number(kobo || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function installNotificationBell() {
  if (window.__sendoraNotificationBell) return;
  window.__sendoraNotificationBell = true;
  const header = document.querySelector("header");
  if (!header) return;
  let tools = header.querySelector(".sendora-header-tools");
  if (!tools) {
    tools = document.createElement("div");
    tools.className = "sendora-header-tools";
    header.insertBefore(tools, header.firstElementChild);
  }
  const bell = document.createElement("a");
  bell.className = "sendora-notification-nav";
  bell.id = "sendora-notification-nav";
  bell.href = "/notifications.html";
  bell.setAttribute("aria-label", "Open notifications");
  bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sendora-notification-count" id="sendora-notification-count" hidden>0</span>';
  tools.appendChild(bell);
  if (!document.getElementById("sendora-notification-bell-style")) {
    const style = document.createElement("style");
    style.id = "sendora-notification-bell-style";
    style.textContent = '.sendora-notification-nav{position:relative;display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;flex:none;border:1px solid #E9E1D7;border-radius:50%;background:#fff;color:#17243A;text-decoration:none;transition:background .2s,border-color .2s}.sendora-notification-nav:hover{background:#FDEAE6;border-color:#F3CFC4}.sendora-notification-nav svg{width:21px;height:21px}.sendora-notification-count{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;padding:0 5px;display:inline-flex;align-items:center;justify-content:center;border:2px solid #fff;border-radius:20px;background:#F06B62;color:#fff;font:800 10px/1 Arial,sans-serif}.sendora-notification-count[hidden]{display:none}.sendora-header-tools{display:flex;align-items:center;gap:9px;flex:none}@media(max-width:760px){.sendora-notification-nav{width:38px;height:38px}.sendora-header-tools{gap:6px}}';
    document.head.appendChild(style);
  }
  const badge = bell.querySelector(".sendora-notification-count");
  let currentSession = null;
  let loading = false;
  async function refreshCount(session = currentSession) {
    currentSession = session;
    if (!session) {
      badge.hidden = true;
      badge.textContent = "0";
      bell.href = "/login.html?returnTo=%2Fnotifications.html";
      bell.setAttribute("aria-label", "Sign in to view notifications");
      return;
    }
    bell.href = "/notifications.html";
    if (loading) return;
    loading = true;
    try {
      const { data, error } = await supabase.functions.invoke("customer-notifications", { body: { action: "list" } });
      if (error || !data?.success) throw error || new Error(data?.error || "Unable to load notifications");
      const count = Number(data.unreadCount || 0);
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count < 1;
      bell.setAttribute("aria-label", count ? "Open notifications, " + count + " unread" : "Open notifications, no unread updates");
    } catch {
      badge.hidden = true;
      bell.setAttribute("aria-label", "Open notifications");
    } finally {
      loading = false;
    }
  }
  supabase.auth.getSession().then(({ data }) => refreshCount(data?.session || null));
  supabase.auth.onAuthStateChange((_event, session) => { void refreshCount(session); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refreshCount(); });
  window.setInterval(() => { if (!document.hidden) void refreshCount(); }, 60000);
}

async function render(session) {
  installNotificationBell();
  if (link) {
    if (session) {
      link.textContent = "My Account";
      link.href = "/account.html";
      link.setAttribute("aria-label", "Open your Sendora account");
      link.style.display = "";
    } else {
      link.textContent = "Sign in";
      link.href = "/login.html?returnTo=%2F";
      link.setAttribute("aria-label", "Sign in to Sendora");
      link.style.display = "";
    }
  }
  if (createAccountLink) { createAccountLink.hidden = Boolean(session); createAccountLink.style.setProperty("display", session ? "none" : "", "important"); }
  if (loginPageCreateLink) { loginPageCreateLink.hidden = Boolean(session); loginPageCreateLink.style.display = session ? "none" : ""; }
  if (bottomAccountSection) { bottomAccountSection.hidden = Boolean(session); bottomAccountSection.style.display = session ? "none" : ""; }
  if (loginPageBottomCta) { loginPageBottomCta.hidden = Boolean(session); loginPageBottomCta.style.display = session ? "none" : ""; }
  if (!walletLink || !balanceNode) return;
  if (!session) {
    balanceNode.textContent = "Sign in to view";
    walletLink.href = "/login.html?returnTo=%2Fwallet.html";
    walletLink.setAttribute("aria-label", "Sign in to view your Sendora wallet");
    return;
  }
  walletLink.href = "/wallet.html";
  walletLink.setAttribute("aria-label", "Open your Sendora wallet");
  balanceNode.textContent = "Loading…";
  const { data, error } = await supabase.from("wallet_accounts").select("balance_kobo,currency").eq("user_id", session.user.id).maybeSingle();
  if (error) {
    balanceNode.textContent = "View wallet";
    return;
  }
  balanceNode.textContent = naira(data?.balance_kobo || 0);
}
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  await render(session);
  supabase.auth.onAuthStateChange((_event, nextSession) => { void render(nextSession); });
})();

function installSupportShortcut() {
 if (window.__sendoraSupportShortcut) return;
 window.__sendoraSupportShortcut = true;
 const header = document.querySelector("header");
 if (!header) return;
 const host = header.querySelector(".sendora-header-tools") || header;
 const link = document.createElement("a");
 link.href = "/support.html";
 link.className = "sendora-support-shortcut";
 link.textContent = "Support";
 link.setAttribute("aria-label","Contact Sendora support");
 host.appendChild(link);
 if (!document.getElementById("sendora-support-shortcut-style")) {
  const style=document.createElement("style");
  style.id="sendora-support-shortcut-style";
  style.textContent=".sendora-support-shortcut{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 13px;border:1px solid #E9E1D7;border-radius:12px;background:#fff;color:#17243A;text-decoration:none;font:700 11px 'DM Sans',sans-serif;white-space:nowrap}@media(max-width:700px){.sendora-support-shortcut{min-height:34px;padding:0 9px;font-size:10px}}";
  document.head.appendChild(style);
 }
}
installSupportShortcut();
