// Load Supabase with a fallback CDN so a single CDN outage does not block the admin module.
let createClient;
let moduleLoadError;
try {
  ({ createClient } = await import("https://esm.sh/@supabase/supabase-js@2?bundle"));
} catch (firstError) {
  moduleLoadError = firstError;
  try {
    ({ createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"));
  } catch (secondError) {
    throw new Error("Could not load the secure dashboard library from either CDN. " + (secondError?.message || moduleLoadError?.message || "Network error"));
  }
}

// Admin routes use tab-scoped storage: closing the browser tab ends the admin session.
// Customer routes retain normal persistent sign-in.
const isAdminRoute = typeof window !== "undefined" && /^\/admin(?:[-/]|\.html|$)/.test(window.location.pathname);
const authOptions = {
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  flowType: "implicit",
  ...(isAdminRoute ? { storage: window.sessionStorage } : {})
};

export const supabase = createClient("https://olpabwxwstmftmdjxgjx.supabase.co", "sb_publishable_E1H0fP9dmnYoQX7MhVp03Q_xiqI5XIs", { auth: authOptions });
