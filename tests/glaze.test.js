import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACES} from '../src/places.js';
import {PALETTE, createTarget, compareSculpture, SculptureChallenge, SIZE} from '../src/sculpture.js';
import {MATERIALS, MATERIAL_BY_ID, glazeIndexForSite, paletteForTarget, isGlaze} from '../src/assets/data/materials.js';
import {PATTERNS} from '../src/assets/data/patterns.js';

test('每个站点都有自己的釉色与名称', () => {
  for (const place of PLACES) {
    assert.match(place.color, /^#[0-9a-f]{6}$/i, place.id + ' 缺少站点色');
    assert.ok(place.glaze, place.id + ' 缺少釉色名');
  }
  assert.equal(new Set(PLACES.map(p => p.color)).size, PLACES.length);
});

test('材料登记表：下标稳定、id 唯一、站点釉色各占一号', () => {
  assert.equal(MATERIALS[0], null, '0 号必须是器外/无瓷');
  assert.equal(MATERIALS[1].id, 'body-white');
  const ids = MATERIALS.filter(Boolean).map(m => m.id);
  assert.equal(new Set(ids).size, ids.length, '材料 id 必须唯一');
  for (let scene = 0; scene < PLACES.length; scene++) {
    const index = glazeIndexForSite(scene);
    assert.ok(isGlaze(index), 'scene ' + scene + ' 没有可用的釉料材料号');
    assert.equal(MATERIALS[index].hex, PLACES[scene].color, '色值必须来自地点数据');
    assert.equal(PALETTE[index], PLACES[scene].color);
  }
  assert.equal(glazeIndexForSite('imperial'), glazeIndexForSite(2), '地点 id 与序号指向同一材料');
  assert.equal(MATERIAL_BY_ID['glaze-taoxichuan'].index, glazeIndexForSite(3));
});

test('同一站的订单目标用本站釉料号，换站不会串色', () => {
  const pattern = PATTERNS.find(p => p.scene === 2);
  const target = createTarget(pattern.id);
  const seen = new Set(target);
  assert.ok(seen.has(glazeIndexForSite(2)), '目标里必须出现本站釉料号');
  assert.ok(!seen.has(glazeIndexForSite(0)), '不能出现别站的釉料号');
  assert.equal(createTarget(pattern.id, 2).join(), target.join(), '默认场景取自订单本身');
});

test('色板 = 目标里真正出现的材料，任一笔都画得出来', () => {
  for (const pattern of PATTERNS) {
    const target = createTarget(pattern.id, pattern.scene);
    const palette = paletteForTarget(target);
    const inTarget = new Set([...target].filter(Boolean));
    assert.deepEqual(palette.map(m => m.index).sort((a, b) => a - b), [...inTarget].sort((a, b) => a - b), pattern.id + ' 色板与目标材料不一致');
    // 单色釉件的目标里只有一种材料，是合法的（整器罩同一种釉）。
    assert.ok(palette.length >= 1, pattern.id + ' 色板为空');
    assert.ok(palette.every(m => /^#[0-9a-f]{6}$/i.test(m.hex)), pattern.id + ' 色板里有无效色值');
  }
});

test('评分按材料类别算：多刷目标里没有的釉料要扣分', () => {
  const pattern = PATTERNS.find(p => p.scene === 1);
  const target = createTarget(pattern.id, 1);
  const exact = compareSculpture(target, target);
  assert.equal(exact.paint, 100);
  const off = Uint8Array.from(target).map(v => (v === glazeIndexForSite(1) ? glazeIndexForSite(3) : v));
  const swapped = compareSculpture(off, target);
  assert.equal(swapped.shape, 100, '形状分只看轮廓，不该被换色带走');
  assert.ok(swapped.paint < exact.paint, '换错釉料必须扣上色分');
});

test('旧档里「主色 2」按各站重映射：博物馆的活回到影青，不是赭石', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.scene = 1;
  c.piece = null; c.newPiece(); c.collectClay();
  c.startStation('wheel'); c.beginStroke(); c.stroke(8, 40, 24, 40, 18, 'push', 2); c.finishStroke();
  c.startStation('paint'); c.beginStroke(); c.stroke(40, 50, 70, 50, 5, 'paint', glazeIndexForSite(1)); c.finishStroke();
  const old = c.serialize();
  // 当成 v9 老档：那时釉位只有一个 2 号，古窑与博物馆都是它。
  old.version = 9;
  old.pixels = Array.from(old.pixels, v => (v === glazeIndexForSite(1) ? 2 : v));
  old.sceneProgress[1].pixels = Array.from(old.sceneProgress[1].pixels, v => (v === glazeIndexForSite(1) ? 2 : v));
  const back = SculptureChallenge.restore(JSON.parse(JSON.stringify(old)));
  const ys = new Set(back.piece.pixels);
  assert.ok(ys.has(glazeIndexForSite(1)), '迁移后博物馆件应当是影青釉（3 号）');
  assert.ok(!ys.has(glazeIndexForSite(0)), '不能被写成古窑的赭石（2 号）');
  assert.equal(back.serialize().version, 10);
});
