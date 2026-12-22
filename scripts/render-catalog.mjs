import { actionTags, actionsFor, cardTagGroups, companionTypes, friendTagKeys, materials, tagLabels } from '../src/javascripts/data/catalog.mjs';
import { conversationStories } from '../src/javascripts/data/conversation-stories.mjs';
import { selectHomeEdition } from '../src/javascripts/components/home-edition.js';
import { coverSizes } from './cover-sizes.mjs';
import profiles from './cover-profiles.json' with { type: 'json' };

const bySlug = new Map(materials.map((material) => [material.slug, material]));
const tagTones = new Map(cardTagGroups.flatMap(({ tags, tone }) => tags.map((tag) => [tag, tone])));
const homeFriends = [
  ['stone'], ['alarm-clock', 'Будильник, который ждёт тебя'], ['oxalis'], ['seashell'],
  ['matchbox', 'Друг из спичечного коробка'], ['pocket-cloud', 'Карманная туча'], ['sock', 'Носок без пары'], ['frog'],
];
const featuredFriends = ['object-friend', 'seashell', 'stone'];
const eveningArticles = new Set([
  'shadow', 'invisible-tea', 'sponge', 'letter', 'brick', 'sculpture', 'frog-question', 'photo-album',
]);
const conversationArticles = new Set([...conversationStories.map(({ slug }) => slug), 'frog-question']);
const homeArticles = materials.filter(({ kind }) => kind === 'article').map(({ slug }) => ({
  slug,
  conversation: conversationArticles.has(slug),
  evening: eveningArticles.has(slug),
}));
const bannerSizes = '(width < 39rem) 15rem, (max-width: 46rem) min(30rem, calc(100vw - 64px)), (width < 60rem) calc(33.333vw - 26.667px), calc(33.333vw - 16px - clamp(16px, 1.25vw, 24px))';
const materialAnchors = {
  letter: 'letter-story',
  brick: 'brick-story',
  teddy: 'teddy-story',
  shadow: 'shadow-story',
  frog: 'frog-story',
  'frog-question': 'frog-question',
  'invisible-tea': 'tea-story',
  seashell: 'seashell',
};

export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function coverSources(cover, sizes, { featured, search } = {}) {
  const candidates = coverSizes(cover).filter(([width]) => search ? width <= 480 : width > 120);
  if (featured && cover[0] === 'friends/sock.webp') candidates.push([1254, 'home/sock-1254.webp']);
  const srcset = candidates.map(([width, path]) => `/images/${path} ${width}w`).join(', ');
  return ` srcset="${srcset}" sizes="${sizes}"`;
}

function renderCover(cover, { className, sizes, marker = false, describe = false, featured, search, priority = false }) {
  const [image, width, height, description] = cover;
  const srcset = coverSources(cover, sizes, { featured, search });
  if (marker && !profiles[image]) throw new Error(`Missing outline for ${image}. Run node scripts/export-covers.mjs`);
  const outline = marker ? ` data-marker-cover="${profiles[image].join(' ')}"` : '';
  const load = priority ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  return `<img${outline} class="A_MaterialCover ${className}" src="/images/${image}"${srcset} width="${width}" height="${height}" alt="${describe ? escapeHtml(description ?? '') : ''}" ${load}>`;
}

function plainLead(lead) {
  return escapeHtml(lead.replace(/\*\*|==|__/g, ''));
}

function renderCardText({ title, lead }, heading, { titleId, meta } = {}) {
  return `<div class="M_CardText">
            ${meta ? `<p class="M_MaterialMeta">${escapeHtml(meta)}</p>` : ''}
            <${heading} class="M_CardText__title"${titleId ? ` id="${titleId}"` : ''} data-marker-title>${escapeHtml(title)}</${heading}>
            ${lead ? `<p class="M_CardText__summary">${plainLead(lead)}</p>` : ''}
          </div>`;
}

function renderCardTags(tags) {
  if (!tags.length) return '';
  const markers = tags.map((tag) => `<span class="A_MarkerTag" data-marker-tone="${tagTones.get(tag)}">${escapeHtml(tagLabels.get(tag))}</span>`);
  return `<p class="O_MaterialCard__tags">${markers.join(' ')}</p>`;
}

function renderTagPalette() {
  const colors = { sun: '#FFE68A', leaf: '#DCEFAE', sky: '#CBE8FF', rose: '#FFD0E0' };
  return cardTagGroups.map(({ title, tone, tags }) => `<li>
              <strong>${escapeHtml(title)}</strong> <code>${colors[tone]}</code>
              ${renderCardTags(tags)}
            </li>`).join('\n            ');
}

function card(material, { search = false, sample = false, picker = false } = {}) {
  const { tags, kind, slug, cover, title, href } = material;
  const heading = picker ? 'h4' : sample ? 'h3' : 'h2';
  const section = kind === 'article' ? 'Статьи' : 'Подборки друзей';
  const anchor = !search && !sample && !picker && materialAnchors[slug];
  const picture = cover ? renderCover(cover, {
    className: 'O_MaterialCard__cover',
    search,
    sizes: picker ? '(max-width: 60rem) 11rem, 12rem' : search ? 'auto, 7.5rem' : '(max-width: 39rem) 44vw, (max-width: 62rem) 28vw, 22vw',
  }) : '';
  return `<li class="W_PaperSurface W_PaperSurface--card O_MaterialCard" data-material data-kind="${kind}" data-tags="${tags.join(' ')}"${anchor ? ` id="${anchor}"` : ''}>
          <a class="O_MaterialCard__link" data-card-marker href="./${href}" aria-label="${escapeHtml(title)}">
            ${picture}
            <div class="O_MaterialCard__copy">
              ${search ? `<p class="O_MaterialCard__section">${section}</p>` : ''}
              ${renderCardText(material, heading)}
              ${picker ? '' : renderCardTags(tags)}
            </div>
          </a>
        </li>`;
}

const searchSheet = ' W_PaperSurface W_PaperSurface--card';

function searchQuery({ header = false, label, placeholder }) {
  const prefix = header ? 'header-search' : 'catalog';
  return `<div class="M_SearchQuery${header ? '' : searchSheet}">
          <label class="search-visually-hidden" for="${prefix}-query">${label}</label>
          <div class="M_SearchField">
            <input class="A_SearchInput" id="${prefix}-query" type="search" name="q" maxlength="160" placeholder="${placeholder}" aria-controls="${prefix}-results">
            <button type="button" class="A_SearchClear" data-${prefix}-clear aria-label="Очистить" hidden>
              <svg data-marker-title aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
                <path d="M3 3L15 15M15 3L3 15" stroke="currentColor" stroke-width="2.25"/>
              </svg>
            </button>
          </div>
          ${header
            ? '<button type="button" class="A_TextButton text-button" data-header-search-close>Закрыть</button>'
            : '<button type="submit" class="A_TextButton text-button">Найти</button>'}
        </div>`;
}

function searchGroup(key, title, options, header = false) {
  const id = `${header ? 'header-search' : 'catalog'}-${key}`;
  const heading = header && key === 'actions'
    ? `<span id="${id}" class="search-visually-hidden">${title}</span>`
    : `<strong id="${id}">${title}</strong>`;
  const companionScope = header && key === 'types' ? ' data-companion-types hidden' : '';
  const tags = options.map(([value, label]) => {
    const articleOnly = header && !friendTagKeys.has(value);
    return `<label class="A_FilterOption" data-marker-selection${articleOnly ? ' data-article-only' : ''}><input type="checkbox" name="tag" value="${value}"><span data-marker-title>${escapeHtml(label)}</span></label>`;
  });
  return `<div class="C_SearchTags${header ? '' : searchSheet}" role="group" aria-labelledby="${id}"${companionScope}>
          ${heading}
          ${tags.join('\n          ')}
        </div>`;
}

function searchForm({ search, articles, items }) {
  const label = search ? 'Что найти' : 'Поиск в разделе';
  const placeholder = articles ? 'Например, разговор' : 'Например, туча';
  return `<form class="catalog-form" role="search" aria-label="${search ? 'По всему медиа' : 'В этом разделе'}" data-catalog-form hidden>
        ${searchQuery({ label, placeholder })}
        ${searchGroup('actions', 'Хочется…', actionsFor(items))}
        ${articles ? '' : searchGroup('types', 'Кто рядом', companionTypes)}
      </form>
      <p class="A_SearchStatus display-title" role="status" data-catalog-status></p>`;
}

export function renderMaterialCards(items, { search = false, sample = false, picker = false } = {}) {
  const variant = picker ? ' C_MaterialCards--picker' : search ? ' C_MaterialCards--search' : '';
  return `<ul class="C_MaterialCards${variant}"${picker ? '' : ' id="catalog-results"'} role="list">
        ${items.map((item) => card(item, { search, sample, picker })).join('\n        ')}
      </ul>`;
}

// Keep both sections visible at the top of the combined list, in editorial order within each.
function searchMaterials() {
  const articles = materials.filter(({ kind }) => kind === 'article');
  const friends = materials.filter(({ kind }) => kind !== 'article');
  const items = [];
  for (let i = 0; i < Math.max(articles.length, friends.length); i++) {
    if (articles[i]) items.push(articles[i]);
    if (friends[i]) items.push(friends[i]);
  }
  return items;
}

function catalog(page) {
  const search = page === 'search.html';
  const articles = page === 'articles.html';
  const items = search
    ? searchMaterials()
    : materials.filter(({ kind }) => (kind === 'article') === articles);
  const title = search ? 'Поиск по «Влипли»' : articles ? 'Статьи' : 'Подборки друзей';
  const intro = search ? 'Ищи по заголовкам, анонсам и тегам.' : articles
    ? 'Как заговорить первым, куда позвать друга и чем заняться вдвоём.'
    : 'С бумажной лягушкой можно отрепетировать разговор, а с ракушкой — помолчать.';
  return `<header class="catalog-heading">
        <h1 class="display-title">${title}</h1>
        <!-- doodle:${search ? 'plane' : articles ? 'chat' : 'mittens'} -->
        <p class="body-large">${intro}</p>
        <!-- pick-entry -->
      </header>
      ${searchForm({ search, articles, items })}
      ${renderMaterialCards(items, { search })}`;
}

function searchKit() {
  const items = ['frog-question', 'new-company', 'keep-in-touch', 'seashell'].map((slug) => bySlug.get(slug));
  return `${searchForm({ articles: true, items })}
        ${renderMaterialCards(items, { search: true, sample: true })}`;
}

function homeCard(slug, { wide = false, template } = {}) {
  const material = bySlug.get(slug);
  const { cover, href, caption } = material;
  const titleId = `home-${template ? 'template-' : ''}${slug}-title`;
  const meta = caption !== 'Идея на вечер' ? caption : undefined;
  const picture = cover ? renderCover(cover, {
    className: 'O_MaterialCard__home-cover', describe: true,
    // Square art fits the height of the 16:10 or 3:2 frame, which is at most 22rem wide.
    sizes: cover[1] === cover[2] ? 'min(60vw, 14.667rem)' : 'min(90vw, 22rem)',
  }) : '';
  const data = template ? ` data-home-card="${slug}"${template.conversation ? ' data-home-conversation' : ''}${template.evening ? ' data-home-evening' : ''}` : '';
  return `<li class="O_MaterialCard O_MaterialCard--home${wide ? ' O_MaterialCard--wide' : ''}"${data}>
            <a class="W_PaperSurface W_PaperSurface--card O_MaterialCard__link" data-card-marker href="./${href}" aria-labelledby="${titleId}">
              ${renderCardText(material, 'h3', { titleId, meta })}
              ${picture}
            </a>
          </li>`;
}

function homeMaterialList(slugs, section) {
  const items = slugs.map((slug, index) => homeCard(slug, {
    wide: section === 'evening' || (section === 'more' && index === 0),
  }));
  return `<ul class="C_HomeMaterials" data-home-list="${section}" role="list">
          ${items.join('\n          ')}
        </ul>`;
}

function homeBanner(slug, { position, sample = false } = {}) {
  const { kind, title, caption, lead, cover, href } = bySlug.get(slug);
  const heading = sample ? 'h3' : 'h2';
  const id = sample ? 'guide-feature' : `feature-${position ? '' : 'template-'}${slug}`;
  const section = kind === 'article' ? 'Статьи' : 'Подборки друзей';
  const tone = conversationArticles.has(slug) ? 'sky' : 'leaf';
  const hidden = position && position !== 'current';
  const data = sample ? '' : position ? ` data-position="${position}"` : ` data-home-banner="${slug}"`;
  const picture = cover ? renderCover(cover, {
    className: 'O_FeatureBanner__cover', sizes: bannerSizes, marker: true,
    describe: true, featured: true, priority: position === 'current',
  }) : '';
  return `<article data-card-marker class="W_PaperSurface O_FeatureBanner${sample ? ' styleguide-banner' : ''}${cover ? '' : ' O_FeatureBanner--text'}"${data}${hidden ? ' aria-hidden="true"' : ''}>
              <a data-card-marker-link class="O_FeatureBanner__link" href="./${href}" aria-labelledby="${id}-title" aria-describedby="${id}-category"${hidden ? ' inert' : ''}>
                <header class="O_FeatureBanner__heading">
                  <${heading} class="display-title" id="${id}-title" data-marker-title>${escapeHtml(title)}</${heading}>
                  <p class="M_MaterialMeta"><span class="A_MarkerTag" id="${id}-category"${kind === 'article' ? ` data-marker-tone="${tone}"` : ''}>${section}</span>${caption && caption !== section ? `<span>${escapeHtml(caption)}</span>` : ''}</p>
                </header>
                ${picture ? `<div class="O_FeatureBanner__art">
                  ${picture}
                  <!-- banner-doodle:${slug} -->
                </div>` : ''}
                <p class="body-large O_FeatureBanner__intro">${plainLead(lead)}</p>
                <span class="A_TextButton text-button O_FeatureBanner__label">Читать больше</span>
              </a>
            </article>`;
}

function renderHomeMaterials(html) {
  const { banners, quick, evening, more } = selectHomeEdition(homeArticles, featuredFriends, 0);
  const bannerTemplates = [...homeArticles.map(({ slug }) => slug), ...featuredFriends].map((slug) => homeBanner(slug));
  const cardTemplates = homeArticles.map((article) => homeCard(article.slug, { template: article }));
  return html
    .replace('<!-- home-banners -->', () => banners.map((slug, index) => homeBanner(slug, { position: ['current', 'next', 'previous'][index] })).join('\n            '))
    .replace('<!-- home-situations -->', () => homeMaterialList(quick, 'quick'))
    .replace('<!-- home-friends-rail -->', () => homeFriendRail())
    .replace('<!-- home-evening -->', () => homeMaterialList(evening, 'evening'))
    .replace('<!-- home-more -->', () => homeMaterialList(more, 'more'))
    .replace('<!-- home-material-templates -->', () => `<template id="home-material-templates">
      ${bannerTemplates.join('\n      ')}
      <ul>${cardTemplates.join('\n      ')}</ul>
    </template>`);
}

export function renderMaterialRail(items, { base = './', title, id, catalog, more, extraAction = '' }) {
  const cards = items.map(({ title, href, cover, lead, anchor }) => {
    const picture = cover ? renderCover(cover, {
      className: 'O_MaterialRailCard__cover',
      sizes: 'auto, (max-width: 46rem) min(calc(82vw - 3.5rem), 20rem), 28vw',
      marker: true,
    }) : '';
    return `          <li>
            <a class="W_PaperSurface W_PaperSurface--card O_MaterialRailCard" data-card-marker href="${base}${href}"${anchor ? ` id="${anchor}"` : ''}>
              ${renderCardText({ title, lead: cover ? undefined : lead }, 'h3')}
              ${picture}
            </a>
          </li>`;
  }).join('\n');

  return `        <header class="M_MaterialRailHeading">
          <h2 class="display-title" id="${id}" tabindex="-1">${title}</h2>
          <div class="C_TextActions">
            ${extraAction}
            <a class="A_TextButton text-button" href="${base}${catalog}">${more}</a>
          </div>
        </header>
        <ul class="W_MaterialRailTrack" role="list">
${cards}
        </ul>`;
}

function homeFriendRail() {
  const items = homeFriends.map(([slug, title]) => {
    const material = bySlug.get(slug);
    return { ...material, title: title ?? material.title, anchor: slug === 'frog' ? 'frog-quote' : undefined };
  });
  return renderMaterialRail(items, { title: 'Твои возможные друзья', id: 'home-friends-title', catalog: 'friends.html', more: 'Все друзья' });
}

function headerSearchScopes() {
  return [['all', 'Всё'], ['article', 'Статьи'], ['friend', 'Друзья']].map(([value, label]) => `<label class="A_FilterOption" data-marker-selection>
            <input type="radio" name="scope" value="${value}"${value === 'all' ? ' checked' : ''}>
            <span data-marker-title>${escapeHtml(label)}</span>
          </label>`).join('\n          ');
}

function headerSearch(prefix) {
  return `<template id="header-search-template">
    <div class="S_HeaderSearch" id="header-search" hidden>
      <form class="O_HeaderSearchForm W_PaperSurface" role="search" aria-label="Поиск по «Влипли»" action="${prefix}search.html" method="get">
        ${searchQuery({ header: true, label: 'Искать по «Влипли»', placeholder: 'Например, разговор' })}
        <fieldset class="C_HeaderSearchScopes">
          <legend class="search-visually-hidden">Что искать</legend>
          ${headerSearchScopes()}
        </fieldset>
        ${searchGroup('actions', 'Действия', actionTags, true)}
        ${searchGroup('types', 'Кто рядом', companionTypes, true)}
      </form>
      <section id="header-search-results" class="S_HeaderSearchResults" aria-label="Результаты поиска">
        <div class="M_HeaderSearchFeedback">
          <p class="A_SearchStatus display-title" role="status"></p>
          <button type="button" class="A_TextButton text-button" data-header-search-reset-tags hidden>Сбросить теги</button>
          <a class="A_TextButton text-button A_HeaderSearchFallback" href="${prefix}search.html" hidden>Открыть страницу поиска</a>
        </div>
        <div class="W_HeaderSearchCards"></div>
      </section>
    </div>
  </template>`;
}

export function renderCatalog(html, page) {
  const prefix = page.includes('/') ? '../' : './';
  const current = page === 'search.html' ? ' aria-current="page"' : '';
  const content = page === 'index.html' ? renderHomeMaterials(html) : html;
  return content
    .replace('<nav class="C_PrimaryNavigation"', `<a class="A_SearchLink" href="${prefix}search.html"${current}>Поиск</a>\n        <nav class="C_PrimaryNavigation"`)
    .replace(/<nav class="C_PrimaryNavigation"[\s\S]*?<\/nav>\s*<\/header>/, (header) => `${header}\n      ${headerSearch(prefix)}`)
    .replace('<!-- ui-search-example -->', () => searchKit())
    .replace('<!-- ui-banner -->', () => homeBanner('object-friend', { sample: true }))
    .replace('<!-- ui-marker-cards -->', () => ['keep-in-touch', 'seashell']
      .map((slug) => card(bySlug.get(slug), { sample: true })).join('\n            '))
    .replaceAll('<!-- ui-card-text -->', () => renderCardText(bySlug.get('letter'), 'h3'))
    .replace('<!-- ui-card-tags -->', () => renderCardTags(bySlug.get('keep-in-touch').tags))
    .replace('<!-- ui-tag-palette -->', renderTagPalette)
    .replace('<!-- material-catalog -->', () => catalog(page));
}
