import { firstPressPose } from './clay-press.js';
import { characters, drawPasserPose, pressPose } from './paper-passers.js';
import { measureRouteBlockers, overlaps, shuffle } from './paper-space.js';

function isFree(scene, actor, x, y) {
  const box = { x1: x, y1: y, x2: x + actor.size, y2: y + actor.size };
  if (x < 0 || y < 0 || box.x2 > scene.width || box.y2 > scene.height) return false;
  return !scene.controls.some((control) => overlaps(box, control))
    && !scene.actors.some((other) => other !== actor
      && x < other.x + other.size && other.x < box.x2
      && y < other.y + other.size && other.y < box.y2);
}

export function arrangePassers({ width, height }, controls, names, random = Math.random) {
  const scene = { width, height, controls, actors: [] };
  const target = Math.min(40, Math.ceil(width / 52));
  const size = Math.max(46, Math.min(height * .33, width * .06, 94));
  const order = shuffle(names, random);
  for (let i = 0; i < target; i++) {
    const name = order[scene.actors.length % order.length];
    const { speed, cycle } = characters[name];
    const actor = {
      name, size: Math.max(44, Math.round(size * (.72 + random() * .46))),
      vx: speed * (.24 + random() * .23) * (random() < .5 ? 1 : -1),
      vy: speed * (.08 + random() * .16) * (random() < .5 ? 1 : -1),
      time: random() * cycle, turnAt: 0, pressed: null,
    };
    // Try smaller footprints in the last gaps. Leave a gap empty if a button won't fit.
    for (let attempt = 0; attempt < 160; attempt++) {
      if (attempt === 60) actor.size = 44;
      const x = random() * (width - actor.size);
      const y = random() * (height - actor.size);
      if (!isFree(scene, actor, x, y)) continue;
      scene.actors.push(Object.assign(actor, { x, y }));
      break;
    }
  }
  return scene;
}

export function advancePasser(scene, actor, dt) {
  const x = actor.x + actor.vx * dt / 1000;
  const y = actor.y + actor.vy * dt / 1000;
  if (isFree(scene, actor, x, actor.y)) actor.x = x;
  else if (actor.time >= actor.turnAt) {
    // In a tight group, keep stepping sideways instead of flickering between mirrors.
    actor.vx *= -1;
    actor.turnAt = actor.time + 380;
  }
  if (isFree(scene, actor, actor.x, y)) actor.y = y;
  else actor.vy *= -1;
  actor.time += dt;
}

function paint(actor, pose) {
  const { button, x, y, vx, name, time } = actor;
  button.style.transform = `translate(${x}px, ${y}px) scaleX(${Math.sign(vx)})`;
  drawPasserPose(button.firstChild, pose ?? Math.floor(time * 4 / characters[name].cycle) % 4);
}

function addButton(actor, sprite) {
  const button = document.createElement('button');
  actor.button = button;
  button.type = 'button';
  button.className = 'paper-passer';
  button.dataset.passer = actor.name;
  button.style.setProperty('--passer-size', `${actor.size}px`);
  button.setAttribute('aria-label', `Прижать ${characters[actor.name].label}`);
  button.append(sprite.cloneNode());
  button.addEventListener('pointerenter', (event) => { actor.hovered = event.pointerType === 'mouse'; });
  button.addEventListener('pointerleave', () => { actor.hovered = actor.held = false; });
  button.addEventListener('pointerdown', () => { actor.held = true; });
  button.addEventListener('pointerup', () => { actor.held = false; });
  button.addEventListener('pointercancel', () => { actor.held = false; });
  paint(actor);
  return button;
}

export function mountFooterPassers(motion) {
  const field = document.querySelector('.C_FooterPassers');
  const art = document.querySelector('#paper-passer-art');
  if (!field || !art || !window.IntersectionObserver || !window.ResizeObserver) return;
  const footer = field.parentElement;
  const pause = footer.querySelector('.A_FooterPause');
  const controls = footer.querySelectorAll('a, .A_FooterPause');
  const sprites = new Map();
  let scene;
  let visible = false;
  let paused = false;
  let frame;
  let last = 0;

  function tick(now) {
    frame = undefined;
    if (!visible || document.hidden || document.documentElement.dataset.pageTransition || !scene) return;
    const moving = !paused && !motion.matches && !field.querySelector(':focus-visible');
    const dt = Math.min(80, now - last);
    if (dt >= 1000 / 30) {
      last = now;
      for (const actor of scene.actors) {
        if (actor.pressed !== null) {
          actor.pressed += dt;
          const pose = pressPose(actor.pressed);
          if (pose === null) actor.pressed = null;
          paint(actor, pose !== null && motion.matches ? firstPressPose + 1 : pose);
        } else if (moving && !actor.held) {
          if (!actor.hovered) advancePasser(scene, actor, dt);
          paint(actor, actor.hovered ? firstPressPose : null);
        }
      }
    }
    if (moving || scene.actors.some((actor) => actor.pressed !== null)) start();
  }

  function start() {
    if (!frame && visible && scene) frame = requestAnimationFrame(tick);
  }

  function layout() {
    const active = field.contains(document.activeElement);
    const bounds = field.getBoundingClientRect();
    const blockers = measureRouteBlockers(controls, bounds, 4);
    scene = arrangePassers(bounds, blockers, [...sprites.keys()]);
    const buttons = scene.actors.map((actor, index) => {
      const button = addButton(actor, sprites.get(actor.name));
      button.tabIndex = index ? -1 : 0;
      button.addEventListener('click', () => {
        actor.pressed = 0;
        actor.hovered = false;
        paint(actor, motion.matches ? firstPressPose + 1 : firstPressPose);
        start();
      });
      return button;
    });
    field.replaceChildren(...buttons);
    if (active) buttons[0]?.focus({ preventScroll: true });
    start();
  }

  // The whole group takes a single Tab stop, even on very wide screens.
  field.addEventListener('keydown', (event) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const axis = ['ArrowLeft', 'ArrowRight'].includes(event.key) ? 'x' : 'y';
    const buttons = [...scene.actors].sort((a, b) => a[axis] - b[axis]).map((actor) => actor.button);
    const next = buttons[(buttons.indexOf(event.target) + delta + buttons.length) % buttons.length];
    field.querySelector('[tabindex="0"]').tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  });
  field.addEventListener('focusout', start);
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.toggleAttribute('data-paused', paused);
    pause.setAttribute('aria-label', paused ? 'Запустить фигурки' : 'Остановить фигурки');
    start();
  });

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  visibility.observe(footer);

  const load = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    load.disconnect();
    const sources = art.content.querySelectorAll('img:not([data-passer="caterpillar"])');
    await Promise.all([...sources].map(async (source) => {
      const image = document.importNode(source, true);
      try {
        await image.decode();
        sprites.set(image.dataset.passer, image);
      } catch { /* Keep the remaining characters if one sprite fails. */ }
    }));
    if (!sprites.size) return;
    field.hidden = false;
    pause.hidden = false;
    const sizes = new ResizeObserver(layout);
    for (const element of [field, ...controls]) sizes.observe(element);
    motion.addEventListener('change', start);
    document.addEventListener('visibilitychange', start);
    document.addEventListener('page-transition-end', start);
  }, { rootMargin: '400px 0px' });
  load.observe(footer);
}
