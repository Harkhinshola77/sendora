import { supabase } from "/js/supabase.js";
const root = document.getElementById("wallet-root");
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
const naira = kobo => "₦" + (Number(kobo || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function walletMarkup() {
  return '<section class="sendora-wallet" aria-labelledby="wallet-title"><div class="wallet-heading"><div><span class="wallet-kicker">SENDORA WALLET</span><h2 id="wallet-title">Your wallet</h2><p>Manage your balance and review your recent wallet activity.</p></div><div class="wallet-balance"><small>AVAILABLE BALANCE</small><strong id="wallet-balance">₦0.00</strong></div></div><div class="wallet-deposit"><label for="wallet-amount">Amount to deposit (NGN)</label><div class="wallet-deposit-row"><input id="wallet-amount" type="number" inputmode="numeric" min="500" max="5000000" step="100" placeholder="e.g. 10000"><button id="wallet-deposit-button" type="button">Add money</button></div><small>Minimum ₦500. Maximum ₦5,000,000 per deposit. Secure payment powered by Paystack.</small><p id="wallet-message" role="status" aria-live="polite"></p></div><div class="wallet-promo" style="margin:18px 0;padding:16px;border:1px solid #eadfce;border-radius:14px;background:#fffaf3"><label for="wallet-promo-code" style="display:block;font-weight:700;margin-bottom:8px">Have a promo code?</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="wallet-promo-code" type="text" maxlength="32" autocomplete="off" placeholder="Enter promo code" style="flex:1;min-width:160px;padding:12px;border:1px solid #d9d0c5;border-radius:9px;text-transform:uppercase"><button id="wallet-promo-button" type="button" style="padding:12px 18px;border:0;border-radius:9px;background:#ef725c;color:white;font-weight:700;cursor:pointer">Apply code</button></div><p id="wallet-promo-message" role="status" aria-live="polite" style="margin:8px 0 0"></p></div><section id="sendora-loyalty" style="margin:24px 0;padding:22px;border:1px solid #eadfce;border-radius:18px;background:#fffaf3"><div style="display:flex;justify-content:space-between;gap:14px;align-items:center;flex-wrap:wrap"><div><span class="wallet-kicker">SENDORA REWARDS</span><h2 style="margin:7px 0">Loyalty points</h2><p style="font-size:12px;color:#737b88">Earn points from successful purchases and turn them into wallet credit.</p></div><div style="background:#17243a;color:white;border-radius:13px;padding:14px 18px;text-align:center"><small>YOUR POINTS</small><strong id="loyalty-points" style="display:block;font-size:25px">—</strong></div></div><p id="loyalty-earn-rule"></p><p id="loyalty-redeem-rule"></p><form id="loyalty-redeem-form" style="display:grid;gap:8px;border-top:1px solid #eee5dc;padding:14px 0"><label for="loyalty-redeem-points">Points to redeem</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="loyalty-redeem-points" type="number" min="100" step="1" placeholder="e.g. 1000" required style="flex:1;min-width:150px;padding:11px"><button id="loyalty-redeem-button" type="submit">Redeem to wallet</button></div><p id="loyalty-redeem-message" role="status"></p></form><div style="border-top:1px solid #eee5dc;padding-top:14px"><h3>Invite a friend</h3><p style="font-size:12px;color:#737b88">Share your code. You both receive points after your friend completes their first successful order.</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><strong id="loyalty-referral-code" style="font-size:16px;letter-spacing:2px">Loading…</strong><button id="loyalty-copy-code" type="button">Copy code</button></div><small id="loyalty-referral-count"></small><form id="loyalty-claim-form" style="display:grid;gap:8px;border-top:1px solid #eee5dc;padding:14px 0"><label for="loyalty-claim-code">Have a friend’s referral code?</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="loyalty-claim-code" maxlength="12" placeholder="Enter referral code" style="flex:1;min-width:150px;padding:11px"><button type="submit" id="loyalty-claim-button">Apply code</button></div><p id="loyalty-claim-message" role="status"></p></form></div><div style="border-top:1px solid #eee5dc;padding-top:10px"><h3>Points history</h3><div id="loyalty-history"><p class="wallet-empty">Loading points history…</p></div></div></section><div class="wallet-history"><h3>Recent transactions</h3><div id="wallet-transactions"><p class="wallet-empty">Loading transactions…</p></div></div><div class="wallet-history" style="margin-top:24px"><h3>Refund history</h3><p style="color:#77808d;font-size:13px;line-height:1.6;margin:0 0 14px">Refunds from cancelled eligible orders are returned to your Sendora wallet.</p><div id="wallet-refunds"><p class="wallet-empty">Loading refund history…</p></div></div></section><div class="account-actions"><a class="account-secondary" href="/account.html">Back to my profile</a><a class="account-secondary" href="/shop.html">Explore gifts</a></div>';
}
async function loadWallet(userId) {
  const balanceNode = document.getElementById("wallet-balance");
  const historyNode = document.getElementById("wallet-transactions");
  const refundsNode = document.getElementById("wallet-refunds");
  try {
    const [{ data: wallet, error: walletError }, { data: transactions, error: txError }] = await Promise.all([
      supabase.from("wallet_accounts").select("balance_kobo,currency").eq("user_id", userId).maybeSingle(),
      supabase.from("wallet_transactions").select("reference,type,status,amount_kobo,currency,description,provider,created_at,completed_at,metadata").eq("user_id", userId).order("created_at", { ascending: false }).limit(100)
    ]);
    if (walletError) {
      balanceNode.textContent = "Unavailable";
      historyNode.innerHTML = '<p class="wallet-empty">Could not load your wallet. Please try again.</p>';
      refundsNode.innerHTML = '<p class="wallet-empty">Refund history is temporarily unavailable.</p>';
      return;
    }
    balanceNode.textContent = naira(wallet?.balance_kobo || 0);
    if (txError) {
      historyNode.innerHTML = '<p class="wallet-empty">Transaction history is temporarily unavailable.</p>';
      refundsNode.innerHTML = '<p class="wallet-empty">Refund history is temporarily unavailable.</p>';
      return;
    }
    if (!transactions?.length) {
      historyNode.innerHTML = '<p class="wallet-empty">No wallet activity yet. Your wallet is optional — you can shop without adding money.</p>';
    } else {
      historyNode.innerHTML = '<div class="wallet-transaction-list">' + transactions.slice(0, 10).map(tx => '<div class="wallet-transaction"><div><strong>' + escapeHtml(tx.description || (tx.type === "deposit" ? "Wallet deposit" : tx.type === "purchase" ? "Purchase" : tx.type)) + '</strong><small>' + escapeHtml(new Date(tx.created_at).toLocaleString()) + ' · ' + escapeHtml(tx.status) + '</small></div><b class="' + (tx.type === "deposit" || tx.type === "refund" || tx.provider === "sendora_promo" || tx.provider === "sendora_loyalty" ? "credit" : "debit") + '">' + (tx.type === "deposit" || tx.type === "refund" || tx.provider === "sendora_promo" || tx.provider === "sendora_loyalty" ? "+" : "−") + naira(tx.amount_kobo) + '</b></div>').join("") + '</div>';
    }
    const refunds = (transactions || []).filter(tx => tx.type === "refund");
    if (!refunds.length) {
      refundsNode.innerHTML = '<p class="wallet-empty">No refunds yet. Any eligible order refund will appear here.</p>';
    } else {
      refundsNode.innerHTML = '<div class="wallet-transaction-list">' + refunds.map(tx => {
        const metadata = tx.metadata && typeof tx.metadata === "object" ? tx.metadata : {};
        const orderReference = metadata.order_reference || (String(tx.reference || "").startsWith("REF-") ? String(tx.reference).slice(4) : "Not available");
        const date = tx.completed_at || tx.created_at;
        const status = String(tx.status || "unknown").replace(/_/g, " ");
        return '<article class="wallet-transaction" style="align-items:flex-start"><div style="min-width:0;flex:1"><strong>Order refund</strong><small style="display:block;margin-top:5px">Date: ' + escapeHtml(new Date(date).toLocaleString()) + '</small><small style="display:block">Order: ' + escapeHtml(orderReference) + '</small><small style="display:block">Refund ref: ' + escapeHtml(tx.reference || "Not available") + '</small><small style="display:block">Status: ' + escapeHtml(status) + '</small></div><b class="' + (tx.status === "successful" ? "credit" : "") + '">' + (tx.status === "successful" ? "+" : "") + naira(tx.amount_kobo) + '</b></article>';
      }).join("") + '</div>';
    }
  } catch (error) {
    balanceNode.textContent = "Unavailable";
    historyNode.innerHTML = '<p class="wallet-empty">Your wallet could not connect. Check your connection and try again.</p>';
    refundsNode.innerHTML = '<p class="wallet-empty">Refund history could not load. Please try again.</p>';
    console.error("Sendora wallet load failed:", error);
  }
}
async function loyaltyApi(body){const {data,error}=await supabase.functions.invoke("customer-loyalty",{body});if(error){let message=error.message;try{const b=await error.context?.json();if(b?.error)message=b.error;}catch{}throw new Error(message);}if(!data?.success)throw new Error(data?.error||"Rewards request failed.");return data;}
async function loadLoyalty(userId){const pointsNode=document.getElementById("loyalty-points");try{const d=await loyaltyApi({action:"loyalty_overview"});const account=d.account,settings=d.settings||{};pointsNode.textContent=Number(account.points_balance||0).toLocaleString("en-NG");document.getElementById("loyalty-referral-code").textContent=account.referral_code;document.getElementById("loyalty-referral-count").textContent=(d.referral_count||0)+" friends referred";document.getElementById("loyalty-earn-rule").textContent=settings.enabled?settings.earn_points_per_1000_ngn+" point(s) for every ₦1,000 spent":"Rewards are temporarily paused.";document.getElementById("loyalty-redeem-rule").textContent=settings.points_per_naira+" points = ₦1 wallet credit · Minimum "+Number(settings.min_redeem_points).toLocaleString()+" points.";const history=document.getElementById("loyalty-history");history.innerHTML=(d.ledger||[]).length?'<div class="wallet-transaction-list">'+d.ledger.map(x=>'<div class="wallet-transaction"><div><strong>'+escapeHtml(x.description)+'</strong><small>'+escapeHtml(new Date(x.created_at).toLocaleString())+'</small></div><b class="'+(x.points_delta>0?"credit":"debit")+'">'+(x.points_delta>0?"+":"")+Number(x.points_delta).toLocaleString()+" pts</b></div>").join("")+'</div>':'<p class="wallet-empty">Your points activity will appear here.</p>';let redeemRequestId=null;document.getElementById("loyalty-redeem-form").onsubmit=async e=>{e.preventDefault();const button=document.getElementById("loyalty-redeem-button"),message=document.getElementById("loyalty-redeem-message"),points=Number(document.getElementById("loyalty-redeem-points").value);if(!Number.isSafeInteger(points)||points<=0){message.textContent="Enter a valid whole number of points.";return;}button.disabled=true;button.textContent="Redeeming…";try{const result=await loyaltyApi({action:"redeem_points",points,requestId:redeemRequestId||(redeemRequestId=crypto.randomUUID())});redeemRequestId=null;message.textContent=Number(result.points_redeemed).toLocaleString()+" points redeemed. "+naira(result.amount_kobo)+" added to your wallet.";document.getElementById("loyalty-redeem-points").value="";await loadWallet(userId);await loadLoyalty(userId);}catch(err){message.textContent=err.message;}finally{button.disabled=false;button.textContent="Redeem to wallet";}};document.getElementById("loyalty-claim-form").onsubmit=async e=>{e.preventDefault();const button=document.getElementById("loyalty-claim-button"),message=document.getElementById("loyalty-claim-message");button.disabled=true;try{const result=await loyaltyApi({action:"claim_referral",code:document.getElementById("loyalty-claim-code").value});message.textContent=result.message||"Referral code applied.";document.getElementById("loyalty-claim-code").value="";}catch(err){message.textContent=err.message;}finally{button.disabled=false;}};document.getElementById("loyalty-copy-code").onclick=async()=>{const button=document.getElementById("loyalty-copy-code");try{await navigator.clipboard.writeText(account.referral_code);button.textContent="Copied!";}catch{button.textContent="Select code above";}};}catch(error){pointsNode.textContent="Unavailable";document.getElementById("loyalty-history").innerHTML='<p class="wallet-empty">Rewards could not load. '+escapeHtml(error.message)+'</p>';}}
function render(session) {
  if (!session) {
    root.innerHTML = '<p class="member-notice">Please sign in to access your wallet.</p><div class="account-actions"><a class="account-primary" href="/login.html?returnTo=%2Fwallet.html">Sign in</a></div>';
    return;
  }
  root.innerHTML = walletMarkup();
  loadWallet(session.user.id);
  loadLoyalty(session.user.id);
  const walletMessage = document.getElementById("wallet-message");
  if (new URLSearchParams(location.search).get("wallet") === "return") walletMessage.textContent = "Payment return received. Your wallet will update after Paystack confirms the deposit.";
  const promoInput = document.getElementById("wallet-promo-code");
  const promoButton = document.getElementById("wallet-promo-button");
  const promoMessage = document.getElementById("wallet-promo-message");
  promoButton.addEventListener("click", async () => {
    const code = promoInput.value.trim().toUpperCase();
    if (!code) { promoMessage.textContent = "Enter a promo code first."; return; }
    promoButton.disabled = true; promoButton.textContent = "Applying…"; promoMessage.textContent = "Checking your promo code…";
    try {
      const { data, error } = await supabase.functions.invoke("redeem-promo", { body: { code } });
      if (error) { let message = error.message || "Promo redemption failed."; try { const body = await error.context?.json(); if (body?.error) message = body.error; } catch {} throw new Error(message); }
      if (!data?.success) throw new Error(data?.error || "This promo code could not be applied.");
      promoMessage.textContent = "Success! " + naira(data.amount_kobo) + " has been added to your wallet.";
      promoInput.value = "";
      await loadWallet(session.user.id);
    } catch (error) { promoMessage.textContent = error?.message || "Could not apply this code. Please try again."; }
    finally { promoButton.disabled = false; promoButton.textContent = "Apply code"; }
  });
  document.getElementById("wallet-deposit-button").addEventListener("click", async event => {
    const button = event.currentTarget;
    const amount = Number(document.getElementById("wallet-amount").value);
    if (!Number.isInteger(amount) || amount < 500 || amount > 5000000) { walletMessage.textContent = "Enter an amount from ₦500 to ₦5,000,000."; return; }
    button.disabled = true;
    button.textContent = "Connecting…";
    walletMessage.textContent = "Preparing secure payment…";
    try {
      const { data, error } = await supabase.functions.invoke("wallet-deposit", { body: { amountNaira: amount } });
      if (error) throw error;
      if (!data?.authorizationUrl) throw new Error(data?.error || "Could not start payment.");
      location.assign(data.authorizationUrl);
    } catch (error) {
      walletMessage.textContent = error?.message || "Could not start your deposit. Please try again.";
      button.disabled = false;
      button.textContent = "Add money";
    }
  });
}
(async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    render(session);
    supabase.auth.onAuthStateChange((_event, nextSession) => render(nextSession));
  } catch (error) {
    console.error("Sendora wallet authentication failed:", error);
    root.innerHTML = '<p class="member-notice">We could not connect to your secure wallet. Please sign in again, then reopen your wallet.</p><div class="account-actions"><a class="account-primary" href="/login.html?returnTo=%2Fwallet.html">Sign in again</a><a class="account-secondary" href="/shop.html">Continue shopping</a></div>';
  }
})();