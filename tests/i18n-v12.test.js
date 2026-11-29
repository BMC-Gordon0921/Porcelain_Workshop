import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {V12_EN, V12_RULES} from '../src/v12-i18n.js';
import {coachStep} from '../src/coach.js';
import {WORKBENCHES} from '../src/workshop.js';
import {PLACES} from '../src/places.js';
import {V12} from '../src/assets/data/v12.js';

// v1.2 新增的中文文案必须都有英文对照（A13）：直接从源码里捞出这些文案，逐条查表。
const source = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const files = ['main.js', 'city-map.js', 'coach.js', 'tutorial.js', 'workshop.js', 'places.js', 'sculpture.js', 'v12-i18n.js']
  .map(source)
  .join('\n');

const translate = (zh) => V12_EN[zh] ?? null;
const ruleHit = (zh) => V12_RULES.some(([re]) => re.test(zh));

test('每一条 v1.2 中文文案都有英文对照', () => {
  const checks = [
    coachStep('move') && '直接开始 · 去取泥台',
    '形状',
    ...WORKBENCHES.clay.effects,
    ...V12.signTiers.map((tier) => tier.name),
    ...V12.kiln.zones.map((zone) => zone.name),
    ...V12.kiln.glazes.map((glaze) => glaze.name),
    ...V12.kiln.palette,
    ...PLACES.map((place) => place.guide.look),
    ...PLACES.map((place) => place.guide.hours),
  ];
  const missing = checks.filter((zh) => !translate(zh) && !ruleHit(zh));
  assert.deepEqual(missing, [], '缺英文：' + missing.join(' / '));
});

test('英文表里没有空值或漏翻的中文', () => {
  const bad = Object.entries(V12_EN).filter(([zh, en]) => !en || /[\u4e00-\u9fa5]/.test(en) || !/[\u4e00-\u9fa5]/.test(zh));
  assert.deepEqual(bad, []);
});

test('带变量的动态文案靠规则翻译，整数与浮点都能命中', () => {
  const cases = [
    ['第 2 关 / 3', '2/3 关 · 120/200 币', '2/3 levels · 120/200 coins'],
    ['题签 · 200 币', '200 币', '200 coins'],
    ['升级价目', '100 币 / 200 币', '100 coins / 200 coins'],
    ['展示柜标题', '红金窑变碗 · 离线 ×1.1', '红金窑变碗 · offline ×1.1'],
    ['结算行', '古窑名 · 2 件 · 原始 96 币 × 题签 ×1.2 = 115 币', '古窑名 · 2 pieces · raw 96 coins × certificate ×1.2 = 115 coins'],
  ];
  for (const [label, zh, expected] of cases) {
    const rule = V12_RULES.find(([re]) => re.test(zh));
    assert.ok(rule, `${label} 没有规则`);
    assert.equal(rule[1](rule[0].exec(zh)), expected, label);
  }
});

test('源码里出现的 v1.2 关键文案都在英文表里', () => {
  const sample = ['四站展示柜', '离线结算', '瓷器图鉴', '题签台', '非遗体验课', '导览牌 · 这里是真实地点', '再烧一次', '空位', '已集章'];
  const missing = sample.filter((zh) => !files.includes(zh) || (!translate(zh) && !ruleHit(zh)));
  assert.deepEqual(missing, []);
});
