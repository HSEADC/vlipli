import { choosePosition, findOpenPaper, paperRect, paperTextLines, randomFor, shuffle } from '../animation/paper-space.js';

function placeCover(drawing) {
  const spots = drawing.dataset.doodleSpots.split(' ');
  const [x, y, width] = spots[Math.floor(Math.random() * spots.length)].split(',').map(Number);
  const angle = Math.random() * 38 - 19;
  // Rotate around the centre of the chosen patch. Leave room at the outer edge.
  const radians = Math.abs(angle) * Math.PI / 180;
  const scale = (.92 + Math.random() * .08) / (Math.cos(radians) + Math.sin(radians));
  drawing.style.cssText = `left:${x}%;top:${y}%;width:${width}%;rotate:${angle}deg;scale:${scale}`;
}

function imageBox(image, origin) {
  const box = paperRect(image.getBoundingClientRect(), origin);
  // A square cover inside a landscape card leaves two usable strips of paper.
  if (image.classList.contains('O_MaterialCard__home-cover')) {
    const ratio = image.getAttribute('width') / image.getAttribute('height');
    const inset = Math.max(0, box.x2 - box.x1 - (box.y2 - box.y1) * ratio) / 2;
    box.x1 += inset;
    box.x2 -= inset;
  }
  return box;
}

const transpose = ({ x1, y1, x2, y2 }) => ({ x1: y1, y1: x1, x2: y2, y2: x2 });

function openFields(area, origin) {
  const bounds = area.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return [];
  const obstacles = paperTextLines(area, bounds);
  for (const element of area.querySelectorAll('img:not(.A_Doodle), .text-button, .C_SignupForm, .C_PickerModes, .O_MaterialCard__tags, .M_MaterialMeta')) {
    obstacles.push(imageBox(element, bounds));
  }
  const { x1: x, y1: y } = paperRect(bounds, origin);
  // Scan along both axes. Space beside a paragraph can span several lines.
  const open = findOpenPaper(bounds.width, bounds.height, obstacles);
  open.push(...findOpenPaper(bounds.height, bounds.width, obstacles.map(transpose)).map(transpose));
  return open.map(({ x1, y1, x2, y2 }) => ({
    owner: area,
    x1: x1 + x, y1: y1 + y, x2: x2 + x, y2: y2 + y,
  }));
}

function fieldsOnSheet(sheet, origin) {
  const cards = sheet.querySelectorAll('.O_MaterialCard > .O_MaterialCard__link');
  const fields = cards.length ? [...cards].flatMap((card) => openFields(card, origin)) : openFields(sheet, origin);
  const margins = [];
  if (sheet.matches('.S_HomeQuick, .S_HomeAbout, .S_HomeEvening, .S_HomeMore, .S_HomeSignup, .editorial-story__body')) {
    // The full-width rail, carousel and picker own their entire rows.
    const main = sheet.closest('main');
    const page = main.getBoundingClientRect();
    const owner = sheet.matches('.W_PaperSurface') ? main : sheet;
    margins.push(
      { owner, x1: page.left - origin.left, x2: 0, y1: 0, y2: origin.height },
      { owner, x1: origin.width, x2: page.right - origin.left, y1: 0, y2: origin.height },
    );
  }
  return { fields, margins };
}

function scatter(sheet, drawings, seed) {
  const origin = sheet.getBoundingClientRect();
  const random = randomFor(seed);
  const { fields, margins } = fieldsOnSheet(sheet, origin);
  const placed = [];
  for (const drawing of drawings) {
    const angle = random() * 54 - 27;
    const size = Math.min(140, window.innerWidth * .08 + 34) * (.7 + random() * .3);
    const fit = (areas) => choosePosition(areas, {
      from: 0, to: origin.height, minSize: 30, size, ratio: 1, angle, clearance: 8, spacing: 240,
    }, placed, random);
    const position = random() < .5 ? fit(fields) ?? fit(margins) : fit(margins) ?? fit(fields);
    if (!position) {
      drawing.removeAttribute('style');
      continue;
    }
    // Ink travels with the surface it was drawn on, including after a filter or resize.
    const { area: { owner }, size: width } = position;
    const bounds = owner === sheet ? origin : owner.getBoundingClientRect();
    const x = position.x + origin.left - bounds.left;
    const y = position.y + origin.top - bounds.top;
    if (drawing.parentElement !== owner) owner.append(drawing);
    // Keep the rotation inside the resting transform so page travel stays horizontal.
    drawing.style.cssText = `left:${x}px;top:${y}px;width:${width}px;transform:rotate(${angle}deg)`;
    placed.push(position);
  }
}

export function mountDoodles() {
  const main = document.querySelector('main:not(.styleguide-layout)');
  if (!main) return;
  for (const drawing of main.querySelectorAll('[data-doodle-spots]')) placeCover(drawing);

  const loose = [...main.querySelectorAll('[data-doodle-loose]')];
  const sheets = new Set(loose.map((drawing) => drawing.parentElement));
  if (main.matches('.W_HomeLayout')) {
    const stack = shuffle(loose, Math.random);
    for (const sheet of sheets) sheet.append(stack.pop());
  }
  // Draw only once per visit. Reuse the same random choices after a resize
  // or a catalog filter, without recalculating anything during a scroll.
  for (const sheet of sheets) {
    const drawings = shuffle(loose.filter((image) => image.parentElement === sheet), Math.random);
    const seed = Math.floor(Math.random() * 0x100000000);
    const layout = () => {
      // ResizeObserver can report cards while they are still sliding into the sheet.
      if (sheet.matches('[data-page-piece]') || sheet.querySelector('[data-page-piece]')) {
        document.addEventListener('page-transition-end', layout, { once: true });
        return;
      }
      scatter(sheet, drawings, seed);
    };
    layout();
    if ('ResizeObserver' in window) {
      const resize = new ResizeObserver(layout);
      resize.observe(sheet);
      resize.observe(main);
      for (const card of sheet.querySelectorAll('.O_MaterialCard')) resize.observe(card);
    } else {
      window.addEventListener('resize', layout, { passive: true });
    }
    document.fonts.ready.then(layout);
  }
}
