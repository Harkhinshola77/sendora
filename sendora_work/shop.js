import { createShopStore, SORTS } from "/js/wix/shop-store.js";
import { subscribeCart, addLine } from "/js/wix/cart-store.js";
import { supabase } from "/js/supabase.js";
const grid=document.getElementById("shop-grid"), count=document.getElementById("result-count"), error=document.getElementById("shop-error"), more=document.getElementById("load-more"), clear=document.getElementById("clear-filters"), sort=document.getElementById("sort-select");
const shop=createShopStore();
const requestedCategoryId=new URLSearchParams(location.search).get("categoryId");
let requestedCategoryApplied=false;
const categoryNav=document.getElementById("shop-categories");
function renderCategories(s){if(!categoryNav)return;const items=[{id:"",name:"All gifts"},...(s.categories||[])];categoryNav.innerHTML=items.map(c=>`<button type="button" data-category="${esc(c.id||"")}" aria-pressed="${(s.activeCategoryId||"")===c.id}">${esc(c.name)}</button>`).join("");}
categoryNav?.addEventListener("click",e=>{const b=e.target.closest("button[data-category]");if(b)shop.setActiveCategoryId(b.dataset.category||null);});
const esc=v=>String(v??"").replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function amount(value){const n=Number(String(value??"").replace(/[^0-9.-]/g,""));return Number.isFinite(n)?n:null;}
function displayPrice(value){return value||"Price on request";}
Object.keys(SORTS).forEach(k=>sort.add(new Option(SORTS[k].label,k)));
document.getElementById("search-form").addEventListener("submit",e=>{e.preventDefault();shop.setFilters({search:document.getElementById("search-input").value.trim()});});
sort.addEventListener("change",()=>shop.setSort(sort.value));
clear.addEventListener("click",()=>{document.getElementById("search-input").value="";shop.clearFilters();});
more.addEventListener("click",()=>shop.loadMore());
let shopInventoryByProduct=new Map(),shopInventoryKey="";
function applyShopInventory(products){for(const p of products||[]){const card=grid.querySelector('[data-product-id="'+CSS.escape(p.id)+'"]');if(!card)continue;const rows=shopInventoryByProduct.get(p.id)||[];if(!rows.length)continue;const base=rows.find(x=>!x.variant_id),variants=rows.filter(x=>x.variant_id);const qty=variants.length?variants.reduce((n,x)=>n+(x.status==="active"?Number(x.on_hand):0),0):Number(base?.on_hand||0);const available=rows.some(x=>x.status==="active"&&Number(x.on_hand)>0);const label=card.querySelector("[data-stock-label]");if(label)label.textContent=available?(variants.length?"Stock available across variants":qty+" in stock"):"Out of stock";card.classList.toggle("shop-card-out-of-stock",!available);const button=card.querySelector("button[data-add]");if(button&&!available){button.disabled=true;button.textContent="Out of stock";}}}
function loadShopInventory(products){const ids=(products||[]).map(p=>p.id).filter(Boolean),key=ids.join("|");if(!key||key===shopInventoryKey)return;shopInventoryKey=key;supabase.functions.invoke("sendora-inventory",{body:{action:"availability",productIds:ids}}).then(({data,error})=>{if(error||!data?.success)return;shopInventoryByProduct=new Map();for(const item of data.items||[]){const rows=shopInventoryByProduct.get(item.product_id)||[];rows.push(item);shopInventoryByProduct.set(item.product_id,rows);}applyShopInventory(products);}).catch(()=>{});}
function card(p,s){
  const url=`/product.html?slug=${encodeURIComponent(p.slug||"")}`;
  const image=p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="shop-no-image">🎁</div>`;
  const price=p.fromPrice?"From "+esc(displayPrice(p.price)):(p.maxPrice&&p.maxPrice!==p.price?esc(displayPrice(p.price))+" – "+esc(displayPrice(p.maxPrice)):esc(displayPrice(p.price||"Price on request")));
  const ready=p.availability!=="OUT_OF_STOCK";
  const action=p.quickAddable?`<button class="commerce-button wide" type="button" data-add="${esc(p.id)}" data-variant="${esc(p.minPriceVariantId)}" ${s.pendingProductId===p.id?"disabled":""}>${s.pendingProductId===p.id?"Adding…":"Add to cart"}</button>`:`<a class="commerce-button wide" href="${url}">View gift</a>`;
  return `<article class="shop-card" data-product-id="${esc(p.id)}"><a class="shop-card-image" href="${url}">${image}</a><div class="shop-card-body">${(p.ribbons||[]).length?`<span class="shop-ribbon">${esc(p.ribbons[0].name||p.ribbons[0])}</span>`:""}<h2><a href="${url}">${esc(p.name)}</a></h2><div class="shop-price">${price}${p.compareAtPrice?` <del>${esc(p.compareAtPrice)}</del>`:""}</div>${p.compareAtPrice?`<span class="shop-sale-label">${esc(p.discountNames?.[0]||"Sale")}</span>`:""}<p class="availability-label" data-stock-label>${ready?"Available to order":"Check availability"}</p>${action}</div></article>`;
}
shop.subscribe(s=>{
  if(s.products?.length)loadShopInventory(s.products);
  renderCategories(s);
  if(requestedCategoryId&&!requestedCategoryApplied&&s.categories?.length){
    requestedCategoryApplied=true;
    if(s.categories.some(c=>c.id===requestedCategoryId))shop.setActiveCategoryId(requestedCategoryId);
  }
  count.textContent=s.total===null?"":`${s.total} gifts`;
  error.textContent=s.error||"";
  clear.hidden=!s.hasActiveFilters;
  more.hidden=!s.hasMore;
  more.disabled=!!s.loadingMore;
  if(s.loading && !s.products){grid.innerHTML=`<p class="loading-state">Loading gifts…</p>`;return;}
  if(s.error && !s.products){grid.innerHTML=`<div class="commerce-message"><h2>We couldn't load the gifts</h2><button class="commerce-button" id="retry-shop" type="button">Try again</button></div>`;return;}
  if(!s.products?.length){grid.innerHTML=`<div class="commerce-message"><h2>No gifts found</h2><p>Try another search or clear your filters.</p></div>`;return;}
  grid.innerHTML=s.products.map(p=>card(p,s)).join("");
});
grid.addEventListener("click",e=>{const b=e.target.closest("button[data-add]");if(!b)return;addLine(b.dataset.add,b.dataset.variant,1).catch(()=>{});});
grid.addEventListener("click",e=>{if(e.target.id==="retry-shop")shop.retry();});
shop.start();
subscribeCart(s=>{const el=document.getElementById("cart-count");if(el)el.textContent=String(s.cart?s.cart.itemCount:0);});
