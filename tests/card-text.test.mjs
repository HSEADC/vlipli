import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCatalog, renderMaterialCards, renderMaterialRail } from '../scripts/render-catalog.mjs';
import { materials } from '../src/javascripts/data/catalog.mjs';

const item = materials.find(({ kind, cover }) => kind === 'article' && cover);

test('the same card text keeps the heading level of its collection', () => {
  const examples = [
    [renderCatalog('<!-- home-situations -->', 'index.html'), 'h3'],
    [renderMaterialCards([item]), 'h2'],
    [renderMaterialCards([item], { search: true }), 'h2'],
    [renderMaterialCards([item], { picker: true }), 'h4'],
    [renderMaterialRail([item], { title: 'Ещё статьи' }), 'h3'],
  ];
  for (const [html, heading] of examples) {
    assert.match(html, /class="M_CardText"/);
    assert.ok(html.includes(`<${heading} class="M_CardText__title"`));
  }
});

test('a rail shows the summary only in place of a missing cover', () => {
  const withCover = renderMaterialRail([item], { title: 'Ещё статьи' });
  assert.doesNotMatch(withCover, /M_CardText__summary/);
  const withoutCover = renderMaterialRail([{ ...item, cover: null, lead: '==Отметка== & текст' }], { title: 'Ещё статьи' });
  assert.match(withoutCover, /class="M_CardText__summary">Отметка &amp; текст<\/p>/);
  assert.doesNotMatch(withoutCover, /<img/);
});
