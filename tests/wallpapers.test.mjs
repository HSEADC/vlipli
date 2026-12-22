import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { renderPage, pages } from '../vite.config.js';
import { wallpapers } from '../src/javascripts/data/wallpapers.mjs';
import icons from '../src/javascripts/data/pattern-icons.json' with { type: 'json' };
import { START, arrange, tile, shift } from '../src/javascripts/pages/pattern.js';

const assets = new URL('../public/assets/wallpapers/', import.meta.url);

test('the shared footer points to the wallpaper gallery from every folder', () => {
  assert.ok(pages.includes('wallpapers.html'));
  for (const page of pages) {
    const footer = renderPage('<!-- site-footer -->', page);
    const link = footer.match(/<a [^>]+>Обои<\/a>/g);
    assert.equal(link?.length, 1, page);
    const base = page.includes('/') ? '../' : './';
    assert.ok(link[0].includes(`href="${base}wallpapers.html"`));
    assert.equal(link[0].includes('aria-current="page"'), page === 'wallpapers.html');
  }
});

test('each wallpaper has a static preview and a matching full-size download', async () => {
  const html = renderPage('<!-- wallpapers -->', 'wallpapers.html');
  const files = (await readdir(assets)).filter((file) => file.endsWith('.jpg'));
  const listed = wallpapers.map(([file]) => file + '.jpg');
  assert.deepEqual(listed.sort(), files.sort());
  const cards = [...html.matchAll(/<li class="O_Wallpaper"[\s\S]*?<\/li>/g)];
  assert.equal(cards.length, files.length);
  for (const [index, [card]] of cards.entries()) {
    const [file] = wallpapers[index];
    assert.ok(card.includes(`download="vlipli-${file}.jpg"`));
    assert.equal(card.split(`href="./assets/wallpapers/${file}.jpg"`).length, 3);
    for (const variant of ['preview', 'mobile']) {
      assert.ok(card.includes(`/${variant}/${file}.webp`));
    }
  }
});

test('the default generator matches the downloadable offline SVG', async () => {
  const original = await readFile(new URL('pattern.svg', assets), 'utf8');
  assert.equal(tile(icons, arrange(icons, START, 48, 42)), original);
  assert.throws(() => arrange([], START, 48, 42));
});

test('the pattern includes every selected motif and keeps gaps across all four edges', () => {
  for (const [selection, count] of [[icons, 24], [icons.slice(0, 1), 48], [icons.slice(4, 9), 120]]) {
    const items = arrange(selection, START + count, count, 35);
    assert.equal(items.length, count);
    assert.equal(new Set(items.map(({ id }) => id)).size, selection.length);
    for (const [index, a] of items.entries()) {
      assert.ok(Math.abs(a.angle) <= 35);
      for (const b of items.slice(0, index)) {
        const distance = Math.hypot(shift(a.x - b.x), shift(a.y - b.y));
        assert.ok(distance > a.radius + b.radius);
      }
    }
  }
});
