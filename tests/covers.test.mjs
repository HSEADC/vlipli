import test from 'node:test';
import assert from 'node:assert/strict';
import { materials } from '../src/javascripts/data/catalog.mjs';
import { markerProfile, outlineDirections } from '../src/javascripts/components/marker-profile.js';
import { renderCatalog, renderMaterialCards, renderMaterialRail } from '../scripts/render-catalog.mjs';

test('marker distances follow solid pixels and the aspect ratio, ignoring soft shadows', () => {
  const rgba = new Uint8Array(4 * 4 * 4);
  rgba[(1 * 4 + 2) * 4 + 3] = 255;
  rgba[(3 * 4 + 3) * 4 + 3] = 64;
  const profile = markerProfile(rgba, 4, 800, 400);
  assert.deepEqual([profile[0], profile[4], profile[8], profile[12]], [.75, .25, -.5, -.125]);
  assert.throws(() => markerProfile(new Uint8Array(16), 2, 1, 1), /no opaque pixels/);
});

test('search offers small previews and the rail carries a complete outline for every cover', () => {
  for (const material of materials.filter(({ cover }) => cover)) {
    const search = renderMaterialCards([material], { search: true });
    const srcset = search.match(/srcset="([^"]+)"/)[1];
    const widths = srcset.split(', ').map((item) => Number.parseInt(item.split(' ')[1]));
    assert.deepEqual(widths.slice(0, 2), [120, 240], material.slug);
    assert.equal(widths.at(-1), 480, material.slug);
    assert.match(search, /sizes="auto, 7.5rem"/);
    assert.doesNotMatch(search, /data-marker-cover/);

    const rail = renderMaterialRail([material], { title: 'Ещё статьи' });
    const profile = rail.match(/data-marker-cover="([^"]+)"/)[1].split(' ').map(Number);
    assert.equal(profile.length, outlineDirections.length, material.slug);
    assert.ok(profile.every(Number.isFinite), material.slug);
    assert.ok(rail.includes(`/images/${material.cover[0]} ${material.cover[1]}w`), material.slug);
  }
});

test('only the initial banner requests an eager high priority image', () => {
  const home = renderCatalog('<!-- home-banners --><!-- home-material-templates -->', 'index.html');
  const images = home.match(/<img [^>]+>/g);
  assert.match(images[0], /fetchpriority="high"/);
  assert.doesNotMatch(images[0], /loading="lazy"|sizes="auto/);
  for (const image of images.slice(1)) assert.match(image, /loading="lazy"/);
});

test('style guide uses the featured story, with its own heading level and no carousel state', () => {
  const { title, caption, href } = materials.find(({ slug }) => slug === 'object-friend');
  const example = renderCatalog('<!-- ui-banner -->', 'styleguide.html');
  assert.match(example, /<h3 [^>]+id="guide-feature-title"/);
  assert.ok(example.includes(title) && example.includes(caption) && example.includes(`href="./${href}"`));
  assert.doesNotMatch(example, /data-position|data-home-banner|aria-hidden|fetchpriority/);
});

test('each situation in the style guide has a matching example', () => {
  const example = renderCatalog('<!-- ui-search-example -->', 'styleguide.html');
  const tags = [...example.matchAll(/data-tags="([^"]*)"/g)].flatMap(([, value]) => value.split(' '));
  const options = [...example.matchAll(/name="tag" value="([^"]+)"/g)];
  assert.ok(options.length > 0);
  for (const [, option] of options) assert.ok(tags.includes(option), option);
});
