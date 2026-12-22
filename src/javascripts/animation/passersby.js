import { pressDurations } from './clay-press.js';
import { bindWords } from '../components/typography.js';
import { measureRouteBlockers, overlaps, paperCrossings, paperRect, paperRouteBlockers, paperTextLines, passerCards } from './paper-space.js';

const encounterChance = 0.25;
const readingDelay = 1600;
const firstScreenDelay = 10000;
const visitCooldown = 3 * 60 * 1000;
const cooldownKey = 'vlipli:last-passer';
const requested = new URLSearchParams(location.search).get('passer');
const preview = requested === 'preview';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function recentlyMetPasser() {
  try {
    const time = Number(sessionStorage.getItem(cooldownKey));
    return Date.now() - time < visitCooldown;
  } catch {
    return false;
  }
}

function rememberEncounter() {
  try {
    sessionStorage.setItem(cooldownKey, String(Date.now()));
  } catch {
    // Let the encounter work when storage is disabled.
  }
}

function revealPasser() {
  const surface = document.querySelector('main');
  if (!surface || motion.matches || surface.querySelector('.paper-passer') || document.documentElement.dataset.pageTransition) return false;

  const bounds = surface.getBoundingClientRect();
  const origin = { top: bounds.top, left: 0, width: document.documentElement.clientWidth, height: bounds.height };
  const blockers = paperRouteBlockers(surface);
  const cards = surface.querySelectorAll(passerCards);

  function obstacles(frame) {
    const marks = [...surface.querySelectorAll('.paper-clay__mark')]
      .map((mark) => paperRect(mark.getBoundingClientRect(), frame, 4));
    return [...measureRouteBlockers(blockers, frame), ...marks];
  }

  const masthead = document.querySelector('.S_SiteHeader')?.getBoundingClientRect();
  const lanes = paperCrossings(origin, obstacles(origin), paperTextLines(surface, origin), {
    cards: measureRouteBlockers(cards, origin),
    wanted: Math.round(Math.max(84, Math.min(origin.width * .08, 112))), minimum: 32, random: Math.random,
    from: Math.max(0, masthead?.bottom ?? 0) + 4 - origin.top, to: innerHeight - 12 - origin.top,
  });
  const textLanes = lanes.filter((lane) => lane.crossesText);
  const candidates = textLanes.length ? textLanes : lanes;
  const lane = candidates[Math.floor(Math.random() * candidates.length)];
  if (!lane) return false;

  const layer = document.createElement('div');
  const anchor = document.createElement('span');
  const scene = document.createElement('div');
  const travelsLeft = preview || Math.random() < 0.5;
  const start = lane.stop;
  const rise = lane.rise * .4 * (Math.random() < .5 ? -1 : 1);
  const enterTime = (travelsLeft ? origin.width - start : start + lane.size) / 210;
  layer.className = 'passer-layer';
  layer.style.setProperty('--passer-layer-left', `${-bounds.left}px`);
  layer.style.setProperty('--passer-width', `${origin.width}px`);
  layer.style.setProperty('--passer-size', `${lane.size}px`);
  layer.style.setProperty('--passer-top', `${(lane.y1 + lane.y2 - lane.size) / 2}px`);
  anchor.className = 'passer-layer__anchor';
  anchor.setAttribute('aria-hidden', 'true');
  scene.className = 'passer';
  scene.dataset.direction = travelsLeft ? 'left' : 'right';
  scene.style.setProperty('--passer-start', `${start}px`);
  scene.style.setProperty('--passer-rise', `${rise}px`);
  scene.style.setProperty('--passer-enter-time', `${enterTime}s`);
  scene.style.setProperty('--passer-enter-cycles', Math.max(1, Math.floor(enterTime / .66)));
  scene.style.setProperty('--passer-exit-time', `${(travelsLeft ? start + lane.size : origin.width - start) / 210}s`);
  scene.innerHTML = `
    <button class="passer__trigger" type="button" tabindex="-1" aria-label="Лёша" aria-expanded="false" aria-controls="passer-message">
      <span class="passer__pose" aria-hidden="true">
        <img src="./assets/passersby/lesha-press.webp" width="640" height="320" alt="" decoding="async">
      </span>
      <span class="text-button passer__name" aria-hidden="true" hidden>Лёша</span>
    </button>`;
  // Keep the speech card outside the animated stone's stacking context.
  const message = document.createElement('div');
  message.className = 'passer__message';
  message.id = 'passer-message';
  message.hidden = true;
  message.innerHTML = `
    <p>${bindWords('Я Лёша. Меня принесли с прогулки, а потом связали шарф.')}</p>
    <a class="A_TextButton text-button" href="./stories/stone.html">${bindWords('Познакомиться с Лёшей')} <span aria-hidden="true">↗</span></a>
    <button class="A_IconButton passer__close" type="button" aria-label="Закрыть реплику">×</button>`;
  layer.append(anchor, scene, message);
  surface.classList.add('passer-page');
  surface.append(layer);

  const trigger = scene.querySelector('.passer__trigger');
  const close = message.querySelector('.passer__close');
  const art = scene.querySelector('.passer__pose');
  const image = art.querySelector('img');
  let press;
  image.decode().then(() => {
    scene.dataset.artReady = 'true';
  }).catch(() => {
    art.hidden = true;
    scene.querySelector('.passer__name').hidden = false;
    scene.dataset.artError = 'true';
  });

  function positionMessage() {
    if (message.hidden) return;

    const stone = trigger.getBoundingClientRect();
    const paper = layer.getBoundingClientRect();
    const centered = stone.left - paper.left + (stone.width - message.offsetWidth) / 2;
    const roomBelow = Math.min(innerHeight, paper.bottom) - stone.bottom;
    const above = roomBelow < message.offsetHeight + 12 && stone.top - Math.max(0, paper.top) > roomBelow;
    const top = above ? stone.top - message.offsetHeight - 4 : stone.bottom + 4;
    message.style.left = `${Math.max(12, Math.min(centered, paper.width - message.offsetWidth - 12))}px`;
    message.style.top = `${top - paper.top}px`;
  }

  function setMessageOpen(open) {
    trigger.setAttribute('aria-expanded', String(open));
    message.hidden = !open;
    if (open) positionMessage();
    else trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', () => {
    const opening = message.hidden;
    setMessageOpen(opening);
    if (!opening || scene.dataset.artReady !== 'true' || motion.matches || !image.animate) return;

    press?.cancel();
    const duration = pressDurations.reduce((total, frame) => total + frame, 0);
    let start = 0;
    const poses = pressDurations.map((hold, index) => {
      const pose = { transform: `translate(${-index * 25}%, -50%)`, offset: start / duration, easing: 'steps(1, end)' };
      start += hold;
      return pose;
    });
    const animation = image.animate([...poses, { transform: 'none' }], duration);
    press = animation;
    animation.onfinish = () => { if (press === animation) press = undefined; };
  });
  close.addEventListener('click', () => setMessageOpen(false));
  layer.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    event.preventDefault();
    if (message.hidden) releasePasser();
    else setMessageOpen(false);
  });
  window.addEventListener('resize', positionMessage);

  let visible = false;
  function syncMotion() {
    const active = visible && !document.hidden;
    scene.dataset.inView = String(active);
    layer.inert = !active && !layer.contains(document.activeElement);
    if (active) press?.play();
    else press?.pause();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  observer.observe(anchor);
  document.addEventListener('visibilitychange', syncMotion);
  layer.addEventListener('focusout', () => queueMicrotask(syncMotion));

  const stop = { ...lane, x1: start, x2: start + lane.size };
  function checkCrossing() {
    const liveBounds = surface.getBoundingClientRect();
    const frame = { top: liveBounds.top, left: 0 };
    if (motion.matches || origin.width !== document.documentElement.clientWidth || bounds.left !== liveBounds.left
      || lane.y2 > liveBounds.height || obstacles(frame).some((rect) => overlaps(rect, lane))
      || measureRouteBlockers(cards, frame).some((rect) => overlaps(rect, stop))) {
      releasePasser();
    }
  }
  const sizes = new ResizeObserver(checkCrossing);
  sizes.observe(surface);
  for (const element of [...blockers, ...cards]) sizes.observe(element);
  window.addEventListener('resize', checkCrossing);
  motion.addEventListener('change', checkCrossing);

  function releasePasser() {
    press?.cancel();
    observer.disconnect();
    sizes.disconnect();
    motion.removeEventListener('change', checkCrossing);
    window.removeEventListener('resize', positionMessage);
    window.removeEventListener('resize', checkCrossing);
    document.removeEventListener('visibilitychange', syncMotion);
    layer.remove();
    surface.classList.remove('passer-page');
    surface.dispatchEvent(new Event('stone-passer-end'));
  }

  scene.addEventListener('animationstart', (event) => {
    if (event.animationName === 'passer-exit') trigger.tabIndex = -1;
  });
  scene.addEventListener('animationend', (event) => {
    if (event.animationName === 'passer-enter') trigger.tabIndex = 0;
    if (event.animationName === 'passer-exit') releasePasser();
  });
  return true;
}

function watchReading() {
  let timer;

  function waitForPause() {
    clearTimeout(timer);
    if (document.hidden) return;
    const delay = preview || window.scrollY >= 64 ? readingDelay : firstScreenDelay;

    timer = setTimeout(() => {
      if (document.hidden) return;

      if (!preview && recentlyMetPasser()) return;
      if (!revealPasser()) return;
      window.removeEventListener('scroll', waitForPause);
      document.removeEventListener('visibilitychange', waitForPause);
      if (!preview) rememberEncounter();
    }, delay);
  }

  window.addEventListener('scroll', waitForPause, { passive: true });
  document.addEventListener('visibilitychange', waitForPause);
  waitForPause();
}

if ('IntersectionObserver' in window && 'ResizeObserver' in window && !motion.matches
  && (preview || (!requested && Math.random() < encounterChance && !recentlyMetPasser()))) {
  watchReading();
}
