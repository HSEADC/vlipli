import { catalogStatus, filterCatalog, indexCatalog, searchTagKey } from './catalog.js';
import { bindWords } from './typography.js';

const stateKey = 'headerSearch';

async function loadCards(address) {
  const existing = document.querySelector('.catalog-layout--search > #catalog-results');
  if (existing) return existing.cloneNode(true);

  const [response] = await Promise.all([fetch(address), import('/stylesheets/components/catalog.css')]);
  if (!response.ok) throw new Error('Search catalog unavailable');
  const parsed = document.createElement('template');
  parsed.innerHTML = await response.text();
  const list = parsed.content.querySelector('.catalog-layout--search > #catalog-results');
  if (!list) throw new Error('Search catalog missing');

  // The same HTML serves the direct search page and the header on nested story routes.
  for (const element of list.querySelectorAll('[href], [src], [srcset]')) {
    for (const attribute of ['href', 'src']) {
      if (element.hasAttribute(attribute)) {
        element.setAttribute(attribute, new URL(element.getAttribute(attribute), response.url).href);
      }
    }
    if (element.hasAttribute('srcset')) {
      const candidates = element.srcset.split(',').map((candidate) => {
        const [path, size] = candidate.trim().split(/\s+/);
        return `${new URL(path, response.url).href} ${size}`;
      });
      element.srcset = candidates.join(', ');
    }
  }
  return list;
}

export function mountHeaderSearch(masthead, syncControlMarkers) {
  const template = document.getElementById('header-search-template');
  const searchLink = masthead.querySelector('.A_SearchLink');
  if (!template || !searchLink) return;

  const address = searchLink.href;
  // The style guide can open the same panel from its sample header.
  const toggles = [searchLink, ...document.querySelectorAll('[data-search-trigger]')].map((link) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = link.className;
    button.textContent = link.textContent;
    if (link.hasAttribute('aria-current')) button.setAttribute('aria-current', link.getAttribute('aria-current'));
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'header-search');
    link.replaceWith(button);
    return button;
  });
  let opener = toggles[0];
  const panel = template.content.firstElementChild.cloneNode(true);
  template.replaceWith(panel);

  const form = panel.querySelector('form');
  const query = form.elements.q;
  const example = query.placeholder;
  const scope = form.elements.scope;
  const tags = [...form.querySelectorAll('[name="tag"]')];
  const companionTypes = form.querySelector('[data-companion-types]');
  const articleOnly = form.querySelectorAll('[data-article-only]');
  const controls = [...toggles, ...form.querySelectorAll('[data-marker-selection]')];
  const results = panel.querySelector('#header-search-results');
  const status = results.querySelector('[role="status"]');
  const cards = results.querySelector('.W_HeaderSearchCards');
  const fallback = results.querySelector('.A_HeaderSearchFallback');
  const clear = form.querySelector('[data-header-search-clear]');
  const resetTags = results.querySelector('[data-header-search-reset-tags]');
  let listPromise;
  let revision = 0;
  let pressedInSearch;
  const isOpen = () => panel.hasAttribute('data-open');
  const withinSearch = (target) => masthead.contains(target) || panel.contains(target) || toggles.some((button) => button.contains(target));

  function getCards() {
    listPromise ??= loadCards(address).then((list) => {
      list.removeAttribute('id');
      return { list, entries: indexCatalog(list) };
    }).catch((error) => {
      listPromise = undefined;
      throw error;
    });
    return listPromise;
  }

  function syncScope() {
    const friends = scope.value === 'friend';
    companionTypes.hidden = !friends;
    for (const option of articleOnly) option.hidden = friends;
    for (const tag of tags) {
      if (tag.closest('[hidden]')) tag.checked = false;
    }
  }

  function formState() {
    return {
      q: query.value,
      scope: scope.value,
      tags: tags.filter((tag) => tag.checked).map((tag) => tag.value),
    };
  }

  function remember(result) {
    try {
      history.replaceState({
        ...history.state,
        [stateKey]: { ...formState(), open: isOpen(), result },
      }, '');
    } catch { /* Search still works when the browser limits history writes. */ }
  }

  function showStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  async function updateResults(restoreLink) {
    if (!isOpen()) return;
    const request = ++revision;
    const state = formState();
    const text = state.q.trim();
    const filtered = state.tags.length > 0 || state.scope !== 'all';
    clear.hidden = !text && !filtered;
    fallback.hidden = true;
    resetTags.hidden = true;
    syncControlMarkers?.(controls);

    if (!cards.firstElementChild) {
      results.setAttribute('aria-busy', 'true');
      query.placeholder = 'Ищем материалы…';
      showStatus(query.placeholder);
    }
    try {
      const { list, entries } = await getCards();
      if (request !== revision) return;
      const count = filterCatalog(entries, text, state.tags, state.scope);
      if (!list.isConnected) cards.append(list);
      cards.hidden = count === 0;
      results.scrollTop = 0;
      showStatus(catalogStatus(count, state.scope));
      resetTags.hidden = count > 0 || !state.tags.length;
      if (restoreLink) {
        const previous = [...list.querySelectorAll('[data-material]:not([hidden]) a')]
          .find((link) => link.href === restoreLink);
        if (document.activeElement === document.body) previous?.focus();
      }
    } catch {
      if (request !== revision) return;
      cards.hidden = true;
      showStatus(bindWords('Выдача не загрузилась.'));
      const url = new URL(address);
      if (text) url.searchParams.set('q', text);
      for (const tag of state.tags) url.searchParams.append('tag', tag);
      fallback.href = url.href;
      fallback.hidden = false;
    } finally {
      if (request === revision) {
        results.removeAttribute('aria-busy');
        query.placeholder = filtered ? 'Что найти?' : example;
      }
    }
  }

  function openSearch(focusInput = true, restoreLink) {
    if (panel.hidden) {
      panel.hidden = false;
      form.getBoundingClientRect();
    }
    panel.inert = false;
    panel.dataset.open = '';
    syncScope();
    for (const toggle of toggles) toggle.setAttribute('aria-expanded', 'true');
    if (focusInput) query.focus({ preventScroll: true });
    updateResults(restoreLink);
  }

  function closeSearch(restoreFocus = false) {
    const closing = ++revision;
    delete panel.dataset.open;
    for (const toggle of toggles) toggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) opener.focus({ preventScroll: true });
    panel.inert = true;
    syncControlMarkers?.(controls);
    remember();

    function finish() {
      if (revision !== closing || isOpen()) return;
      panel.hidden = true;
    }

    const transitions = [form, results].flatMap((element) => element.getAnimations?.() ?? []);
    if (transitions.length) Promise.allSettled(transitions.map((animation) => animation.finished)).then(finish);
    else finish();
  }

  function apply() {
    remember();
    updateResults();
  }

  for (const toggle of toggles) toggle.addEventListener('click', () => {
    opener = toggle;
    if (isOpen()) {
      closeSearch(true);
      return;
    }
    openSearch();
    remember();
  });
  // A story marks its parent section with aria-current="location". That link still navigates.
  masthead.querySelector('a[aria-current="page"]')?.addEventListener('click', (event) => {
    if (!isOpen() || event.defaultPrevented || event.button !== 0
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeSearch();
  });
  form.querySelector('[data-header-search-close]').addEventListener('click', () => closeSearch(true));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    apply();
  });
  query.addEventListener('input', (event) => {
    if (!event.isComposing) apply();
  });
  query.addEventListener('compositionend', apply);
  form.addEventListener('change', (event) => {
    if (event.target.name === 'scope') syncScope();
    if (event.target !== query) apply();
  });
  clear.addEventListener('click', () => {
    form.reset();
    syncScope();
    query.focus({ preventScroll: true });
    apply();
  });
  resetTags.addEventListener('click', () => {
    for (const tag of tags) tag.checked = false;
    query.focus({ preventScroll: true });
    apply();
  });

  cards.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (link) remember(link.href);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') pressedInSearch = undefined;
    if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    closeSearch(true);
  }, { capture: true });
  document.addEventListener('focusout', (event) => {
    // WebKit can move focus to the page when a pointer activates a filter label.
    if (!isOpen() || pressedInSearch !== undefined || !withinSearch(event.target)
      || !event.relatedTarget || withinSearch(event.relatedTarget)) return;
    requestAnimationFrame(() => {
      if (isOpen() && !document.body.inert && !withinSearch(document.activeElement)) closeSearch();
    });
  });
  document.addEventListener('pointerdown', (event) => {
    const inside = withinSearch(event.target);
    pressedInSearch = inside ? event.pointerId : undefined;
    if (isOpen() && !inside) closeSearch();
  }, { capture: true, passive: true });
  for (const type of ['pointerup', 'pointercancel']) {
    document.addEventListener(type, (event) => {
      requestAnimationFrame(() => {
        if (pressedInSearch === event.pointerId) pressedInSearch = undefined;
      });
    }, { capture: true, passive: true });
  }

  function sizeResults() {
    panel.style.setProperty('--header-search-viewport', `${visualViewport.height}px`);
  }
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', sizeResults, { passive: true });
    sizeResults();
  }

  const saved = history.state?.[stateKey];
  if (saved?.open) {
    query.value = saved.q;
    scope.value = saved.scope;
    const active = saved.tags.map(searchTagKey);
    for (const tag of tags) tag.checked = active.includes(tag.value);
    openSearch(false, saved.result);
  }
}
