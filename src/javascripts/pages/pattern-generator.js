import { START, arrange, tile, iconGroup } from './pattern.js';
import icons from '../data/pattern-icons.json';
import prompt from '../data/pattern-prompt.txt?raw';

const root = document.querySelector('.S_Pattern');
const picker = document.querySelector('.O_PatternPicker');
const byId = (id) => document.getElementById(id);
const preview = byId('pattern-preview');
const status = byId('pattern-status');
const sliders = [...root.querySelectorAll('input[type="range"]')];
const previousPatterns = [];
let sliderValues = sliders.map((input) => input.value);
let seed = START;
let selected = icons;
let layout;
let layoutKey;
let current;

function remember() {
  previousPatterns.push({ seed, selected, values: sliderValues });
  if (previousPatterns.length > 50) previousPatterns.shift();
  byId('undo').disabled = false;
}

function refresh() {
  const count = Number(byId('count').value);
  const tilt = Number(byId('tilt').value);
  const scale = Number(byId('scale').value);
  const mask = icons.reduce((bits, icon, i) => selected.includes(icon) ? bits | (1 << i) : bits, 0);
  const key = `${seed}-${count}-${tilt}-${mask.toString(16)}`;
  if (key !== layoutKey) {
    layout = arrange(selected, seed, count, tilt);
    layoutKey = key;
  }
  const items = layout.map((item) => ({ ...item, radius: item.radius * scale / 100 }));
  current = tile(selected, items);
  preview.innerHTML = byId('repeat').checked ? tile(selected, items, 2) : current;
  byId('variant').textContent = `Вариант ${seed}`;
  byId('selected').textContent = `${selected.length} из ${icons.length}`;
  byId('undo').disabled = previousPatterns.length === 0;
  for (const [index, unit] of ['', '%', '°'].entries()) {
    const input = sliders[index];
    const value = input.value + unit;
    root.querySelector(`output[for="${input.id}"]`).value = value;
    input.setAttribute('aria-valuetext', value);
  }
  status.textContent = '';
}

const choices = icons.map((icon) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = icon.label;
  button.setAttribute('aria-label', icon.label);
  button.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${iconGroup(icon, 50, 50, 1, 0, 'choice-' + icon.name)}</svg>`;
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
    updateCount();
  });
  byId('choices').append(button);
  return button;
});

function picked() {
  return icons.filter((icon, index) => choices[index].getAttribute('aria-pressed') === 'true');
}

function updateCount() {
  const total = picked().length;
  byId('apply').disabled = !total;
  byId('apply').textContent = total ? `Готово · ${total} из ${icons.length}` : 'Выбери хотя бы один рисунок';
}

function select(list) {
  choices.forEach((button, index) => button.setAttribute('aria-pressed', list.includes(icons[index])));
  updateCount();
}

byId('choose').onclick = () => {
  select(selected);
  picker.showModal();
};
byId('all').onclick = () => select(icons);
byId('clear').onclick = () => select([]);
byId('apply').onclick = () => {
  const next = picked();
  if (!next.length) return;
  if (next.length !== selected.length || next.some((icon, index) => selected[index] !== icon)) {
    remember();
    selected = next;
    refresh();
  }
  picker.close();
};

byId('repeat').addEventListener('input', refresh);
for (const input of sliders) {
  input.addEventListener('input', refresh);
  // Save one step for a full drag, not every intermediate value.
  input.addEventListener('change', () => {
    remember();
    sliderValues = sliders.map((slider) => slider.value);
  });
}
byId('shuffle').onclick = () => {
  remember();
  const previous = seed;
  do { seed = 10000 + Math.floor(Math.random() * 90000); } while (seed === previous);
  refresh();
};
byId('undo').onclick = () => {
  const state = previousPatterns.pop();
  seed = state.seed;
  selected = state.selected;
  sliderValues = state.values;
  sliders.forEach((input, index) => { input.value = sliderValues[index]; });
  refresh();
};

function save(file, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

const stem = () => `vlipli-${layoutKey}-${byId('scale').value}`;
const vector = () => new Blob([current], { type: 'image/svg+xml;charset=utf-8' });
byId('svg').onclick = () => save(vector(), stem() + '.svg');
byId('png').onclick = async () => {
  const url = URL.createObjectURL(vector());
  const name = stem() + '.png';
  byId('png').disabled = true;
  status.textContent = 'Сохраняю PNG…';
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 4096;
    canvas.getContext('2d').drawImage(image, 0, 0, 4096, 4096);
    const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!file) throw new Error('Empty PNG');
    save(file, name);
    status.textContent = 'PNG готов.';
  } catch {
    status.textContent = 'Не удалось сохранить PNG. Попробуй скачать SVG.';
  } finally {
    URL.revokeObjectURL(url);
    byId('png').disabled = false;
  }
};

byId('copy').onclick = async () => {
  const manual = byId('manual');
  try {
    await navigator.clipboard.writeText(prompt.trim());
    manual.hidden = true;
    status.textContent = 'Промпт скопирован.';
  } catch {
    manual.hidden = false;
    manual.value = prompt.trim();
    manual.focus();
    manual.select();
    status.textContent = 'Текст выделен. Выбери «Скопировать».';
  }
};

refresh();
byId('default-pattern').hidden = true;
root.querySelector('figcaption').hidden = false;
root.querySelector('.W_PatternControls').hidden = false;
