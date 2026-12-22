import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderPage } from '../vite.config.js';
import { cardTagGroups } from '../src/javascripts/data/catalog.mjs';

const source = (name) => readFile(new URL('../' + name, import.meta.url), 'utf8');
const guide = await source('src/pages/styleguide.html');
const html = renderPage(guide, 'styleguide.html');

test('the brand guide keeps existing UI examples addressable without JavaScript', () => {
  const anchors = ['guide', 'type', 'body-large', 'paper', 'markers', 'doodles', 'grid',
    'controls', 'button-states', 'marker-system', 'ui-search', 'components'];
  for (const id of anchors) assert.ok(html.includes(`id="${id}"`), id);
  const nav = html.match(/<nav class="styleguide-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const links = [...nav.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
  const sections = [...html.matchAll(/<section [^>]*?id="([^"]+)"/g)].map(([, id]) => id);
  assert.deepEqual(links, sections.filter((id) => links.includes(id)));
  assert.ok(!html.includes('<!-- ui-'));
});

test('the color samples match the tag groups, marker washes and downloadable logo', async () => {
  const markers = await source('src/stylesheets/components/markers.css');
  const palette = guide.match(/<ul class="guide-palette"[^>]*>([\s\S]*?)<\/ul>/)[1];
  for (const { title, tone } of cardTagGroups) {
    const rule = tone === 'sun' ? markers : markers.split(`[data-marker-tone="${tone}"]`)[1];
    const hex = rule.match(/--marker-wash:\s*(#[\da-f]{6})/i)[1];
    const swatch = palette.split('</li>').find((row) => row.includes(`</code>${title}`));
    assert.ok(swatch?.includes(`--paint:${hex}`), title);
    assert.ok(swatch.includes(`<code>${hex}</code>`), title);
  }
  const files = html.match(/<section [^>]*id="files"[^>]*>([\s\S]*?)<\/section>/)[1];
  const paths = [...files.matchAll(/href="\.\/(assets\/[^"]+)" download=/g)].map(([, path]) => path);
  assert.equal(new Set(paths).size, 3);
  for (const path of paths.filter((path) => path.endsWith('.svg'))) {
    const svg = await source('public/' + path);
    const marker = svg.match(/id="marker" fill="(#[\da-f]{6})" fill-opacity="([\d.]+)"/i);
    assert.ok(palette.includes(`<code>${marker[1]}</code>Обводка знака, ${Math.round(Number(marker[2]) * 100)}%`));
    assert.ok(palette.includes(`<code>${svg.match(/id="wordmark" fill="([^"]+)"/)[1]}</code>`));
  }
});
