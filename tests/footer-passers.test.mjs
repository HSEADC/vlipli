import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advancePasser, arrangePassers } from '../src/javascripts/animation/footer-passers.js';
import { characters, pressPose } from '../src/javascripts/animation/paper-passers.js';
import { overlaps, randomFor } from '../src/javascripts/animation/paper-space.js';

const names = Object.keys(characters).filter((name) => characters[name].label);

test('footer actors leave room for the links, logo, actions and each other as they move', () => {
  for (const width of [320, 390, 768, 1440, 1920]) {
    const height = Math.min(336, Math.max(192, width * .19)) - 6;
    const controls = [
      { x1: 8, x2: width < 960 ? 172 : 244, y1: 6, y2: height - 6 },
      { x1: width - 142, x2: width, y1: height - 60, y2: height },
      width < 544
        ? { x1: width - 136, x2: width, y1: 4, y2: 72 }
        : { x1: width * .41, x2: width * .59, y1: height * .25, y2: height * .75 },
    ];
    const scene = arrangePassers({ width, height }, controls, names, randomFor(width));
    assert.ok(scene.actors.length >= Math.floor(width / 110), 'enough figures at ' + width);
    if (width >= 768) assert.equal(new Set(scene.actors.map((actor) => actor.name)).size, names.length);
    for (let step = 0; step < 240; step++) {
      const occupied = [...controls];
      for (const actor of scene.actors) {
        advancePasser(scene, actor, 40);
        const { x, y, size } = actor;
        const box = { x1: x, y1: y, x2: x + size, y2: y + size };
        assert.ok(size >= 44 && x >= 0 && y >= 0 && box.x2 <= width && box.y2 <= height);
        assert.ok(!occupied.some((other) => overlaps(box, other)));
        occupied.push(box);
      }
    }
  }
});

test('a closed footer leaves the navigation alone', () => {
  const controls = [{ x1: 0, x2: 320, y1: 0, y2: 190 }];
  assert.equal(arrangePassers({ width: 320, height: 190 }, controls, names).actors.length, 0);
});

test('pressing a character uses four sculpted poses and then releases it', () => {
  assert.deepEqual([0, 38, 2537, 2538, 2743, 3038].map(pressPose), [4, 5, 5, 6, 7, null]);
});
