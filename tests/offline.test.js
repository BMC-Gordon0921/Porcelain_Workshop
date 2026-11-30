import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge} from '../src/sculpture.js';
import {offlineSettlement, ratingFor, showcase, pieceRarity} from '../src/gallery.js';
import {V12} from '../src/assets/data/v12.js';

const HOUR = 3600000;
const minutes = n => n * 60000;
const piece = (scene, score, variant = null) => ({scene, level: 1, score, thumb: new Array(784).fill(1), at: 0, variant});

test('showcase income needs ten minutes and twenty-four hours tops out', () => {
  const pieces = [piece(0, 70)];
  assert.equal(offlineSettlement({pieces, multipliers: [1], lastAt: 0, now: minutes(9)}), null, '9 分钟不弹');
  const day = offlineSettlement({pieces, multipliers: [1], lastAt: 0, now: 24 * HOUR});
  assert.equal(day.coins, V12.offline.rate.common * 24, '普通件 6/h × 24h');
  assert.equal(day.count, 1);
});

test('fiddling the clock never pays: forward pays nothing, backward is capped', () => {
  const pieces = [piece(0, 96), piece(0, 96), piece(0, 96)];
  const now = 100 * HOUR;
  assert.equal(offlineSettlement({pieces, multipliers: [1], lastAt: now + 48 * HOUR, now}), null, '时间戳在前 → 0');
  const back = offlineSettlement({pieces, multipliers: [1], lastAt: 0, now: 48 * HOUR});
  assert.equal(back.coins, V12.offline.capCoins, '回拨 48 小时只给封顶值');
  assert.equal(back.capped, true);
});

test('sign tiers multiply their own station and pay only once', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.money = 1000;
  c.phase = 'ready';
  c.scene = 0;
  for (let i = 0; i < 3; i++) c.results.push({scene: 0, level: i + 1, score: 100});
  c.pieces = [piece(0, 96), piece(1, 96)];
  c.pieces.forEach(p=>c.autoPlaceInCabinet(p));
  assert.equal(c.buyDecal(3), true, '买最贵一档');
  const start = c.clock.lastAt;
  const first = c.collectOffline(start + 12 * HOUR);
  assert.ok(first, '12 小时后有收益');
  assert.equal(first.coins, V12.offline.capCoins, '绝品两件 × 24h 早已封顶');
  const money = c.money;
  const second = c.collectOffline(start + 12 * HOUR + 1000);
  assert.equal(second, null, '刚收下就重开不再结算');
  assert.equal(c.money, money, '钱没变');
});

test('ratings rise one notch with a kiln change and never exceed the top', () => {
  assert.equal(ratingFor(70), 'common');
  assert.equal(ratingFor(V12.rating.fine), 'fine');
  assert.equal(ratingFor(V12.rating.master), 'master');
  assert.equal(ratingFor(70, true), 'fine', '窑变上浮一档');
  assert.equal(ratingFor(96, true), 'master', '上限仍是绝品');
  assert.equal(pieceRarity({score: 70}), 'common');
  assert.equal(pieceRarity({score: 70, variant: {glaze: '祭红'}}), 'fine');
});

test('a passed order files one piece per level, latest wins, twelve at most', () => {
  const c = new SculptureChallenge({tutorial: false});
  const result = (level, score) => ({passed: true, practice: false, scene: 0, level, score, pixels: new Array(112 * 112).fill(2), kiln: {}});
  c.recordPiece(result(1, 70));
  c.recordPiece(result(1, 88));
  assert.equal(c.pieces.length, 1, '同一关留最新');
  assert.equal(c.pieces[0].score, 88);
  assert.equal(c.pieces[0].thumb.length, V12.showcase.thumb * V12.showcase.thumb, '缩略图存成品尺寸');
  assert.ok(c.pieces[0].thumb.every(v => v === 2), '钴蓝缩略图');
  for (let level = 1; level <= 5; level++) c.recordPiece({...result(level, 80), scene: level % 4});
  assert.ok(c.pieces.length <= V12.showcase.pieceLimit);
  assert.equal(showcase(c.pieces, 0).length <= V12.showcase.perScene, true, '每站格位有上限');
  assert.equal(c.recordPiece({...result(1, 99), practice: true}), null, '体验课不入柜');
});
