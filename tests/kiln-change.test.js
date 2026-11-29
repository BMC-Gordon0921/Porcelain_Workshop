import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, compareSculpture, displayPixels, SIZE, KILN_HEX, VARIANT_SLOT} from '../src/sculpture.js';
import {MATERIALS} from '../src/assets/data/materials.js';
import {CAMPAIGN_PRESETS} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';

// 一单做到能入窑：推泥、施釉（第一单是单色釉，没有彩绘工序）、第一次烧完。
function fired(record = true) {
  const c = new SculptureChallenge({tutorial: false});
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x + 15, 40, V12.handRadius.max, 'push');
  c.endStation();
  c.startStation('glaze');
  c.dipGlaze();
  c.endStation();
  c.fire();
  c.tick(12);
  if (record) c.money = 0;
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
  // 单色釉单按形制评分（与 submit 同一口径），窑变前后必须一模一样。
  const options = c.craft === 'monochrome' ? {classes: []} : undefined;
  const before = compareSculpture(c.piece.pixels, c.target, options);
  const pixels = c.piece.pixels.slice();
  c.fire('normal', {second: true, glaze: 'flare', zone: 'front'});
  c.tick(12);
  assert.deepEqual(c.piece.pixels, pixels, '窑变不改像素');
  const after = compareSculpture(c.piece.pixels, c.target, options);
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
