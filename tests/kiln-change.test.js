import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, compareSculpture, displayPixels, SIZE, KILN_HEX, VARIANT_SLOT} from '../src/sculpture.js';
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

// 釉上彩单：先烧一次，再画釉上彩，之后走工序必需的复烧（不改釉色，只把彩烧定在釉面上）。
function firedOnGlaze() {
  const c = new SculptureChallenge({tutorial: false});
  c.scene = 3;
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x + 15, 40, V12.handRadius.max, 'push');
  c.endStation();
  c.piece.pixels = c.target.slice();
  assert.equal(c.fire(), true);
  c.tick(12);
  c.startStation('paint');
  c.beginStroke();
  assert.equal(c.stroke(45, 50, 60, 50, 4, 'paint', c.paintMaterial), true);
  assert.equal(c.finishStroke(), true);
  return c;
}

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

test('display layer recolours only painted pixels, and only inside the zone', () => {
  const pixels = new Array(SIZE * SIZE).fill(0);
  pixels[10 * SIZE + 10] = 2; // 口沿附近的一笔主色
  pixels[90 * SIZE + 10] = 2; // 下半身的一笔主色
  pixels[90 * SIZE + 40] = 1; // 白色坯体
  const view = displayPixels(pixels, {glaze: '祭红', seed: 3, strength: 1, zone: 'body'});
  assert.equal(view.pixels[90 * SIZE + 10], VARIANT_SLOT, '下半身被窑变覆盖');
  assert.equal(view.pixels[10 * SIZE + 10], 2, '口沿之外保持原色');
  assert.equal(view.pixels[90 * SIZE + 40], 1, '白坯不染色');
  assert.equal(view.colors[VARIANT_SLOT], KILN_HEX.祭红);
  assert.ok(VARIANT_SLOT >= MATERIALS.length, '窑变槽不能与任何材料号撞车');
  assert.deepEqual(displayPixels(pixels, null), {pixels, colors: null});
});

// v1.2.5 回归：复烧时 kilnResult 还留着首烧的旧值，窑炉指针必须先看运行中的窑，否则会卡死在首烧进度。
test('the kiln pointer follows the running refire instead of the finished first firing', () => {
  const c = firedOnGlaze();
  const first = c.kilnResult.progress;
  assert.equal(c.kilnProgress(), first, '首烧结束后指针停在首烧结果');
  assert.equal(c.refire(), true);
  assert.ok(c.kiln, '复烧必须先建出一个运行中的窑');
  assert.equal(c.kilnProgress(), c.kiln.heat, '运行中的窑优先于旧的 kilnResult');
  assert.notEqual(c.kilnProgress(), first, '复烧期间不该再指向首烧的进度');
  const heat = c.kiln.heat;
  c.tick(3);
  assert.equal(c.kilnProgress(), c.kiln.heat);
  assert.notEqual(c.kiln.heat, heat, '窑内温度随烧制变化，指针跟着动');
});

// v1.2.5 回归：复烧烧完要换成新的 kilnResult（复烧结束 UI 靠对象身份判断完成）。
test('a finished refire parks the pointer on the new result', () => {
  const c = firedOnGlaze();
  const first = c.kilnResult;
  assert.equal(c.refire(), true);
  c.tick(12);
  assert.equal(c.kiln, null);
  assert.notEqual(c.kilnResult, first, '复烧写出新的 kilnResult');
  assert.equal(c.kilnResult.refired, true);
  assert.equal(c.kilnResult.firings, 2);
  assert.equal(c.kilnProgress(), c.kilnResult.progress, '烧完后指针停在新结果上');
  assert.equal(c.nextStation(), 'serve');
});
