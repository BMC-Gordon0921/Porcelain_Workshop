import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, compareSculpture, SIZE, KILN_HEX, packArt, unpackArt} from '../src/sculpture.js';
import {MATERIALS} from '../src/assets/data/materials.js';
import {CAMPAIGN_PRESETS} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';

// 一单做到能入窑：推泥、画纹样（v1.2.5 起单色釉单也要上色）、施釉、第一次烧完。
function fired(record = true) {
  const c = new SculptureChallenge({tutorial: false});
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x + 15, 40, V12.handRadius.max, 'push');
  c.endStation();
  // 单色釉单的首烧也要纹样：形制仍是手推的，纹样直接按目标补上（上色台本身由别的用例覆盖）。
  c.piece.pixels = c.target.map((v, i) => (v > 1 ? v : c.piece.pixels[i]));
  c.startStation('glaze');
  c.dipGlaze();
  c.endStation();
  c.fire();
  c.tick(12);
  if (record) c.money = 0;
  return c;
}

// 第二次入窑只为窑变（v1.2.6 没有工序复烧），所以任何一件烧成的作品都能拿来做指针回归。

test('a second firing narrows the band by the configured factor and costs nothing', () => {
  const c = fired();
  assert.equal(c.kilnResult.firings, 1);
  assert.ok(c.canRefire());
  const money = c.money;
  assert.equal(c.fire('normal', {second: true, glaze: 'sacrificial', zone: 'back'}), true);
  assert.equal(c.money, money, '二次入窑 0 币');
  assert.ok(Math.abs(c.kiln.bands.perfect - c.kilnResult.zones.perfect * V12.kiln.bandFactor) < 1e-9);
  c.tick(12);
  assert.equal(c.kilnResult.firings, 2);
});

test('a piece fires at most twice', () => {
  const c = fired();
  c.fire('normal', {second: true, glaze: 'qingbai', zone: 'middle'});
  c.tick(12);
  assert.equal(c.canRefire(), false);
  assert.equal(c.fire('normal', {second: true}), false);
});

test('the kiln change never touches score, shape or paint (A7)', () => {
  const c = fired();
  // 与 submit 同一口径（形制 + 上色，v1.2.5 起单色釉单也计上色），窑变前后必须一模一样。
  const before = compareSculpture(c.piece.pixels, c.target);
  const pixels = c.piece.pixels.slice();
  c.fire('normal', {second: true, glaze: 'flare', zone: 'front'});
  c.tick(12);
  assert.deepEqual(c.piece.pixels, pixels, '窑变不改像素');
  const after = compareSculpture(c.piece.pixels, c.target);
  assert.deepEqual(after, before);
  const result = c.submit();
  assert.equal(result.score, before.score);
  assert.equal(result.variant === undefined, true, 'variant 挂在 kiln 上，不覆盖分数');
  assert.ok(result.kiln.firings === 2);
});

test('a failed second firing keeps the first color and the piece (A8)', () => {
  const c = fired();
  const first = {glaze: '祭红', seed: 7, strength: 0.8, zone: 'body', rarity: 'fine'};
  let failed = null;
  for (let seed = 1; seed < 400 && !failed; seed++) {
    const got = c.rollKilnVariant({ratio: 0, seed, glaze: 'flare', zone: 'middle', previous: {variant: first}});
    if (got?.failed) failed = got;
  }
  assert.ok(failed, '低成功率釉料在冷火下总有失败');
  assert.equal(failed.glaze, '祭红', '失败回退第一次的颜色');
  assert.equal(failed.rarity, 'fine');
  // 第一次没窑变时，失败就是没有窑变，不会凭空造一个颜色
  let empty = null;
  for (let seed = 1; seed < 400 && !empty; seed++) {
    const got = c.rollKilnVariant({ratio: 0, seed, glaze: 'flare', zone: 'middle', previous: null});
    if (got === null) empty = 'none';
  }
  assert.equal(empty, 'none');
});

// v1.2.9：窑变只加釉面（釉膜/流光/开片由 drawSculpture 现画），像素一个不动。
// 旧实现把釉料像素随机重染成窑变色，玩家的彩绘被打成麻点、缩略图认不出，这里钉住「不许再改像素」。
test('a kiln change never repaints the artwork, it only adds a glaze layer', () => {
  const c = fired();
  c.fire('normal', {second: true, glaze: 'sacrificial', zone: 'back'});
  const before = c.piece.pixels.slice();
  c.tick(12);
  const variant = c.kilnResult.variant;
  assert.ok(variant, '二次入窑会掷出窑变');
  assert.deepEqual(c.piece.pixels, before, '窑变不改动作品像素');
  assert.equal(typeof KILN_HEX[variant.glaze], 'string', '窑变色卡里有这一种釉');
  // 缩略图存档只在读取时还原，像素原样保留：柜子里看到的还是玩家画的那一件。
  const thumb = [...c.piece.pixels].map(v => v > 1 ? v : 0);
  assert.deepEqual(unpackArt(packArt(thumb), SIZE * SIZE), thumb);
});

// v1.2.5 回归（v1.2.6 改走窑变路径）：第二次入窑时 kilnResult 还留着首烧的旧值，
// 窑炉指针必须先看运行中的窑，否则会卡死在首烧进度。
test('the kiln pointer follows the running second firing instead of the finished first one', () => {
  const c = fired();
  const first = c.kilnResult.progress;
  assert.equal(c.kilnProgress(), first, '首烧结束后指针停在首烧结果');
  assert.equal(c.canRefire(), true);
  assert.equal(c.fire('normal', {second: true, glaze: 'sacrificial', zone: 'back'}), true);
  assert.ok(c.kiln, '第二次入窑必须先建出一个运行中的窑');
  assert.equal(c.kilnProgress(), c.kiln.heat, '运行中的窑优先于旧的 kilnResult');
  assert.notEqual(c.kilnProgress(), first, '烧制期间不该再指向首烧的进度');
  const heat = c.kiln.heat;
  c.tick(3);
  assert.equal(c.kilnProgress(), c.kiln.heat);
  assert.notEqual(c.kiln.heat, heat, '窑内温度随烧制变化，指针跟着动');
});

// v1.2.5 回归（v1.2.6 改走窑变路径）：第二次烧完要换成新的 kilnResult（UI 靠对象身份判断完成）。
test('a finished second firing parks the pointer on the new result', () => {
  const c = fired();
  const first = c.kilnResult;
  assert.equal(c.fire('normal', {second: true, glaze: 'sacrificial', zone: 'back'}), true);
  c.tick(12);
  assert.equal(c.kiln, null);
  assert.notEqual(c.kilnResult, first, '第二次入窑写出新的 kilnResult');
  assert.equal(c.kilnResult.firings, 2);
  assert.ok(c.kilnResult.variant, '窑变结果挂在新的 kilnResult 上');
  assert.equal(c.kilnProgress(), c.kilnResult.progress, '烧完后指针停在新结果上');
  assert.equal(c.nextStation(), 'serve');
  assert.equal(c.canRefire(), false, '一件最多两次入窑');
});
