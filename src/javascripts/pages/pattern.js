// Layout from the Vlipli «Рисунки на полях» pattern kit.
const SIZE = 1600,
  START = 71102;

function dice(n) {
  return function () {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shift(x) {
  return x - Math.round(x);
}

function wrap(x) {
  return x - Math.floor(x);
}

// All distances are periodic. A drawing near the top is a neighbour of
// the drawings at the bottom, including while measuring local ink coverage.

function measure(items) {
  const n = items.length,
    k = Math.ceil(Math.sqrt(n) * 3),
    q = n / (2 * 0.68 ** 2);
  let min = Infinity,
    max = 0,
    sum = 0,
    squares = 0,
    hole = 0;
  for (let u = 0; u < k; u++)
    for (let v = 0; v < k; v++) {
      let ink = 0,
        nearest = 10;
      for (const a of items) {
        const dx = shift(u / k - a.x),
          dy = shift(v / k - a.y),
          s = dx * dx + dy * dy;
        nearest = Math.min(nearest, s);
        if (q * s < 8.5) ink += a.mass * Math.exp(-q * s);
      }
      hole = Math.max(hole, nearest);
      sum += ink;
      squares += ink * ink;
      min = Math.min(min, ink);
      max = Math.max(max, ink);
    }
  const avg = sum / (k * k),
    cv = Math.sqrt(Math.max(0, squares / (k * k) - avg * avg)) / avg;
  return { cv, low: min / avg, high: max / avg, hole: Math.sqrt(hole * n) };
}

function distribute(icons, r, count, tilt) {
  const pitch = 1 / Math.sqrt(count),
    items = [],
    used = icons.map(() => 0);
  const limit = Math.ceil((count * 2) / icons.length);
  const likeGap = Math.min(1.87, 0.77 * Math.sqrt(icons.length)) * pitch;
  const hueGap = Math.min(0.11, Math.max(0, new Set(icons.map((d) => d.family)).size - 1) * 0.025);
  for (let i = 0; i < count; ++i) {
    let id = i;
    if (i >= icons.length) {
      do {
        id = Math.floor(r() * icons.length);
      } while (used[id] >= limit);
    }
    used[id]++;
    const ink = icons[id].ink;
    // A dense envelope and a light paper plane should carry similar visual weight.
    const radius = pitch * Math.min(0.496, Math.max(0.35, (0.389 + 0.073 * r()) * (0.156 / ink) ** 0.36));
    const a = { id, radius, angle: Math.round((2 * r() - 1) * tilt), mass: ink * radius * radius * count };
    let best = -1;
    for (let trial = 0; trial < 20; trial++) {
      const x = r(),
        y = r();
      let dist = 2;
      for (const b of items) {
        const d = shift(x - b.x) ** 2 + shift(y - b.y) ** 2;
        dist = Math.min(dist, d / (id === b.id ? 5 : 1));
      }
      if (dist > best) {
        best = dist;
        a.x = x;
        a.y = y;
      }
    }
    items.push(a);
  }
  // Soften the density field beyond direct neighbours before resolving hard
  // gaps. No rows, lattice or per-cell snapping at any stage.
  for (let pass = 0; pass < 110; pass++) {
    let maxPush = 0;
    const relax = pass < 30 ? 0.12 * (1 - pass / 34) : 0;
    for (let i = 0; i < count; ++i)
      for (let j = i + 1; j < count; j++) {
        const a = items[i],
          b = items[j],
          dx = shift(a.x - b.x),
          dy = shift(a.y - b.y);
        const d2 = dx * dx + dy * dy;
        if (d2 > 4 * pitch * pitch) continue;
        const d = Math.sqrt(d2) || 1e-8,
          like = a.id === b.id;
        const gap = a.radius + b.radius + 0.057 * pitch;
        const hue = icons[a.id].family === icons[b.id].family;
        const target = like ? Math.max(gap, likeGap) : gap + (hue ? hueGap * pitch : 0);
        // Few different motifs can make the preferred colour spacing impossible.
        // Keep ink separation as the higher priority in the last passes.
        const min = gap + (target - gap) * Math.min(1, Math.max(0, (86 - pass) / 18));
        const delta = Math.max(0, min - d);
        const pressure = (relax * Math.max(0, 1.42 * pitch - d) * Math.sqrt(a.mass * b.mass)) / 0.028;
        const f = (delta * 0.48 + pressure) / d;
        a.x = wrap(a.x + dx * f);
        a.y = wrap(a.y + dy * f);
        b.x = wrap(b.x - dx * f);
        b.y = wrap(b.y - dy * f);
        maxPush = Math.max(maxPush, delta);
      }
    if (!relax && maxPush < 1e-6) break;
  }
  // Even a pattern made entirely of one long, sparse icon must stay printable.
  let scale = 1;
  for (let i = 0; i < count; i++)
    for (let j = 0; j < i; j++) {
      const a = items[i],
        b = items[j];
      const d = Math.hypot(shift(a.x - b.x), shift(a.y - b.y));
      scale = Math.min(scale, (d - 0.045 * pitch) / (a.radius + b.radius));
    }
  if (scale < 1)
    for (const item of items) {
      item.radius *= scale;
      item.mass *= scale * scale;
    }
  return items;
}

function arrange(icons, seed, count, tilt) {
  if (!icons.length) throw Error('Выбери хотя бы один рисунок.');
  const r = dice(seed);
  let result,
    best = Infinity;
  for (let attempt = 0; attempt < 5; attempt++) {
    const items = distribute(icons, r, count, tilt),
      m = measure(items);
    const cost = m.cv + 0.55 * Math.max(1 - m.low, m.high - 1) + 0.14 * m.hole;
    if (cost < best) {
      best = cost;
      result = items;
    }
    if (m.low > 0.87 && m.high < 1.13 && m.hole < 0.75) break;
  }
  return result;
}

function iconGroup(icon, x, y, scale, angle, id, center = false) {
  const offset = center ? `-${icon.cx} -${icon.cy}` : '-50 -50';
  const transform = `translate(${x} ${y}) rotate(${angle}) scale(${scale}) translate(${offset})`;
  return `<g id="${id}" transform="${transform}" fill="none" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">${icon.body}</g>`;
}

function tile(icons, items, repeats = 1) {
  const size = SIZE * repeats;
  const groups = [];
  for (const [index, item] of items.entries()) {
    const icon = icons[item.id];
    const scale = +((item.radius * SIZE) / icon.r).toFixed(5);
    // Include neighbouring copies whose edges cross the tile boundary.
    for (let rx = -1; rx <= repeats; rx++) {
      for (let ry = -1; ry <= repeats; ry++) {
        const x = +(item.x * SIZE).toFixed(3) + rx * SIZE;
        const y = +(item.y * SIZE).toFixed(3) + ry * SIZE;
        const radius = icon.r * scale;
        if (x + radius <= 0 || y + radius <= 0 || x - radius >= size || y - radius >= size) continue;
        const id = `${icon.name}-${index + 1}-${rx + 1}-${ry + 1}`;
        groups.push(iconGroup(icon, x, y, scale, item.angle, id, true));
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><clipPath id="tile"><rect width="${size}" height="${size}"/></clipPath></defs><g clip-path="url(#tile)">\n${groups.join('\n')}\n</g></svg>`;
}

export { START, arrange, tile, iconGroup, shift };
