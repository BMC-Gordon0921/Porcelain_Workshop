import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACES} from '../src/places.js';
import {PALETTE, createTarget, compareSculpture, SculptureChallenge, SIZE} from '../src/sculpture.js';
import {MATERIALS, MATERIAL_BY_ID, glazeIndexForSite, underglazeIndexOfSite, paletteForTarget, isGlaze, materialIndexOf, materialStep} from '../src/assets/data/materials.js';
import {PATTERNS} from '../src/assets/data/patterns.js';
import {craftOf, stepsOf, paintMaterialFor} from '../src/assets/data/orders.js';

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

test('同一站的目标用本站材料：单色釉是本站釉色的釉下料，釉下彩是钴料，换站不会串色', () => {
  // 釉下彩单：目标里的纹样是钴料，本站釉色不进目标（釉层另存）。
  const under = PATTERNS.find(p => p.scene === 2 && p.id === 's2-1-lotus-jar') || PATTERNS.find(p => p.scene === 2);
  const underSeen = new Set(createTarget(under.id, 2));
  assert.ok(underSeen.has(materialIndexOf('ug-cobalt')), '釉下彩的纹样必须是钴料');
  assert.ok(!underSeen.has(glazeIndexForSite(2)), '釉层不该画进目标像素');
  // v1.2.5 起单色釉单也要上色：目标里是「本站釉色」的釉下料（色值同釉色、材料号不同），换站必须换号。
  const mono = 's2-2-monk-cap-ewer';
  const monoSeen = new Set(createTarget(mono, 2));
  assert.ok(monoSeen.has(underglazeIndexOfSite(2)), '单色釉的目标里必须是本站釉色的釉下料');
  assert.ok(!monoSeen.has(underglazeIndexOfSite(0)), '不能出现别站的釉下料号');
  assert.ok(!monoSeen.has(glazeIndexForSite(2)), '釉层材料不进目标像素');
  assert.equal(createTarget(mono, 2).join(), createTarget(mono).join(), '默认场景取自订单本身');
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
  const cobalt = materialIndexOf('ug-cobalt'), red = materialIndexOf('og-red');
  const off = Uint8Array.from(target).map(v => (v === cobalt ? red : v));
  const swapped = compareSculpture(off, target);
  assert.equal(swapped.shape, 100, '形状分只看轮廓，不该被换色带走');
  assert.ok(swapped.paint < exact.paint, '换错材料必须扣上色分');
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
  assert.equal(back.serialize().version, 11);
});

test('釉上彩单的目标只有一支彩料：纹样里写的朱砂/翠绿一律并到本单主色', () => {
  const overglaze = PATTERNS.filter(p => craftOf(p.id) === 'onglaze');
  assert.equal(overglaze.length >= 1, true, '至少要有一单走釉上彩（同一次画完）');
  for (const pattern of overglaze) {
    const target = createTarget(pattern.id, pattern.scene);
    const used = new Set(target);
    used.delete(0);
    // 1.2.13：界面只给一支笔，目标就得是一支色；否则玩家画满也过不了上色这道闸。
    assert.deepEqual([...used].sort(), [1, materialIndexOf('ug-cobalt')], pattern.id + ' 用瓷白 + 本单主色');
    assert.equal(materialIndexOf('og-red'), 7);
    assert.equal(materialIndexOf('og-green'), 8);
    assert.ok(!used.has(materialIndexOf('og-red')), pattern.id + ' 的目标里不该再有朱砂');
    assert.ok(!used.has(materialIndexOf('og-green')), pattern.id + ' 的目标里不该再有翠绿');
    // 朱砂/翠绿仍登记为釉下彩材料，撤销/旧档回放不会崩。
    assert.equal(materialStep(materialIndexOf('og-red')), 'underglaze');
    assert.equal(materialStep(materialIndexOf('og-green')), 'underglaze');
    assert.deepEqual(stepsOf(pattern.id).map(s => s.step), ['shape', 'underglaze']);
    assert.equal(paintMaterialFor(pattern.id, pattern.scene), materialIndexOf('ug-cobalt'));
  }
  // 釉下彩单保持原样：青花一到两色，不含朱砂/翠绿。
  const cobalt = createTarget('s0-2-lotus-meiping', 0);
  assert.ok(new Set(cobalt).has(materialIndexOf('ug-cobalt')));
  assert.ok(!new Set(cobalt).has(materialIndexOf('og-red')));
  assert.equal(paintMaterialFor('s0-2-lotus-meiping', 0), materialIndexOf('ug-cobalt'));
});

test('评分细分按工序拆成形制/釉下彩/釉层（v1.2.6 没有独立的釉上彩层）', () => {
  const id = 's0-2-lotus-meiping';
  const target = createTarget(id, 0);
  const actual = target.slice();
  const glazeMask = actual.map(v => (v === 1 ? glazeIndexForSite(0) : 0));
  const perfect = compareSculpture(actual, target, {glaze: glazeMask});
  assert.equal(perfect.score, 100);
  assert.equal(perfect.layers.shape, 100);
  assert.equal(perfect.layers.underglaze, 100);
  assert.equal(perfect.layers.glaze, 100, '器形上的釉层覆盖满');
  assert.equal(perfect.layers.onglaze, null, '这一单没有釉上彩');

  // 只把青花画成朱红：形制不动，釉下彩细分掉分，釉层不受影响。
  const cobalt = materialIndexOf('ug-cobalt');
  const red = materialIndexOf('og-red');
  const swapped = actual.map(v => (v === cobalt ? red : v));
  const off = compareSculpture(swapped, target, {glaze: glazeMask});
  assert.equal(off.shape, 100);
  assert.equal(off.layers.underglaze, 0);
  assert.equal(off.layers.glaze, 100, '釉层按掩模算，与彩绘无关');
  assert.ok(off.paint < perfect.paint);

  // 釉层只盖一半时，釉层细分如实反映覆盖率。
  const half = glazeMask.map((v, i) => (Math.floor(i / SIZE) < 60 ? v : 0));
  assert.ok(compareSculpture(actual, target, {glaze: half}).layers.glaze < 100);
  // v1.2.5 取消「只看形制」的免评口径：缺彩绘不仅釉下彩细分归零，形制也会跟着掉（纹样也是轮廓的一部分）。
  const bald = compareSculpture(actual.map(v => (v === cobalt ? 0 : v)), target, {glaze: glazeMask});
  assert.equal(bald.layers.underglaze, 0, '釉下彩一点没画');
  assert.ok(bald.shape < perfect.shape, '纹样没了，形制分也会掉');
  assert.ok(bald.score < perfect.score);
  assert.equal(bald.passed, false, '缺彩绘交不了差');
});

// v1.2.4：施釉台已并入窑炉，入窑自动整器满釉，dip 的 Lv1/Lv2 档位不再进入游戏，
// 原来的两条「施釉台档位 / 施釉台升级」测试随之删除；满釉断言见 tests/steps.test.js。
