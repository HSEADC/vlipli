import './paper-clay.css';
import scrapCoral from '/assets/paper-clay/scrap-coral.webp?url';
import scrapLilac from '/assets/paper-clay/scrap-lilac.webp?url';
import { makePaperPassers } from './paper-passers.js';
import { choosePosition, randomFor, shuffle, findOpenPaper, measureRouteBlockers, paperRect, paperRouteBlockers } from './paper-space.js';

const scraps = [
  ['scrap-coral', 190 / 244], ['scrap-lilac', 232 / 244],
];
const sources = { 'scrap-coral': scrapCoral, 'scrap-lilac': scrapLilac };
const entranceWait = 180;
const protectedSelectors = {
  home: '.S_Featured, .S_HomeAbout, .S_HomeQuick, .S_MaterialRail, .S_HomeEvening, .S_HomePicker, .S_HomeMore, .S_HomeSignup',
  articles: '.catalog-heading, .catalog-form, .O_MaterialCard',
  friends: '.catalog-heading, .catalog-form, .O_MaterialCard',
  about: '.home-story__text, .home-story__cover, .home-story__portraits, .home-story__ticket',
  editorial: '.editorial-story__heading, .editorial-story__cover, .editorial-story__body > *, .editorial-story__related, .editorial-story .review-back, .S_MaterialRail',
  review: '.review-heading',
  portrait: '.review-portrait',
  sheet: '.review-facts li, .review-intro, .review-marker, .review-friends',
};

export function mountPaperClay(surface, motion) {
  const kind = surface.dataset.paperClay;
  const layers = [];
  if (kind === 'review') {
    const crossings = mountLayer(surface, 'review', motion);
    layers.push(
      mountLayer(surface.querySelector('.review-stage'), 'portrait', motion, crossings?.scheduleLayout),
      mountLayer(surface.querySelector('.review-sheet'), 'sheet', motion, crossings?.scheduleLayout),
      crossings,
    );
  } else {
    layers.push(mountLayer(surface, kind, motion));
  }

  return async () => {
    let canReveal = true;
    const pending = layers.flatMap((layer) => layer?.prepare(() => canReveal) ?? []);
    if (!pending.length) return;
    let timer;
    const deadline = new Promise((resolve) => { timer = setTimeout(resolve, entranceWait); });
    await Promise.race([Promise.all(pending), deadline]);
    canReveal = false;
    clearTimeout(timer);
  };
}

function mountLayer(surface, kind, motion, afterLayout) {
  if (!surface || !protectedSelectors[kind]) return;

  const protectedElements = [...surface.querySelectorAll(kind === 'review'
    ? protectedSelectors[kind] : `${protectedSelectors[kind]}, .A_Doodle`)];
  if (kind === 'portrait') {
    const heading = surface.parentElement.querySelector('.review-heading');
    if (heading) protectedElements.push(heading);
  }
  const stickySpread = (kind === 'review' || kind === 'portrait') && matchMedia('(width >= 60rem) and (height > 33rem)');
  const masthead = kind === 'review' ? document.querySelector('.S_SiteHeader') : null;
  const stage = kind === 'review' ? surface.querySelector('.review-stage') : null;
  const layer = document.createElement('div');
  const marks = document.createElement('div');
  layer.className = `paper-clay paper-clay--${kind}`;
  marks.setAttribute('aria-hidden', 'true');
  layer.append(marks);
  surface.append(layer);

  const seed = Math.floor(Math.random() * 0x100000000);
  const passers = kind === 'portrait' || kind === 'sheet' ? null : makePaperPassers(layer, motion);
  const homeContent = kind === 'home' ? surface.querySelector('.S_HomeEvening') : null;
  if (kind === 'review' && !passers) {
    layer.remove();
    return;
  }
  const routeBlockers = passers ? paperRouteBlockers(surface) : [];
  let marksBySlot = new Map();
  function loadMark(mark) {
    mark.src = sources[mark.dataset.clayArt];
  }

  const visibility = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      loadMark(target);
      observer.unobserve(target);
    }
  }, { rootMargin: '220px 0px' }) : null;
  let frame = 0;
  let waitingForTransition = false;

  function layout(canReveal) {
    frame = 0;
    const transition = document.documentElement.dataset.pageTransition;
    if (transition && !canReveal) {
      if (!waitingForTransition) {
        waitingForTransition = true;
        document.addEventListener('page-transition-end', () => {
          waitingForTransition = false;
          scheduleLayout();
        }, { once: true });
      }
      return;
    }

    const bounds = layer.getBoundingClientRect();
    const { width, height } = bounds;
    if (!width || !height) return;

    const obstacles = protectedElements
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height)
      .map((rect) => paperRect(rect, bounds));
    const blockedRoutes = measureRouteBlockers(routeBlockers, bounds, homeContent ? 3 : undefined);
    if (kind === 'review') {
      const marks = [...surface.querySelectorAll('.paper-clay__mark')]
        .map((mark) => paperRect(mark.getBoundingClientRect(), bounds, 4));
      const topEdge = Math.max(0, masthead?.getBoundingClientRect().bottom ?? 0) + 4;
      const visibleWindow = stickySpread.matches && stage ? {
        from: topEdge - bounds.top,
        to: innerHeight - 8 - bounds.top,
        anchor: stage.getBoundingClientRect().top - bounds.top,
      } : undefined;
      passers(bounds, [...blockedRoutes, ...obstacles, ...marks], visibleWindow);
      return;
    }
    if (kind === 'portrait' && stickySpread.matches && obstacles.length) {
      // Leave space under the fixed portrait for crossings from one edge of the spread to the other.
      obstacles.push({ x1: 0, x2: width, y1: obstacles[0].y2 + 12, y2: height });
    }
    let open = findOpenPaper(width, height, obstacles);
    if (homeContent) {
      const { x1, x2 } = paperRect(homeContent.getBoundingClientRect(), bounds);
      open = open.filter((area) => area.x2 <= x1 || area.x1 >= x2);
    }

    const narrow = width < 700;
    const clearance = narrow ? 8 : kind === 'portrait' || kind === 'sheet' ? 13 : 18;
    const spacing = narrow ? 92 : 165;
    const start = Math.min(height * .09, 400);
    const bands = Math.min(narrow ? 4 : 7, Math.ceil((height - start) / (narrow ? 800 : 640)));
    const bandHeight = (height - start) / bands;
    const random = randomFor(seed);
    const viewport = document.documentElement.clientWidth;
    const minSize = Math.max(14, viewport * .014);
    const preferred = Math.max(20, viewport * .02);
    const maxSize = Math.max(26, viewport * .032);
    const scrapOrder = shuffle(scraps, random);
    const nextMarks = new Map();
    const placed = [];

    function addMark(band, [art, ratio]) {
      const from = start + band * bandHeight;
      const size = preferred + random() * (maxSize - preferred);
      const angle = (random() - .5) * 55;
      const position = choosePosition(open, {
        from, to: from + bandHeight, size, minSize, ratio, angle, clearance, spacing,
      }, placed, random);
      if (!position) return false;

      const slot = `${band}:${art}`;
      const mark = marksBySlot.get(slot) ?? new Image();
      if (!mark.parentNode) {
        mark.className = 'paper-clay__mark';
        mark.alt = '';
        mark.decoding = 'async';
        mark.fetchPriority = 'low';
        mark.dataset.clayArt = art;
        marks.append(mark);
      }
      mark.style.left = `${position.x}px`;
      mark.style.top = `${position.y}px`;
      mark.style.width = `${position.size}px`;
      mark.style.aspectRatio = `1 / ${ratio}`;
      mark.style.rotate = `${angle}deg`;
      nextMarks.set(slot, mark);
      placed.push(position);
      return true;
    }

    // On the home page only the side margins can take decoration.
    const candidateBands = homeContent
      ? new Set([Math.floor(bands / 2), bands - 1])
      : shuffle(Array.from({ length: bands }, (_, index) => index), random);
    const scrapBudget = narrow || height < 2400 ? 1 : 2;
    let scrapsPlaced = 0;
    for (const band of candidateBands) {
      if (scrapsPlaced === scrapBudget) break;
      if (addMark(band, scrapOrder[scrapsPlaced])) scrapsPlaced++;
    }

    for (const [slot, mark] of marksBySlot) {
      if (nextMarks.has(slot)) continue;
      visibility?.unobserve(mark);
      mark.remove();
    }
    marksBySlot = nextMarks;
    const pending = [];
    for (const mark of marks.children) {
      if (mark.hasAttribute('src')) continue;
      if (canReveal) {
        const rect = mark.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < innerHeight) {
          visibility?.unobserve(mark);
          mark.style.visibility = 'hidden';
          loadMark(mark);
          pending.push(mark.decode().then(() => {
            if (canReveal()) mark.style.removeProperty('visibility');
          }, () => {}));
          continue;
        }
      }
      if (visibility) visibility.observe(mark);
      else loadMark(mark);
    }
    if (passers) {
      const marks = placed.map(({ x, y, horizontal, vertical }) => ({
        x1: x - horizontal, x2: x + horizontal, y1: y - vertical, y2: y + vertical,
      }));
      passers(bounds, [...blockedRoutes, ...marks]);
    }
    if (!canReveal) afterLayout?.();
    return pending;
  }

  function scheduleLayout() {
    if (!frame) frame = requestAnimationFrame(() => layout());
  }

  if (kind === 'review') addEventListener('scroll', () => {
    if (stickySpread.matches) scheduleLayout();
  }, { passive: true });
  if (!('ResizeObserver' in window)) {
    addEventListener('resize', scheduleLayout, { passive: true });
  } else {
    const sizes = new ResizeObserver(scheduleLayout);
    sizes.observe(layer);
    for (const element of new Set([...protectedElements, ...routeBlockers])) sizes.observe(element);
  }
  return {
    scheduleLayout,
    prepare(canReveal) {
      if (frame) cancelAnimationFrame(frame);
      return layout(canReveal);
    },
  };
}
