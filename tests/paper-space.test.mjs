import assert from 'node:assert/strict';
import test from 'node:test';
import { blocksLane, nearestFreeTop, overlaps, paperCrossings, passerLanes } from '../src/javascripts/animation/paper-space.js';

const paper = { width: 400, height: 900 };
const settings = { wanted: 108, minimum: 32, random: () => .5 };

test('crossings span both edges and use the whole rectangle of each image as an obstacle', () => {
  const image = { x1: 120, x2: 300, y1: 200, y2: 550 };
  const cards = { x1: 0, x2: 400, y1: 770, y2: 900 };
  const heading = { x1: 20, x2: 350, y1: 95, y2: 125 };
  const lanes = paperCrossings(paper, [image, cards], [heading], settings);

  assert.equal(lanes.length, 2);
  assert.equal(lanes[0].crossesText, true);
  assert.ok(overlaps(lanes[0], heading));
  for (const lane of lanes) {
    assert.deepEqual([lane.x1, lane.x2], [0, paper.width]);
    assert.ok(!overlaps(lane, image) && !overlaps(lane, cards));
  }
});

test('the stone crosses behind a card and stops where the entire button is exposed', () => {
  const card = { x1: 195, x2: 400, y1: 0, y2: 900 };
  const lanes = paperCrossings(paper, [], [], { ...settings, cards: [card] });
  assert.ok(lanes.length);
  for (const lane of lanes) {
    assert.ok(overlaps(lane, card));
    assert.ok(lane.stop >= 0 && lane.stop + lane.size <= card.x1);
  }
  const covered = { ...card, x1: 0 };
  assert.deepEqual(paperCrossings(paper, [], [], { ...settings, cards: [covered] }), []);
});

test('a pinned image can rule out a crossing and the remaining lane fits in the visible window', () => {
  const portrait = { x1: 40, x2: 225, y1: 160, y2: 680 };
  assert.deepEqual(paperCrossings(paper, [portrait], [], { ...settings, from: 220, to: 680 }), []);

  const lanes = paperCrossings(paper, [portrait], [], { ...settings, from: 540, to: 810 });
  assert.equal(lanes.length, 1);
  assert.ok(lanes[0].y1 >= portrait.y2 && lanes[0].y2 <= 810);
});

test('a shifted obstacle moves a live sprite to the nearest free row at its current x', () => {
  const actor = { x1: 30, x2: 100, y1: 135, y2: 205 };
  const portrait = { x1: 20, x2: 220, y1: 120, y2: 190 };
  const rightSheet = { x1: 220, x2: 400, y1: 190, y2: 420 };
  assert.equal(nearestFreeTop(actor, [rightSheet, portrait], 60, 420), 190);
  assert.equal(nearestFreeTop(actor, [rightSheet, portrait], 60, 240), undefined);
  assert.equal(nearestFreeTop(actor, [rightSheet], 60, 420), actor.y1);
});

test('only the caterpillar and moth cross a fully covered sheet, with the larger caterpillar on both axes', () => {
  for (const [width, size, mothSize] of [[320, 289, 108], [390, 352, 108], [768, 440, 108], [1440, 602, 170], [1920, 704, 170]]) {
    const card = { x1: 0, x2: width, y1: 0, y2: 900 };
    for (const angled of [false, true]) {
      const { caterpillar, moth, ground } = passerLanes({ width, height: 900 }, [], {
        cards: [card], angled, random: () => .5,
      });
      assert.ok(overlaps(caterpillar[0], card) && overlaps(moth[0], card));
      assert.deepEqual(ground, []);
      assert.equal(Boolean(caterpillar[0].slant), angled);
      assert.equal(caterpillar[0].size, size);
      assert.equal(moth[0].size, mothSize);
    }
  }
});

test('a half-width form lets small visitors pass behind it and over the introduction beside it', () => {
  const form = { x1: 720, x2: 1416, y1: 0, y2: 400 };
  const paths = passerLanes({ width: 1440, height: 400 }, [], { cards: [form], controls: [form] });
  assert.ok(paths.ground.some((lane) => overlaps(lane, form)));
  assert.deepEqual(paths.caterpillar, []);
  assert.deepEqual(paths.moth, []);
});

test('a narrow clearance cannot shrink the caterpillar, but lets smaller passers duck behind cards', () => {
  const cards = [
    { x1: 16, x2: 384, y1: 0, y2: 280 },
    { x1: 16, x2: 384, y1: 300, y2: 900 },
  ];
  const paths = passerLanes(paper, [], { cards, from: 220, to: 355 });
  assert.deepEqual(paths.caterpillar, []);
  const [lane] = paths.ground;
  assert.ok(cards.every((card) => overlaps(card, lane)));
  assert.equal((lane.y1 + lane.y2) / 2, 290);
});

test('vertical and steep diagonal routes keep their full swept width clear of buttons', () => {
  const bounds = { width: 1440, height: 2400 };
  const button = { x1: 1050, x2: 1200, y1: 825, y2: 865 };
  const options = { angled: true, controls: [button], from: 400, to: 1250 };
  for (const value of [.16, .5, .82]) {
    const { caterpillar, moth } = passerLanes(bounds, [], { ...options, random: () => value });
    for (const lane of [caterpillar[0], moth[0]]) {
      assert.deepEqual([lane.y1, lane.y2], [400, 1250]);
      assert.equal(blocksLane(lane, button), false);
      const { x, slope, margin } = lane.slant;
      const edge = x + slope * 400 + margin;
      assert.ok(blocksLane(lane, { x1: edge - 1, x2: edge + 1, y1: 800, y2: 801 }));
    }
  }
});

test('paths vary between encounters and respect standalone artwork and the visible window', () => {
  const portrait = { x1: 0, x2: 400, y1: 360, y2: 580 };
  const starts = new Set();
  for (const value of [.02, .44, .99]) {
    const paths = passerLanes(paper, [portrait], { angled: true, from: 85, to: 830, random: () => value });
    for (const lane of Object.values(paths).flat()) {
      assert.ok(lane.y1 >= 85 && lane.y2 <= 830);
      assert.ok(!blocksLane(lane, portrait));
    }
    starts.add(paths.caterpillar[0].y1);
  }
  assert.equal(starts.size, 3);
});
