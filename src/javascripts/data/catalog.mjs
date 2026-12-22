import { stories } from './friend-stories.mjs';
import { conversationStories } from './conversation-stories.mjs';

// These four keys are also used by the longer prompts in the situation picker.
export const articleSituations = [
  ['new-group', 'Познакомиться'],
  ['start', 'Поговорить'],
  ['invite', 'Встретиться'],
  ['stay-in-touch', 'Написать другу'],
];

export const actionTags = [
  ...articleSituations,
  ['quiet', 'Побыть рядом'],
  ['make-together', 'Смастерить'],
  ['play', 'Поиграть'],
  ['care', 'Позаботиться'],
];

export const companionTypes = [
  ['object', 'Вещь'],
  ['plant', 'Растение'],
  ['imaginary', 'Выдуманный друг'],
];

export const cardTagGroups = [
  { title: 'Кто рядом', tone: 'sun', tags: companionTypes.map(([key]) => key) },
  { title: 'Совместные планы', tone: 'leaf', tags: ['invite', 'make-together', 'play'] },
  { title: 'Разговор', tone: 'sky', tags: ['start', 'stay-in-touch'] },
  { title: 'Дружба и компания', tone: 'rose', tags: ['new-group', 'quiet', 'care'] },
];

// Cards follow the filter order, regardless of how each story was tagged.
export const tagLabels = new Map([...actionTags, ...companionTypes]);
const tagOrder = [...tagLabels.keys()];

const classification = {
  'first-words': ['new-group', 'start'],
  'new-company': ['new-group', 'start'],
  'invite-someone': ['invite'],
  'keep-in-touch': ['stay-in-touch', 'invite'],
  letter: ['stay-in-touch', 'play'],
  apartment: ['start'],
  brick: ['play'],
  teddy: ['quiet', 'care'],
  sponge: ['make-together', 'play'],
  sculpture: ['make-together'],
  shadow: ['play'],
  weekend: ['invite', 'play'],
  'coat-pockets': ['stay-in-touch', 'start'],
  'photo-album': ['make-together'],
  'frog-question': ['start', 'play'],
  'invisible-tea': ['quiet', 'play'],

  'object-friend': ['object', 'start'],
  stone: ['object', 'quiet'],
  frog: ['object', 'start'],
  'alarm-clock': ['object', 'quiet'],
  seashell: ['object', 'quiet'],
  matchbox: ['object', 'make-together'],
  'pocket-cloud': ['imaginary', 'make-together'],
  sock: ['object', 'play'],
  oxalis: ['plant', 'care'],
};

const conversationSlugs = new Set(conversationStories.map(({ slug }) => slug));
const articles = stories
  .filter(({ kind }) => kind === 'article')
  .sort((a, b) => Number(conversationSlugs.has(b.slug)) - Number(conversationSlugs.has(a.slug)));

export const materials = [
  ...articles,
  ...stories.filter(({ kind }) => kind !== 'article'),
  {
    kind: 'friend', slug: 'oxalis', file: 'oxalis.html', title: 'Кислица треугольная',
    lead: 'Что заметить в листьях кислицы и как устроить ей место у окна.',
    cover: ['plant-review/oxalis-768.webp', 768, 768, ''],
  },
].map((story) => ({
  ...story,
  tags: (story.tags ?? classification[story.slug] ?? [])
    .toSorted((a, b) => tagOrder.indexOf(a) - tagOrder.indexOf(b)),
  href: story.file ?? `stories/${story.slug}.html`,
}));

export function actionsFor(items) {
  const available = new Set(items.flatMap(({ tags }) => tags));
  return actionTags.filter(([key]) => available.has(key));
}

export const friendTagKeys = new Set(materials.filter(({ kind }) => kind !== 'article').flatMap(({ tags }) => tags));
