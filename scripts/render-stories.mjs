import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { materials } from '../src/javascripts/data/catalog.mjs';
import { stories } from '../src/javascripts/data/friend-stories.mjs';
import { escapeHtml, coverSources, renderMaterialRail } from './render-catalog.mjs';

const bySlug = new Map(materials.map((material) => [material.slug, material]));
const factIcons = ['friend-look.svg', 'friend-detail.svg', 'friend-do.svg'];

const pathFor = ({ file, slug }) => file ?? `stories/${slug}.html`;
export const storyPages = stories.map(pathFor);

function formatText(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/==([^=]+)==/g, '<mark class="marker-highlight">$1</mark>')
    .replace(/__([^_]+)__/g, '<strong class="marker-underline">$1</strong>');
}

function renderParagraph(text, marker) {
  const formatted = formatText(text);
  if (!marker || !formatted.includes('<strong>')) return `<p>${formatted}</p>`;
  return `<p class="review-annotated"><span class="review-marker" aria-hidden="true">${marker}</span><span>${formatted}</span></p>`;
}

function renderIllustration({ image, caption }) {
  const [file, width, height, alt, small] = image;
  const sources = small ? ` srcset="/images/${small[0]} ${small[1]}w, /images/${file} ${width}w" sizes="(max-width: 39rem) calc(100vw - 32px), 36rem"` : '';
  return `<figure class="editorial-story__illustration">
              <img src="/images/${file}"${sources} width="${width}" height="${height}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">
              <figcaption>${formatText(caption)}</figcaption>
            </figure>`;
}

function renderSections(sections, isArticle) {
  const indent = isArticle ? '            ' : '              ';
  return sections.map(([heading, ...blocks], index) => {
    const id = `section-${index + 1}`;
    return `${indent}<section aria-labelledby="${id}">
${indent}  <h2${isArticle ? ' class="review-section-title"' : ''} id="${id}">${escapeHtml(heading)}</h2>
${blocks.map((block) => `${indent}  ${typeof block === 'string' ? renderParagraph(block, isArticle ? '' : '¶') : renderIllustration(block)}`).join('\n')}
${indent}</section>`;
  }).join('\n');
}

function renderRelatedFriends(related, base) {
  const cards = related.map((slug) => {
    const next = bySlug.get(slug);
    const cover = next.cover
      ? `<img src="/images/${next.cover[0]}"${coverSources(next.cover, 'auto, 12rem')} width="${next.cover[1]}" height="${next.cover[2]}" alt="" loading="lazy" decoding="async">`
      : '';
    return `            <li><a class="friend-card" data-card-marker href="${base}${next.href}">
              ${cover}
              <span data-marker-title>${escapeHtml(next.title)}</span>
            </a></li>`;
  }).join('\n');
  return `        <section class="review-friends" aria-labelledby="friends-title">
          <header class="M_RelatedFriendsHeading">
            <h2 class="review-section-title" id="friends-title" tabindex="-1">Больше друзей</h2>
            <div class="C_TextActions">
              <!-- pick-entry -->
              <a class="A_TextButton text-button" href="${base}friends.html">Все друзья</a>
            </div>
          </header>
          <ul class="friends-strip" role="list">
${cards}
          </ul>
        </section>`;
}

function renderCompanion(story, base) {
  const { title, opening, caption, sections, cover, related, facts, together, excerpt = [] } = story;
  const [image, width, height, alt] = cover;
  const overview = facts.map((fact, index) => `            <li>
              <img src="/images/plant-review/${factIcons[index]}" width="64" height="64" alt="">
              <p class="display-title">${escapeHtml(fact)}</p>
            </li>`).join('\n');
  const preview = excerpt.length ? `
            <div class="review-excerpt">
${excerpt.map((text, index) => `              ${renderParagraph(text, index === 0 ? 'ℬ' : '¶')}`).join('\n')}
            </div>` : '';

  return `      <main class="plant-review companion-review" data-paper-clay="review" id="story" aria-labelledby="story-title">
        <header class="review-heading">
          <a class="A_ArrowButton review-back" href="${base}friends.html" aria-label="К подборкам друзей">←</a>
          <hgroup>
            <h1 class="display-title" id="story-title" tabindex="-1">${escapeHtml(title)}</h1>
            <p class="review-caption">${escapeHtml(caption)}</p>
          </hgroup>
          <a class="A_TextButton text-button review-next" href="${base}friends.html">Больше друзей</a>
        </header>

        <figure class="review-stage">
          <div class="review-portrait-frame">
            <img class="review-portrait" src="/images/${image}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" fetchpriority="high">
            <!-- cover-doodle:${story.slug} -->
          </div>
        </figure>

        <div class="review-sheet">
          <ul class="review-facts" role="list" aria-label="Главное о материале">
${overview}
          </ul>

          <section class="review-intro" aria-labelledby="intro-title">
            <h2 class="review-section-title" id="intro-title">Узнать поближе</h2>
            <p class="body-large companion-review__lead" id="review-lead">${formatText(opening)}</p>${preview}
            <div class="review-care__body" id="full-article" tabindex="-1">
${renderSections(together ? [...sections, ['Попробуй вместе', together]] : sections, false)}
            </div>
          </section>

${renderRelatedFriends(related, base)}
        </div>
      </main>`;
}

function renderArticle(story, base) {
  const { title, lead, opening, caption, sections, cover, related, relatedFriend, pullQuote } = story;
  const friend = relatedFriend && bySlug.get(relatedFriend);
  if (relatedFriend && (!friend || friend.kind === 'article')) throw new Error(`Unknown related friend: ${relatedFriend}`);
  const illustration = cover ? `
          <figure class="editorial-story__cover">
            <img src="/images/${cover[0]}"${coverSources(cover, '(max-width: 27rem) calc(100vw - 32px), 25rem')} width="${cover[1]}" height="${cover[2]}" alt="${escapeHtml(cover[3])}" fetchpriority="high">
            <!-- cover-doodle:${story.slug} -->
          </figure>
` : '';
  const quote = pullQuote ? `\n            <blockquote class="review-lead">${formatText(pullQuote)}</blockquote>` : '';
  const cards = renderMaterialRail(related.map((slug) => bySlug.get(slug)), {
    base, title: 'Ещё статьи', id: 'articles-title', catalog: 'articles.html', more: 'Все статьи', extraAction: '<!-- pick-entry -->',
  });
  return `      <main class="editorial-story" data-paper-clay="editorial" id="story">
        <article class="editorial-story__article" aria-labelledby="story-title">
          <header class="editorial-story__heading">
            <a class="A_ArrowButton review-back" href="${base}articles.html" aria-label="К списку статей">←</a>
            <hgroup>
              <h1 class="display-title" id="story-title" tabindex="-1">${escapeHtml(title)}</h1>
              <p class="review-caption">${escapeHtml(caption)}</p>
            </hgroup>
            <p class="body-large editorial-story__lead">${formatText(lead)}</p>
          </header>
${illustration}

          <div class="review-care__body editorial-story__body" id="full-article" tabindex="-1">
            <p>${formatText(opening)}</p>${quote}
${renderSections(sections, true)}
            <!-- doodle:${friend ? 'heart' : 'smile'} -->
          </div>
          <aside class="editorial-story__related" aria-label="Подборки друзей">
            ${friend ? `<p class="review-caption">Из подборок друзей</p>` : ''}
            <a class="A_TextButton text-button" href="${base}${friend?.href ?? 'friends.html'}">${friend ? escapeHtml(friend.title) : 'Посмотреть подборки друзей'}</a>
          </aside>
        </article>

        <section class="S_MaterialRail" aria-labelledby="articles-title">
${cards}
        </section>
      </main>`;
}

function renderStory(story) {
  const { title, lead, kind } = story;
  const base = story.file ? './' : '../';
  const isArticle = kind === 'article';
  const content = isArticle ? renderArticle(story, base) : renderCompanion(story, base);
  const highlightStyle = content.includes('class="marker-highlight"') ? '\n    <link rel="stylesheet" href="/stylesheets/components/markers.css">' : '';
  const underlineStyle = content.includes('class="marker-underline"') ? '\n    <link rel="stylesheet" href="/stylesheets/components/marker-underline.css">' : '';

  return `<!doctype html>
<!-- Generated from src/javascripts/data/friend-stories.mjs by scripts/render-stories.mjs. -->
<html lang="ru" class="review-document">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#ffffff">
    <meta name="description" content="${escapeHtml(lead.replace(/\*\*|==|__/g, ''))}">
    <title>${escapeHtml(title)} — Влипли</title>
    <link rel="icon" href="/images/sun.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/stylesheets/style.css">
    <link rel="stylesheet" href="/stylesheets/pages/plant-review.css">${highlightStyle}${underlineStyle}
    <script type="module" src="/javascripts/animation/site-motion.js"></script>
    <script type="module" src="/javascripts/pages/review.js"></script>
  </head>
  <body>
    <a class="skip-link" href="#story-title">К материалу</a>
    <div class="W_PageShell review-shell" id="top" tabindex="-1">
      <header class="S_SiteHeader">
        <a class="A_SiteName" href="${base}">Влипли</a>
        <nav class="C_PrimaryNavigation" aria-label="Разделы медиа">
          <a class="A_NavigationLink" href="${base}friends.html"${isArticle ? '' : ' aria-current="location"'}>Подборки друзей</a>
          <a class="A_NavigationLink" href="${base}articles.html"${isArticle ? ' aria-current="location"' : ''}>Статьи</a>
          <a class="A_NavigationLink" href="${base}about.html">О проекте</a>
        </nav>
      </header>

${content}

      <!-- site-footer -->
    </div>
  </body>
</html>
`;
}

export async function renderStories(root) {
  await mkdir(new URL('stories/', root), { recursive: true });
  await Promise.all(stories.map(async (story) => {
    const output = new URL(pathFor(story), root);
    const html = renderStory(story);
    const existing = await readFile(output, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (existing !== html) await writeFile(output, html);
  }));
}
