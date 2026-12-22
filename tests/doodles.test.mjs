import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { renderCatalog } from '../scripts/render-catalog.mjs';
import { markerInk } from '../src/javascripts/components/marker-ink.js';
import { materials } from '../src/javascripts/data/catalog.mjs';
import { coverSpots, renderDoodles } from '../scripts/render-doodles.mjs';

test('the UI kit shows each drawing once with a label and an empty image description', async () => {
  const files = await readdir(new URL('../src/images/markers/', import.meta.url));
  const gallery = renderDoodles('<!-- ui-doodles -->');
  const examples = [...gallery.matchAll(/<li><img [^>]+src="\/images\/markers\/([^"]+)"[^>]* alt=""[^>]*>([^<]+)<\/li>/g)];
  assert.deepEqual(examples.map(([, file]) => file).sort(), files.filter((file) => file.startsWith('doodle-')).sort());
});

test('each carousel template keeps the main image first and the matching drawing inside the cover', () => {
  const home = renderDoodles(renderCatalog('<!-- home-material-templates -->', 'index.html'));
  const banners = [...home.matchAll(/data-home-banner="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.ok(banners.length > 0);
  for (const [, slug, banner] of banners) {
    const drawing = renderDoodles(`<!-- banner-doodle:${slug} -->`);
    assert.match(drawing, /class="A_Doodle"[^>]+alt="" loading="lazy"/, slug);
    const art = banner.match(/<div class="O_FeatureBanner__art">([\s\S]*?)<\/div>/)?.[1].trim();
    assert.match(art, /^<img [^>]*data-marker-cover=/, slug);
    assert.ok(art.endsWith(drawing), slug);
  }
});

test('standalone artwork embeds the shared marker grain, including without JavaScript', async () => {
  const folder = new URL('../src/images/markers/', import.meta.url);
  for (const file of await readdir(folder)) {
    if (!file.startsWith('doodle-')) continue;
    const source = await readFile(new URL(file, folder), 'utf8');
    assert.ok(source.includes(markerInk({ drawing: true })), file);
    assert.ok(source.includes('filter="url(#felt)"'), file);
  }
});

test('each cover has alternate placements that stay on its paper, including landscape artwork', () => {
  for (const item of materials) {
    for (const banner of [false, true]) {
      const spots = coverSpots(item, banner);
      const ratio = banner ? 1 : item.cover[1] / item.cover[2];
      assert.ok(spots.length >= 2, item.slug);
      for (const [left, top, size] of spots) {
        assert.ok(left >= 0 && top >= 0 && size > 0, item.slug);
        assert.ok(left + size <= 100 && top + size * ratio <= 100, item.slug);
      }
    }
  }
});
