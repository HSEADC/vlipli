import { firstPressPose, pressDurations } from './clay-press.js';
import { blocksLane, measureRouteBlockers, nearestFreeTop, overlaps, paperRect, passerCards, passerLanes } from './paper-space.js';

export const characters = {
  beetle: { label: 'жука-пуговицу', cycle: 320, speed: 210, sway: 3, rhythm: [.09, .43, .52, .87] },
  moth: { label: 'мотылька', path: 'moth', cycle: 270, speed: 175, sway: 14, fixedLight: true },
  dumpling: { label: 'пельмешек', cycle: 680, speed: 125, sway: 2, rhythm: [0, .28, .36, .81] },
  cork: { label: 'пробку-бочонок', cycle: 420, speed: 190, sway: 4, rhythm: [0, .2, .47, .77], fixedLight: true },
  boat: { label: 'кораблик', cycle: 950, speed: 135, sway: 8 },
  // Match the head during the tuck and the tail during the reach.
  caterpillar: { path: 'caterpillar', cycle: 510, stride: 38 / 160, poseOffsets: [0, .04375, .08125, .13125, .2, .24375], sway: 3, fixedLight: true },
};
const previews = {
  'boat-group': { ...characters.boat, label: 'группу корабликов', fixedLight: true, count: 3 },
};
const previewAliases = new Map([['moth-v2', 'moth'], ['cork-v2', 'cork']]);

export function drawPasserPose(sprite, pose, columns = 4) {
  if (sprite.dataset.pose === String(pose)) return;
  sprite.dataset.pose = pose;
  sprite.style.transform = `translate(${-(pose % columns) * 100 / columns}%, ${-Math.floor(pose / columns) * 50}%)`;
}

export function pressPose(elapsed) {
  for (const [index, duration] of pressDurations.entries()) {
    if (elapsed < duration) return firstPressPose + index;
    elapsed -= duration;
  }
  return null;
}

function play(actor, sprites, character, lane, direction, { inView, onFinish, canStep }) {
  let elapsed = 0;
  let pressed = null;
  let hovered = false;
  let lastTime;
  let frame;
  const rise = lane.rise * (.55 + .45 * Math.random()) * (Math.random() < .5 ? -1 : 1);
  const bend = .35 + Math.random() * .5;
  const turns = character.path === 'moth' ? 2 + Math.random() * 2 : 1 + Math.random();
  const phase = Math.random() * Math.PI * 2;
  const { cycle, speed, sway, rhythm, fixedLight, poseOffsets, stride, label } = character;
  const poses = poseOffsets?.length ?? 4;
  const { size, slant, swayRoom } = lane;
  const height = lane.y2 - lane.y1;
  const length = slant ? height * Math.hypot(1, slant.slope) : lane.x2;
  const sin = slant ? height / length : 0;
  const cos = slant ? sin * slant.slope : 1;
  const mirror = cos < 0 ? -1 : 1;
  const angle = Math.atan2(sin * mirror, Math.abs(cos)) * 180 / Math.PI;
  const extra = slant ? Math.abs(slant.slope) * slant.margin + 4 : 4;
  const wobble = Math.min(sway, swayRoom * .75);
  const cadence = size * .82;
  const formation = (sprites.length - 1) * cadence;
  const actorWidth = size + formation;
  const start = direction === 1 ? -actorWidth - extra : length + extra;
  const trip = length + actorWidth + 2 * extra;
  actor.style.inlineSize = `${actorWidth}px`;

  function draw(pose, synchronized = false) {
    for (const [index, sprite] of sprites.entries()) {
      const current = synchronized ? pose : (pose + index) % poses;
      drawPasserPose(sprite, current, poses);
    }
  }

  function poseAt(time) {
    const steps = time / cycle;
    const pose = Math.floor(steps % 1 * poses);
    const distance = rhythm ? (Math.floor(steps) + rhythm[pose]) * cycle : time;
    const travel = poseOffsets ? size * (Math.floor(steps) * stride + poseOffsets[pose]) : distance * speed / 1000;
    const position = start + travel * direction;
    const wave = time / (cycle * 2) * Math.PI;
    const progress = Math.min(1, travel / trip);
    // Both components stay within half the available rise, even on a tight route.
    const arc = Math.sin(phase + progress * Math.PI * turns) / 2;
    const drift = ((progress - .5) * (1 - bend) + arc * bend) * rise + Math.sin(wave) * wobble;
    const tilt = fixedLight ? 0 : Math.sin(wave - .7) * wobble / 4;
    return { position, drift, tilt, pose, travel };
  }

  let current = poseAt(elapsed);
  function tick(now) {
    const dt = document.hidden || !inView.size || document.documentElement.dataset.pageTransition
      ? 0 : Math.max(0, Math.min(42, now - (lastTime ?? now)));
    lastTime = now;
    if (dt && pressed === null && !hovered && !actor.matches(':focus-visible')) {
      const next = poseAt(elapsed + dt);
      if (!canStep || canStep(current, next, actorWidth)) {
        elapsed += dt;
        current = next;
      }
    }

    const { position, drift, tilt, pose, travel } = current;
    // Scrolling can bring the original exit point back on screen.
    if (travel >= trip && !inView.has(actor)) {
      onFinish();
      return;
    }

    const along = position + actorWidth / 2;
    const x = (slant?.x ?? 0) + along * cos - drift * sin;
    const y = (slant ? 0 : height / 2) + along * sin + drift * cos;
    actor.style.transform = `translate(${x - actorWidth / 2}px, ${y - height / 2}px) rotate(${angle + tilt}deg) scaleX(${direction * mirror})`;
    if (label) {
      const onRoute = position >= 0 && position + actorWidth <= length;
      // Only the planned route has been checked for controls.
      if (slant) actor.style.pointerEvents = onRoute ? '' : 'none';
      // Cards can slide, scroll or be filtered after the route was planned.
      // Only offer keyboard focus where a click would reach the actor.
      let tabIndex = -1;
      if (onRoute) {
        const box = actor.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        if (actor.contains(hit)) tabIndex = 0;
      }
      if (actor.tabIndex !== tabIndex) actor.tabIndex = tabIndex;
    }

    if (pressed === null) {
      draw(hovered ? firstPressPose : pose, hovered);
    } else {
      const still = pressPose(pressed);
      if (still !== null) {
        draw(still, true);
        pressed += dt;
      } else {
        delete actor.dataset.pressed;
        pressed = null;
        draw(pose);
      }
    }
    frame = requestAnimationFrame(tick);
  }

  if (label) {
    actor.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && pressed === null) hovered = true;
    });
    actor.addEventListener('pointerleave', () => { hovered = false; });
    actor.addEventListener('click', () => {
      if (pressed !== null) return;
      hovered = false;
      pressed = 0;
      actor.dataset.pressed = '';
    });
  }
  tick(performance.now());
  return () => cancelAnimationFrame(frame);
}

export function makePaperPassers(layer, motion) {
  const params = new URLSearchParams(location.search);
  const passer = params.get('passer');
  const requested = previewAliases.get(passer) ?? passer;
  const preview = Object.hasOwn(characters, requested) || Object.hasOwn(previews, requested);
  const previewSide = params.get('side');
  const art = document.querySelector('#paper-passer-art');
  if (!art || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview) || (!preview && navigator.connection?.saveData)) return null;

  const paper = layer.parentElement;
  const review = paper.dataset.paperClay === 'review';
  const masthead = document.querySelector('.S_SiteHeader');
  const frog = preview && location.hash === '#frog-quote' && paper.querySelector('#frog-quote');
  const sprites = new Map([...art.content.querySelectorAll('img')].map((image) => [image.dataset.passer, image]));
  const foreground = document.createElement('div');
  foreground.className = 'paper-clay paper-clay--foreground';
  paper.append(foreground);

  let anchor;
  let blockers = [];
  let remaining = [];
  let last;
  let live;
  let loading = false;
  let timer;
  let nextAt = 0;
  let done = false;

  function canStart() {
    return !document.hidden && !motion.matches && !document.documentElement.dataset.pageTransition
      && !paper.querySelector('.passer-layer');
  }

  function finish() {
    if (!live) return;
    live.stop();
    observer.disconnect();
    live.route.remove();
    live = undefined;
    done = preview;
    nextAt = performance.now() + 8000 + Math.random() * 7000;
  }

  function canStep(current, next, width) {
    const { lane } = live;
    const center = live.top + (lane.y2 - lane.y1) / 2;
    const halfHeight = live.halfHeight;
    // Test the swept area so a stop-motion step cannot jump across a narrow obstacle.
    const step = {
      x1: Math.min(current.position, next.position),
      x2: Math.max(current.position, next.position) + width,
      y1: center + Math.min(current.drift, next.drift) - halfHeight,
      y2: center + Math.max(current.drift, next.drift) + halfHeight,
    };
    return !blockers.some((obstacle) => overlaps(step, obstacle));
  }

  function updateReviewRoute(dimensions, lane, window) {
    lane.x2 = dimensions.width;
    const pinned = window?.anchor;
    // Keep the lane in the left sheet's coordinates for as long as that sheet is sticky.
    if (pinned !== undefined && live.pinnedTop === undefined) live.pinnedTop = live.top - pinned;
    let top = pinned === undefined ? live.top : pinned + live.pinnedTop;
    const actor = paperRect(live.actor.getBoundingClientRect(), dimensions);
    const offset = top - live.top;
    actor.y1 += offset;
    actor.y2 += offset;

    if (blockers.some((obstacle) => overlaps(actor, obstacle))) {
      const freeTop = nearestFreeTop(actor, blockers,
        Math.max(0, window?.from ?? -dimensions.top),
        Math.min(dimensions.height, window?.to ?? innerHeight - dimensions.top));
      if (freeTop !== undefined) top += freeTop - actor.y1;
    }

    live.top = top;
    live.pinnedTop = pinned === undefined ? undefined : top - pinned;
    live.route.style.top = `${top}px`;
  }

  function choosePasser() {
    const bounds = layer.getBoundingClientRect();
    // The home edition replaces its cards after site-motion has mounted.
    // Measure the actual cards and carousel positions just before each crossing.
    const cards = [...paper.querySelectorAll(passerCards)].map((card) => card.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height).map((rect) => paperRect(rect, bounds));
    const controls = measureRouteBlockers(paper.querySelectorAll(
      '.O_FeatureBanner__label, .C_FeatureControls button, .O_ProjectBanner .text-button, .catalog-form, .S_HomeSignup'
    ), bounds, 3);
    const angled = !review && (preview ? ['top', 'bottom'].includes(previewSide) : Math.random() < .45);
    const lanes = passerLanes(bounds, blockers, {
      cards, controls, angled,
      from: Math.max(0, masthead?.getBoundingClientRect().bottom ?? 0) - bounds.top,
      to: innerHeight - bounds.top,
    });
    const options = (name) => lanes[(previews[name] ?? characters[name]).path ?? 'ground'];
    const available = preview ? [requested] : [...sprites.keys()];
    const possible = available.filter((name) => options(name).length);
    if (!possible.length) return;
    if (!remaining.length) remaining = available;
    const fresh = possible.filter((name) => remaining.includes(name));
    const pool = fresh.length ? fresh : possible;
    const choices = pool.length > 1 ? pool.filter((name) => name !== last) : pool;
    const name = choices[Math.floor(Math.random() * choices.length)];
    const paths = options(name);
    let lane = paths[Math.floor(Math.random() * paths.length)];
    if (frog) {
      const rect = frog.getBoundingClientRect();
      const middle = (rect.top + rect.bottom) / 2 - bounds.top;
      const distance = ({ y1, y2 }) => Math.abs((y1 + y2) / 2 - middle);
      lane = paths.reduce((best, path) => distance(path) < distance(best) ? path : best);
    }
    return { name, lane };
  }

  async function start() {
    timer = undefined;
    if (live || loading || done || !canStart()) return;
    const choice = choosePasser();
    if (!choice) return;
    const { name, lane } = choice;
    const source = sprites.get(name === 'boat-group' ? 'boat' : name);
    if (!source) return;
    // Template elements belong to an inert document. Adopt the image before decoding it.
    const sprite = document.importNode(source, true);
    loading = true;
    const ready = await sprite.decode().then(() => true, () => false);
    loading = false;
    if (!ready) {
      sprites.delete(name);
      remaining = remaining.filter((entry) => entry !== name);
      done = preview || !sprites.size;
      schedule();
      return;
    }
    const bounds = layer.getBoundingClientRect();
    if (!canStart() || bounds.width !== lane.x2 || bounds.top + lane.y1 >= innerHeight
      || bounds.top + lane.y2 <= 0 || blockers.some((obstacle) => blocksLane(lane, obstacle))) {
      schedule();
      return;
    }

    const character = previews[name] ?? characters[name];
    const actor = document.createElement(character.label ? 'button' : 'div');
    if (character.label) {
      actor.type = 'button';
      actor.tabIndex = -1;
      actor.setAttribute('aria-label', `Прижать ${character.label}`);
    } else {
      actor.setAttribute('aria-hidden', 'true');
    }
    actor.className = 'paper-passer';
    actor.dataset.passer = name;
    const route = document.createElement('div');
    route.className = 'paper-passer-lane';
    route.style.top = `${lane.y1}px`;
    route.style.height = `${lane.y2 - lane.y1}px`;
    route.style.setProperty('--passer-size', `${lane.size}px`);
    const count = character.count ?? 1;
    const frames = [sprite];
    for (let index = 0; index < count; index++) {
      if (index > 0) frames.push(sprite.cloneNode());
      const crop = document.createElement('span');
      crop.className = 'paper-passer__crop';
      crop.style.left = `${index * lane.size * .82}px`;
      crop.append(frames[index]);
      actor.append(crop);
    }
    route.append(actor);
    (character.path ? foreground : layer).append(route);
    observer.observe(route);
    // A vertical crossing can still be visible beyond either end of its lane.
    if (lane.slant) observer.observe(actor);
    const reverse = preview ? ['right', 'bottom'].includes(previewSide) : Math.random() < .5;
    live = {
      route, actor, lane, top: lane.y1, inView: new Set(), halfHeight: actor.offsetHeight / 2,
      pinnedTop: anchor === undefined ? undefined : lane.y1 - anchor,
    };
    live.stop = play(actor, frames, character, lane, reverse ? -1 : 1, {
      inView: live.inView,
      onFinish() {
        finish();
        schedule();
      },
      canStep: review ? canStep : undefined,
    });
    remaining = remaining.filter((entry) => entry !== name);
    last = name;
  }

  function schedule() {
    clearTimeout(timer);
    if (done || live || loading || !canStart()) return;
    timer = setTimeout(start, Math.max(preview ? 180 : 500, nextAt - performance.now()));
  }

  const observer = new IntersectionObserver((entries) => {
    if (!live) return;
    for (const { target, isIntersecting } of entries) {
      if (target !== live.route && target !== live.actor) continue;
      if (isIntersecting) live.inView.add(target);
      else live.inView.delete(target);
    }
    if (!live.inView.size && !preview && !review && document.activeElement !== live.actor) {
      finish();
      schedule();
    }
  });

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('page-transition-end', schedule);
  paper.addEventListener('stone-passer-end', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) finish();
    schedule();
  });

  return function place(dimensions, obstacles, visibleWindow) {
    anchor = visibleWindow?.anchor;
    blockers = obstacles;
    if (live) {
      const { lane } = live;
      if (lane.x2 !== dimensions.width || lane.y2 > dimensions.height) finish();
      else if (review) updateReviewRoute(dimensions, lane, visibleWindow);
      else if (obstacles.some((obstacle) => blocksLane(lane, obstacle))) finish();
    }
    schedule();
  };
}
