// 工序（shape / underglaze / onglaze）作为单一入口的验收：
// v1.2.6 起三类工艺的工序表一致（制胚 + 一道釉下彩，没有复烧），这里覆盖每一步的完成判定、
// 按工序派生的下一站、单色釉也要上色（v1.2.5）、釉层的存读与撤销。
import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, compareSculpture, createTarget, packMask, unpackMask} from '../src/sculpture.js';
import {craftOf, stepsOf} from '../src/assets/data/orders.js';
import {materialIndexOf, materialStep} from '../src/assets/data/materials.js';
import {patternsOfScene} from '../src/assets/data/patterns.js';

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
    // v1.2.6 取消复烧：三类工艺的工序表完全一致，都是「制胚 + 一道釉下彩」。
    assert.deepEqual(c.steps, ['shape', 'underglaze']);
  }
  // v1.2.5 起单色釉单也要先画一遍纹样：制胚完的下一站是上色台，不是窑炉。
  const mono = challenge(0, 0);
  shaped(mono);
  assert.equal(mono.pendingStep, 'underglaze');
  assert.equal(mono.nextStation(), 'paint');
  assert.equal(mono.stationAccess('paint').allowed, true);
  assert.equal(mono.preFireReady, false);
  assert.equal(mono.fire(), false, '没画纹样不能入窑');
});

test('单色釉单也要上色：形制 65% + 上色 35%，没画纹样窑都不开', () => {
  const c = challenge(0, 0);
  shaped(c);
  assert.equal(c.craft, 'monochrome');
  assert.equal(c.fire(), false, '单色釉单没画纹样不能入窑');
  // 只抹掉纹样、器形保持：釉下彩一层零分，总分到不了 80（形制 65% + 上色 35%）。
  const bald = compareSculpture(c.target.map((v) => (v > 1 ? 0 : v)), c.target);
  assert.equal(bald.layers.underglaze, 0, '釉下彩一分没有');
  assert.ok(bald.layers.shape < 100, '纹样也在轮廓里，抹掉纹样轮廓分跟着掉');
  assert.equal(bald.passed, false, '少了上色就过不了 80');
  // 用本站釉下料把纹样补上，才够满分通过。
  c.piece.pixels = c.target.slice();
  dip(c);
  const result = fired(c);
  assert.equal(result.shape, 100);
  assert.equal(result.layers.underglaze, 100);
  assert.equal(result.score, 100);
  assert.equal(result.passed, true);
  assert.equal(result.shapeOnly, undefined, 'v1.2.5 起没有「只按形制」的免评标记');
});

test('入窑自动整器满釉：不用再跑施釉台，釉层盖住九成才算过', () => {
  const c = challenge(0, 0);
  shaped(c);
  const shapePixels = c.piece.pixels.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  assert.ok(shapePixels > 0);
  assert.equal(c.glazeCoverage(), 0);
  assert.equal(c.stepDone('glaze'), false);
  // 制胚完还差上色这一步：施釉不用玩家动手，但纹样得先画。
  assert.equal(c.pendingPreFire, 'underglaze');
  assert.equal(c.preFireReady, false);
  c.piece.pixels = c.target.slice();
  assert.equal(c.pendingPreFire, null);
  assert.equal(c.preFireReady, true);
  assert.equal(c.fire(), true, '纹样画完就能入窑，入窑时自动满釉');
  assert.ok(c.glazeCoverage() >= 0.9);
  assert.equal(c.stepDone('glaze'), true);
  assert.equal(c.hasGlaze, true);
  assert.equal(c.nextStation(), 'kiln');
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

test('釉上彩单：两支彩料在同一工序绘制，一次烧成即可交付', () => {
  const c = challenge(3, 0);
  assert.equal(c.craft, 'onglaze');
  assert.deepEqual(c.steps, ['shape', 'underglaze']);
  assert.deepEqual([...c.stepColors('underglaze')].sort(),[materialIndexOf('og-red'),materialIndexOf('og-green')]);
  assert.equal(c.paintMaterial, materialIndexOf('ug-cobalt'));
  shaped(c);
  assert.equal(c.preFireReady, false, '窑前要把纹样画完');
  assert.equal(c.fire(), false, '没画不能入窑');
  assert.equal(c.kilnAction.kind, 'blocked');
  assert.equal(c.kilnAction.reason, '请先到上色台完成上色。');
  assert.equal(c.nextStation(), 'paint');
  assert.equal(c.stationAccess('kiln').allowed, false);
  assert.equal(c.stationAccess('kiln').next, 'paint');
  // 用两支彩料画满纹样，一次烧成就能交付。
  c.piece.pixels = c.target.slice();
  assert.equal(c.preFireReady, true);
  assert.equal(c.kilnAction.kind, 'fire');
  assert.equal(c.fire(), true);
  c.tick(60);
  assert.equal(c.fired, true);
  assert.equal(c.kilnAction.kind, 'done', '一次烧成后按钮就是「完成 · 返回工坊」');
  assert.equal(c.canSubmit, true);
  assert.equal(c.canRefire(), true, '多余的第二次入窑只走窑变');
  const result = c.submit();
  assert.equal(result.valid, true);
  assert.equal(result.layers.underglaze, 100, '彩绘算在釉下彩这一层');
  assert.equal(result.layers.onglaze, null, 'v1.2.6 起没有独立的釉上彩层');
});

test('旧档里「已烧成但没画过」的作品不会死锁：交付台照样能收', () => {
  // 1.2.5 及以前：单色釉不用画、釉上彩是烧成后才画，存档里就有「kilnResult 已在、上色步没做」的作品。
  // 1.2.6 把上色台在出窑后关掉，如果不把工序一起封存，就会出现「上色台说已烧成、交付台说先上色」。
  const c = challenge(0, 0);
  shaped(c);
  c.kilnResult = {
    grade: 'plain', multiplier: 1, duration: 12,
    seconds: {perfect: 0, good: 6, fair: 6}, ratio: 0.5, progress: 1, center: 0.6,
    zones: {}, seed: 1, firings: 1, refired: false, variant: null,
  };
  c.piece.stage = 'fired';
  c.fired = true;
  const back = SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
  assert.equal(back.stepDone('underglaze'), true, '出窑即定稿，不再追没画过的工序');
  assert.equal(back.pendingStep, null);
  assert.equal(back.stationAccess('serve').allowed, true, '交付台放行');
  assert.equal(back.stationAccess('paint').allowed, false, '上色台仍然是「已烧成」');
  assert.equal(back.canSubmit, true);
  assert.equal(back.kilnAction.kind, 'done');
  assert.ok(back.submit(), '这条存档能交出去，不再卡住');
});

test('上色这道闸只看「纹样位置有没有上色」，色号对不上也算画过', () => {
  // 1.2.12 的死锁：界面只发一支笔，目标里却是别的色号，按色号精确比对时怎么画都过不去。
  const c = challenge(3, 0);
  shaped(c);
  const t = c.target, px = c.piece.pixels;
  const other = materialIndexOf('og-red');
  for (let i = 0; i < px.length; i++) if (t[i] > 1) px[i] = other;
  assert.equal(c.stepDone('underglaze'), true, '换成别的彩料画满，上色步照样算完成');
  assert.equal(c.preFireReady, true);
});

test('只有彩盘使用两支彩料', () => {
  for (let scene = 0; scene < 4; scene++) {
    for (const p of patternsOfScene(scene)) {
      const target = createTarget(p.id, p.scene ?? scene);
      const paints = new Set();
      for (const v of target) if (materialStep(v) === 'underglaze') paints.add(v);
      assert.equal(paints.size, p.id==='s3-1-decal-plate'?2:1, `${p.id} 的目标彩料数量有误，实际 ${[...paints].join('/')}`);
    }
  }
});

test('旧版单色彩盘可续烧并以原目标交付，未烧的旧笔迹可以继续补色', () => {
  const c = shaped(challenge(3, 0));
  c.piece.pixels = c.target.map(v => v > 1 ? c.paintMaterial : v);
  const saved = () => {
    const data = c.serialize();
    delete data.sceneProgress[3].legacyPaintTarget;
    return SculptureChallenge.restore(data);
  };
  const unfinished = saved();
  assert.equal(unfinished.paintCoverage, 1);
  assert.deepEqual(unfinished.piece.pixels, c.piece.pixels);
  assert.ok(unfinished.target.includes(materialIndexOf('og-green')));
  assert.ok(compareSculpture(unfinished.piece.pixels, unfinished.target).paint < 100);
  assert.equal(c.fire(), true);
  const loaded = saved();
  assert.ok(loaded.kiln);
  assert.equal(loaded.startStation('paint'), false);
  loaded.tick(12);
  const firedAgain = SculptureChallenge.restore(loaded.serialize());
  assert.equal(firedAgain.submit().paint, 100);
});

test('上色后能回雕刻台，切除着色坯体后可以补画', () => {
  const c = shaped(challenge(3, 0));
  c.piece.pixels = c.target.slice();
  assert.equal(c.startStation('carve'), true);
  c.beginStroke();
  const i = c.target.findIndex(v => v > 1);
  const x = i % SIZE + .5, y = Math.floor(i / SIZE) + .5;
  assert.equal(c.stroke(x,y,x,y,2,'cut',0), true);
  assert.equal(c.finishStroke(), true);
  assert.ok(c.paintCoverage < 1);
  assert.equal(c.undo(), true);
  assert.equal(c.paintCoverage, 1);
  assert.equal(c.startStation('paint'), true);
});
