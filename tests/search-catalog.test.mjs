import test from 'node:test';
import assert from 'node:assert/strict';
import { actionTags, cardTagGroups, companionTypes, materials, tagLabels } from '../src/javascripts/data/catalog.mjs';
import { renderCatalog, renderMaterialCards } from '../scripts/render-catalog.mjs';
import { catalogStatus, filterCatalog, indexCatalog, searchTagKey } from '../src/javascripts/components/catalog.js';

test('each filter tag belongs to one group with a distinct marker color', () => {
  const keys = cardTagGroups.flatMap(({ tags }) => tags);
  assert.deepEqual(keys.toSorted(), [...tagLabels.keys()].toSorted());
  assert.equal(new Set(cardTagGroups.map(({ tone }) => tone)).size, cardTagGroups.length);
});

test('all catalog filters use short labels and have results in their section', () => {
  assert.deepEqual(actionTags.map(([, label]) => label), [
    'Познакомиться', 'Поговорить', 'Встретиться', 'Написать другу',
    'Побыть рядом', 'Смастерить', 'Поиграть', 'Позаботиться',
  ]);
  for (const page of ['articles.html', 'friends.html', 'search.html']) {
    const items = materials.filter(({ kind }) => page === 'search.html' || (page === 'articles.html') === (kind === 'article'));
    const html = renderCatalog('<!-- material-catalog -->', page);
    const keys = [...html.matchAll(/name="tag" value="([^"]+)"/g)].map(([, key]) => key);
    assert.deepEqual(keys, [...tagLabels.keys()].filter((key) => items.some(({ tags }) => tags.includes(key))), page);
  }
});

test('section search gives the query and each tag group its own sheet', () => {
  for (const [page, groups] of [['articles.html', 1], ['friends.html', 2]]) {
    const form = renderCatalog('<!-- material-catalog -->', page).match(/<form[^>]*>[\s\S]*?<\/form>/)[0];
    assert.doesNotMatch(form, /<form[^>]*W_PaperSurface/);
    assert.match(form, /class="M_SearchQuery W_PaperSurface W_PaperSurface--card"/);
    assert.equal(form.match(/class="C_SearchTags W_PaperSurface W_PaperSurface--card"/g).length, groups);
  }
});

test('empty results use one full-width status outside the filter form', () => {
  for (const page of ['articles.html', 'friends.html', 'search.html']) {
    const html = renderCatalog('<!-- material-catalog -->', page);
    assert.equal(html.match(/role="status"/g)?.length, 1);
    assert.match(html, /<\/form>\s*<p [^>]*role="status" data-catalog-status><\/p>\s*<ul [^>]*id="catalog-results"/);
  }
});

test('incompatible tags show a short message for the selected section until a match returns', () => {
  const entries = indexCatalog({ querySelectorAll: () => [
    { dataset: { kind: 'article', tags: 'new-group start' }, textContent: 'Знакомство' },
    { dataset: { kind: 'friend', tags: 'plant care' }, textContent: 'Кислица' },
  ] });
  for (const [scope, title] of [['all', 'Ничего'], ['article', 'Статей'], ['friend', 'Подборок']]) {
    const count = filterCatalog(entries, '', ['new-group', 'care'], scope);
    assert.equal(count, 0);
    assert.equal(catalogStatus(count, scope).replaceAll('\u00a0', ' '), `${title} не нашлось`);
    assert.equal(catalogStatus(filterCatalog(entries, '', [], scope), scope), '');
  }
});

test('catalog and search cards show the same marker colors in filter order', () => {
  const tones = {
    object: 'sun', plant: 'sun', imaginary: 'sun', 'make-together': 'leaf', invite: 'leaf', play: 'leaf',
    start: 'sky', 'stay-in-touch': 'sky', 'new-group': 'rose', quiet: 'rose', care: 'rose',
  };
  for (const material of materials) {
    const expected = [...tagLabels].filter(([key]) => material.tags.includes(key));
    assert.ok(material.tags.length >= 1 && material.tags.length <= 2, material.slug);
    assert.ok(actionTags.some(([key]) => material.tags.includes(key)), material.slug);
    assert.equal(companionTypes.filter(([key]) => material.tags.includes(key)).length, material.kind === 'article' ? 0 : 1, material.slug);
    assert.deepEqual(material.tags, expected.map(([key]) => key), material.slug);

    const tagsFor = (search) => renderMaterialCards([material], { search })
      .match(/<p class="O_MaterialCard__tags">(.*?)<\/p>/)?.[1];
    const group = tagsFor(false);
    assert.equal(tagsFor(true), group, material.slug);
    const markers = [...group.matchAll(/<span class="A_MarkerTag" data-marker-tone="([^"]+)">([^<]+)<\/span>/g)];
    assert.deepEqual(markers.map(([, tone, label]) => [tone, label]),
      expected.map(([key, label]) => [tones[key], label]), material.slug);
    assert.doesNotMatch(group, /·/);
  }
});

test('the common search list restores both sections after scope, tag and text filters', () => {
  const html = renderCatalog('<!-- material-catalog -->', 'search.html');
  const cards = [...html.matchAll(/data-material data-kind="([^"]+)" data-tags="([^"]*)"[^>]*>\s*<a [^>]+href="\.\/([^"]+)"[^>]+aria-label="([^"]+)"/g)]
    .map(([, kind, tags, href, textContent]) => ({ dataset: { kind, tags }, href, textContent }));
  const entries = indexCatalog({ querySelectorAll: () => cards });
  const visible = () => cards.filter(({ hidden }) => !hidden).map(({ href }) => href);
  assert.deepEqual(entries.slice(0, 2).map(({ scope }) => scope), ['article', 'friend']);
  for (const scope of ['article', 'friend']) {
    const expected = materials.filter(({ kind }) => (kind === 'article') === (scope === 'article'));
    assert.equal(filterCatalog(entries, '', [], scope), expected.length);
    assert.deepEqual(visible(), expected.map(({ href }) => href));
  }
  assert.equal(filterCatalog(entries, 'кислица', ['plant'], 'all'), 1);
  assert.equal(filterCatalog(entries, 'лягушка', ['start']), 2);
  assert.equal(filterCatalog(entries, 'лягушка', ['start'], 'article'), 1);
  assert.equal(filterCatalog(entries, 'лягушка', [searchTagKey('conversation'), 'object'], 'friend'), 1);
  assert.deepEqual(visible(), ['stories/frog.html']);
  assert.equal(filterCatalog(entries, '', ['care', 'plant'], 'friend'), 1);
  assert.deepEqual(visible(), ['oxalis.html']);
  assert.equal(filterCatalog(entries, '', [], 'all'), materials.length);
  assert.deepEqual(visible().sort(), materials.map(({ href }) => href).sort());
});

test('opening header search reveals the shared results region even with no criteria', () => {
  const html = renderCatalog('<header><nav class="C_PrimaryNavigation"></nav></header>', 'index.html');
  assert.match(html, /name="scope" value="all" checked/);
  assert.deepEqual([...html.matchAll(/name="tag" value="([^"]+)"/g)].map(([, value]) => value), [...tagLabels.keys()]);
  assert.match(html, /data-companion-types hidden/);
  const regions = html.match(/<section id="header-search-results"[^>]*>/g);
  assert.equal(regions?.length, 1);
  assert.doesNotMatch(regions[0], /\bhidden\b/);
  assert.match(html, /aria-controls="header-search-results"/);
});
