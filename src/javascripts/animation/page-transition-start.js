// Runs in the head, before the document can paint.
(() => {
  try {
    const key = 'vlipli:page-transition';
    const pending = sessionStorage.getItem(key);
    if (!pending) return;
    sessionStorage.removeItem(key);
    const { destination, expires } = JSON.parse(pending);
    if (destination !== location.href || Date.now() >= expires
      || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // The navigation timing entry is not always available while the head is parsing.
    const activation = window.navigation?.activation?.navigationType;
    const timing = performance.getEntriesByType('navigation')[0]?.type;
    if (activation === 'traverse' || activation === 'reload'
      || (timing ? timing !== 'navigate' : [1, 2].includes(performance.navigation?.type))) return;

    const root = document.documentElement;
    root.dataset.pageTransition = 'pending';
    const awaitingArrival = () => ['pending', 'ready'].includes(root.dataset.pageTransition);
    // Let site-motion claim the transition on document before the fallback runs on window.
    window.addEventListener('DOMContentLoaded', () => {
      if (root.dataset.pageTransition === 'pending') delete root.dataset.pageTransition;
    }, { once: true });
    const timer = setTimeout(() => {
      if (awaitingArrival()) delete root.dataset.pageTransition;
    }, 10000);
    const observer = new MutationObserver(() => {
      if (awaitingArrival()) return;
      clearTimeout(timer);
      observer.disconnect();
    });
    observer.observe(root, { attributeFilter: ['data-page-transition'] });
  } catch {
    // Storage can be unavailable. The page still opens as usual.
  }
})();
