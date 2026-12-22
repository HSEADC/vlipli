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

const generator = `<section class="S_Pattern W_PaperSurface" id="pattern" tabindex="-1" aria-labelledby="pattern-title">
          <header>
            <h2 class="display-title" id="pattern-title">Генератор <mark class="marker-highlight">паттернов</mark></h2>
            <p>Собери бесшовный узор из рисунков «Влипли». Скачай его на прозрачном фоне.</p>
          </header>
          <figure class="M_PatternSheet">
            <div id="pattern-preview" role="img" aria-label="Узор на белой бумаге">
              <img src="./assets/wallpapers/pattern.svg" alt="" width="1600" height="1600" loading="lazy">
            </div>
            <figcaption hidden>
              <span id="variant"></span>
              <label><input id="repeat" type="checkbox"> Показать 2 × 2</label>
            </figcaption>
          </figure>
          <a class="A_TextButton text-button" id="default-pattern" href="./assets/wallpapers/pattern.svg" download="vlipli-pattern.svg">Скачать SVG</a>
          <div class="W_PatternControls" hidden>
            <button type="button" class="A_TextButton text-button" id="choose" aria-haspopup="dialog">Выбрать рисунки <span id="selected"></span></button>
            <div class="C_PatternOptions">
              <label for="count">Рисунков в квадрате <output for="count"></output></label>
              <input id="count" type="range" min="24" max="120" value="48">
              <label for="scale">Размер рисунков <output for="scale"></output></label>
              <input id="scale" type="range" min="55" max="100" value="100">
              <label for="tilt">Наклон до <output for="tilt"></output></label>
              <input id="tilt" type="range" min="0" max="180" value="42">
            </div>
            <div class="C_TextActions">
              <button type="button" class="A_TextButton text-button" id="shuffle">Перемешать</button>
              <button type="button" class="A_ArrowButton" id="undo" aria-label="Вернуть предыдущий вариант" title="Вернуть предыдущий вариант" disabled>↶</button>
            </div>
            <div class="C_TextActions">
              <button type="button" class="A_TextButton text-button" id="png">Скачать PNG</button>
              <button type="button" class="A_TextButton text-button" id="svg">Скачать SVG</button>
            </div>
            <p class="A_PatternHint">В PNG 4096 × 4096 пикселей. В SVG можно редактировать каждый рисунок.</p>
            <details>
              <summary>Как примерить узор на вещь</summary>
              <p>Приложи к чату с генерацией изображений фото вещи и скачанный PNG. Вставь промпт и уточни, где нужен принт.</p>
              <button type="button" class="A_TextButton text-button" id="copy">Скопировать промпт</button>
              <textarea id="manual" hidden readonly aria-label="Промпт для копирования"></textarea>
            </details>
            <p role="status" id="pattern-status"></p>
          </div>
        </section>`;

const picker = `<dialog class="O_PatternPicker" aria-labelledby="picker-title">
      <form method="dialog">
        <h2 id="picker-title" class="review-section-title">Выбери рисунки</h2>
        <button class="A_TextButton text-button">Отмена</button>
      </form>
      <p>Каждый выбранный рисунок появится хотя бы один раз.</p>
      <div id="choices"></div>
      <div class="C_TextActions">
        <button type="button" class="A_TextButton text-button" id="all">Выбрать все</button>
        <button type="button" class="A_TextButton text-button" id="clear">Снять выбор</button>
      </div>
      <button type="button" class="A_TextButton text-button" id="apply">Готово</button>
    </dialog>`;

export function renderWallpapers(html) {
  return html
    .replace('<!-- wallpapers -->', () => wallpapers.map(wallpaper).join('\n          '))
    .replace('<!-- pattern-generator -->', generator)
    .replace('<!-- pattern-picker -->', picker);
}
