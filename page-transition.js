import './page-transition.css';

const storageKey = 'cvetuli:page-transition';
const focusKey = 'cvetuli:history-focus';
const view = document.documentElement;

function routeKey(url) {
  return url.origin + url.pathname.replace(/\/index\.html$/, '/');
}

function isOnScreen(rect, width, height) {
  return rect.right > 0 && rect.left < width && rect.bottom > 0 && rect.top < height;
}

function measurePieces(phase) {
  const width = view.clientWidth;
  const height = innerHeight;
  const groups = { header: [], up: [], right: [], down: [] };
  const outside = [];
  const shadow = 12;

  function collect(element, direction, bounds) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const visible = bounds?.(rect, style) || rect;
    if (!isOnScreen(visible, width, height)) {
      outside.push(element);
      return;
    }

    // Let departing banners reveal their full width through the stationary carousel viewport.
    const wholeBanner = phase === 'out' && element.classList.contains('O_FeatureBanner');
    const clipRight = wholeBanner ? -shadow : rect.right - width;
    const clipLeft = wholeBanner ? -shadow : -rect.left;
    groups[direction].push({
      element, visible, wholeBanner, translate: style.translate,
      transform: style.transform === 'none' ? 'translate(0)' : style.transform,
      clip: [-rect.top, clipRight, rect.bottom - height, clipLeft].map((edge) => `${edge}px`).join(' '),
    });
  }

  const stage = document.querySelector('.review-stage');
  const main = document.querySelector('main');
  const home = main.matches('.W_HomeLayout');
  const reviewEntrance = phase === 'in' && stage;
  const lists = main.matches('.catalog-layout');
  const paper = document.createElement('div');
  paper.className = 'page-transition-paper';
  paper.setAttribute('aria-hidden', 'true');
  if (reviewEntrance) paper.classList.add('page-transition-paper--review');
  if (!stage || reviewEntrance) {
    document.body.prepend(paper);
    collect(paper, 'down');
  }

  collect(document.querySelector('.S_SiteHeader'), 'header');
  collect(document.querySelector('.S_HeaderSearch:not([hidden])'), 'down');
  collect(document.querySelector('.S_SiteFooter'), 'down');
  collect(document.querySelector('.skip-link:focus'), 'up');

  if (stage) {
    collect(document.querySelector('.review-heading'), 'up');
    collect(document.querySelector('.review-sheet'), 'right');
    collect(main.querySelector(':scope > .paper-clay:has(.paper-passer-lane)'), 'right');
    collect(stage, 'down', (rect, style) => {
      const right = style.position === 'sticky' ? rect.right : width;
      stage.style.setProperty('--page-portrait-paper', `0 ${rect.right - right}px 0 ${rect.left}px`);
      return { top: rect.top, bottom: rect.bottom, left: 0, right };
    });
  } else if (home) {
    for (const card of main.querySelectorAll('.W_FeatureTrack > .O_FeatureBanner')) collect(card, 'right');
    const pieces = '.C_FeatureControls, :scope > section:not(.S_Featured), :scope > .paper-clay, :scope > [data-doodle-loose]';
    for (const section of main.querySelectorAll(pieces)) {
      // Transforming a whole section would flatten its cards and heading into one layer.
      if (section.querySelector(':scope > :is(.C_HomeMaterials, .W_MaterialRailTrack)')) {
        for (const part of section.children) collect(part, 'down');
      } else collect(section, 'down');
    }
  } else if (lists) {
    const pieces = ':scope > :not(.C_MaterialCards, .passer-layer, [hidden]), .passer-layer > :is(.passer, .passer__message:not([hidden]))';
    for (const section of main.querySelectorAll(pieces)) {
      collect(section, section.hasAttribute('data-doodle-loose') ? 'right' : 'down');
    }
    for (const card of main.querySelectorAll('.C_MaterialCards > .O_MaterialCard:not([hidden])')) collect(card, 'right');
  } else {
    collect(main, 'down');
  }

  for (const element of outside) element.dataset.pageOffscreen = '';
  for (const [group, pieces] of Object.entries(groups)) {
    if (!pieces.length) continue;
    const direction = group === 'header' ? 'up' : group;
    // All layers in a group travel far enough to clear the viewport.
    const edges = pieces.map(({ visible, wholeBanner }) => direction === 'up' ? Math.min(height, visible.bottom)
      : direction === 'right' ? width - (wholeBanner ? visible.left : Math.max(0, visible.left))
      : height - Math.max(0, visible.top));
    const distance = Math.ceil(Math.max(...edges) + shadow);
    const travel = direction === 'right' ? `${distance}px, 0` : `0, ${direction === 'up' ? -distance : distance}px`;
    for (const { element, clip, transform, translate } of pieces) {
      element.style.setProperty('--page-viewport-clip', clip);
      element.style.setProperty('--page-resting-transform', transform);
      element.style.setProperty('--page-travel', `translate(${travel})`);
      // Hover and scroll may have been moving an element when the link was activated.
      element.style.setProperty('--page-resting-translate', translate);
      delete element.dataset.cardArrival;
      element.dataset.pagePiece = direction;
    }
  }

  const pieces = Object.values(groups).flat().map(({ element }) => element);
  return {
    pieces,
    restore() {
      paper.remove();
      stage?.style.removeProperty('--page-portrait-paper');
      for (const element of outside) delete element.dataset.pageOffscreen;
      for (const element of pieces) {
        delete element.dataset.pagePiece;
        for (const property of ['--page-viewport-clip', '--page-resting-transform', '--page-resting-translate', '--page-travel']) {
          element.style.removeProperty(property);
        }
      }
    },
  };
}

function prefetchPage(destination) {
  // Prefetch only the chosen HTML, using the browser's navigation-prefetch cache.
  const url = new URL(destination);
  // Chromium accepts a secure loopback context; WebKit requires HTTPS.
  const securePrefetch = url.protocol === 'https:' || (isSecureContext && navigator.userAgentData);
  if (!securePrefetch || !HTMLScriptElement.supports?.('speculationrules')
    || navigator.connection?.saveData) return;
  url.hash = '';
  const hint = document.createElement('script');
  hint.type = 'speculationrules';
  hint.textContent = JSON.stringify({ prefetch: [{ urls: [url.href] }] });
  document.head.append(hint);
  return hint;
}

function saveHistoryFocus(element) {
  const index = Array.prototype.indexOf.call(document.links, element);
  const focus = element?.id ? { id: element.id }
    : index >= 0 ? { index, href: element.getAttribute('href') } : null;
  try { history.replaceState({ ...history.state, [focusKey]: focus }, ''); }
  catch { /* The browser may already have deactivated this history entry. */ }
}

function historyFocus() {
  const focus = history.state?.[focusKey];
  if (!focus) return;
  if (focus.id) return document.getElementById(focus.id);
  const link = document.links.item(focus.index);
  if (link?.getAttribute('href') === focus.href) return link;
}

export function mountPageTransition(motion, preparePaperClay) {
  const routes = document.querySelector('meta[name="page-transition-routes"]');
  if (!routes) return;
  const targets = new Set(routes.content.split(' ').map((path) => routeKey(new URL(path, location.href))));
  const homeRoute = routeKey(new URL(document.querySelector('.A_SiteName').href));
  const nav = window.navigation;
  const isHistoryLoad = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  let phase;
  let departingFocus;

  document.addEventListener('focusin', (event) => {
    if (event.target.matches('a[href], [id][tabindex]')) saveHistoryFocus(event.target);
  });

  function restoreHistoryFocus(focus) {
    if (document.activeElement === document.body && focus?.isConnected) {
      focus.focus({ preventScroll: true });
    }
  }

  if (isHistoryLoad) restoreHistoryFocus(historyFocus());

  function clear({ keepMarker = false, focus = false } = {}) {
    const current = phase;
    const wasTransitioning = Boolean(view.dataset.pageTransition);
    phase = undefined;
    delete view.dataset.pageDestination;

    if (current) {
      current.events.abort();
      clearTimeout(current.timeout);
      current.layout?.restore();
      current.hint?.remove();
      document.body.inert = false;
      for (const animation of current.paused ?? []) animation.play();
      if (current.destination && !keepMarker) {
        try { sessionStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
      }
    }

    // The old document can still paint after pagehide. Keep it covered until a history restore.
    if (keepMarker) return;
    delete view.dataset.pageTransition;
    if (focus && current?.focus?.isConnected) current.focus.focus({ preventScroll: true });
    if (wasTransitioning) document.dispatchEvent(new Event('page-transition-end'));
  }

  function run(direction, options, done) {
    const events = new AbortController();
    const { signal } = events;
    const paused = document.querySelector('.W_FeatureTrack')?.getAnimations().filter(
      (animation) => animation.playState === 'running',
    ) ?? [];
    for (const animation of paused) animation.pause();
    const layout = measurePieces(direction);
    phase = { direction, events, layout, paused, focus: document.activeElement, ...options };
    const current = phase;
    const animationName = direction === 'out' ? 'page-paper-away' : 'page-paper-back';
    let started = false;
    addEventListener('wheel', (event) => {
      if (event.cancelable) event.preventDefault();
    }, { passive: false, signal });

    function finish() {
      if (phase !== current || current.finished) return;
      current.finished = true;
      clearTimeout(current.timeout);
      performance.mark(`page-transition:${direction}-end`);
      done();
    }

    for (const element of layout.pieces) {
      element.addEventListener('animationstart', (event) => {
        if (started || event.target !== element || event.animationName !== animationName) return;
        started = true;
        performance.mark(`page-transition:${direction}-start`);
      }, { signal });
    }

    if (options.toHome) view.dataset.pageDestination = 'home';
    view.dataset.pageTransition = direction;
    document.body.inert = true;
    const animations = layout.pieces.flatMap((element) => element.getAnimations())
      .filter((animation) => animation.animationName === animationName);
    if (!animations.length) { finish(); return; }
    // Both sequences keep the transition active until the last moving layer finishes.
    const endTime = Math.max(...animations.map((animation) => animation.effect.getComputedTiming().endTime));
    current.timeout = setTimeout(finish, endTime + 100);
    Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
  }

  if (view.dataset.pageTransition === 'pending') {
    view.dataset.pageTransition = 'ready';
    requestAnimationFrame(async () => {
      if (view.dataset.pageTransition !== 'ready') return;
      if (motion.matches || document.hidden) { clear(); return; }
      const target = location.hash ? document.querySelector(':target') : null;
      target?.scrollIntoView();
      await preparePaperClay?.();
      if (view.dataset.pageTransition !== 'ready') return;
      if (motion.matches || document.hidden) { clear(); return; }
      run('in', target ? { focus: target } : {}, () => clear({ focus: Boolean(target) }));
    });
  } else {
    preparePaperClay?.();
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey
      || event.shiftKey || event.altKey || motion.matches || document.hidden) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || link.relList.contains('external')
      || (link.target && link.target.toLowerCase() !== '_self')) return;
    const destination = new URL(link.href);
    const here = new URL(location.href);
    const destinationRoute = routeKey(destination);
    if (!targets.has(destinationRoute) || destination.username || destination.password
      || (destinationRoute === routeKey(here) && destination.search === here.search)) return;
    if (phase) { event.preventDefault(); return; }

    let storage;
    try { storage = sessionStorage; } catch { return; }
    event.preventDefault();
    performance.mark('page-transition:click', { startTime: event.timeStamp });
    const hint = prefetchPage(destination);
    run('out', { destination: destination.href, hint, toHome: destinationRoute === homeRoute }, () => {
      view.dataset.pageTransition = 'wait';
      try {
        storage.setItem(storageKey, JSON.stringify({
          destination: destination.href,
          expires: Date.now() + 45000,
        }));
      } catch { /* Continue with a regular arrival if the marker cannot be stored. */ }
      phase.timeout = setTimeout(() => clear({ focus: true }), 20000);
      location.assign(destination.href);
    });
  });

  function interrupt() {
    if (view.dataset.pageTransition === 'wait') window.stop();
    clear({ focus: true });
  }

  addEventListener('keydown', (event) => {
    if (view.dataset.pageTransition === 'ready' && event.key === 'Tab') {
      clear();
    } else if (phase && event.key === 'Escape') {
      interrupt();
    } else if (phase?.direction === 'in' && event.key === 'Tab') {
      clear({ focus: true });
    } else if (phase?.direction === 'out' && event.key === 'Tab') {
      event.preventDefault();
    }
  }, { capture: true });
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    const destination = view.dataset.pageTransition === 'out' ? phase?.destination : undefined;
    clear({ focus: true });
    if (destination) location.assign(destination);
  });
  nav?.addEventListener('navigateerror', () => { if (phase) clear({ focus: true }); });
  nav?.addEventListener('navigate', (event) => {
    const current = phase;
    if (!current) return;
    if (event.destination.url !== current.destination) { clear(); return; }
    event.signal.addEventListener('abort', () => {
      if (phase === current) clear({ focus: true });
    }, { once: true, signal: current.events.signal });
  });
  addEventListener('pagehide', (event) => {
    const keepMarker = view.dataset.pageTransition === 'wait';
    const focus = phase?.focus ?? document.activeElement;
    departingFocus = event.persisted ? focus : undefined;
    clear({ keepMarker });
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted && view.dataset.pageTransition === 'wait') clear();
    if (event.persisted || isHistoryLoad) restoreHistoryFocus(event.persisted ? departingFocus : historyFocus());
    departingFocus = undefined;
  });
}
