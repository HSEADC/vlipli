export const passerCards = '.W_PaperSurface, .friends-strip > li';

const routeBlockers = [
  '.O_PickerEntry', '.review-marker', '.stage',
  'img:not(.A_Doodle)', 'svg:not(.card-marker)', 'video', 'canvas', 'iframe',
  'a', 'button', 'summary', 'input', 'select', 'textarea', 'label',
].join(', ');

export function paperRouteBlockers(surface) {
  // Cards and their controls are measured separately. Ink never blocks a crossing.
  return [...surface.querySelectorAll(routeBlockers)].filter((element) =>
    !element.closest(`.paper-clay, .passer-layer, .S_Featured, ${passerCards}`));
}

export function paperRect(rect, { left, top }, inline = 0, block = inline) {
  return {
    x1: rect.left - left - inline, x2: rect.right - left + inline,
    y1: rect.top - top - block, y2: rect.bottom - top + block,
  };
}

export function measureRouteBlockers(elements, origin, block = 18) {
  // Keep the whole illustration, including its white margins, clear of the sprite.
  return [...elements].flatMap((element) => [...element.getClientRects()])
    .filter((rect) => rect.width && rect.height)
    .map((rect) => paperRect(rect, origin, 8, block));
}

export function overlaps(a, b) {
  return a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
}

export function nearestFreeTop(box, obstacles, from, to) {
  const height = box.y2 - box.y1;
  const across = obstacles.filter(({ x1, x2 }) => box.x1 < x2 && x1 < box.x2)
    .sort((a, b) => a.y1 - b.y1);
  let start = from;
  let nearest;

  function consider(end) {
    if (end - start < height) return;
    const top = Math.max(start, Math.min(end - height, box.y1));
    if (nearest === undefined || Math.abs(top - box.y1) < Math.abs(nearest - box.y1)) nearest = top;
  }

  for (const { y1, y2 } of across) {
    consider(Math.min(y1, to));
    start = Math.max(start, y2);
    if (start >= to) return nearest;
  }
  consider(to);
  return nearest;
}

export function paperTextLines(surface, origin) {
  const range = document.createRange();
  return [...surface.querySelectorAll('h1, h2, h3, h4, p, blockquote, figcaption')].flatMap((element) => {
    if (element.getBoundingClientRect().height <= 1) return [];
    range.selectNodeContents(element);
    return [...range.getClientRects()].filter((rect) => rect.width && rect.height)
      .map((rect) => paperRect(rect, origin));
  });
}

export function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

export function shuffle(items, random) {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

export function choosePosition(open, { from, to, size: originalSize, minSize, ratio, angle, clearance, spacing }, placed, random) {
  const radians = Math.abs(angle) * Math.PI / 180;
  const sine = Math.sin(radians);
  const cosine = Math.cos(radians);
  const sizes = new Set([originalSize, originalSize * .74, originalSize * .55, minSize].map((size) => Math.max(size, minSize)));
  for (const size of sizes) {
    // Fit the rotated silhouette and its clearance inside the open field.
    const horizontal = size * (cosine + ratio * sine) / 2 + clearance;
    const vertical = size * (sine + ratio * cosine) / 2 + clearance;
    const pockets = open.map((area) => ({
      area,
      left: area.x1 + horizontal,
      right: area.x2 - horizontal,
      top: Math.max(from, area.y1 + vertical),
      bottom: Math.min(to, area.y2 - vertical),
    })).filter(({ left, right, top, bottom }) => left < right && top < bottom);
    if (!pockets.length) continue;

    for (let attempt = 0; attempt < 6; attempt++) {
      const { area, left, right, top, bottom } = pockets[Math.floor(random() * pockets.length)];
      const x = left + random() * (right - left);
      const y = top + random() * (bottom - top);
      const tooClose = placed.some((mark) => {
        const dx = Math.abs(x - mark.x);
        const dy = Math.abs(y - mark.y);
        return Math.hypot(dx, dy) < spacing || (dx < horizontal + mark.horizontal && dy < vertical + mark.vertical);
      });
      if (!tooClose) return { area, x, y, size, horizontal, vertical };
    }
  }

  return null;
}

export function findOpenPaper(width, height, obstacles) {
  const edges = new Set([0, height]);
  for (const { y1, y2 } of obstacles) {
    if (y1 > 0 && y1 < height) edges.add(y1);
    if (y2 > 0 && y2 < height) edges.add(y2);
  }
  const rows = [...edges].sort((a, b) => a - b);
  const sortedObstacles = [...obstacles].sort((a, b) => a.x1 - b.x1);
  const open = [];

  for (let row = 1; row < rows.length; row++) {
    const y1 = rows[row - 1];
    const y2 = rows[row];
    let left = 0;
    for (const rect of sortedObstacles) {
      if (rect.y1 >= y2 || rect.y2 <= y1) continue;
      const right = Math.min(width, rect.x1);
      if (left < right) open.push({ x1: left, x2: right, y1, y2 });
      left = Math.max(left, rect.x2);
    }
    if (left < width) open.push({ x1: left, x2: width, y1, y2 });
  }

  return open;
}

function openRows(width, obstacles, clearFrom, end) {
  const rows = obstacles.filter(({ x1, x2 }) => x1 < width && x2 > 0).map(({ y1, y2 }) => [y1, y2]);
  return openIntervals(rows, clearFrom, end);
}

function openIntervals(intervals, clearFrom, end) {
  if (clearFrom >= end) return [];
  const gaps = [];
  for (const [first, last] of intervals.sort((a, b) => a[0] - b[0])) {
    if (first > clearFrom) gaps.push([clearFrom, Math.min(first, end)]);
    clearFrom = Math.max(clearFrom, last);
    if (clearFrom >= end) break;
  }
  if (clearFrom < end) gaps.push([clearFrom, end]);
  return gaps;
}

export function paperCrossings({ width, height }, obstacles, text, { wanted, minimum, random, cards = [], from = 0, to = height }) {
  const gaps = openRows(width, obstacles, Math.max(0, from), Math.min(height, to));

  const crossings = new Map();
  for (const [first, last] of gaps) {
    const start = Math.ceil(first);
    const space = Math.floor(last) - start;
    const bands = Math.max(1, Math.floor(space / 260));
    for (let band = 0; band < bands; band++) {
      const top = start + Math.round(band * space / bands);
      const gap = start + Math.round((band + 1) * space / bands) - top;
      const size = Math.min(wanted, gap - 4);
      if (size < minimum) continue;
      const swayRoom = Math.min(17, (gap - size) / 4);
      const rise = Math.min(76, gap - size - 2 * swayRoom);
      const laneHeight = Math.ceil(size + rise + 2 * swayRoom);
      const lines = text.filter((line) => overlaps(line, { x1: 0, x2: width, y1: top, y2: top + gap }));
      const line = lines[Math.floor(lines.length * random())];
      const y = line
        ? Math.round(Math.max(top, Math.min(top + gap - laneHeight, (line.y1 + line.y2 - laneHeight) / 2)))
        : top + Math.floor((gap - laneHeight) * random());
      // The stone can travel behind a card but must stop completely in the open.
      const covered = cards.filter((r) => r.y1 < y + laneHeight && r.y2 > y).map((r) => [r.x1, r.x2]);
      const stops = openIntervals(covered, 0, width).filter(([left, right]) => right - left >= size);
      if (!stops.length) continue;
      const [left, right] = stops[Math.floor(random() * stops.length)];
      const stop = left + (right - left - size) * (.36 + random() * .28);
      const slot = Math.floor((y + laneHeight / 2) / 240);
      const score = size * (.75 + random() / 2) + (line ? wanted : 0);
      if ((crossings.get(slot)?.score ?? 0) >= score) continue;
      crossings.set(slot, { score, lane: {
        x1: 0, x2: width, y1: y, y2: y + laneHeight, size, stop, rise, swayRoom, crossesText: Boolean(line),
      } });
    }
  }
  return [...crossings.values()].map(({ lane }) => lane);
}

// Project a rectangle back to the top edge along the slope of the route.
function projection(rect, top, bottom, slope, margin) {
  const first = slope * (Math.max(top, rect.y1) - top);
  const last = slope * (Math.min(bottom, rect.y2) - top);
  return [rect.x1 - Math.max(first, last) - margin, rect.x2 - Math.min(first, last) + margin];
}

export function blocksLane(lane, rect) {
  if (!overlaps(lane, rect)) return false;
  if (!lane.slant) return true;
  const { x, slope, margin } = lane.slant;
  const [left, right] = projection(rect, lane.y1, lane.y2, slope, margin);
  return left < x && x < right;
}

function diagonal(width, top, bottom, size, body, obstacles, cards, random) {
  const height = bottom - top;
  if (height < size * .85) return;
  const visible = obstacles.filter((rect) => rect.y1 < bottom && rect.y2 > top && rect.x1 < width && rect.x2 > 0);
  for (let attempt = 0; attempt < 17; attempt++) {
    // On a crowded sheet reduce the bend, never the character.
    const room = attempt < 8 ? Math.min(110, width * .15) : 12;
    const swayRoom = Math.min(17, room / 4);
    const range = Math.min(height * 1.15, width - body - room);
    if (range <= 0) continue;
    const run = attempt < 8 ? (random() * 2 - 1) * range : (attempt - 12) * range / 4;
    const slope = run / height;
    const margin = (body + room) / 2 * Math.hypot(1, slope);
    const edge = margin - body * .1;
    const gaps = openIntervals(visible.map((rect) => projection(rect, top, bottom, slope, margin)),
      edge + Math.max(0, -run), width - edge - Math.max(0, run));
    if (!gaps.length) continue;
    const [left, right] = gaps[Math.floor(random() * gaps.length)];
    const x = left + random() * (right - left);
    const lane = {
      x1: 0, x2: width, y1: top, y2: bottom, size, swayRoom, rise: room - 2 * swayRoom,
      slant: { x, slope, margin },
    };
    // Let a small visitor duck under a card only if it can reappear along the way.
    if (cards.length) {
      let exposed = 0;
      for (let step = 1; step <= 9; step++) {
        const px = x + run * step / 10;
        const py = top + height * step / 10;
        if (!cards.some((r) => r.x1 < px && px < r.x2 && r.y1 < py && py < r.y2)) exposed++;
      }
      if (exposed < 3) continue;
    }
    return lane;
  }
}

// Plan in the visible part of the sheet. The sprite has a transparent border:
// about four fifths of the frame is clay in a typical caterpillar pose.
export function passerLanes({ width, height }, obstacles, {
  cards = [], controls = [], from = 0, to = height, angled = false, random = Math.random,
} = {}) {
  const lanes = { caterpillar: [], moth: [], ground: [] };
  const giant = Math.round(1.1 * Math.min(width * .82, Math.max(400, Math.min(640, width * .38))));
  const regular = Math.round(Math.min(170, Math.max(108, width * .13)));
  const minimum = width < 600 ? 32 : 44;
  const topEdge = Math.max(0, from);
  const bottomEdge = Math.min(height, to);
  const rows = openRows(width, obstacles, topEdge, bottomEdge);
  // A wide patch beside a card (e.g. the catalog introduction) is also a way through.
  const besideCards = findOpenPaper(width, height, cards).filter(({ x1, x2 }) =>
    x2 - x1 >= width * .3 && x2 - x1 < width);

  function add(kind, top, bottom, size, travel, center) {
    const body = kind === 'caterpillar' ? size / 2 : size;
    const space = bottom - top;
    if (space < body + 4) return;
    const room = Math.min(space - body, travel);
    const swayRoom = Math.min(17, room / 4);
    const span = body + room;
    const y1 = center === undefined
      ? top + random() * (space - span)
      : Math.max(top, Math.min(bottom - span, center - span / 2));
    lanes[kind].push({ x1: 0, x2: width, y1, y2: y1 + span, size, swayRoom, rise: room - 2 * swayRoom });
  }

  for (const [top, bottom] of rows) {
    for (const [first, last] of openRows(width, controls, top, bottom)) {
      add('caterpillar', first, last, giant, Math.min(width * .16, 170));
      const size = Math.min(regular, last - first - 4);
      if (size >= 84) add('moth', first, last, size, Math.min(width * .42, 320));
    }

    for (const { y1, y2 } of besideCards) {
      const first = Math.max(y1, top);
      const last = Math.min(y2, bottom);
      const size = Math.floor(Math.min(regular, last - first - 4));
      if (size >= minimum) add('ground', first, last, size, 110);
    }

    for (const [first, last] of openRows(width, cards, top, bottom)) {
      const gap = last - first;
      const size = Math.floor(Math.min(regular, bottom - top - 4, Math.max(minimum, gap * 1.15)));
      if (size < minimum || gap < size / 3) continue;
      if ((first === top || last === bottom) && gap < size) continue;
      // At the viewport edge, leave the center in the open even if the body is partly hidden.
      const travel = Math.min(110, gap * .85, 2 * Math.min(last - top, bottom - first) - size);
      if (travel < 4) continue;
      const center = (first + last) / 2 + (random() - .5) * Math.max(0, gap - size);
      add('ground', top, bottom, size, travel, center);
    }
  }
  if (angled) {
    for (const kind of Object.keys(lanes)) {
      const size = kind === 'caterpillar' ? giant : regular;
      const body = kind === 'caterpillar' ? size / 2 : size;
      const ground = kind === 'ground';
      const lane = diagonal(width, topEdge, bottomEdge, size, body,
        ground ? obstacles : [...obstacles, ...controls], ground ? cards : [], random);
      if (lane) lanes[kind] = [lane];
    }
  }
  return lanes;
}
