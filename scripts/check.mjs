import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { materials } from '../src/javascripts/data/catalog.mjs';
import { pages, pageSource, pagesRoot, renderPage, sourceRoot } from '../vite.config.js';
import { renderStories } from './render-stories.mjs';

const checkBuild = process.argv.includes('--dist');
const root = checkBuild ? new URL('../dist/', import.meta.url) : sourceRoot;
const assets = new URL(checkBuild ? 'assets/' : '../public/assets/', root);
const site = new URL(checkBuild ? 'http://localhost/vlipli/' : 'http://localhost/');
const pageIds = new Map();
const pageContents = new Map();
const localFiles = new Set();
const pagesWithoutPicker = new Set(['styleguide.html', 'pick.html', 'wallpapers.html']);
const materialBySlug = new Map(materials.map((material) => [material.slug, material]));
for (const { kind, slug, related = [] } of materials) {
  for (const next of related) {
    const material = materialBySlug.get(next);
    assert(material && (material.kind === 'article') === (kind === 'article'), `Related material ${next} is outside the section of ${slug}`);
  }
}
if (!checkBuild) await renderStories(pagesRoot);

for (const page of pages) {
  const source = await readFile(checkBuild ? new URL(page, root) : pageSource(page), 'utf8');
  const html = checkBuild ? source : renderPage(source, page);
  assert.equal([...html.matchAll(/\bdata-pick-entry\b/g)].length, pagesWithoutPicker.has(page) ? 0 : 1, `Picker links in ${page}`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, `Duplicate HTML ids in ${page}`);
  pageIds.set(page, new Set(ids));
  pageContents.set(page, html);
  assert(!/figma\.com\/api\/mcp\/asset|\/Users\/|\.\.\/\.\.\//.test(html), `External project dependency in ${page}`);
}

// Section icons and images in the recommendation rail do not illustrate the article.
for (const { kind, slug, href, cover } of materials) {
  if (kind !== 'article') continue;
  assert(cover && !materials.some((other) => other.slug !== slug && other.cover?.[0] === cover[0]), `Missing or shared cover in ${slug}`);
  const article = pageContents.get(href).match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? '';
  const figures = [...article.matchAll(/<figure class="editorial-story__(cover|illustration)">\s*(<img\b[^>]*>)/g)];
  assert.equal(figures.filter(([, role]) => role === 'cover').length, 1, `Cover in ${href}`);
  const inside = figures.filter(([, role]) => role === 'illustration');
  assert(inside.length >= 2 && inside.length <= 3, `Expected 2–3 illustrations inside ${href}`);
  const sources = figures.map(([, , img]) => {
    assert(/\balt="[^"]+"/.test(img), `Missing illustration description in ${href}`);
    return img.match(/\bsrc="([^"]+)"/)[1];
  });
  assert.equal(new Set(sources).size, figures.length, `Repeated illustration in ${href}`);
}

function checkLink(href, page) {
  const url = new URL(href, new URL(page, site));
  if (url.origin !== site.origin) return;
  assert(url.pathname.startsWith(site.pathname), `Link leaves the site's base path: ${href} in ${page}`);
  const target = url.pathname.slice(site.pathname.length) || 'index.html';
  if (url.hash) assert(pageIds.get(target)?.has(url.hash.slice(1)), `Missing anchor ${href} in ${page}`);
  localFiles.add(target);
}

for (const [page, html] of pageContents) {
  const paths = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(([, href]) => href);
  for (const [, path] of html.matchAll(/\bdata-(?:mobile-)?(?:webm|mp4)="([^"]+)"/g)) paths.push(path);
  for (const [, set] of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const item of set.split(',')) paths.push(item.trim().split(/\s+/)[0]);
  }

  for (const href of paths) checkLink(href, page);
}

const folders = checkBuild ? ['assets/'] : ['stylesheets/', 'javascripts/', '../scripts/'];
for (const dir of folders) {
  for (const name of await readdir(new URL(dir, root), { recursive: true })) {
    if (!/\.(?:css|m?js)$/.test(name)) continue;
    if (checkBuild && !name.endsWith('.css')) continue;
    const file = new URL(dir + name, root);
    const source = await readFile(file, 'utf8');
    if (!checkBuild && dir !== '../scripts/') {
      assert(!/figma\.com\/api\/mcp\/asset|\/Users\/|\.\.\/\.\.\//.test(source), 'External project dependency in ' + name);
    }
    if (name.endsWith('.css')) {
      for (const [, path] of source.matchAll(/(?:\burl\(["']?|@import\s+["'])([^"')]+)/g)) {
        checkLink(path, dir + name);
      }
    } else {
      execFileSync(process.execPath, ['--check', fileURLToPath(file)], { stdio: 'inherit' });
    }
  }
}

// These files are requested by JavaScript after the page has loaded.
localFiles.add('assets/passersby/lesha-press.webp');
const manifest = JSON.parse(await readFile(new URL('motion/manifest.json', assets), 'utf8'));
for (const { id, files } of manifest.plants) {
  for (const name of ['poster.jpg', ...Object.keys(files)]) localFiles.add(`assets/motion/${id}/${name}`);
  for (const pose of manifest.sequence) {
    localFiles.add(`assets/motion/${id}/frames/${String(pose).padStart(3, '0')}.jpg`);
  }
}

for (const path of localFiles) {
  const file = !checkBuild && pages.includes(path) ? pageSource(path)
    : path.startsWith('assets/') ? new URL(path.slice('assets/'.length), assets) : new URL(path, root);
  assert((await stat(file)).size > 0, `Missing or empty file: ${path}`);
}

console.log(`Проверены ${checkBuild ? 'страницы сборки в ' + site.pathname : 'страницы проекта'} (${pages.length}), локальные ресурсы (${localFiles.size}), ссылки, якоря и манифест анимаций.`);
