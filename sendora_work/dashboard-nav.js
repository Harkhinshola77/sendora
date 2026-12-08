
(() => {
  const nav = document.querySelector('.admin-side-nav, header nav[aria-label="Customer navigation"]');
  if (!nav) return;
  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const pairs = links.map(link => ({
    link,
    section: document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)))
  })).filter(item => item.section);
  if (!pairs.length) return;
  const activate = target => {
    pairs.forEach(({link, section}) => {
      if (section === target) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    const pair = pairs.find(item => item.link === link);
    if (pair) {
      activate(pair.section);
      const menu = document.getElementById('menu');
      const customerNav = document.querySelector('header nav[aria-label="Customer navigation"]');
      if (menu && customerNav && customerNav.classList.contains('show')) {
        customerNav.classList.remove('show');
        menu.setAttribute('aria-expanded', 'false');
        menu.setAttribute('aria-label', 'Open menu');
        menu.textContent = '☰';
      }
    }
  });
  const initial = pairs.find(item => item.section.id === location.hash.slice(1)) || pairs[0];
  activate(initial.section);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting)
        .sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) activate(visible.target);
    }, {rootMargin:'-18% 0px -68% 0px', threshold:[0,.15,.35,.6]});
    pairs.forEach(({section}) => observer.observe(section));
  }
})();
