import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeatureWheel } from '../src/javascripts/components/feature-wheel.js';

test('a strong horizontal swipe with several peaks advances only once', () => {
  const step = createFeatureWheel();
  const deltas = [80, 45, 20, 10, 7, 5, 3, 2, 2, 3, 68, 31, 20, 8, 2, 2, 1, 1, 1, 1, 60];
  assert.deepEqual(deltas.map((delta, i) => step(delta, i * 16)).filter(Boolean), [1]);
});

test('a long inertial tail and bounce keep the gesture locked until a pause', () => {
  const step = createFeatureWheel();
  assert.equal(step(-900, 0), -1);
  for (let time = 150; time <= 1200; time += 150) assert.equal(step(55, time), 0);
  assert.equal(step(55, 1450), 1);
  assert.equal(step(55, 1700), 1);
});

test('small movements accumulate within one gesture only', () => {
  const step = createFeatureWheel();
  assert.equal(step(30, 0), 0);
  assert.equal(step(25, 300), 0);
  assert.equal(step(-30, 310), 0);
  assert.equal(step(-43, 320), -1);
});

test('a diagonal tail keeps the lock but vertical scroll stays native', () => {
  const step = createFeatureWheel();
  assert.equal(step(1000, 0), 1);
  assert.equal(step(3, 140, 11), undefined);
  assert.equal(step(0, 290, 2), undefined);
  assert.equal(step(-74, 380, 6), 0);
  assert.equal(step(-60, 650, 6), -1);
});

test('vertical and diagonal motion does not accumulate toward a slide', () => {
  const step = createFeatureWheel();
  assert.equal(step(40, 0, 45), undefined);
  assert.equal(step(20, 10, 4), 0);
  assert.equal(step(30, 20, 5), 1);
});
