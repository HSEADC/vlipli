import { bindWords } from './typography.js';

function normalize(value) {
  return value.normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

// Older links used a separate "conversation" key for friends.
export function searchTagKey(key) {
  return key === 'conversation' ? 'start' : key;
}

export function indexCatalog(results) {
  return [...results.querySelectorAll('[data-material]')].map((item) => ({
    item,
    text: normalize(item.textContent).replace(/\s+/g, ' '),
    tags: new Set(item.dataset.tags.split(' ')),
    scope: item.dataset.kind === 'article' ? 'article' : 'friend',
  }));
}

export function filterCatalog(entries, text, tags, scope = 'all') {
  const words = normalize(text).trim().match(/[\p{L}\p{N}]+/gu) ?? [];
  let count = 0;
  for (const entry of entries) {
    const shown = (scope === 'all' || scope === entry.scope)
      && words.every((word) => entry.text.includes(word))
      && tags.every((tag) => entry.tags.has(tag));
    entry.item.hidden = !shown;
    if (shown) count++;
  }
  return count;
}

export function catalogStatus(count, scope = 'all') {
  if (count) return '';
  if (scope === 'article') return bindWords('Статей не нашлось');
  if (scope === 'friend') return bindWords('Подборок не нашлось');
  return bindWords('Ничего не нашлось');
}

function articleCardLayout(entries) {
  const fourColumns = matchMedia('(width >= 62rem)');
  const hasColumns = matchMedia('(width >= 39rem)');
  // Keep the draw stable while filters, history or viewport changes regroup the cards.
  const cards = entries.map(({ item }) => ({ item, rank: Math.random() }));

  function layout() {
    const wide = new Set();
    if (hasColumns.matches) {
      const columns = fourColumns.matches ? 4 : 3;
      const wideRowLength = columns - 1;
      const visible = cards.filter(({ item }) => !item.hidden);

      // A regular row followed by a wide row fills the grid in reading order.
      for (let start = columns; start + wideRowLength <= visible.length; start += columns + wideRowLength) {
        const row = visible.slice(start, start + wideRowLength);
        const chosen = row.reduce((best, card) => card.rank < best.rank ? card : best);
        wide.add(chosen.item);
      }
    }

    for (const { item } of cards) item.classList.toggle('O_MaterialCard--catalog-wide', wide.has(item));
  }

  fourColumns.addEventListener('change', layout);
  hasColumns.addEventListener('change', layout);
  return layout;
}

export function mountCatalog(syncControlMarkers) {
  const form = document.querySelector('[data-catalog-form]');
  if (!form) return;

  const query = form.elements.q;
  const example = query.placeholder;
  const filters = [...form.querySelectorAll('input[name="tag"]')];
  const filterLabels = form.querySelectorAll('[data-marker-selection]');
  const status = form.parentElement.querySelector('[data-catalog-status]');
  const clear = form.querySelector('[data-catalog-clear]');
  const results = document.getElementById(query.getAttribute('aria-controls'));
  const entries = indexCatalog(results);
  const scope = results.closest('#articles') ? 'article' : results.closest('#friends') ? 'friend' : 'all';
  const layoutArticles = scope === 'article' ? articleCardLayout(entries) : undefined;

  function render() {
    const url = new URL(location.href);
    const text = (url.searchParams.get('q') ?? '').slice(0, query.maxLength);
    const active = url.searchParams.getAll('tag').map(searchTagKey);
    query.value = text;
    for (const filter of filters) filter.checked = active.includes(filter.value);

    const selected = filters.filter((filter) => filter.checked).map((filter) => filter.value);
    query.placeholder = selected.length ? 'Что найти?' : example;
    clear.hidden = !text && !selected.length;
    status.textContent = catalogStatus(filterCatalog(entries, text, selected), scope);
    layoutArticles?.();
    syncControlMarkers?.(filterLabels);
  }

  function apply() {
    const url = new URL(location.href);
    const text = query.value.trim();
    url.searchParams.delete('q');
    url.searchParams.delete('tag');
    if (text) url.searchParams.set('q', text);
    for (const filter of filters) {
      if (filter.checked) url.searchParams.append('tag', filter.value);
    }
    if (url.href !== location.href) history.pushState(history.state, '', url);
    render();
  }

  query.addEventListener('input', () => {
    if (query.value) clear.hidden = false;
    else apply();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    apply();
  });
  for (const filter of filters) filter.addEventListener('change', apply);
  clear.addEventListener('click', () => {
    form.reset();
    apply();
    query.focus();
  });
  addEventListener('popstate', render);
  addEventListener('pageshow', render);
  form.hidden = false;
  render();
}
