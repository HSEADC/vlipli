import '../allStyles.js';
import { mountCardMarkers } from '../components/card-marker.js';
import { mountCatalog } from '../components/catalog.js';
import { mountDoodles } from '../components/doodles.js';
import { mountPaperClay } from './paper-clay.js';
import { mountFooterPassers } from './footer-passers.js';
import { mountSiteClock } from '../components/site-clock.js';
import { mountHeaderSearch } from '../components/site-search.js';
import { mountPageTransition } from './page-transition.js';

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const masthead = document.querySelector('.S_SiteHeader');
const paper = document.querySelector('[data-paper-clay]');
export const syncControlMarkers = mountCardMarkers(motionPreference);
mountCatalog(syncControlMarkers);

for (const rail of document.querySelectorAll('.W_MaterialRailTrack, .styleguide-nav')) {
  rail.addEventListener('focusin', ({ target }) => {
    if (target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}

document.addEventListener('dragstart', (event) => {
  if (event.target.matches?.('img, a:has(img)')) event.preventDefault();
});

let imagePress;
document.addEventListener('pointerdown', (event) => {
  imagePress = event.isPrimary && event.button === 0 && event.target.matches?.('a img')
    ? { id: event.pointerId, x: event.clientX, y: event.clientY }
    : undefined;
});
document.addEventListener('pointermove', (event) => {
  if (imagePress?.id === event.pointerId && Math.hypot(event.clientX - imagePress.x, event.clientY - imagePress.y) >= 8) {
    imagePress.moved = true;
  }
}, { passive: true });
document.addEventListener('pointercancel', () => { imagePress = undefined; });
document.addEventListener('click', (event) => {
  // A mouseup over a linked image can still produce a click after native dragging is blocked.
  if (event.detail && imagePress?.moved) event.preventDefault();
  imagePress = undefined;
}, { capture: true });

if (masthead) {
  mountSiteClock(masthead);
  mountHeaderSearch(masthead, syncControlMarkers);
  syncControlMarkers?.();

  const root = document.documentElement;
  const articleHeading = document.querySelector('.review-heading');

  function measureHeadings() {
    root.style.setProperty('--site-masthead-size', `${masthead.offsetHeight}px`);
    if (articleHeading) root.style.setProperty('--article-masthead-size', `${articleHeading.offsetHeight}px`);
  }

  measureHeadings();
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(measureHeadings);
    sizes.observe(masthead);
    if (articleHeading) sizes.observe(articleHeading);
  }
}

if ('IntersectionObserver' in window && !motionPreference.matches) {
  const cards = document.querySelectorAll('[data-paper-settle], .friends-strip > li');
  const observer = new IntersectionObserver((entries) => {
    let count = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (document.hidden || document.documentElement.dataset.pageTransition
        || motionPreference.matches || entry.target.contains(document.activeElement)) continue;

      entry.target.style.setProperty('--card-delay', `${Math.min(count, 3) * 28}ms`);
      entry.target.dataset.cardArrival = '';
      count += 1;
    }
  }, { threshold: 0.08 });

  for (const card of cards) {
    const bounds = card.getBoundingClientRect();
    if (bounds.top >= innerHeight || bounds.bottom <= 0) observer.observe(card);
  }
  motionPreference.addEventListener('change', (event) => {
    if (event.matches) observer.disconnect();
  });
}

// The home edition replaces the initial cards. Measure the final DOM once
// all page modules have run, independently of the bundler's chunk order.
document.addEventListener('DOMContentLoaded', () => {
  mountDoodles();
  mountFooterPassers(motionPreference);
  const preparePaperClay = paper && mountPaperClay(paper, motionPreference);
  mountPageTransition(motionPreference, preparePaperClay);
}, { once: true });
