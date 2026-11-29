import test from 'node:test';
import assert from 'node:assert/strict';
import {ATLAS_PAGES, isUnlocked, unlockedCount, pageFor, diffLine, pageView} from '../src/atlas.js';

const keys = pages => [...new Set(pages.map(p => `${p.scene}:${p.level}`))].sort();

test('atlas covers all 12 orders (4 scenes x 3 levels) exactly once', () => {
  assert.equal(ATLAS_PAGES.length, 12);
  const want = [];
  for (let scene = 0; scene < 4; scene++) for (let level = 1; level <= 3; level++) want.push(`${scene}:${level}`);
  assert.deepEqual(keys(ATLAS_PAGES), want.sort());
});

test('every page carries a non-empty source line and a drawer text of at least 120 characters', () => {
  for (const page of ATLAS_PAGES) {
    assert.ok(page.pattern?.zh && page.pattern?.en, `${page.id} pattern`);
    assert.ok(page.term?.zh && page.term?.en, `${page.id} term`);
    assert.ok(page.compare?.zh && page.compare?.en, `${page.id} compare`);
    assert.ok(page.artifacts.length >= 2 && page.artifacts.length <= 3, `${page.id} artifact count`);
    for (const artifact of page.artifacts) {
      assert.ok(artifact.source?.zh?.trim(), `${page.id} / ${artifact.name.zh} source zh`);
      assert.ok(artifact.source?.en?.trim(), `${page.id} / ${artifact.name.en} source en`);
      assert.ok(artifact.summary.zh.length >= 120, `${page.id} / ${artifact.name.zh} zh drawer text`);
      assert.ok(artifact.summary.en.length >= 100, `${page.id} / ${artifact.name.en} en drawer text`);
    }
  }
});

test('pages unlock only from pieces you actually kept', () => {
  const piece = {scene: 1, level: 2, score: 83.4, shape: 80.2, paint: 89.1, thumb: []};
  assert.equal(unlockedCount([]), 0);
  assert.equal(unlockedCount([piece]), 1);
  assert.equal(isUnlocked(pageFor(1, 2), [piece]), true);
  assert.equal(isUnlocked(pageFor(1, 3), [piece]), false);
  assert.equal(isUnlocked(pageFor(0, 2), [piece]), false);
});

test('the diff line reads the real shape and paint of your own piece', () => {
  const page = pageFor(2, 1);
  assert.equal(diffLine(page, null), null);
  const diff = diffLine(page, {scene: 2, level: 1, score: 76.55, shape: 71.234, paint: 86.4});
  assert.deepEqual(diff, {score: 76.6, shape: 71.2, paint: 86.4, compare: page.compare});
  const sparse = diffLine(page, {scene: 2, level: 1, score: 70, shape: null, paint: null});
  assert.deepEqual([sparse.shape, sparse.paint], [null, null]);
  const view = pageView(page, [{scene: 2, level: 1, score: 70, shape: 60, paint: 88, thumb: []}]);
  assert.equal(view.unlocked, true);
  assert.equal(view.piece.score, 70);
});
