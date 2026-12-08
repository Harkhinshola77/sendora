import { supabase } from "/js/supabase.js";

const byId = id => document.getElementById(id);
const loginForm = byId("login-form");
const registerForm = byId("register-form");
const verifyPanel = byId("verify-form");
const forgotForm = byId("forgot-form");
const approval = byId("approval-notice");
const accountDialog = byId("create-account");
const params = new URLSearchParams(location.search);
const safeReturn = (() => {
  const requested = params.get("returnTo") || "";
  if (!requested.startsWith("/") || requested.startsWith("//") || requested.includes("\\\\")) return "/";
  try {
    const target = new URL(requested, location.origin);
    return target.origin === location.origin ? target.pathname + target.search + target.hash : "/";
  } catch { return "/"; }
})();
let pendingEmail = "";

// SENDORA_CLOUDFLARE_TURNSTILE_V1
const TURNSTILE_SITE_KEY = "0x4AAAAAAGaCQ3zWChZsxI36";
const captchaTokens = { register: "", login: "" };
const captchaWidgets = { register: null, login: null };
let turnstileReady = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileReady) return turnstileReady;
  turnstileReady = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-sendora-turnstile="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(window.turnstile), { once: true });
      existing.addEventListener("error", () => reject(new Error("Security verification could not load. Please refresh and try again.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.sendoraTurnstile = "1";
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => reject(new Error("Security verification could not load. Please refresh and try again."));
    document.head.appendChild(script);
  });
  return turnstileReady;
}
async function ensureCaptcha(mode) {
  const container = byId(mode + "-captcha");
  if (!container || captchaWidgets[mode] !== null) return;
  if (accountDialog && !accountDialog.classList.contains("sendora-modal-open")) return;
  container.hidden = false;
  try {
    const turnstile = await loadTurnstile();
    if (!turnstile || !container.isConnected || container.closest("form").hidden || captchaWidgets[mode] !== null) return;
    captchaWidgets[mode] = turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "auto",
      callback: token => { captchaTokens[mode] = token; },
      "expired-callback": () => { captchaTokens[mode] = ""; },
      "error-callback": () => { captchaTokens[mode] = ""; showMessage(mode === "register" ? "register-error" : "login-error", "Security verification failed. Please try again."); }
    });
  } catch (error) {
    showMessage(mode === "register" ? "register-error" : "login-error", error.message || "Security verification could not load.");
  }
}
function resetCaptcha(mode) {
  captchaTokens[mode] = "";
  if (window.turnstile && captchaWidgets[mode] !== null) window.turnstile.reset(captchaWidgets[mode]);
}

function showOnly(target) {
  [loginForm, registerForm, verifyPanel, forgotForm].forEach(form => { if (form) form.hidden = form !== target; });
  approval.hidden = true;
  if (target === registerForm) ensureCaptcha("register");
  if (target === loginForm) ensureCaptcha("login");
}
function setMode(mode) {
  showOnly(mode === "register" ? registerForm : loginForm);
  byId("tab-login").setAttribute("aria-pressed", String(mode === "login"));
  byId("tab-register").setAttribute("aria-pressed", String(mode === "register"));
  byId("member-title").textContent = mode === "register" ? "Create your account" : "Welcome back";
}
function showMessage(id, message) { byId(id).textContent = message; }
async function applySignupPromo(session) {
  const code = String(session?.user?.user_metadata?.sendora_promo_code || "").trim().toUpperCase();
  if (!code) return;
  try {
    const { data, error } = await supabase.functions.invoke("redeem-promo", { body: { code } });
    if (error) { let message = error.message || "Promo redemption failed."; try { const body = await error.context?.json(); if (body?.error) message = body.error; } catch {} throw new Error(message); }
    if (!data?.success) throw new Error(data?.error || "This promo code could not be applied.");
    showMessage("login-error", "Promo applied: " + (Number(data.amount_kobo || 0) / 100).toLocaleString("en-NG", { style: "currency", currency: "NGN" }) + " has been added to your Sendora wallet.");
    const { error: clearError } = await supabase.auth.updateUser({ data: { sendora_promo_code: null } });
    if (clearError) console.warn("Promo metadata cleanup will retry on the next sign-in.", clearError);
  } catch (error) { showMessage("login-error", error?.message || "Your account was created, but the promo could not be applied. Open your wallet and try the code there."); }
}

// SENDORA_PASSWORD_STRENGTH_V1: stronger signup password guidance.
function isStrongSignupPassword(value) {
  return value.length >= 12 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}
function setBusy(form, busy, label) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) { button.dataset.originalText = button.textContent; button.disabled = true; button.textContent = label || "Please wait…"; }
  else { button.disabled = false; button.textContent = button.dataset.originalText || button.textContent; }
}
function showVerification(email) {
  pendingEmail = email;
  verifyPanel.innerHTML = '<p class="member-notice">We sent a confirmation link to <strong id="verify-email"></strong>. Open that email and click the link before signing in. Check your spam folder too.</p><p class="member-error" id="verify-error" role="alert"></p><button class="member-submit" id="resend-confirmation" type="button">Resend confirmation email <span>→</span></button><p class="form-terms">Your account will be ready after you confirm your email address.</p>';
  byId("verify-email").textContent = email;
  showOnly(verifyPanel);
  byId("resend-confirmation").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Sending…";
    const { error } = await supabase.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: location.origin + "/login.html?confirmed=1" } });
    showMessage("verify-error", error ? error.message : "A new confirmation email has been sent.");
    button.disabled = false;
    button.innerHTML = 'Resend confirmation email <span>→</span>';
  });
}

if (byId("forgot-password-link") && byId("forgot-back-to-login") && forgotForm) {
byId("forgot-password-link").addEventListener("click", () => {
  [loginForm, registerForm, verifyPanel, forgotForm].forEach(form => { form.hidden = form !== forgotForm; });
  approval.hidden = true;
  byId("member-title").textContent = "Reset your password";
  showMessage("forgot-error", "");
  forgotForm.reset();
  forgotForm.elements.email.value = loginForm.elements.email.value.trim();
  forgotForm.elements.email.focus();
});
byId("forgot-back-to-login").addEventListener("click", () => setMode("login"));
forgotForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!forgotForm.reportValidity()) return;
  const email = forgotForm.elements.email.value.trim().toLowerCase();
  showMessage("forgot-error", "");
  setBusy(forgotForm, true, "Sending reset link…");
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + "/reset-password.html"
    });
    if (error) throw error;
    showMessage("forgot-error", "If an account exists for that email, a password-reset link has been sent. Check your inbox and spam folder.");
    forgotForm.reset();
  } catch (error) {
    showMessage("forgot-error", error?.message || "We couldn't send the reset email. Please try again shortly.");
  } finally {
    setBusy(forgotForm, false);
  }
});

}

byId("tab-login").addEventListener("click", () => setMode("login"));
byId("tab-register").addEventListener("click", () => setMode("register"));
setMode(params.has("returnTo") ? "login" : "register");


registerForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!registerForm.reportValidity()) return;
  const email = registerForm.elements.email.value.trim().toLowerCase();
  const password = registerForm.elements.password.value;
  if (!isStrongSignupPassword(password)) {
    showMessage("register-error", "Choose a stronger password with at least 12 characters, including uppercase and lowercase letters, a number and a symbol.");
    registerForm.elements.password.focus();
    return;
  }
  const firstName = registerForm.elements.firstName.value.trim();
  const lastName = registerForm.elements.lastName.value.trim();
  const promoCode = registerForm.elements.promoCode.value.trim().toUpperCase();
  showMessage("register-error", "");
  if (!captchaTokens.register) { showMessage("register-error", "Please complete the security check before creating your account."); return; }
  const captchaToken = captchaTokens.register;
  setBusy(registerForm, true);
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        captchaToken,
        data: { first_name: firstName, last_name: lastName, full_name: [firstName, lastName].filter(Boolean).join(" "), sendora_promo_code: promoCode || null },
        emailRedirectTo: location.origin + "/login.html?confirmed=1"
      }
    });
    if (error) throw error;
    if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
      showMessage("register-error", "Email already registered. This email address has already been used to create a Sendora account. Please sign in or use another email address.");
      return;
    }
    if (!data.session) showVerification(email);
    else { await applySignupPromo(data.session); location.assign(safeReturn); }
  } catch (error) {
    showMessage("register-error", error?.message || "We couldn't create your account. Please try again.");
  } finally { resetCaptcha("register"); setBusy(registerForm, false); }
});

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  const email = loginForm.elements.email.value.trim().toLowerCase();
  const password = loginForm.elements.password.value;
  showMessage("login-error", "");
  if (!captchaTokens.login) { showMessage("login-error", "Please complete the security check before signing in."); return; }
  const captchaToken = captchaTokens.login;
  setBusy(loginForm, true);
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
    if (error) throw error;
    if (!data.session) throw new Error("Please confirm your email address before signing in.");
    await applySignupPromo(data.session);
    location.assign(safeReturn);
  } catch (error) {
    const message = error?.message || "We couldn't sign you in. Please check your details.";
    showMessage("login-error", /email not confirmed/i.test(message) ? "Please confirm your email from the link we sent before signing in." : message);
  } finally { resetCaptcha("login"); setBusy(loginForm, false); }
});

(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session && location.pathname === "/login.html") { await applySignupPromo(session); location.replace(safeReturn); return; }
  if (params.get("confirmed") === "1" || location.hash.includes("type=signup")) {
    const { data: current } = await supabase.auth.getSession();
    if (current.session) { location.replace("/"); return; }
    setMode("login");
    showMessage("login-error", "Your email link has been confirmed. You can now sign in.");
  }
})();


// SENDORA_ACCOUNT_MODAL_V4: reliable click-to-open account dialog.
let lastAccountTrigger = null;
if (accountDialog) {
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "sendora-modal-close";
  closeButton.setAttribute("aria-label", "Close account window");
  closeButton.innerHTML = "&times;";
  const memberCard = accountDialog.querySelector(".sendora-member-card");
  if (memberCard) memberCard.prepend(closeButton);
  accountDialog.setAttribute("role", "dialog");
  accountDialog.setAttribute("aria-modal", "true");
  accountDialog.setAttribute("aria-label", "Sendora account");
  accountDialog.setAttribute("aria-hidden", "true");
  function closeSendoraAccount() {
    accountDialog.classList.remove("sendora-modal-open");
    accountDialog.setAttribute("aria-hidden", "true");
    document.body.classList.remove("sendora-modal-lock");
    if (lastAccountTrigger && lastAccountTrigger.focus) lastAccountTrigger.focus();
  }
  function openSendoraAccount(event) {
    if (event) event.preventDefault();
    lastAccountTrigger = event?.currentTarget || document.activeElement;
    const requestedMode = lastAccountTrigger?.dataset?.accountMode || (lastAccountTrigger?.pathname === "/login.html" ? "login" : "");
    if (requestedMode === "login" || requestedMode === "register") setMode(requestedMode);
    accountDialog.classList.add("sendora-modal-open");
    accountDialog.setAttribute("aria-hidden", "false");
    document.body.classList.add("sendora-modal-lock");
    window.setTimeout(() => {
      ensureCaptcha(registerForm.hidden ? "login" : "register");
      const target = accountDialog.querySelector("#register-form:not([hidden]) input, #login-form:not([hidden]) input");
      if (target) target.focus();
    }, 80);
  }
  closeButton.addEventListener("click", closeSendoraAccount);
  document.addEventListener("click", event => {
    const trigger = event.target.closest('a[href="#create-account"], a[href="/login.html"], a[href="/login.html#create-account"], .signup-header-link, .myus-header-cta');
    if (trigger) openSendoraAccount(event);
    else if (event.target === accountDialog && accountDialog.classList.contains("sendora-modal-open")) closeSendoraAccount();
  });
  document.addEventListener("sendora:open-account", event => {
    const trigger = event.detail?.trigger;
    openSendoraAccount({ preventDefault() {}, currentTarget: trigger });
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && accountDialog.classList.contains("sendora-modal-open")) closeSendoraAccount();
  });
  if (location.hash === "#create-account") {
    history.replaceState(null, "", location.pathname + location.search);
    openSendoraAccount();
  }
}
