import { createProductDetailStore } from "/js/wix/product-detail-store.js";
import { subscribeCart } from "/js/wix/cart-store.js";
import { supabase } from "/js/supabase.js";

const root = document.getElementById("product-root");
const slug = new URLSearchParams(location.search).get("slug");
const store = createProductDetailStore({ slug });
const moneyNumber = value => { const n = Number(String(value ?? "").replace(/[^0-9.-]/g, "")); return Number.isFinite(n) ? n : null; };
const displayPrice = value => value || "Price available at checkout";
const esc = (v) => String(v ?? "").replace(/[&<>\"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

let productInventoryRows=[],inventoryProductLoaded="",inventoryProductLoading="";
function render(s) {
  if(s.product && inventoryProductLoaded!==s.product.id && inventoryProductLoading!==s.product.id){inventoryProductLoading=s.product.id;supabase.functions.invoke("sendora-inventory",{body:{action:"availability",productIds:[s.product.id]}}).then(({data,error})=>{if(!error&&data?.success)productInventoryRows=data.items||[];else productInventoryRows=[];inventoryProductLoaded=s.product.id;inventoryProductLoading="";render(store.getState());}).catch(()=>{inventoryProductLoaded=s.product.id;inventoryProductLoading="";});}
  if (!s.product) {
    root.innerHTML = `<div class="commerce-message"><h1>${s.notFound ? "Gift not found" : "Loading your gift…"}</h1><p>${s.notFound ? "This item may no longer be available." : "Please wait a moment."}</p><a class="commerce-button" href="/shop.html">Browse gifts</a></div>`;
    return;
  }
  const p = s.product;
  const productRows=productInventoryRows.filter(x=>x.product_id===p.id);
  const variantId=s.variant?.variantId||null;
  const stockRecord=(variantId?productRows.find(x=>x.variant_id===variantId):null)||productRows.find(x=>!x.variant_id)||null;
  const inventoryTracked=productRows.length>0;
  const inventoryLoading=inventoryProductLoaded!==p.id;
  const inventoryBlocked=inventoryTracked&&(inventoryLoading||!stockRecord||stockRecord.status!=="active"||Number(stockRecord.on_hand)<Number(s.quantity||1));
  const inventoryMessage=!inventoryTracked?"":inventoryLoading?"Checking Sendora stock…":!stockRecord?(productRows.some(x=>x.variant_id)?"This variant has no stock record yet. Please contact Sendora.":"Stock is not configured for this product."):stockRecord.status!=="active"?"This product is currently unavailable.":Number(stockRecord.on_hand)<=0?"Out of stock.":Number(stockRecord.on_hand)<Number(s.quantity||1)?"Only "+Number(stockRecord.on_hand)+" unit(s) left in stock.":Number(stockRecord.on_hand)+" unit(s) available.";
  document.title = `${p.name} | Sendora`;
  const gallery = (p.gallery || []).map(x => typeof x === "string" ? x : x.url).filter(Boolean);
  const hero = s.imageUrl || gallery[0] || "";
  const options = (s.optionGroups || []).map(g => `<fieldset class="commerce-field"><legend>${esc(g.name)}</legend><div class="choice-list">${g.choices.map(c => `<button type="button" class="choice ${c.selected ? "selected" : ""}" data-option="${esc(g.id)}" data-choice="${esc(c.choiceId)}" ${(!c.inStock || !c.exists) ? "disabled" : ""} aria-pressed="${!!c.selected}">${esc(c.name)}</button>`).join("")}</div></fieldset>`).join("");
  const modifiers = (p.modifiers || []).map(m => {
    if (m.type === "choices") return `<fieldset class="commerce-field"><legend>${esc(m.name || m.key)}</legend><div class="choice-list">${(m.choices || []).map(c => `<button type="button" class="choice" data-modifier="${esc(m.key)}" data-value="${esc(c.key)}">${esc(c.name)}</button>`).join("")}</div></fieldset>`;
    return `<label class="commerce-field"><span>${esc(m.name || m.key)}</span><input data-modifier="${esc(m.key)}" data-text-modifier maxlength="${Number(m.maxChars) || 300}" value="${esc(s.modifierValues?.[m.key] || "")}" placeholder="Add a personal message (optional)"></label>`;
  }).join("");
  root.innerHTML = `
    <div class="product-photo-column">
      <div class="product-photo">${hero ? `<img src="${esc(hero)}" alt="${esc(p.name)}">` : `<div class="photo-placeholder">A thoughtful gift, chosen with love</div>`}</div>
      ${gallery.length > 1 ? `<div class="product-thumbs">${gallery.map((u,i)=>`<button type="button" data-gallery="${i}" aria-label="View image ${i+1}"><img src="${esc(u)}" alt=""></button>`).join("")}</div>` : ""}
    </div>
    <div class="product-info">
      <p class="eyebrow">SENDORA GIFT COLLECTION</p><h1>${esc(p.name)}</h1>
      <div class="product-price">${esc(displayPrice(s.price || "Price available at checkout"))}${s.compareAtPrice ? `<del>${esc(displayPrice(s.compareAtPrice))}</del>` : ""}</div>${s.compareAtPrice ? `<span class="product-sale-label">${esc(p.discountNames?.[0] || "Sale")}</span>` : ""}
      ${p.descriptionHtml ? `<div class="product-description">${p.descriptionHtml}</div>` : "<p class=\"product-description\">A thoughtful gift for someone special. Availability and delivery details are confirmed for the recipient's destination before fulfilment.</p>"}
      ${options}${modifiers}
      <div class="quantity-row"><span>Quantity</span><button type="button" data-step="-1" aria-label="Decrease quantity">−</button><strong>${s.quantity}</strong><button type="button" data-step="1" aria-label="Increase quantity">+</button></div>
      <button class="commerce-button wide" type="button" data-add ${(!s.canAdd || s.adding || inventoryBlocked) ? "disabled" : ""}>${s.adding ? "Adding…" : inventoryBlocked ? "Out of stock" : s.isPreorder ? "Pre-order" : "Add to cart"}</button>
      ${s.blockedReason && !s.canAdd ? `<p class="inline-note">${esc(s.blockedReason)}</p>` : ""}
      ${s.error ? `<p class="commerce-error" role="alert">${esc(s.error)}</p>` : ""}
      ${s.isPreorder && s.preorderMessage ? `<p class="inline-note">${esc(s.preorderMessage)}</p>` : ""}
      <p class="inline-note inventory-stock-note">${esc(inventoryMessage)}</p>
      <p class="trust-note">Destination availability, delivery timing and final fulfilment details are confirmed before your order is accepted.</p>
    </div>`;
}

root.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.option) store.selectOption(b.dataset.option, b.dataset.choice);
  else if (b.dataset.modifier && b.dataset.value !== undefined) store.setModifier(b.dataset.modifier, b.dataset.value);
  else if (b.dataset.step) store.setQuantity(Math.max(1, store.getState().quantity + Number(b.dataset.step)));
  else if (b.hasAttribute("data-add")) store.add().catch(() => {});
  else if (b.dataset.gallery !== undefined) {
    const g = store.getState().product?.gallery || [];
    const item = g[Number(b.dataset.gallery)]; const url = typeof item === "string" ? item : item?.url;
    const img = root.querySelector(".product-photo img"); if (img && url) img.src = url;
  }
});
root.addEventListener("change", e => {
  const el = e.target.closest("[data-text-modifier]"); if (el) store.setModifier(el.dataset.modifier, el.value);
});
store.subscribe(render);
render(store.getState());
store.start();
subscribeCart(s => { const n = s.cart ? s.cart.itemCount : 0; const el = document.getElementById("cart-count"); if (el) el.textContent = String(n); });
