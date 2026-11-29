// 兑换码（v1.2.4 第 7 项）：码表解析 + 奖励结算 + 一码一次 + 券抵扣。
// 码表本身是 public/redeem-codes.json（开发直接改文件），这里只验结算规则。
import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge} from '../src/sculpture.js';
import {parseCatalog} from '../src/redeem.js';
import {UPGRADE_COSTS} from '../src/workshop.js';

const fresh = () => new SculptureChallenge({tutorial: false});

test('码表解析：大写化、丢坏条目', () => {
  const table = parseCatalog({
    codes: {
      'abc': {name: '测试', rewards: [{type: 'coins', amount: 5}]},
      'broken': {name: '没奖励'},
      '': {rewards: []},
    },
  });
  assert.deepEqual(Object.keys(table), ['ABC']);
  assert.equal(table.ABC.rewards[0].amount, 5);
});

test('硬币与券：加钱、加券，并记下已兑换的码', () => {
  const c = fresh();
  const before = c.money;
  const result = c.applyRedeem('coins-form', [{type: 'coins', amount: 120}, {type: 'upgrade-ticket', amount: 2}]);
  assert.equal(result.ok, true);
  assert.equal(c.money, before + 120);
  assert.equal(c.tickets.upgrade, 2);
  assert.deepEqual(c.redeemed, ['COINS-FORM']);
});

test('一码一次：同一个码第二次不生效，也不加钱', () => {
  const c = fresh();
  c.applyRedeem('once', [{type: 'coins', amount: 50}]);
  const after = c.money;
  const again = c.applyRedeem('once', [{type: 'coins', amount: 50}]);
  assert.equal(again.ok, false);
  assert.match(again.reason, /用过了/);
  assert.equal(c.money, after);
});

test('升级券优先：有券升级不扣钱，没券才扣', () => {
  const c = fresh();
  c.money = 10_000;
  c.tickets.upgrade = 1;
  assert.equal(c.upgradeStation('wheel'), true);
  assert.equal(c.money, 10_000, '有券时不该扣钱');
  assert.equal(c.tickets.upgrade, 0);
  const level = c.stationLevel('wheel');
  const before = c.money;
  assert.equal(c.upgradeStation('wheel'), true);
  assert.equal(c.money, before - UPGRADE_COSTS[level], '没券就得付钱');
});

test('展示柜皮肤：发第一个没解锁的站，集齐后折硬币', () => {
  const c = fresh();
  c.cabinetSkins = [false, false, false, false];
  c.applyRedeem('skin-1', [{type: 'cabinet-skin', amount: 1}]);
  assert.deepEqual(c.cabinetSkins, [true, false, false, false]);
  c.cabinetSkins = [true, true, true, true];
  const before = c.money;
  const result = c.applyRedeem('skin-2', [{type: 'cabinet-skin', amount: 1}]);
  assert.equal(result.ok, true);
  assert.equal(c.money, before + 200, '已集齐应折 200 硬币');
});

test('存读：tickets 与 redeemed 跟著存档走', () => {
  const c = fresh();
  c.applyRedeem('save-me', [{type: 'sign-ticket', amount: 1}]);
  const again = SculptureChallenge.restore(c.serialize());
  assert.deepEqual(again.redeemed, ['SAVE-ME']);
  assert.equal(again.tickets.sign, 1);
  assert.equal(again.applyRedeem('save-me', [{type: 'sign-ticket', amount: 1}]).ok, false);
});
