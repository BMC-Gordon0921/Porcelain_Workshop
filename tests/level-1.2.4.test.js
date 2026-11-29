// 1.2.4 关卡片：12 单 ↔ 图鉴 12 页 hero 一一对应、每站难度严格递增、像素数与设计文档一致。
// 数据源：src/assets/data/{patterns,atlas,orders,difficulty}.js 与 docs/关卡设计-1.2.4.md。
// 文档表格就是这张测试的期望值来源——改表必须同步改数据，否则这里会红。
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTarget} from '../src/sculpture.js';
import {PATTERNS} from '../src/assets/data/patterns.js';
import {ATLAS} from '../src/assets/data/atlas.js';
import {craftOf} from '../src/assets/data/orders.js';
import {ORDER_DIFFICULTY, EFFICIENCY_MINUTES, difficultyOf, efficiencyLimitMs} from '../src/assets/data/difficulty.js';

const DOC = readFileSync(new URL('../docs/关卡设计-1.2.4.md', import.meta.url), 'utf8');

// 每单该对哪件 hero 文物（新 GLB 模型名），与关卡顺序一一对应。
const HERO_MODEL = {
 's0-1-yingqing-bowl': 'guyao-qianlong-hexagonal-vase',
 's0-2-lotus-meiping': 'guiguzi-photo-study',
 's0-3-huozhao-shard': 'xiaohe-reproduction-study',
 's1-1-figure-jar': 'qianlong-flambe-double-ear-vase',
 's1-2-linglong-bowl': 'kangxi-cloud-ear-vase',
 's1-3-yuhuchun-vase': 'qianlong-celadon-garlic-vase',
 's2-1-official-bowl': 'yongle-connected-vessels',
 's2-2-monk-cap-ewer': 'chenghua-duck-study',
 's2-3-restored-vat': 'hongwu-pomegranate-dish',
 's3-1-decal-plate': 'paochai-plate-study',
 's3-2-bird-flower-vase': 'mingyue-qingfeng-pot-study',
 's3-3-lidded-jar': 'mingyue-qingfeng-flower-cup',
};

// 速查表：| 序号 | `id` | 文物 | 画布内容 | 难度 | 笔划 | 占比 | 命中 | 结论 |
const TABLE = [...DOC.matchAll(/^\| (\d+) \| `([^`]+)` \| ([^|]+)\| ([^|]+)\| (\d) \| (\d+) \| ([\d.]+)% \| ([A-F ]+)\|/gm)]
  .map(m => ({
   n: +m[1],
   id: m[2],
   relic: m[3].trim(),
   diff: +m[5],
   strokes: +m[6],
   share: +m[7],
   hits: m[8].trim().split(/\s+/).filter(Boolean),
  }));

// 实测像素表：| id | 目标px | 主色px | 占比 |
const PIXELS = new Map([...DOC.matchAll(/^\| ([a-z0-9-]+) \| (\d+) \| (\d+) \| ([\d.]+)% \|$/gm)]
  .map(m => [m[1], {shape: +m[2], paint: +m[3], share: +m[4]}]));

// 关卡顺序：按站、按关排（图鉴与关卡同序，第 1 单对本站最低难度那件）。
const ORDER = [...PATTERNS].sort((a, b) => (a.scene - b.scene) || (a.level - b.level));

const pageOf = id => ATLAS.pages.find(p => p.id === PATTERNS.find(o => o.id === id).pageId);

function measure(id){
  const target = createTarget(id);
  let shape = 0, paint = 0;
  for (const v of target){
    if (v === 1) shape++;
    else if (v >= 2) paint++;
  }
  return {shape: shape + paint, paint};  // shape = 器物总像素（白泥 + 主色）
}

test('文档速查表是 12 行，且与 patterns.js 的关卡顺序逐行对应', () => {
  assert.equal(TABLE.length, 12);
  assert.equal(ORDER.length, 12);
  TABLE.forEach((row, i) => {
    assert.equal(row.n, i + 1);
    assert.equal(row.id, ORDER[i].id, `第 ${i + 1} 行文档 id 与 patterns.js 不符`);
  });
});

test('12 单 ↔ 图鉴 12 页 hero 一一对应（页序 = 关卡序）', () => {
  const pages = [...ATLAS.pages].sort((a, b) => (a.scene - b.scene) || (a.level - b.level));
  assert.deepEqual(pages.map(p => p.id), ATLAS.pages.map(p => p.id), '图鉴页序本身不是按站/关排的');

  ORDER.forEach((order, i) => {
    const page = pages[i];
    assert.equal(order.pageId, page.id, `${order.id} 应该对 ${page.id}`);
    assert.equal(order.scene, page.scene);
    assert.equal(order.level, page.level);

    const hero = page.artifacts[page.hero];
    assert.ok(hero, `${page.id} 没有 hero 文物`);
    assert.equal(hero.model, HERO_MODEL[order.id], `${order.id} 的 hero 模型不匹配`);
  });

  // 12 单不许撞同一页、同一件 hero
  assert.equal(new Set(ORDER.map(o => o.pageId)).size, 12);
  assert.equal(new Set(ORDER.map(o => HERO_MODEL[o.id])).size, 12);
});

test('每站 3 单难度严格递增，且全站落在 1–5', () => {
  for (const scene of [0, 1, 2, 3]){
    const station = ORDER.filter(o => o.scene === scene);
    assert.equal(station.length, 3, `第 ${scene} 区不是 3 单`);
    const d = station.map(o => ORDER_DIFFICULTY[o.id]);
    assert.ok(d[0] < d[1] && d[1] < d[2], `第 ${scene} 区难度没有严格递增：${d.join('/')}`);
    d.forEach(v => assert.ok(Number.isInteger(v) && v >= 1 && v <= 5, `第 ${scene} 区难度越界：${v}`));
  }
  // 站与站之间不倒退（本版是 4/4/5/5 收尾）
  const last = [0, 1, 2, 3].map(s => ORDER_DIFFICULTY[ORDER.filter(o => o.scene === s)[2].id]);
  last.slice(1).forEach((v, i) => assert.ok(v >= last[i], `第 ${i + 2} 区末单比上一区还简单`));
});

test('ORDER_DIFFICULTY 覆盖 12 单，值与文档表、patterns.js 三处一致', () => {
  assert.deepEqual(Object.keys(ORDER_DIFFICULTY).sort(), ORDER.map(o => o.id).sort());
  TABLE.forEach(row => {
    const order = PATTERNS.find(o => o.id === row.id);
    assert.equal(ORDER_DIFFICULTY[row.id], row.diff, `${row.id} 难度与文档不符`);
    assert.equal(order.difficulty, row.diff, `${row.id} difficulty 字段与文档不符`);
    assert.equal(order.strokes.length, row.strokes, `${row.id} 笔划数与文档不符`);
    // 难度 = 1 + 命中数，封顶 5（A–F 判据的算法）
    assert.equal(row.diff, Math.min(5, 1 + row.hits.length), `${row.id} 难度不等于 1+命中数`);
  });
});

test('每站确实出现两种以上工艺（F 判据在本版四站全命中）', () => {
  for (const scene of [0, 1, 2, 3]){
    const kinds = new Set(ORDER.filter(o => o.scene === scene).map(o => craftOf(o.id)));
    assert.ok(kinds.size >= 2, `第 ${scene} 区只有一种工艺，F 判据不成立`);
  }
});

test('每单目标像素数与主色占比落在文档记录的阈值内', () => {
  for (const order of ORDER){
    const doc = PIXELS.get(order.id);
    assert.ok(doc, `${order.id} 在文档像素表里没有记录`);
    const real = measure(order.id);

    const drift = Math.abs(real.shape - doc.shape) / doc.shape;
    assert.ok(drift <= 0.15, `${order.id} 目标像素 ${real.shape} 偏离文档 ${doc.shape} 超过 15%`);

    const share = real.paint / real.shape * 100;
    assert.ok(Math.abs(share - doc.share) <= 5, `${order.id} 主色占比 ${share.toFixed(1)}% 偏离文档 ${doc.share}%`);

    // 与主表里的占比也要对得上
    const row = TABLE.find(r => r.id === order.id);
    assert.ok(Math.abs(share - row.share) <= 5, `${order.id} 主色占比与速查表不符`);
  }
});

test('限时按难度换算，未知 id 兜底 1', () => {
  assert.deepEqual(EFFICIENCY_MINUTES, [5, 6, 7, 8, 10]);
  assert.equal(difficultyOf('s0-1-yingqing-bowl'), 2);
  assert.equal(difficultyOf('practice-1-lotus'), 1);
  assert.equal(difficultyOf('随便什么'), 1);
  ORDER.forEach(o => {
    assert.equal(efficiencyLimitMs(o.id), EFFICIENCY_MINUTES[ORDER_DIFFICULTY[o.id] - 1] * 60000);
  });
});
