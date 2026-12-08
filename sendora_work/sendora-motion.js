/* Sendora scroll motion: reveal content as it enters the viewport. */
(() => {
  const selectors = [
    ".hero-copy", ".hero-image", ".intro > *", ".category-card",
    ".how-heading", ".steps article", ".world", ".shop-card",
    ".product-layout > *", ".product-info > *", ".cart-line",
    ".cart-summary", ".delivery-panel", ".member-card",
    ".sendora-member-card", ".shop-intro", ".shop-tools"
  ].join(",");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;
  const seen = new WeakSet();
  let observer;
  const reveal = (root = document) => {
    const nodes = [];
    if (root instanceof Element && root.matches(selectors)) nodes.push(root);
    if (root.querySelectorAll) nodes.push(...root.querySelectorAll(selectors));
    nodes.forEach((node, index) => {
      if (seen.has(node)) return;
      seen.add(node);
      node.classList.add("sendora-motion-reveal");
      node.style.setProperty("--sendora-motion-delay", Math.min(index % 5, 4) * 75 + "ms");
      if (observer) observer.observe(node);
      else node.classList.add("sendora-motion-visible");
    });
  };
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("sendora-motion-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
  }
  reveal();
  if (observer && "MutationObserver" in window) {
    new MutationObserver(records => records.forEach(record => {
      record.addedNodes.forEach(node => { if (node instanceof Element) reveal(node); });
    })).observe(document.body, { childList: true, subtree: true });
  }
})();
