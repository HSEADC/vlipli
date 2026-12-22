import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { mountDecorativeLoop } from '../src/javascripts/animation/decorative-loop.js';

function setup({ reduced = false, saveData = false, webm = true, denyPlay = false, picker = false } = {}) {
  const requests = [];
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const connection = Object.assign(new EventTarget(), { saveData });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = Object.assign(new EventTarget(), { navigator: { connection }, matchMedia: () => motion });
  doc.defaultView = win;
  const observers = new Map();
  win.IntersectionObserver = class {
    constructor(callback, { rootMargin } = {}) { this.margin = rootMargin; observers.set(rootMargin, callback); }
    observe() {}
    disconnect() { observers.delete(this.margin); }
  };

  const attrs = new Map();
  const video = Object.assign(new EventTarget(), {
    dataset: { webm: '/assets/home/picker-circle-v2-loop-640.webm', mp4: '/assets/home/picker-circle-v2-loop-640.mp4' },
    paused: true,
    error: null,
    playbackRate: 1,
    playCalls: 0,
    canPlayType: (type) => type.includes('webm') && !webm ? '' : 'probably',
    hasAttribute: (key) => attrs.has(key),
    removeAttribute: (key) => attrs.delete(key),
    pause() { this.paused = true; },
    load() { this.error = null; if (attrs.has('src')) requests.push(attrs.get('src')); },
    play() {
      this.playCalls += 1;
      if (denyPlay) return Promise.reject(Object.assign(new Error('Autoplay denied'), { name: 'NotAllowedError' }));
      this.paused = false;
      this.dispatchEvent(new Event('playing'));
      return Promise.resolve();
    },
  });
  Object.defineProperty(video, 'src', { get: () => attrs.get('src') || '', set: (value) => attrs.set('src', value) });
  const container = { ownerDocument: doc, dataset: { state: 'poster' }, querySelector: () => video };
  const button = Object.assign(new EventTarget(), {
    hidden: true,
    toggleAttribute() {},
    setAttribute() {},
  });
  const presented = [];
  const afterImage = Object.assign(new EventTarget(), { complete: false });
  if (picker) video.requestVideoFrameCallback = (callback) => presented.push(callback);
  const cleanup = picker ? mountDecorativeLoop(container, { button, preloadAhead: 800, afterImage }) : mountDecorativeLoop(container);
  function intersect(margin, value) {
    observers.get(margin)([{ isIntersecting: value, intersectionRatio: value ? 1 : 0 }]);
  }
  return {
    container, video, doc, win, motion, connection, requests, cleanup, button, presented, afterImage,
    visible(value) { intersect(undefined, value); },
    nearby(value) { intersect('800px 0px', value); },
    error() { video.error = { code: 3 }; video.dispatchEvent(new Event('error')); },
    hidden(value) { doc.hidden = value; doc.dispatchEvent(new Event('visibilitychange')); },
  };
}

test('the picker preloads after the first cover, keeps its poster until presentation and preserves a manual pause', async () => {
  const c = setup({ picker: true });
  c.nearby(true);
  assert.deepEqual(c.requests, []);
  c.afterImage.complete = true;
  c.afterImage.dispatchEvent(new Event('load'));
  assert.equal(c.requests.length, 1);
  assert.equal(c.video.paused, true);

  c.visible(true);
  await setImmediate();
  assert.equal(c.container.dataset.state, 'loading');
  assert.equal(c.button.hidden, false);
  c.presented.shift()();
  assert.equal(c.container.dataset.state, 'playing');

  c.button.dispatchEvent(new Event('click'));
  c.visible(false);
  c.visible(true);
  await setImmediate();
  assert.equal(c.container.dataset.state, 'paused');
  assert.equal(c.video.paused, true);
  assert.equal(c.requests.length, 1);
  c.button.dispatchEvent(new Event('click'));
  await setImmediate();
  c.presented.shift()();
  assert.equal(c.container.dataset.state, 'playing');
  c.cleanup();
});

test('poster first; visibility loads WebM once at the original speed', async () => {
  const c = setup();
  assert.deepEqual(c.requests, []);
  assert.equal(c.container.dataset.state, 'poster');
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/home/picker-circle-v2-loop-640.webm']);
  assert.equal(c.container.dataset.state, 'playing');
  assert.equal(c.video.playbackRate, 1);
  assert.equal(c.video.muted, true);
  c.cleanup();
});

test('unsupported WebM selects only MP4', async () => {
  const c = setup({ webm: false });
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/home/picker-circle-v2-loop-640.mp4']);
  assert.equal(c.container.dataset.state, 'playing');
  c.cleanup();
});

test('a WebM decode failure tries MP4; a second failure keeps the poster', async () => {
  const c = setup();
  c.visible(true);
  await setImmediate();
  c.error();
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/home/picker-circle-v2-loop-640.webm', '/assets/home/picker-circle-v2-loop-640.mp4']);
  assert.equal(c.container.dataset.state, 'playing');
  c.error();
  await setImmediate();
  assert.equal(c.container.dataset.state, 'error');
  assert.equal(c.video.src, '');
  c.hidden(true);
  c.hidden(false);
  assert.equal(c.requests.length, 2);
  c.cleanup();
});

test('autoplay denial leaves the poster without downloading another format', async () => {
  const c = setup({ denyPlay: true });
  c.visible(true);
  await setImmediate();
  assert.equal(c.container.dataset.state, 'blocked');
  assert.equal(c.video.src, '');
  c.hidden(true);
  c.hidden(false);
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/home/picker-circle-v2-loop-640.webm']);
  c.cleanup();
});

for (const preference of ['reduced', 'saveData']) {
  test(`${preference} prevents any automatic video download`, async () => {
    const c = setup({ [preference]: true });
    c.visible(true);
    await setImmediate();
    assert.deepEqual(c.requests, []);
    assert.equal(c.container.dataset.state, 'poster');
    const target = preference === 'reduced' ? c.motion : c.connection;
    const key = preference === 'reduced' ? 'matches' : 'saveData';
    target[key] = false;
    target.dispatchEvent(new Event('change'));
    await setImmediate();
    assert.equal(c.container.dataset.state, 'playing');
    target[key] = true;
    target.dispatchEvent(new Event('change'));
    assert.equal(c.container.dataset.state, 'poster');
    assert.equal(c.video.paused, true);
    assert.equal(c.video.src, '');
    c.cleanup();
  });
}

test('hidden tabs and offscreen videos pause and resume without a new download', async () => {
  const c = setup();
  c.hidden(true);
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, []);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.video.paused, false);
  c.hidden(true);
  assert.equal(c.video.paused, true);
  c.hidden(false);
  await setImmediate();
  c.visible(false);
  assert.equal(c.video.paused, true);
  c.visible(true);
  await setImmediate();
  assert.equal(c.video.paused, false);
  assert.equal(c.requests.length, 1);
  c.cleanup();
});

test('visibility changes while play is pending do not start hidden playback', async () => {
  const c = setup();
  c.visible(true);
  c.hidden(true);
  await setImmediate();
  assert.equal(c.video.playCalls, 0);
  assert.equal(c.video.paused, true);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.video.playCalls, 1);
  c.cleanup();
  c.hidden(true);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.container.dataset.state, 'poster');
  assert.equal(c.video.src, '');
  assert.equal(c.video.playCalls, 1);
});
