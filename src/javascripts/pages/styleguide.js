import { mountSiteClock } from '../components/site-clock.js';
import { mountPromptCopy } from '../components/prompt-copy.js';

mountSiteClock(document.querySelector('.styleguide-controls__header'));

const toggle = document.querySelector('.styleguide-grid-toggle');
const guides = document.getElementById(toggle.getAttribute('aria-controls'));

toggle.addEventListener('click', () => {
  const showGuides = guides.hidden;
  guides.hidden = !showGuides;
  toggle.setAttribute('aria-expanded', String(showGuides));
  toggle.textContent = showGuides ? 'Скрыть направляющие' : 'Показать направляющие';
});

toggle.hidden = false;

for (const group of document.querySelectorAll('[data-prompt]')) {
  mountPromptCopy(group.querySelector('button'), group.querySelector('textarea'),
    group.querySelector('[role="status"]'), group.dataset.prompt || undefined);
}

// Secondary examples belong to the preceding chapter, even on direct fragment visits.
const nav = document.querySelector('.styleguide-nav');
const chapters = [...nav.querySelectorAll('a')].map((link) => ({
  link, section: document.getElementById(link.hash.slice(1)),
}));
let current;

function showChapter() {
  const edge = nav.getBoundingClientRect().bottom + window.innerHeight * .15;
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
  const chapter = atEnd ? chapters.at(-1) : chapters.findLast(({ section }) => section.getBoundingClientRect().top <= edge);
  const active = (chapter ?? chapters[0]).link;
  if (active === current) return;
  current?.removeAttribute('aria-current');
  current = active;
  current.setAttribute('aria-current', 'location');
  if (nav.querySelector(':focus-visible')) return;
  const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  nav.scrollLeft = Math.max(0, left);
}

showChapter();
window.addEventListener('scroll', showChapter, { passive: true });
window.addEventListener('resize', showChapter);
window.addEventListener('pageshow', showChapter);

const feedback = document.querySelector('.guide-copy-status');
if (navigator.clipboard?.writeText) {
  feedback.textContent = 'Нажми на цвет, чтобы скопировать HEX-код.';
  let resetFeedback;
  for (const code of document.querySelectorAll('.guide-palette code')) {
    const hex = code.textContent;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Скопировать ' + hex + ' · ' + code.previousElementSibling.textContent);
    code.replaceWith(button);
    button.append(code);
    button.addEventListener('click', async () => {
      clearTimeout(resetFeedback);
      document.querySelector('.guide-palette [data-copied]')?.removeAttribute('data-copied');
      try {
        await navigator.clipboard.writeText(hex);
        feedback.textContent = 'В буфере обмена ' + hex;
        button.dataset.copied = '';
        resetFeedback = setTimeout(() => { delete button.dataset.copied; }, 1600);
      } catch {
        window.getSelection()?.selectAllChildren(code);
        feedback.textContent = 'Код выделен. Скопируй его вручную.';
      }
    });
  }
}
