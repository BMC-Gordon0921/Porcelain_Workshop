// 上色台几何工具（v1.2.9）：一级台送「画笔 / 直线 / 矩形 / 圆椭圆」，
// 多边形 / 圆环 / 印花要上色台 Lv2，镜像与环绕重复要 Lv3。这里覆盖解锁闸门、
// 形状栅格化是否落在该落的地方、以及「一次拖拽 = 一次可撤销的笔画」。
import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, shapeHit, applyPaintShape} from '../src/sculpture.js';
import {PAINT_TOOLS, paintToolTier, STAMP_MOTIFS} from '../src/assets/data/paint-tools.js';
import {UPGRADE_COSTS} from '../src/workshop.js';
import {V12} from '../src/assets/data/v12.js';

const shaped = (scene = 0, level = 0) => {
  const c = new SculptureChallenge({tutorial: false});
  c.scene = scene;
  c.level = level;
  c.piece = null;
  c.newPiece();
  c.collectClay();
  c.startStation('wheel');
  let x = 0;
  while (!c.piece.pixels[40 * SIZE + x]) x++;
  c.stroke(x - 1, 40, x + 15, 40, 8, 'push');
  c.endStation();
  assert.equal(c.startStation('paint'), true);
  return c;
};
// 上色台升到指定档：走真实的升级入口（会扣钱），钱不够就直接塞钱。
const upgradePaint = (c, level) => {
  c.money = V12.signTiers[0].price + 2000;
  while (c.stationLevel('paint') < level) {
    assert.equal(c.upgradeStation('paint'), true, `升到 Lv${c.stationLevel('paint') + 1}`);
  }
  assert.ok(UPGRADE_COSTS[1] > 0);
};

const painted = (c) => c.piece.pixels.reduce((n, v) => n + (v > 1 ? 1 : 0), 0);

test('工具表按档位分组：一级台拿走简单形状，复杂形状与印花留到二级', () => {
  const tier = Object.fromEntries(PAINT_TOOLS.map(tool => [tool.id, tool.tier]));
  assert.deepEqual(tier, {brush: 1, line: 1, rect: 1, ellipse: 1, poly: 2, ring: 2, stamp: 2, mirror: 3, repeat: 3});
  assert.equal(paintToolTier('poly'), 2);
  assert.equal(paintToolTier('mirror'), 3);
  assert.ok(STAMP_MOTIFS.petal.length >= 4);
});

test('shapeHit 只会命中形状本身，画一条线不会糊满整块画布', () => {
  const hit = shapeHit('line', {x: 20, y: 40}, {x: 80, y: 40}, {radius: 2});
  assert.equal(hit(50, 40), true, '线上的点');
  assert.equal(hit(50, 60), false, '线外的点');
  const box = shapeHit('rect', {x: 30, y: 30}, {x: 60, y: 60}, {});
  assert.equal(box(45, 45), true);
  assert.equal(box(20, 45), false);
  const ring = shapeHit('ring', {x: 30, y: 30}, {x: 70, y: 70}, {thickness: 2});
  assert.equal(ring(50, 30), true, '圆环边上一个点');
  assert.equal(ring(50, 50), false, '圆环中间是空的');
  const stamp = shapeHit('stamp', {x: 40, y: 40}, {x: 60, y: 60}, {motif: 'diamond'});
  assert.equal(stamp(50, 50), true);
  assert.equal(stamp(50, 20), false);
});

// v1.2.14 回归：直线以前用 min/max 包围盒算方向，dx/dy 恒为非负，只剩右下 90°。
// 这里用「右上对角线」当判据：方向保住了才会命中 (40,60)/(60,40)，翻成右下就会命中 (40,40)。
test('直线可以从起点往任意方向拉出来，不只剩右下 90°', () => {
  const up = shapeHit('line', {x: 30, y: 70}, {x: 70, y: 30}, {radius: 2});
  assert.equal(up(40, 60), true, '右上方向线上的点');
  assert.equal(up(60, 40), true, '右上方向线上的点');
  assert.equal(up(40, 40), false, '被翻成右下的那条线不该出现');
  assert.equal(up(60, 60), false, '被翻成右下的那条线不该出现');
  const left = shapeHit('line', {x: 80, y: 40}, {x: 20, y: 40}, {radius: 2});
  assert.equal(left(50, 40), true, '往左拖仍停在原直线上');
  assert.equal(left(50, 55), false);
  const corner = shapeHit('line', {x: 60, y: 60}, {x: 10, y: 10}, {radius: 2});
  assert.equal(corner(35, 35), true, '往左上角拖落在起止点之间');
  assert.equal(corner(60, 10), false, '不许跳到另一条对角线');
});

test('一级台能画直线与矩形，多边形要等二级台', () => {
  const c = shaped();
  assert.equal(c.paintShape('rect', {x: 34, y: 30}, {x: 78, y: 52}, {color: c.paintMaterial}), true);
  const afterRect = painted(c);
  assert.ok(afterRect > 0, '矩形落了颜色');
  assert.equal(c.paintShape('poly', {x: 34, y: 30}, {x: 78, y: 52}, {color: c.paintMaterial}), false, '一级台画不了多边形');
  upgradePaint(c, 2);
  assert.equal(c.paintShape('poly', {x: 34, y: 30}, {x: 78, y: 52}, {color: c.paintMaterial}), true, '二级台可以画多边形');
  assert.ok(painted(c) > afterRect);
});

test('一次拖拽是一笔：可以整体撤销，重做还原同一张图', () => {
  const c = shaped();
  const before = c.piece.pixels.slice();
  assert.equal(c.paintShape('ellipse', {x: 36, y: 32}, {x: 76, y: 50}, {color: c.paintMaterial}), true);
  const after = c.piece.pixels.slice();
  assert.notDeepEqual(after, before);
  assert.equal(c.undo(), true);
  assert.deepEqual(c.piece.pixels, before);
  assert.equal(c.redo(), true);
  assert.deepEqual(c.piece.pixels, after);
});

test('镜像只在三级台生效，而且确实落在另一侧', () => {
  const c = shaped();
  const spec = {x: 40, y: 34}, end = {x: 48, y: 46};
  const count = () => painted(c);
  assert.equal(c.paintShape('rect', spec, end, {color: c.paintMaterial}), true);
  const oneSide = count();
  c.undo();
  // 一级台 + mirror 开关：镜像不生效，画出来和刚才一模一样
  assert.equal(c.paintShape('rect', spec, end, {color: c.paintMaterial, mirror: true}), true);
  assert.equal(count(), oneSide, '一级台忽略镜像');
  c.undo();
  upgradePaint(c, 3);
  assert.equal(c.paintShape('rect', spec, end, {color: c.paintMaterial, mirror: true}), true);
  assert.ok(count() > oneSide, '三级台的镜像把颜色也画到了对侧');
});

test('环绕重复按圈数复制，且只画在瓷胎上', () => {
  const c = shaped();
  upgradePaint(c, 3);
  assert.equal(c.paintShape('line', {x: 56, y: 30}, {x: 56, y: 40}, {color: c.paintMaterial, repeat: 6}), true);
  const stray = c.piece.pixels.filter((v, i) => v > 1 && !c.piece.pixels[i]).length;
  assert.equal(stray, 0, '没有画到空地方去');
});

test('烧成之后不许再画', () => {
  const c = shaped();
  // 整块画布刷一遍：釉下彩的召回够了才能入窑。
  assert.equal(c.paintShape('rect', {x: 0, y: 0}, {x: SIZE - 1, y: SIZE - 1}, {color: c.paintMaterial}), true);
  c.endStation();
  assert.equal(c.fire(), true);
  c.tick(60);
  assert.equal(c.startStation('paint'), false, '烧成即定稿');
  assert.equal(c.paintShape('rect', {x: 34, y: 30}, {x: 78, y: 52}, {color: c.paintMaterial}), false);
});

test('几何预览在独立缓冲区绘制，提交使用相同的瓷白擦除结果',()=>{
 const c=shaped();
 const from={x:53,y:45},to={x:60,y:53};
 assert.equal(c.paintShape('rect',from,to,{color:c.paintMaterial}),true);
 const preview=c.piece.pixels.slice();
 const coverage=c.paintCoverage;
 assert.equal(applyPaintShape(preview,'rect',from,to,{color:1,level:1}),true);
 assert.equal(c.paintCoverage,coverage);
 assert.notDeepEqual(preview,c.piece.pixels);
 assert.equal(c.paintShape('rect',from,to,{color:1}),true);
 assert.deepEqual(c.piece.pixels,preview);
});
