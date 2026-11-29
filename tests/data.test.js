// 数据一致性：图鉴页 / 关卡订单 / 器物模型 / 材料登记表 四方必须对齐。
// 这是 handoff §7 的自动化闸门——任何一方改了 id 或加了新单，跑测试就能发现对不上。
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {ATLAS} from '../src/assets/data/atlas.js';
import {PATTERNS} from '../src/assets/data/patterns.js';
import {ARTIFACT_ORDER, ARTIFACT_MODELS} from '../src/assets/data/artifacts.js';
import {MATERIALS, materialStep, materialsForStep, CLEAR_GLAZE} from '../src/assets/data/materials.js';
import {craftOf, stepsOf, orderOf} from '../src/assets/data/orders.js';
import {createTarget, SIZE} from '../src/sculpture.js';

const pages = ATLAS.pages;

test('每张图鉴页都有主器物，主器物登记在 ARTIFACT_MODELS 里且模型文件存在', () => {
  for (const page of pages) {
    const hero = page.artifacts[page.hero ?? 0];
    assert.ok(hero?.model, `${page.id} 缺主器物 model`);
    assert.ok(ARTIFACT_MODELS[hero.model], `${page.id} 的器物 ${hero.model} 未登记`);
    const hd = `public/models/artifacts-hd/${hero.model}.glb`;
    const lite = `public/models/artifacts/${hero.model}.glb`;
    assert.ok(existsSync(hd) || existsSync(lite), `${hero.model} 没有模型文件`);
  }
});

test('十二件器物一一对应：每件只被一张图鉴页当主器物，登记的都出现', () => {
  const seen = new Set();
  for (const page of pages) {
    const hero = page.artifacts[page.hero ?? 0];
    assert.ok(!seen.has(hero.model), `${hero.model} 被多个图鉴页重复使用`);
    seen.add(hero.model);
  }
  for (const id of ARTIFACT_ORDER) {
    assert.ok(seen.has(id), `${id} 登记了却没出现在图鉴里`);
    assert.ok(ARTIFACT_MODELS[id], `${id} 不在 ARTIFACT_MODELS 里`);
  }
});

test('关卡订单与图鉴页用同一套 pageId 互指', () => {
  const pageIds = new Set(pages.map((p) => p.id));
  for (const pattern of PATTERNS) {
    assert.ok(pageIds.has(pattern.pageId), `${pattern.id} 的 pageId ${pattern.pageId} 不存在`);
    assert.ok(orderOf(pattern.id), `${pattern.id} 在 PATTERN_BY_ID 里查不到`);
  }
});

test('每一单的工序合法、必含制胚，且目标用到的材料号都已登记', () => {
  // v1.2.4 施釉并进窑炉（入窑自动满釉），工序里不再有独立的 glaze 一步。
  const known = new Set(['shape', 'underglaze', 'onglaze']);
  for (const pattern of PATTERNS) {
    assert.ok(craftOf(pattern.id), `${pattern.id} 没有工艺`);
    const steps = stepsOf(pattern.id).map((s) => s.step);
    for (const step of steps) assert.ok(known.has(step), `${pattern.id} 出现未知工序 ${step}`);
    assert.ok(steps.includes('shape'), `${pattern.id} 的工序里没有制胚`);
    const target = createTarget(pattern.id);
    for (const v of new Set(target)) {
      if (!v) continue;
      assert.ok(Number.isInteger(v) && v >= 1 && v < MATERIALS.length, `${pattern.id} 目标用了未登记材料号 ${v}`);
    }
  }
});

test('有釉下彩/釉上彩工序的单，目标里必须真的用到该工序的材料', () => {
  for (const pattern of PATTERNS) {
    const steps = stepsOf(pattern.id).map((s) => s.step);
    const used = new Set(createTarget(pattern.id));
    for (const step of ['underglaze', 'onglaze']) {
      if (!steps.includes(step)) continue;
      const want = materialsForStep(step).map((m) => m.index);
      assert.ok(want.some((v) => used.has(v)), `${pattern.id} 有 ${step} 工序但目标没有该工序材料`);
    }
  }
});

test('材料登记表每一项都有工序、中英文名与 hex 色样；透明釉有名字', () => {
  for (const m of MATERIALS) {
    if (!m) continue;
    assert.ok(m.step, `${m.id} 缺 step`);
    assert.ok(m.name?.zh && m.name?.en, `${m.id} 缺中/英文名`);
    assert.match(m.hex, /^#[0-9a-f]{6}$/i, `${m.id} 的色样不是 hex`);
  }
  assert.equal(materialStep(1), 'body', '瓷白（1）的工序必须是 body');
  assert.ok(CLEAR_GLAZE.name?.zh && CLEAR_GLAZE.name?.en, '透明釉缺名字');
});

test('目标画布尺寸与 SIZE 一致', () => {
  assert.equal(createTarget(PATTERNS[0].id).length, SIZE * SIZE);
});
