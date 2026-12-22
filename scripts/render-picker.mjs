import { articleSituations, materials } from '../src/javascripts/data/catalog.mjs';
import { pickerModes } from '../src/javascripts/data/picker.mjs';
import { escapeHtml, renderMaterialCards } from './render-catalog.mjs';

const bySlug = new Map(materials.map((material) => [material.slug, material]));
const companionPages = new Set(materials.filter(({ kind }) => kind !== 'article').map(({ href }) => href));
const modeEntries = Object.entries(pickerModes);
const firstChoice = (mode) => `${mode}-${pickerModes[mode].choices[0].key}`;

function renderModes() {
  const links = modeEntries.map(([mode, { label }]) => (
    `            <a class="A_FilterOption" data-pick-mode="${mode}" data-marker-selection href="#${firstChoice(mode)}"><span data-marker-title>${escapeHtml(label)}</span></a>`
  )).join('\n');
  return `<nav class="C_PickerModes C_TextActions" aria-label="Что подобрать">\n${links}\n          </nav>`;
}

function renderChoices() {
  return modeEntries.map(([mode, { label, resultsHeading, choices }]) => {
    const links = choices.map(({ key, label }) => `              <li><a class="A_PickerChoice" data-pick-choice data-marker-selection href="#${mode}-${key}"><span data-marker-title>${escapeHtml(label)}</span></a></li>`).join('\n');
    return `          <nav data-pick-choices="${mode}" data-pick-heading="${escapeHtml(resultsHeading)}" aria-label="Варианты для подбора ${mode === 'article' ? 'статьи' : 'друга'}">
            <p class="M_PickerGroupLabel">${escapeHtml(label)}</p>
            <ul class="C_PickerChoices" role="list">
${links}
            </ul>
          </nav>`;
  }).join('\n');
}

function renderPanels() {
  return modeEntries.flatMap(([mode, { choices }]) => choices.map(({ key, label, materials: recommendations }) => {
    const id = `${mode}-${key}`;
    const cards = recommendations.map(([slug, reason]) => {
      const material = bySlug.get(slug);
      if (material?.kind !== mode || !reason.trim()) throw new Error(`Invalid picker result ${id}: ${slug}`);
      return { ...material, lead: reason };
    });
    return `            <section id="${id}" data-pick-panel="${mode}" aria-labelledby="choice-${id}">
              <h3 id="choice-${id}" class="M_PickerPanelTitle subheading">${escapeHtml(label)}</h3>
              ${renderMaterialCards(cards, { picker: true })}
            </section>`;
  })).join('\n');
}

function renderWorkspace() {
  const articleKeys = new Set(pickerModes.article.choices.map(({ key }) => key));
  if (articleKeys.size !== articleSituations.length || articleSituations.some(([key]) => !articleKeys.has(key))) {
    throw new Error('Article picker choices must match the search situations');
  }
  return `<div class="W_PickerWorkspace">
          <div class="W_PickerChoices">
${renderChoices()}
          </div>
          <section class="W_PickerResults" aria-labelledby="picker-results-title">
            <header class="M_PickerResultsHeading">
              <h2 class="review-section-title" id="picker-results-title" tabindex="-1" data-pick-results-title>Подборки</h2>
              <div class="C_PickerArrows" role="group" aria-label="Листать результаты подбора" hidden>
                <button type="button" class="A_ArrowButton" data-pick-step="-1" aria-label="Предыдущая карточка">←</button>
                <button type="button" class="A_ArrowButton" data-pick-step="1" aria-label="Следующая карточка">→</button>
              </div>
            </header>
            <div class="W_PickerPanels">
${renderPanels()}
            </div>
            <div class="C_TextActions M_PickerBrowse">
              <a class="A_TextButton text-button" href="./articles.html">Все статьи</a>
              <a class="A_TextButton text-button" href="./friends.html">Все друзья</a>
            </div>
            <p class="A_PickerStatus" data-pick-status role="status" aria-atomic="true"></p>
          </section>
        </div>`;
}

export function renderPicker(html, page) {
  if (page === 'pick.html') {
    return html.replace('<!-- picker-modes -->', renderModes).replace('<!-- picker-workspace -->', renderWorkspace);
  }
  if (!html.includes('<!-- pick-entry -->')) return html;

  const base = page.includes('/') ? '../' : './';
  const mode = page === 'friends.html' || page === 'motion.html' || companionPages.has(page) ? 'friend' : 'article';
  const label = page === 'search.html' ? 'Подобрать по ситуации' : mode === 'article' ? 'Подобрать статью' : 'Подобрать друга';
  return html.replace('<!-- pick-entry -->', `<a class="A_TextButton text-button" data-pick-entry href="${base}pick.html#${firstChoice(mode)}">${label}</a>`);
}
