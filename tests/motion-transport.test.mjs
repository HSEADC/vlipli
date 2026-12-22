import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotionTransport } from '../src/javascripts/pages/motion-transport.js';

class Video extends EventTarget {
  constructor() {
    super(); this.attrs = new Map(); this.loads = []; this.plays = 0; this.paused = true;
    this.currentTime = 0; this.duration = NaN; this.ended = false; this.loop = true; this.error = null; this.outcomes = [];
  }
  set src(value) { this.attrs.set('src', value); }
  get src() { return this.attrs.get('src'); }
  hasAttribute(name) { return this.attrs.has(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  load() { this.loads.push(this.src); this.currentTime = 0; this.duration = NaN; this.error = null; }
  metadata() { this.duration = 3; this.dispatchEvent(new Event('loadedmetadata')); }
  pause() { this.paused = true; }
  play() {
    this.plays += 1;
    const outcome = this.outcomes.shift();
    if (outcome) return outcome(this);
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  }
  fail() { this.error = { code: 3 }; this.dispatchEvent(new Event('error')); }
}
const settle = () => new Promise((resolve) => setImmediate(resolve));
function setup(options = {}) {
  const video = new Video(); const states = [];
  const player = createMotionTransport(video, { ...options, onState: (state) => states.push(state) });
  player.setSources(['plant.webm', 'plant.mp4']);
  return { video, player, states };
}

test('nothing downloads before explicit play; repeated play does not double-start', async () => {
  const { video, player } = setup();
  assert.deepEqual(video.loads, []); assert.equal(video.plays, 0);
  player.play(); player.play(); await settle();
  assert.deepEqual(video.loads, ['plant.webm']); assert.equal(video.plays, 1);
  assert.equal(player.state, 'playing'); assert.equal(video.muted, true);
});

test('reduced motion or hidden/offscreen policy prevents load and playback', async () => {
  const { video, player } = setup({ canPlay: () => false });
  player.play(); await settle();
  assert.deepEqual(video.loads, []); assert.equal(video.plays, 0); assert.equal(player.state, 'static');
});

test('leaving an idle player offscreen does not announce a paused animation', () => {
  const { video, player, states } = setup();
  player.pause();
  assert.equal(player.state, 'idle'); assert.deepEqual(video.loads, []);
  assert.deepEqual(states, ['idle']);
});

test('decode failure falls back once to MP4, then keeps a recoverable poster error', async () => {
  const { video, player } = setup(); player.play(); await settle();
  video.fail(); await settle();
  assert.equal(video.src, 'plant.mp4'); assert.equal(player.state, 'playing');
  video.fail(); await settle();
  assert.equal(player.state, 'error'); assert.equal(video.src, undefined);
  assert.deepEqual(video.loads.filter(Boolean), ['plant.webm', 'plant.mp4']);
});

test('NotSupportedError advances formats; denied play does not load another format', async () => {
  const first = setup();
  first.video.outcomes.push(() => Promise.reject(Object.assign(new Error(), { name: 'NotSupportedError' })));
  first.player.play(); await settle();
  assert.equal(first.video.src, 'plant.mp4'); assert.equal(first.player.state, 'playing');
  const second = setup();
  second.video.outcomes.push(() => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })));
  second.player.play(); await settle();
  assert.equal(second.player.state, 'blocked');
  assert.deepEqual(second.video.loads.filter(Boolean), ['plant.webm']);
});

test('pause during a pending play prevents a late playing event from restarting', async () => {
  const { video, player } = setup(); let finish;
  video.outcomes.push((v) => new Promise((resolve) => { finish = () => { v.paused = false; v.dispatchEvent(new Event('playing')); resolve(); }; }));
  player.play(); await settle(); player.pause(); finish(); await settle();
  assert.equal(video.paused, true); assert.equal(player.state, 'paused');
});

test('changing plant cancels an outstanding play and does not preload the new one', async () => {
  const { video, player } = setup(); let finish;
  video.outcomes.push((v) => new Promise((resolve) => { finish = () => { v.paused = false; v.dispatchEvent(new Event('playing')); resolve(); }; }));
  player.play(); await settle(); player.setSources(['new.webm']); finish(); await settle();
  assert.equal(video.src, undefined); assert.equal(video.paused, true); assert.equal(player.state, 'idle');
  assert.deepEqual(video.loads.filter(Boolean), ['plant.webm']);
});

test('frame stepping before metadata stores position without fetching a video', async () => {
  const { video, player } = setup();
  player.seek(17 / 12); assert.deepEqual(video.loads, []);
  player.play(); await settle(); video.metadata();
  assert.equal(video.currentTime, 17 / 12);
});

test('pause preserves position for resume; a paused decode error reveals the poster', async () => {
  const { video, player } = setup(); player.play(); await settle(); video.metadata();
  video.currentTime = 1.25; player.pause(); player.play(); await settle();
  assert.equal(video.currentTime, 1.25);
  player.pause(); video.fail(); await settle();
  assert.equal(player.state, 'idle'); assert.equal(video.src, undefined);
});

test('one-shot completion resets the next gesture to its beginning', async () => {
  const { video, player } = setup(); player.play(); await settle(); video.metadata();
  video.loop = false; video.currentTime = 3; video.ended = true;
  video.dispatchEvent(new Event('ended'));
  assert.equal(player.state, 'ended'); player.play(); await settle();
  assert.equal(video.currentTime, 0);
});

test('destroy releases media and blocks subsequent play', async () => {
  const { video, player } = setup(); player.play(); await settle(); player.destroy(); player.play();
  assert.equal(video.src, undefined); assert.equal(video.paused, true); assert.equal(video.plays, 1);
});
