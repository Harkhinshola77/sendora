import { supabase } from "/js/supabase.js";

const byId = id => document.getElementById(id);
const form = byId("recovery-form");
const message = byId("recovery-message");
const params = new URLSearchParams(location.search);
const hash = new URLSearchParams(location.hash.slice(1));
const isRecoveryLink = params.get("type") === "recovery" || hash.get("type") === "recovery";

function showInvalid(text) {
  byId("recovery-title").textContent = "Reset link unavailable";
  byId("recovery-intro").textContent = text || "This password-reset link is invalid or has expired.";
  form.hidden = true;
  byId("recovery-invalid").hidden = false;
}

(async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session || !isRecoveryLink) {
      showInvalid("This password-reset link is invalid or has expired. Request a new link to continue.");
      return;
    }
    form.hidden = false;
  } catch {
    showInvalid();
  }
})();

function isStrongPassword(value) {
  return value.length >= 12 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const password = form.elements.password.value;
  const confirmation = form.elements.confirmPassword.value;
  message.textContent = "";
  if (!isStrongPassword(password)) {
    message.textContent = "Use at least 12 characters, including uppercase and lowercase letters, a number and a symbol.";
    return;
  }
  if (password !== confirmation) {
    message.textContent = "The passwords do not match. Please try again.";
    form.elements.confirmPassword.focus();
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Updating password…";
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    form.hidden = true;
    byId("recovery-title").textContent = "Password updated";
    byId("recovery-intro").textContent = "Your Sendora account is ready to use again.";
    byId("recovery-success").hidden = false;
    await supabase.auth.signOut();
  } catch (error) {
    message.textContent = error?.message || "We couldn't update your password. Request a fresh reset link and try again.";
    button.disabled = false;
    button.innerHTML = 'Update password <span>→</span>';
  }
});