import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { renderStories, storyPages } from './scripts/render-stories.mjs';
import { renderSiteFooter } from './scripts/site-footer.mjs';
import { renderSitePassers } from './scripts/site-passers.mjs';
import { renderCatalog } from './scripts/render-catalog.mjs';
import { renderDoodles } from './scripts/render-doodles.mjs';
import { renderPicker } from './scripts/render-picker.mjs';
import { renderTypography } from './scripts/render-typography.mjs';
import { renderWallpapers } from './scripts/render-wallpapers.mjs';
import { renderPipeline } from './scripts/render-pipeline.mjs';

export const sourceRoot = new URL('./src/', import.meta.url);
export const pagesRoot = new URL('pages/', sourceRoot);
export const pages = ['index.html', 'about.html', 'articles.html', 'friends.html', 'search.html', 'pick.html', 'motion.html', 'oxalis.html', 'styleguide.html', 'wallpapers.html', ...storyPages];
const entries = new Map(pages.map((page) => [fileURLToPath(new URL(page, sourceRoot)), page]));
const sources = new Map(pages.map((page) => [fileURLToPath(pageSource(page)), page]));
const local = { host: '127.0.0.1', port: 4321 };
const transitionPages = pages.filter((page) => page !== 'motion.html' && page !== 'styleguide.html');

export function pageSource(page) {
  return new URL(page, page === 'index.html' ? sourceRoot : pagesRoot);
}

export function renderPage(html, page) {
  const content = renderPicker(renderCatalog(html, page), page);
  const illustrated = renderDoodles(renderWallpapers(renderPipeline(content)));
  return renderTypography(renderSitePassers(renderSiteFooter(illustrated, page)));
}

function siteHtml() {
  const bootstrapPath = new URL('javascripts/animation/page-transition-start.js', sourceRoot);
  return {
    name: 'site-html',
    // Папка pages организует исходники. Адреса опубликованных материалов остаются прежними.
    configureServer(server) {
      const routes = new Set([...pages, 'tests/motion-browser.html']);
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0];
        if (path.startsWith('/pages/') && routes.has(path.slice('/pages/'.length))) {
          res.writeHead(302, { Location: req.url.slice('/pages'.length) });
          return res.end();
        }
        if (path !== '/index.html' && routes.has(path.slice(1))) req.url = '/pages' + req.url;
        next();
      });
    },
    resolveId(id) {
      if (entries.has(id)) return id;
    },
    load(id) {
      const page = entries.get(id);
      if (page && page !== 'index.html') return readFile(pageSource(page), 'utf8');
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { filename }) {
        const page = entries.get(filename) ?? sources.get(filename);
        const content = page ? renderPage(html, page) : html;
        const pageHtml = content.replace(/<img(?=\s|>)(?![^>]*\sdraggable\s*=)/gi, '<img draggable="false"');
        if (!transitionPages.includes(page)) return pageHtml;
        const bootstrap = await readFile(bootstrapPath, 'utf8');
        const prefix = page.includes('/') ? '../' : './';
        const routes = transitionPages.map((route) => prefix + route).join(' ');
        return pageHtml.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">
    <style>html[data-page-transition]{background:#fff}html:is([data-page-transition="pending"],[data-page-transition="ready"],[data-page-transition="wait"]) body{visibility:hidden}</style>
    <script>${bootstrap}</script>
    <meta name="page-transition-routes" content="${routes}">`);
      },
    },
  };
}

export default defineConfig(async () => {
  await renderStories(pagesRoot);

  return {
    root: fileURLToPath(sourceRoot),
    publicDir: '../public',
    base: './',
    appType: 'mpa',
    plugins: [siteHtml()],
    server: local,
    preview: local,
    build: {
      outDir: '../dist',
      emptyOutDir: true,
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: [...entries.keys()],
      },
    },
  };
});
