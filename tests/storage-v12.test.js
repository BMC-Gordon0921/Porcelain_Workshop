import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge,THUMB_LEN} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';

const clone = (value) => JSON.parse(JSON.stringify(value));
const restore = (data) => SculptureChallenge.restore(clone(data));
const thumb = (seed = 0) => Array.from({length: THUMB_LEN}, (_, i) => (i + seed) % 3);

function shape(c) { c.startStation('wheel'); c.beginStroke(); c.stroke(8, 40, 24, 40, 18, 'push', 2); c.finishStroke(); }
// v1.2.5 起单色釉单也要画一遍纹样（釉上彩单才是烧成后再画）。
function paint(c) { if (c.craft === 'onglaze') return; c.startStation('paint'); c.beginStroke(); c.stroke(45, 50, 60, 50, 4, 'paint', c.paintMaterial); c.finishStroke(); }
// 进窑前必须施釉：整器浸釉一次挂满。
function glaze(c) { assert.equal(c.startStation('glaze'), true); assert.equal(c.dipGlaze(), true); c.endStation(); }
function fire(c) { if (!c.hasGlaze) glaze(c); c.fire(); c.kiln.seconds = {perfect: 10, good: 1, fair: 1}; c.kiln.remaining = 0; c.finishFiring(); }
function pass(c) { c.collectClay(); shape(c); paint(c); c.piece.pixels = c.target.slice(); glaze(c); fire(c); return c.submit(); }

// 带进度的存档：一单通过 + 一级升级，够验证字段一致。
function progressed() {
  const c = new SculptureChallenge({tutorial: false});
  c.money = 500;
  pass(c);
  c.upgradeStation('clay');
  c.clock = {lastAt: 1_700_000_000_000};
  c.pieces = [{scene: 0, level: 1, score: 88.5, thumb: thumb(1), at: 1_700_000_000_000, variant: null}];
  return c;
}

test('旧 v9 存档缺 v1.2 字段：金币/进度/工坊等级/藏品一致，且不报错', () => {
  const c = progressed();
  const legacy = clone(c.serialize());
  delete legacy.clock; delete legacy.gallery; delete legacy.pieces;
  const d = restore(legacy);
  legacy.version = 9; // 真当 v9 老档喂进去
  assert.equal(restore(clone(legacy)).serialize().version, 11, '迁移后写回当前版本');
  assert.equal(d.money, c.money);
  assert.equal(d.scene, c.scene);
  assert.equal(d.level, c.level);
  assert.equal(d.phase, c.phase);
  assert.deepEqual(d.workshopLevels, c.workshopLevels);
  assert.deepEqual(d.shelf, c.shelf);
  assert.equal(d.results.length, c.results.length);
  assert.equal(d.clock.lastAt, 0, '缺时钟时回落成 0，不弹离线结算');
  assert.deepEqual(d.pieces, []);
  assert.deepEqual(d.gallery, [0, 0, 0, 0], '还没开过站 —— 四站都是 0');
});

test('旧档已开过的站，题签档位兜底为 1：缺字段和写成全 0 都不丢开站资格', () => {
  const c = new SculptureChallenge({tutorial: false});
  for (let i = 0; i < 3; i++) pass(c);                       // 三单通过才算开过站
  c.collection = [{scene: 0, id: 'blue-floral', product: '青花瓷'}];
  c.phase = 'crafted';

  const legacy = clone(c.serialize());
  delete legacy.gallery;                                     // v1.1.x 存下来的档：没有这个字段
  const fromLegacy = restore(legacy);
  assert.deepEqual(fromLegacy.gallery, [1, 0, 0, 0]);

  c.gallery = [0, 0, 0, 0];                                  // v1.2 存过一版但还没买过。
  const migrated = restore(c.serialize());
  assert.deepEqual(migrated.gallery, [1, 0, 0, 0], '兜底不会因为写过一串 0 就失效');
  assert.ok(migrated.isCollected(0));
  assert.equal(migrated.canSelectScene(0), true);

  c.gallery = [3, 0, 0, 0];                                  // 已买最高档不会被兜底降档。
  assert.deepEqual(restore(c.serialize()).gallery, [3, 0, 0, 0]);
});

test('pieces 逐项校验：坏条目只丢自己，重复的 scene:level 留最新', () => {
  const c = progressed();
  const save = clone(c.serialize());
  save.pieces = [
    {scene: 0, level: 1, score: 80, thumb: thumb(2), at: 1, variant: null},
    {scene: 0, level: 2, score: 90, thumb: thumb(3), at: 2, variant: null},
    {scene: 1, level: 9, score: 90, thumb: thumb(4), at: 3},        // level 越界
    {scene: 2, level: 1, score: 300, thumb: thumb(5), at: 4},       // 分数越界
    {scene: 3, level: 1, score: 90, thumb: [1, 2, 3], at: 5},       // 缩略图长度不对。
    {scene: 0, level: 1, score: 95.5, thumb: thumb(6), at: 6, variant: null}, // 与第 1 条同 key
  ];
  const d = restore(save);
  assert.equal(d.pieces.length, 2, '只留下两条合法作品（同 key 已去重）');
  assert.deepEqual(d.pieces.map(p => [p.scene, p.level]), [[0, 2], [0, 1]]);
  assert.equal(d.pieces.find(p => p.level === 1).score, 95.5, '同 key 保留最新那条');
  assert.equal(d.money, c.money, '坏作品不影响其余存档');
});

test('clock 与 gallery 的非法值只回落缺省，题签档位夹在 0–3', () => {
  const c = progressed();
  const save = clone(c.serialize());
  save.clock = {lastAt: Number.NaN};
  save.gallery = [9, -2, 'x', 2];
  const d = restore(save);
  assert.equal(d.clock.lastAt, 0);
  assert.deepEqual(d.gallery, [0, 0, 0, 2]);
  assert.equal(d.money, c.money, '不能整档判死');

  const broken = clone(c.serialize());
  broken.clock = {lastAt: -5};
  assert.equal(restore(broken).clock.lastAt, 0);
});

test('v1.2 新字段能完整往返，且不会把版本号写高', () => {
  const c = progressed();
  c.gallery = [2, 0, 1, 3];
  c.pieces[0].variant = {glaze: '祭红', seed: 7, strength: 0.6, zone: 'body', rarity: 'fine'};
  const save = clone(c.serialize());
  assert.equal(save.version, 11);
  const d = restore(save);
  assert.equal(d.clock.lastAt, c.clock.lastAt);
  assert.deepEqual(d.gallery, [2, 0, 1, 3]);
  assert.deepEqual(d.pieces.map(({shape, paint, ...rest}) => rest), c.pieces.map(({shape, paint, ...rest}) => rest));
  assert.ok(d.pieces[0].thumb.length === V12.showcase.thumb ** 2);
  assert.equal(restore(d.serialize()).pieces[0].variant.glaze, '祭红');
});
