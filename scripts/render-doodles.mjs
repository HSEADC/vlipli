import { materials } from '../src/javascripts/data/catalog.mjs';
import { outlineDirections } from '../src/javascripts/components/marker-profile.js';
import profiles from './cover-profiles.json' with { type: 'json' };

const drawings = {
  cloud: 'Сонная тучка', fish: 'Рыбка', snail: 'Улитка', moon: 'Месяц',
  umbrella: 'Зонт', cherries: 'Вишни', letter: 'Письмо', sun: 'Солнце',
  mittens: 'Варежки', cup: 'Чашка', butterfly: 'Бабочка', plane: 'Самолётик',
  bow: 'Бант', berry: 'Клубника', boat: 'Кораблик', sparkles: 'Искры',
  camera: 'Фотоаппарат', chat: 'Разговор', kite: 'Воздушный змей', music: 'Ноты',
  flower: 'Цветок', stone: 'Камешек', smile: 'Улыбка', heart: 'Сердце',
};

const motifs = {
  'first-words': 'chat', 'new-company': 'cherries', 'invite-someone': 'cup',
  'keep-in-touch': 'plane', letter: 'letter', apartment: 'music', brick: 'sun',
  teddy: 'heart', sponge: 'fish', sculpture: 'butterfly', shadow: 'moon',
  weekend: 'kite', 'coat-pockets': 'mittens', 'photo-album': 'camera',
  'frog-question': 'chat', 'invisible-tea': 'berry', 'object-friend': 'sparkles',
  stone: 'cloud', frog: 'snail', 'alarm-clock': 'sun', seashell: 'boat',
  matchbox: 'sparkles', 'pocket-cloud': 'umbrella', sock: 'bow', oxalis: 'butterfly',
};

// Use the same silhouette as the hover marker, including its clearance.
// Coordinates are percentages of the artwork, so no client-side pixel reads.
export function coverSpots({ cover: [file, width, height], kind }, banner = false) {
  const edges = profiles[file];
  const artHeight = 100 * height / width;
  const frameHeight = banner ? 100 : artHeight;
  const inset = (frameHeight - artHeight) / 2;
  const spots = [];
  for (let size = 28; size >= 13; size--) {
    for (const [left, top] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [.5, 1], [0, .5], [1, .5]]) {
      // The sticky title on the facing page can cover the upper right corner.
      if (!banner && kind !== 'article' && left === 1 && top === 0) continue;
      const x = (100 - size) * left;
      const y = (frameHeight - size) * top;
      const clear = outlineDirections.some((axis, i) => {
        const center = (x + size / 2) * axis.x + (y + size / 2 - inset) * axis.y;
        const clearance = banner && (top === .5 || left === .5) ? 5 : 2;
        return center - size * .57 > edges[i] * 100 + clearance;
      });
      if (clear && !spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 24)) spots.push([x, y, size]);
    }
  }
  return spots.map(([x, y, size]) => [x, Math.floor(100 * y / frameHeight), size]);
}

const bySlug = new Map(materials.map((item) => [item.slug, item]));

function drawing(name, placement = '') {
  if (!Object.hasOwn(drawings, name)) throw new Error(`Unknown drawing: ${name}`);
  return `<img class="A_Doodle"${placement} src="/images/markers/doodle-${name}.svg" width="100" height="100" alt="" loading="lazy" decoding="async">`;
}

function coverDrawing(slug, banner) {
  if (!motifs[slug]) return '';
  const spots = coverSpots(bySlug.get(slug), banner);
  if (!spots.length) return '';
  const [x, y, size] = spots[0];
  return drawing(motifs[slug], ` data-doodle-spots="${spots.join(' ')}" style="left: ${x}%; top: ${y}%; width: ${size}%"`);
}

export function renderDoodles(html) {
  return html
    .replace(/<!-- (cover|banner)-doodle:([\w-]+) -->/g, (_, role, slug) => coverDrawing(slug, role === 'banner'))
    .replace(/<!-- doodle:([\w-]+) -->/g, (_, name) => drawing(name, ' data-doodle-loose'))
    .replace('<!-- ui-doodles -->', () => Object.entries(drawings)
      .map(([name, label]) => `<li>${drawing(name)}${label}</li>`).join('\n            '));
}
