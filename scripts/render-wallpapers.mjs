import { wallpapers } from '../src/javascripts/data/wallpapers.mjs';
import { escapeHtml } from './render-catalog.mjs';

function wallpaper([file, title, alt], index) {
  const name = escapeHtml(title);
  const original = `./assets/wallpapers/${file}.jpg`;
  return `<li class="O_Wallpaper" data-paper-settle>
            <a class="A_WallpaperPreview" href="${original}" aria-label="Рассмотреть «${name}»">
              <picture>
                <source media="(max-width: 46rem)" srcset="/images/wallpapers/mobile/${file}.webp">
                <img src="/images/wallpapers/preview/${file}.webp" width="1120" height="794" alt="${escapeHtml(alt)}" decoding="async"${index === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}>
              </picture>
            </a>
            <div class="M_WallpaperCaption">
              <h2><span>${name}</span> <small>3500 × 2480</small></h2>
              <a class="A_TextButton text-button" href="${original}" download="vlipli-${file}.jpg" aria-label="Скачать «${name}» в JPG">Скачать</a>
            </div>
          </li>`;
}

export function renderWallpapers(html) {
  return html.replace('<!-- wallpapers -->', () => wallpapers.map(wallpaper).join('\n          '));
}
