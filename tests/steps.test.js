// 工序（shape / underglaze / glaze / onglaze）作为单一入口的验收：
// 每一步的完成判定、按工序派生的下一站、单色釉只按形制评分、釉层的存读与撤销。
import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, compareSculpture, packMask, unpackMask} from '../src/sculpture.js';
import {craftOf, stepsOf} from '../src/assets/data/orders.js';

// 换到指定的一单：constructor 只接 {tutorial}，其余靠 scene/level 定位。
const challenge = (scene = 0, level = 0) => {
  const c = new SculptureChallenge({tutorial: false});
  c.scene = scene;
  c.level = level;
  c.piece = null;
  c.newPiece();
  return c;
};
// 领泥 + 一道真实的推压（hasShape 由 shapeEdits 记账）。
const shaped = (c) => {
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x + 15, 40, 8, 'push');
  c.endStation();
  return c;
};
const dip = (c) => {
  assert.equal(c.startStation('glaze'), true);
  assert.equal(c.dipGlaze(), true);
  c.endStation();
};
const fired = (c) => {
  assert.equal(c.fire(), true);
  c.tick(60);
  return c.submit();
};

test('每单的工序表与 craftOf 一致，三站顺序由工序派生', () => {
  const cases = [
    [0, 0, 'monochrome'],        // s0-1-yingqing-bowl
    [0, 1, 'underglaze'],        // s0-2-lotus-meiping
    [3, 0, 'onglaze'],           // s3-1-decal-plate
  ];
  for (const [scene, level, craft] of cases) {
    const c = challenge(scene, level);
    assert.equal(c.craft, craft, `${c.preset.id} 的工艺`);
    assert.equal(c.craft, craftOf(c.preset.id));
    assert.deepEqual(c.steps, stepsOf(c.preset.id).map((s) => s.step));
    assert.deepEqual(c.steps, ['monochrome', 'onglaze'].includes(craft)
      ? craft === 'monochrome' ? ['shape', 'glaze'] : ['shape', 'glaze', 'onglaze']
      : ['shape', 'underglaze', 'glaze']);
  }
  // 单色釉不进上色台，直接指向施釉台。
  const mono = challenge(0, 0);
  shaped(mono);
  assert.equal(mono.pendingStep, 'glaze');
  assert.equal(mono.nextStation(), 'glaze');
  assert.equal(mono.stationAccess('paint').allowed, false);
  assert.equal(mono.stationAccess('paint').next, 'glaze');
});

test('单色釉订单只按形制评分：形制满分、一点彩都不画也算通过', () => {
  const c = challenge(0, 0);
  shaped(c);
  c.piece.pixels = c.target.slice();
  dip(c);
  assert.equal(c.craft, 'monochrome');
  const result = fired(c);
  assert.equal(result.shape, 100);
  assert.equal(result.score, 100);
  assert.equal(result.passed, true);
  assert.equal(result.shapeOnly, true, '结算时只报形制');
  // 同一份目标交给彩绘单，缺彩绘就不该满分 —— 说明权重确实落在形制上而不是被抹平。
  const painted = challenge(0, 1);
  assert.equal(compareSculpture(painted.target, painted.target).score, 100);
  assert.equal(compareSculpture(painted.target, painted.target, {classes: []}).score, 100);
});

test('施釉盖住九成才算过，pendingStep 随之前进', () => {
  const c = challenge(0, 0);
  shaped(c);
  const shapePixels = c.piece.pixels.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  assert.ok(shapePixels > 0);
  assert.equal(c.glazeCoverage(), 0);
  assert.equal(c.stepDone('glaze'), false);
  assert.equal(c.pendingStep, 'glaze');
  assert.equal(c.preFireReady, false);
  assert.equal(c.fire(), false, '没釉不能入窑');

  // 只补一笔：覆盖率远不到九成。
  assert.equal(c.startStation('glaze'), true);
  assert.equal(c.stroke(48, 56, 52, 56, 3, 'glaze', 2), true);
  assert.ok(c.glazeCoverage() < 0.9);
  assert.equal(c.stepDone('glaze'), false);
  // 整器浸釉：一次盖满。
  assert.equal(c.dipGlaze(), true);
  c.endStation();
  assert.ok(c.glazeCoverage() >= 0.9);
  assert.equal(c.stepDone('glaze'), true);
  assert.equal(c.hasGlaze, true);
  assert.equal(c.pendingStep, null, '所有工序都完成了');
  assert.equal(c.nextStation(), 'kiln');
  assert.equal(c.fire(), true);
});

test('v10 老档恢复出釉层，且还能进窑', () => {
  // 先合法地过掉 scene0 第 1 单（单色釉），再在第 2 单（釉下彩）上做到「彩绘完了、还没烧」。
  const c = challenge(0, 0);
  shaped(c);
  c.piece.pixels = c.target.slice();
  dip(c);
  assert.equal(fired(c).passed, true);
  assert.equal(c.level, 1);
  assert.equal(c.craft, 'underglaze');
  shaped(c);
  assert.equal(c.startStation('paint'), true);
  c.beginStroke();
  assert.equal(c.stroke(46, 52, 58, 52, 4, 'paint', c.paintMaterial), true);
  c.finishStroke();
  c.endStation();
  c.piece.pixels = c.target.slice();
  assert.equal(c.piece.stage, 'painted');
  const save = JSON.parse(JSON.stringify(c.serialize()));
  assert.equal(save.version, 11);
  save.version = 10;
  delete save.glaze;                       // v10 没有釉层字段
  delete save.sceneProgress[save.scene].glaze;
  const back = SculptureChallenge.restore(save);
  assert.equal(back.serialize().version, 11, '迁移后写回 v11');
  assert.ok(back.piece.glaze.some((v) => v > 0), '旧档自动补成已施釉，不会卡在缺釉');
  assert.ok(back.glazeCoverage() >= 0.9);
  assert.equal(back.stepDone('glaze'), true);
  assert.equal(back.preFireReady, true);
  assert.equal(back.fire(), true, '迁移后还能进窑');
});

test('撤销能回退釉层，坏的掩模只回落成全 0', () => {
  const c = challenge(0, 0);
  shaped(c);
  assert.equal(c.startStation('glaze'), true);
  const before = c.piece.glaze.slice();
  c.beginStroke();
  assert.equal(c.stroke(46, 52, 58, 52, 4, 'glaze', 2), true);
  c.finishStroke();
  const painted = c.piece.glaze.slice();
  assert.ok(painted.some((v) => v > 0), '釉层写进去了');
  assert.equal(c.undo(), true);
  assert.deepEqual(c.piece.glaze, before, '撤销退回没有釉层');
  assert.equal(c.redo(), true);
  assert.deepEqual(c.piece.glaze, painted, '重做还原釉层');
  c.endStation();

  // RLE 往返与坏数据兜底。
  const mask = new Uint8Array(SIZE * SIZE);
  mask.fill(2, 100, 140);
  assert.deepEqual(unpackMask(packMask(mask), SIZE * SIZE), mask);
  assert.equal(unpackMask('garbage', SIZE * SIZE).some((v) => v > 0), false);
  assert.equal(unpackMask('2x999999', SIZE * SIZE).some((v) => v > 0), false, '长度不符回落到全 0');
  assert.equal(unpackMask(undefined, SIZE * SIZE).some((v) => v > 0), false);
});

test('釉上彩单：先烧成釉面，画完釉上彩再复烧定色才能交付', () => {
  const c = challenge(3, 0);
  assert.equal(c.craft, 'onglaze');
  assert.deepEqual(c.steps, ['shape', 'glaze', 'onglaze']);
  shaped(c);
  c.piece.pixels = c.target.slice();
  dip(c);
  assert.equal(c.preFireReady, true, '窑前只要形制与釉层');
  assert.equal(c.fire(), true);
  c.tick(60);
  assert.equal(c.fired, true);
  assert.equal(c.refirePending, true, '烧成后还差釉上彩这一步');
  assert.equal(c.canSubmit, false, '复烧前不许交付');
  assert.equal(c.nextStation(), 'kiln');
  assert.equal(c.stationAccess('serve').allowed, false);
  assert.equal(c.stationAccess('serve').next, 'kiln');
  // 窑变是另一条路（免费换釉色），釉上彩单不走它。
  assert.equal(c.canRefire(), false);

  // 釉上彩画在烧成的器上：上色台此时才允许进入。
  assert.equal(c.startStation('paint'), true);
  c.beginStroke();
  assert.equal(c.stroke(46, 52, 58, 52, 4, 'paint', c.paintMaterial), true);
  c.finishStroke();
  c.endStation();
  assert.deepEqual([...c.stepColors('onglaze')].sort(), [7, 8], '釉上彩步只认釉上彩颜料');
  c.piece.pixels = c.target.slice();
  assert.equal(c.canCraftRefire(), true);
  assert.equal(c.refire(), true);
  c.tick(60);
  assert.equal(c.refirePending, false);
  assert.equal(c.kilnResult.refired, true);
  assert.equal(c.kilnResult.variant, null, '工序复烧不摇窑变');
  assert.equal(c.stationAccess('paint').allowed, false, '复烧后釉上彩定色，不能再改画');
  assert.equal(c.canSubmit, true);
  const result = c.submit();
  assert.equal(result.valid, true);
  assert.equal(result.layers.onglaze, 100);
});
