import './card-marker.css';
import { markerInk } from './marker-ink.js';
import { outlineDirections } from './marker-profile.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const headerControlSelector = '.S_SiteHeader :is(.A_SiteName, .A_SearchLink, .A_NavigationLink)';
const selectedHeaderControlSelector = `${headerControlSelector}:is([aria-current]:not([aria-current="false"]), [aria-expanded="true"])`;
const selectionSelector = '[data-marker-selection]';
const selectedChoiceSelector = `${selectionSelector}:is([aria-current="location"], :has(> input:checked))`;
const controlSelector = `${selectionSelector}, ${headerControlSelector}`;
const buttonSelector = ':is(.A_IconButton, .A_ArrowButton, .A_SearchClear)';
const cardSelector = `[data-card-marker], ${controlSelector}, ${buttonSelector}`;
const selectedMarkerSelector = `${selectedHeaderControlSelector}, ${selectedChoiceSelector}, [data-marker-static]`;
const outlineSelector = `${selectedHeaderControlSelector}, ${selectedChoiceSelector}, ${buttonSelector}`;

function installBrushTexture() {
  const definitions = document.createElementNS(svgNamespace, 'svg');
  definitions.classList.add('card-marker-definitions');
  definitions.setAttribute('width', '0');
  definitions.setAttribute('height', '0');
  definitions.setAttribute('aria-hidden', 'true');
  definitions.setAttribute('focusable', 'false');
  // Let the filter paint beyond small controls without widening their SVG boxes.
  definitions.innerHTML = `<defs>${markerInk()}</defs>`;
  document.body.prepend(definitions);
}

function coverShape(cover, origin) {
  const box = cover.getBoundingClientRect();
  const naturalWidth = cover.naturalWidth || Number(cover.getAttribute('width'));
  const naturalHeight = cover.naturalHeight || Number(cover.getAttribute('height'));
  const style = getComputedStyle(cover);
  const paddingLeft = Number.parseFloat(style.paddingLeft);
  const paddingTop = Number.parseFloat(style.paddingTop);
  const innerWidth = box.width - paddingLeft - Number.parseFloat(style.paddingRight);
  const innerHeight = box.height - paddingTop - Number.parseFloat(style.paddingBottom);
  const scale = Math.min(innerWidth / naturalWidth, innerHeight / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  if (!(width > 0 && height > 0)) return { paths: [], width: 0 };

  const x = paddingLeft + (innerWidth - width) / 2;
  const y = paddingTop + (innerHeight - height) / 2;
  const longSide = Math.max(width, height);
  const nib = Math.max(6, Math.min(11, longSide * .03));
  const inset = nib / 2 + 3;
  const gap = nib / 2 + 7;
  const profile = cover.dataset.markerCover.split(' ').map(Number);
  const edges = outlineDirections.map((direction, index) => {
    const extent = profile.length === outlineDirections.length
      ? profile[index] * longSide
      : Math.max(0, width * direction.x) + Math.max(0, height * direction.y);
    return extent + gap;
  });

  // Intersect neighboring edges of the expanded silhouette, keeping the stroke inside the cover.
  const corners = outlineDirections.map((direction, index) => {
    const nextIndex = (index + 1) % outlineDirections.length;
    const next = outlineDirections[nextIndex];
    const edge = edges[index];
    const nextEdge = edges[nextIndex];
    const determinant = direction.x * next.y - direction.y * next.x;
    const px = x + (edge * next.y - nextEdge * direction.y) / determinant;
    const py = y + (nextEdge * direction.x - edge * next.x) / determinant;
    return {
      x: Math.max(inset, Math.min(box.width - inset, px)),
      y: Math.max(inset, Math.min(box.height - inset, py)),
    };
  });

  const point = (px, py) => `${box.left - origin.left + px} ${box.top - origin.top + py}`;
  const midpoint = (a, b) => point((a.x + b.x) / 2, (a.y + b.y) / 2);
  const shape = [`M ${midpoint(corners.at(-1), corners[0])}`];
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length];
    shape.push(`Q ${point(corner.x, corner.y)} ${midpoint(corner, next)}`);
  }
  return { paths: [`${shape.join(' ')} Z`], width: nib };
}

function textFragments(title) {
  const text = document.createRange();
  const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const fragments = [];
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (!node.data.trim()) continue;
    text.selectNode(node);
    for (const rect of text.getClientRects()) {
      if (rect.width && rect.height) fragments.push(rect);
    }
  }
  return fragments;
}

function markerShape({ overlay, cover, title, outline, frameText }) {
  const origin = overlay.getBoundingClientRect();
  if (cover) return coverShape(cover, origin);

  const fontSize = Number.parseFloat(getComputedStyle(title).fontSize);
  const textStrokeWidth = Math.max(2, Math.min(5, fontSize * .13));
  if (outline) {
    const pickerChoice = title.closest('[data-pick-choice]');
    const padX = pickerChoice ? 12 : 7;
    const padY = pickerChoice ? 6 : 4;
    const text = frameText ? textFragments(title) : [];
    const bounds = text.length ? text : [title.getBoundingClientRect()];
    const left = Math.min(...bounds.map((rect) => rect.left)) - padX;
    const top = Math.min(...bounds.map((rect) => rect.top)) - padY;
    const width = Math.max(...bounds.map((rect) => rect.right)) + padX - left;
    const height = Math.max(...bounds.map((rect) => rect.bottom)) + padY - top;
    // Wrapped choices need the same clearance around the first and last letters.
    const endWidth = Math.min(width, pickerChoice ? 2 * fontSize : 3 * height);
    const point = (x, y) => {
      const offset = x < .5 ? x * endWidth : width + (x - 1) * endWidth;
      return `${left - origin.left + offset} ${top - origin.top + height * y}`;
    };
    const shape = [
      `M ${point(.1, .2)}`,
      `C ${point(.27, -.04)} ${point(.67, .01)} ${point(.92, .13)}`,
      `C ${point(1.02, .2)} ${point(1.01, .66)} ${point(.95, .83)}`,
      `C ${point(.76, 1.08)} ${point(.34, .93)} ${point(.12, .91)}`,
      `C ${point(-.035, .83)} ${point(-.01, .42)} ${point(.072, .24)}`,
      `Q ${point(.105, .17)} ${point(.145, .15)}`,
    ];
    return { paths: [shape.join(' ')], width: pickerChoice ? textStrokeWidth : 2.5 };
  } else {
    const lines = [];
    for (const rect of textFragments(title)) {
      const line = lines.at(-1);
      if (line && Math.abs(line.bottom - rect.bottom) < fontSize / 2) {
        line.left = Math.min(line.left, rect.left);
        line.right = Math.max(line.right, rect.right);
        line.bottom = Math.max(line.bottom, rect.bottom);
      } else {
        lines.push({ left: rect.left, right: rect.right, bottom: rect.bottom });
      }
    }
    const rise = Math.max(1.15, Math.min(3.2, fontSize * .065));
    const shape = lines.map((line, index) => {
      const left = line.left - origin.left - 2;
      const right = line.right - origin.left + 2;
      const y = line.bottom - origin.top + 1.5;
      const direction = index % 2 ? -1 : 1;
      const point = (x, offset) => `${left + (right - left) * x} ${y + offset * rise * direction}`;
      return [
        `M ${point(0, .6)}`,
        `C ${point(.12, -1.35)} ${point(.3, -.65)} ${point(.47, .28)}`,
        `S ${point(.72, 1.2)} ${point(.83, -.25)}`,
        `Q ${point(.92, -1.1)} ${point(1, -.55)}`,
      ].join(' ');
    });
    return { paths: shape, width: textStrokeWidth };
  }
}

export function mountCardMarkers(motion) {
  if (!document.querySelector(`${cardSelector}, ${selectedMarkerSelector}, #header-search-template`) || !Element.prototype.animate) return;
  installBrushTexture();
  const marks = new Map();
  const root = document.documentElement;
  const contrast = matchMedia('(forced-colors: active)');
  root.dataset.cardMarkers = '';
  let hovered;
  let focused;
  let pointer;
  let frame = 0;

  function removeMark(card, mark) {
    if (marks.get(card) !== mark) return;
    mark.fade?.cancel();
    for (const stroke of mark.strokes) stroke.draw?.cancel();
    mark.resize?.disconnect();
    mark.cover?.removeEventListener('load', mark.position);
    mark.overlay.remove();
    marks.delete(card);
  }

  function startMark(card) {
    const frameText = card.matches(controlSelector) || card.matches('.A_ArrowButton');
    const still = card.hasAttribute('data-marker-static');
    const outline = card.matches(outlineSelector);
    let current = marks.get(card);
    if (current && (current.outline !== outline || !current.overlay.isConnected)) {
      removeMark(card, current);
      current = undefined;
    }
    if (current) {
      if (current.fade) {
        const opacity = getComputedStyle(current.overlay).opacity;
        current.fade.cancel();
        current.fade = undefined;
        current.overlay.animate({ opacity: [opacity, 1] }, { duration: 100 });
        for (const { draw } of current.strokes) {
          if (draw && draw.currentTime < draw.effect.getComputedTiming().endTime) draw.play();
        }
      }
      return;
    }

    const overlay = document.createElementNS(svgNamespace, 'svg');
    const cover = card.querySelector('[data-marker-cover]');
    const link = card.matches('a') ? card : card.querySelector('[data-card-marker-link]') ?? card.querySelector('a[href]');
    const title = card.querySelector('[data-marker-title]') ?? link ?? card;
    overlay.classList.add('card-marker');
    if (cover) overlay.classList.add('card-marker--cover');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('focusable', 'false');
    card.append(overlay);

    const mark = { overlay, cover, title, outline, frameText, strokes: [] };
    mark.position = () => {
      const { paths, width } = markerShape(mark);
      if (paths.length !== mark.strokes.length) {
        const time = mark.strokes[0]?.draw?.currentTime ?? 0;
        const duration = cover || outline ? 320
          : paths.length > 1 ? Math.max(85, Math.min(140, 320 / paths.length)) : 210;
        for (const stroke of mark.strokes) stroke.draw?.cancel();
        overlay.replaceChildren();
        mark.strokes = paths.map((path, index) => {
          const element = document.createElementNS(svgNamespace, 'path');
          element.setAttribute('pathLength', '1');
          element.setAttribute('filter', 'url(#card-marker-texture)');
          element.setAttribute('d', path);
          element.setAttribute('stroke-width', width);
          overlay.append(element);
          const draw = still || motion.matches ? undefined : element.animate([
            { strokeDashoffset: 1, opacity: 0 },
            { strokeDashoffset: 1, opacity: 1, offset: .06 },
            { strokeDashoffset: 0, opacity: 1 },
          ], {
            duration,
            delay: index * (duration + 12),
            easing: 'cubic-bezier(.27, .05, .69, .96)',
            fill: 'both',
          });
          if (draw) {
            draw.currentTime = time;
            if (mark.fade) draw.pause();
          }
          return { element, draw };
        });
      } else {
        for (const [index, path] of paths.entries()) {
          const { element } = mark.strokes[index];
          element.setAttribute('d', path);
          element.setAttribute('stroke-width', width);
        }
      }
    };
    if ('ResizeObserver' in window) {
      mark.resize = new ResizeObserver(mark.position);
      mark.resize.observe(card);
      if (cover) mark.resize.observe(cover);
    }
    if (cover) {
      cover.addEventListener('load', mark.position);
    }
    mark.position();
    marks.set(card, mark);
  }

  function fadeMark(card) {
    const mark = marks.get(card);
    if (!mark || mark.fade) return;
    if (motion.matches || contrast.matches) {
      removeMark(card, mark);
      return;
    }
    // Freeze the nib; fade the exact part of the mark which has been laid down.
    for (const { draw } of mark.strokes) draw?.pause();
    const fade = mark.overlay.animate({ opacity: [getComputedStyle(mark.overlay).opacity, 0] }, {
      duration: 220,
      easing: 'ease-out',
      fill: 'forwards',
    });
    mark.fade = fade;
    fade.onfinish = () => {
      if (mark.fade === fade) removeMark(card, mark);
    };
  }

  function activeCard(element) {
    if (root.dataset.pageTransition || contrast.matches) return;
    // The label inside a banner uses its own CSS highlighter instead of the cover outline.
    const card = element?.closest?.(`${cardSelector}, .text-button`);
    if (card && !card.matches(':disabled, .text-button') && !card.closest('[inert]')) return card;
  }

  function staysMarked(card) {
    return card.matches(selectedMarkerSelector);
  }

  function syncControls(controls = document.querySelectorAll(selectedMarkerSelector)) {
    for (const control of controls) {
      const mark = marks.get(control);
      if (contrast.matches || !control.getClientRects().length || control.closest('[inert]')) {
        if (mark) removeMark(control, mark);
      } else if (control === hovered || control === focused || staysMarked(control)) {
        startMark(control);
      } else if (control.matches(selectionSelector)) {
        if (mark) removeMark(control, mark);
      } else fadeMark(control);
    }
  }

  function updateHover(element) {
    const next = activeCard(element);
    if (next === hovered) {
      if (next && !marks.get(next)?.overlay.isConnected) startMark(next);
      return;
    }
    const previous = hovered;
    hovered = next;
    if (previous && previous !== focused && !staysMarked(previous)) fadeMark(previous);
    if (next) startMark(next);
  }

  function updateFocus(link) {
    const next = link?.matches(':focus-visible') && (
      link.matches('a:is([data-card-marker], [data-card-marker-link])') || link.closest(controlSelector)
    )
      ? activeCard(link) : undefined;
    const previous = focused;
    focused = next;
    if (previous && previous !== hovered && previous !== next && !staysMarked(previous)) fadeMark(previous);
    if (next) startMark(next);
  }

  function refreshHover() {
    if (!pointer || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pointer) updateHover(document.elementFromPoint(pointer.x, pointer.y));
    });
  }

  function trackPointer(event) {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    updateHover(event.type === 'pointerout' ? event.relatedTarget : event.target);
  }

  function clearPointer() {
    pointer = undefined;
    updateHover();
  }

  document.addEventListener('pointerover', trackPointer, { passive: true });
  document.addEventListener('pointerout', trackPointer, { passive: true });
  document.addEventListener('pointermove', trackPointer, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') clearPointer();
  }, { passive: true });
  root.addEventListener('pointerleave', clearPointer);
  addEventListener('blur', clearPointer);
  // A scrollable row can move another card under a stationary cursor.
  document.addEventListener('scroll', refreshHover, { capture: true, passive: true });
  document.addEventListener('click', refreshHover);
  document.addEventListener('transitionend', (event) => {
    if (event.propertyName === '--feature-slide-position') refreshHover();
  });
  document.addEventListener('focusin', (event) => updateFocus(event.target));
  document.addEventListener('focusout', () => updateFocus());
  document.addEventListener('page-transition-end', refreshHover);
  for (const preference of [motion, contrast]) {
    preference.addEventListener('change', () => {
      for (const [card, mark] of marks) removeMark(card, mark);
      hovered = undefined;
      updateFocus(document.activeElement);
      syncControls(document.querySelectorAll(`${controlSelector}, ${selectedMarkerSelector}`));
      refreshHover();
    });
  }
  document.fonts?.ready.then(() => {
    for (const mark of marks.values()) mark.position();
  });
  return syncControls;
}
