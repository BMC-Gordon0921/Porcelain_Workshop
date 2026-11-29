import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACES} from '../src/places.js';
import {PALETTE, createTarget, compareSculpture, SculptureChallenge, SIZE} from '../src/sculpture.js';
import {MATERIALS, MATERIAL_BY_ID, glazeIndexForSite, paletteForTarget, isGlaze, materialIndexOf} from '../src/assets/data/materials.js';
import {PATTERNS} from '../src/assets/data/patterns.js';
import {craftOf, stepsOf} from '../src/assets/data/orders.js';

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

test('同一站的目标用本站材料：单色釉是本站釉色，釉下彩是钴料，换站不会串色', () => {
  // 釉下彩单：目标里的纹样是钴料，本站釉色不进目标（釉层另存）。
  const under = PATTERNS.find(p => p.scene === 2 && p.id === 's2-1-lotus-jar') || PATTERNS.find(p => p.scene === 2);
  const underSeen = new Set(createTarget(under.id, 2));
  assert.ok(underSeen.has(materialIndexOf('ug-cobalt')), '釉下彩的纹样必须是钴料');
  assert.ok(!underSeen.has(glazeIndexForSite(2)), '釉层不该画进目标像素');
  // 单色釉单：整器就是本站釉色，换站必须换色。
  const mono = 's2-2-monk-cap-ewer';
  const monoSeen = new Set(createTarget(mono, 2));
  assert.ok(monoSeen.has(glazeIndexForSite(2)), '单色釉的目标里必须出现本站釉料号');
  assert.ok(!monoSeen.has(glazeIndexForSite(0)), '不能出现别站的釉料号');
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

test('釉上彩单的目标只用釉上彩颜料，釉下彩单仍是青花', () => {
  const overglaze = PATTERNS.filter(p => craftOf(p.id) === 'onglaze');
  assert.equal(overglaze.length, 2, '目前是贴花瓷盘与粉彩瓶');
  for (const pattern of overglaze) {
    const target = createTarget(pattern.id, pattern.scene);
    const used = new Set(target);
    used.delete(0);
    assert.deepEqual([...used].sort(), [1, 7, 8], pattern.id + ' 只该用瓷白/釉上朱红/釉上翠绿');
    assert.equal(materialIndexOf('og-red'), 7);
    assert.equal(materialIndexOf('og-green'), 8);
    assert.ok(!used.has(materialIndexOf('ug-cobalt')), pattern.id + ' 不该再要釉下青花');
    // 工序表里没有釉下彩这一步，所以对上色台的要求落在 onglaze 上。
    assert.deepEqual(stepsOf(pattern.id).map(s => s.step), ['shape', 'glaze', 'onglaze']);
  }
  // 釉下彩单保持原样：青花一到两色，不含釉上彩颜料。
  const cobalt = createTarget('s0-2-lotus-meiping', 0);
  assert.ok(new Set(cobalt).has(materialIndexOf('ug-cobalt')));
  assert.ok(!new Set(cobalt).has(materialIndexOf('og-red')));
});

test('评分细分按工序拆成形制/釉下彩/釉层/釉上彩', () => {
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
  // shapeOnly 的老口径不变：classes 传空数组时 paint 回落到形制分。
  const shapeOnly = compareSculpture(actual, target, {classes: []});
  assert.equal(shapeOnly.paint, shapeOnly.shape);
  assert.equal(shapeOnly.score, 100);
});

test('施釉台 Lv2 起整器满釉，Lv1 会留口沿与圈足', () => {
  const build = (level) => {
    const c = new SculptureChallenge({tutorial: false});
    c.scene = 0;
    c.level = 0;
    c.piece = null;
    c.newPiece();
    c.collectClay();
    c.workshopLevels[c.scene].glaze = level;
    c.startStation('wheel');
    let x = 0;
    while (!c.piece.pixels[40 * SIZE + x]) x++;
    c.stroke(x - 1, 40, x - 11, 40, 34, 'push');
    c.endStation();
    c.startStation('glaze');
    assert.equal(c.dipGlaze(), true);
    c.endStation();
    return c;
  };
  const lv1 = build(1);
  const lv2 = build(2);
  assert.ok(lv1.glazeCoverage() >= 0.9, 'Lv1 也得过九成这条线');
  assert.ok(lv1.glazeCoverage() < 0.995, 'Lv1 留出缺口，肉眼能看出没挂满');
  assert.equal(lv2.glazeCoverage(), 1, 'Lv2 起整器满釉');
  assert.ok(lv1.hasGlaze && lv2.hasGlaze);
});

test('施釉台升级走既有升级通道：花钱升到 Lv2 就整器满釉', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.scene = 0;
  c.level = 0;
  c.piece = null;
  c.newPiece();
  c.money = 500;
  assert.equal(c.stationLevel('glaze'), 1);
  assert.equal(c.upgradeStation('glaze', 1), true);
  assert.equal(c.stationLevel('glaze'), 2);
  assert.equal(c.money, 400, '升级扣的是既有升级通道的价');
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x - 11, 40, 34, 'push');
  c.endStation();
  c.startStation('glaze');
  assert.equal(c.dipGlaze(), true);
  assert.equal(c.glazeCoverage(), 1, '升到 Lv2 再浸釉就是满釉');
});
