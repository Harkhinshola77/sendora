(() => {
 async function init() {
  const header=document.querySelector('body > header');
  if(!header) return;
  header.classList.add('sendora-global-menu');
  let nav=header.querySelector('nav');
  if(!nav){
   nav=document.createElement('nav');
   nav.innerHTML='<a href="/">Home</a><a href="/shop.html">Shop gifts</a><a href="/track-order.html">Track order</a><a href="/orders.html">My orders</a><a href="/wallet.html">Wallet</a><a href="/account.html">My account</a><a href="/support.html">Help & support</a>';
  }
  if(nav.parentElement!==header) header.appendChild(nav);
  nav.setAttribute('aria-label',nav.getAttribute('aria-label')||'Sendora navigation');
  if(!nav.querySelector('a')){
   nav.innerHTML='<a href="/">Home</a><a href="/shop.html">Shop gifts</a><a href="/track-order.html">Track order</a><a href="/orders.html">My orders</a><a href="/wallet.html">Wallet</a><a href="/account.html">My account</a><a href="/support.html">Help & support</a>';
  }
  const menuItems=[
   ['/','Home','<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'],
   ['/shop.html','Shop gifts','<path d="M3 8h18l-1.5 13h-15z"/><path d="M8 8a4 4 0 0 1 8 0"/>'],
   ['/gifts.html','Gift ideas','<path d="M20 12v9H4v-9M2 7h20v5H2z"/><path d="M12 7v14M12 7H7.5a2.5 2.5 0 1 1 2.5-2.5C10 6 12 7 12 7Zm0 0h4.5A2.5 2.5 0 1 0 14 4.5C14 6 12 7 12 7Z"/>'],
   ['/shop.html#flowers','Flowers','<path d="M12 12c-5-1-6-7-2-8 2 0 2 3 2 3s0-3 2-3c4 1 3 7-2 8Z"/><path d="M12 12c-4-4-9-1-7 3 1 2 4 0 4 0s-2 3 0 4c4 2 7-3 3-7ZM12 12c4-4 9-1 7 3-1 2-4 0-4 0s2 3 0 4c-4 2-7-3-3-7ZM12 12v10"/>'],
   ['/shop.html#cakes','Cakes & food','<path d="M4 11h16v9H4zM3 11l2-4h14l2 4"/><path d="M8 7V4m8 3V4M8 15h.01M12 15h.01M16 15h.01"/>'],
   ['/shop.html#letters','Letters','<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>'],
   ['#how','How it works','<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.1-1.5 2.4M12 17.5h.01"/>'],
   ['/orders.html','My orders','<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>'],
   ['/track-order.html','Track order','<path d="M3 5h11v12H3zM14 9h4l3 3v5h-7z"/><circle cx="7.5" cy="19" r="2"/><circle cx="17.5" cy="19" r="2"/>'],
   ['/wallet.html','Wallet','<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h2"/>'],
   ['/account.html','Account','<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'],
   ['/support.html','Support','<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1.1 1.1-1.9 1.5-1.9 3M12 17.5h.01"/>']
  ];
  const menuIcon=(path)=>'<svg class="sendora-menu-item-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
  function renderMenu(session){
   const createAccountCta=document.getElementById('create-account-nav');
   if(createAccountCta){createAccountCta.hidden=Boolean(session);createAccountCta.style.setProperty('display',session?'none':'','important');}
   nav.replaceChildren();
   const drawerHead=document.createElement('div');
   drawerHead.className='sendora-drawer-header';
   drawerHead.innerHTML='<a class="sendora-drawer-brand" href="/"><span class="sendora-drawer-mark">S</span><span><b>SENDORA</b><small>Everywhere you are. Wherever they are.</small></span></a><button class="sendora-drawer-close" type="button" aria-label="Close menu">×</button>';
   nav.appendChild(drawerHead);
   menuItems.forEach(([href,label,path])=>{
    const a=document.createElement('a');
    a.href=href;
    a.innerHTML=menuIcon(path)+'<span>'+label+'</span>';
    a.classList.add('sendora-menu-item');
    a.setAttribute('aria-label',label);
    const currentPath=window.location.pathname;
    const targetPath=href.startsWith('/')?href.split('#')[0]:null;
    if(targetPath && targetPath===currentPath){a.setAttribute('aria-current','page');}
    nav.appendChild(a);
   });
   const authLink=document.createElement('a');
   authLink.dataset.sendoraAuthMenu='true';
   authLink.className='sendora-menu-item sendora-menu-auth-item';
   if(session){
    authLink.href='#sendora-sign-out';
    authLink.innerHTML=menuIcon('<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>')+'<span>Sign out</span>';
    authLink.setAttribute('aria-label','Sign out of Sendora');
   } else {
    authLink.href='/login.html?returnTo=%2F';
    authLink.innerHTML=menuIcon('<path d="M14 17l5-5-5-5M19 12H7"/><path d="M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/>')+'<span>Sign in</span>';
    authLink.setAttribute('aria-label','Sign in to Sendora');
   }
   nav.appendChild(authLink);
  }
  let supabase=null;
  try{({supabase}=await import('/js/supabase.js'));const {data}=await supabase.auth.getSession();renderMenu(data?.session||null);supabase.auth.onAuthStateChange((_event,session)=>renderMenu(session));}
  catch(error){console.warn('Sendora menu authentication state unavailable',error);renderMenu(null);}

  let button=header.querySelector('#sendora-global-menu-toggle');
  if(!button){
   button=document.createElement('button');
   button.type='button';button.id='sendora-global-menu-toggle';button.className='sendora-global-menu-toggle';
   const old=header.querySelector('#menu');if(old) old.remove();
   const tools=header.querySelector('.sendora-header-tools');
   if(tools) header.insertBefore(button,tools);else header.insertBefore(button,nav);
  }
  button.classList.add('sendora-global-menu-toggle');
  button.innerHTML="<svg class='sendora-four-dot-icon' viewBox='0 0 54 54' aria-hidden='true'><rect x='1' y='1' width='52' height='52' rx='14' fill='#f2eaf6' stroke='#d9c7e5' stroke-width='1.5'/><circle cx='20' cy='20' r='4' fill='#76518f'/><circle cx='34' cy='20' r='4' fill='#76518f'/><circle cx='20' cy='34' r='4' fill='#76518f'/><circle cx='34' cy='34' r='4' fill='#76518f'/></svg>";
  let backdrop=document.querySelector('.sendora-menu-backdrop');
  if(!backdrop){backdrop=document.createElement('button');backdrop.type='button';backdrop.className='sendora-menu-backdrop';backdrop.setAttribute('aria-label','Close menu');document.body.appendChild(backdrop);}
  backdrop.onclick=()=>setOpen(false);
  const drawerClose=()=>setOpen(false);
  nav.querySelector('.sendora-drawer-close')?.addEventListener('click',drawerClose);
  button.style.setProperty('grid-column','1','important');
  button.style.setProperty('grid-area','menu','important');
  button.style.setProperty('grid-row','2','important');
  button.style.setProperty('justify-self','start','important');
  button.style.setProperty('align-self','center','important');
  button.style.setProperty('order','0','important');
  button.style.setProperty('margin','0','important');
  button.style.setProperty('box-shadow','none','important');
  const setOpen=(open)=>{
   const mobile=window.matchMedia('(max-width:760px)').matches;
   header.classList.toggle('sendora-menu-open',open);
   button.setAttribute('aria-expanded',String(open));
   button.setAttribute('aria-label',open?'Close menu':'Open menu');
   button.classList.toggle('is-open',open);
   backdrop.classList.toggle('is-visible',mobile&&open);
   backdrop.setAttribute('aria-hidden',String(!(mobile&&open)));
   if(mobile){
    nav.style.setProperty('display',open?'flex':'none','important');
    nav.style.setProperty('position','fixed','important');
    nav.style.setProperty('top','0','important');
    nav.style.setProperty('left','0','important');
    nav.style.setProperty('bottom','0','important');
    nav.style.setProperty('right','auto','important');
    nav.style.setProperty('width','min(84vw,360px)','important');
    nav.style.setProperty('max-width','360px','important');
    nav.style.setProperty('height','100dvh','important');
    nav.style.setProperty('max-height','100dvh','important');
    nav.style.setProperty('overflow-y','auto','important');
    nav.style.setProperty('overflow-x','hidden','important');
    nav.style.setProperty('transform',open?'translateX(0)':'translateX(-105%)','important');
    nav.style.setProperty('flex-direction','column','important');
    nav.style.setProperty('align-items','stretch','important');
    nav.style.setProperty('justify-content','flex-start','important');
    nav.style.setProperty('gap','4px','important');
    nav.style.setProperty('padding','12px 14px 24px','important');
    nav.style.setProperty('background','#fff','important');
    nav.style.setProperty('background-color','#fff','important');
    nav.style.setProperty('opacity','1','important');
    nav.style.setProperty('visibility','visible','important');
    nav.style.setProperty('backdrop-filter','none','important');
    nav.style.setProperty('-webkit-backdrop-filter','none','important');
    nav.style.setProperty('box-shadow','12px 0 36px rgba(30,18,38,.16)','important');
    nav.style.setProperty('border','0','important');
    nav.style.setProperty('border-radius','0','important');
    nav.style.setProperty('z-index','100001','important');
    nav.style.setProperty('transition','transform .28s ease','important');
    nav.style.setProperty('box-sizing','border-box','important');
    nav.querySelectorAll('a.sendora-menu-item').forEach(a=>{
     a.style.setProperty('display','flex','important');
     a.style.setProperty('width','100%','important');
     a.style.setProperty('min-height','54px','important');
     a.style.setProperty('align-items','center','important');
     a.style.setProperty('justify-content','flex-start','important');
     a.style.setProperty('box-sizing','border-box','important');
     a.style.setProperty('padding','13px 16px','important');
     a.style.setProperty('border','0','important');
     a.style.setProperty('border-radius','13px','important');
     a.style.setProperty('color','#34313a','important');
     a.style.setProperty('background',a.hasAttribute('aria-current')?'#f05a24':'transparent','important');
     a.style.setProperty('text-decoration','none','important');
     a.style.setProperty('font-size','16px','important');
     a.style.setProperty('font-weight','650','important');
     if(a.hasAttribute('aria-current'))a.style.setProperty('color','#fff','important');
    });
   } else {
    backdrop.classList.remove('is-visible');
    nav.style.setProperty('display','flex','important');
    nav.style.setProperty('position','static','important');
    nav.style.setProperty('grid-column','1 / -1','important');
    nav.style.setProperty('grid-area','nav','important');
    nav.style.setProperty('grid-row','3','important');
    nav.style.setProperty('width','100%','important');
    nav.style.setProperty('max-height','none','important');
    nav.style.setProperty('overflow','visible','important');
    nav.style.setProperty('transform','none','important');
    nav.style.setProperty('flex-direction','row','important');
    nav.style.setProperty('align-items','center','important');
    nav.style.setProperty('justify-content','center','important');
    nav.style.setProperty('gap','10px','important');
    nav.style.setProperty('padding','0','important');
    nav.style.setProperty('background','#fff','important');
    nav.style.setProperty('box-shadow','none','important');
    nav.style.setProperty('z-index','30','important');
    nav.querySelectorAll('a').forEach(a=>{a.style.removeProperty('width');a.style.removeProperty('min-height');a.style.removeProperty('padding');});
   }
  };
  document.addEventListener('keydown',event=>{if(event.key==='Escape')setOpen(false);});
  header.style.setProperty('z-index','99999','important');
  nav.style.setProperty('position','relative','important');
  nav.style.setProperty('z-index','999999','important');
  nav.style.setProperty('pointer-events','auto','important');
  nav.querySelectorAll('a').forEach(a=>{
   a.style.setProperty('pointer-events','auto','important');
   a.style.setProperty('cursor','pointer','important');
  });
  if(nav.dataset.sendoraLinksBound!=='true'){
   nav.dataset.sendoraLinksBound='true';
   nav.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link||!nav.contains(link))return;
    const href=link.getAttribute('href');
    if(!href||href.startsWith('javascript:'))return;
    setOpen(false);
    if(link.dataset.sendoraAuthMenu==='true' && href.startsWith('/login.html')){
     event.preventDefault();
     event.stopPropagation();
     document.dispatchEvent(new CustomEvent('sendora:open-account',{detail:{trigger:link}}));
     return;
    }
    event.preventDefault();
    event.stopPropagation();
    if(href==='#sendora-sign-out'){
     if(!supabase){window.location.assign('/login.html');return;}
     link.style.pointerEvents='none';
     link.querySelector('span').textContent='Signing out…';
     supabase.auth.signOut().then(({error})=>{if(error)throw error;window.location.assign('/');}).catch(error=>{console.error('Sendora sign out failed',error);link.style.pointerEvents='';link.querySelector('span').textContent='Sign out';alert('We could not sign you out. Please try again.');});
     return;
    }
    if(href.startsWith('#'))return;
    window.location.assign(new URL(href,window.location.href).href);
   },true);
  }
  setOpen(false);
  if(button.dataset.sendoraBound!=='true'){
   button.dataset.sendoraBound='true';
   button.addEventListener('click',()=>setOpen(!header.classList.contains('sendora-menu-open')));
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();