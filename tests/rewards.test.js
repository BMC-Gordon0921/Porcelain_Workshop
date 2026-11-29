import test from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE} from '../src/sculpture.js';
import {REWARD_DEFS, pendingRewards, sceneAtlasDone} from '../src/rewards.js';
import {V12} from '../src/assets/data/v12.js';

const piece = (scene, level, score = 90) => ({scene, level, score, shape: 88, paint: 90, thumb: Array(784).fill(1), at: 1});
const turn = (pieces) => JSON.parse(JSON.stringify(pieces));

test('图鉴集齐判据只看该站三单是否各有一件', () => {
  assert.equal(sceneAtlasDone([], 0), false);
  assert.equal(sceneAtlasDone([piece(0, 1), piece(0, 2)], 0), false);
  assert.equal(sceneAtlasDone([piece(0, 1), piece(0, 2), piece(0, 3)], 0), true);
  assert.equal(sceneAtlasDone([piece(0, 1), piece(0, 2), piece(0, 3)], 1), false);
});

test('没集齐不发奖，集齐一站发一次、每站各一次', () => {
  assert.deepEqual(pendingRewards({pieces: [piece(0, 1), piece(0, 2)], claimed: []}), []);
  const one = pendingRewards({pieces: [piece(0, 1), piece(0, 2), piece(0, 3)], claimed: []});
  assert.equal(one.length, 1);
  assert.deepEqual(Object.keys(one[0]).sort(), ['coins', 'id', 'items', 'kind', 'scene']);
  assert.equal(one[0].id, 'atlas-0');
  assert.equal(one[0].coins, V12.rewards.atlasPerScene);
  assert.deepEqual(one[0].items, [], '道具接口先留空数组');
  const all = pendingRewards({
    pieces: [0, 1, 2, 3].flatMap((scene) => [piece(scene, 1), piece(scene, 2), piece(scene, 3)]),
    claimed: [],
  });
  assert.deepEqual(all.map((r) => r.id), ['atlas-0', 'atlas-1', 'atlas-2', 'atlas-3']);
  assert.equal(REWARD_DEFS.length, 4);
});

test('领取是幂等的：金币只加一次，claimed 记进去', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.money = 0;
  c.pieces = turn([piece(c.scene, 1), piece(c.scene, 2)]);
  assert.deepEqual(c.claimRewards(), [], '两页还不发');
  assert.equal(c.money, 0);
  c.pieces = turn([piece(c.scene, 1), piece(c.scene, 2), piece(c.scene, 3)]);
  const granted = c.claimRewards();
  assert.equal(granted.length, 1);
  assert.equal(c.money, V12.rewards.atlasPerScene);
  assert.deepEqual(c.claimed, ['atlas-0']);
  assert.deepEqual(c.claimRewards(), [], '第二次不再发');
  assert.equal(c.money, V12.rewards.atlasPerScene);
  assert.deepEqual(c.lastRewards.map((r) => r.id), ['atlas-0'], '上次发放的记录留着给 UI 用');
});

test('claimed 跟着存档往返，坏值只丢自己不清档', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.money = 300;
  c.pieces = turn([piece(c.scene, 1), piece(c.scene, 2), piece(c.scene, 3)]);
  c.claimRewards();
  const round = SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
  assert.deepEqual(round.claimed, ['atlas-0']);
  assert.equal(round.money, 300 + V12.rewards.atlasPerScene);
  assert.deepEqual(round.claimRewards(), []);

  const broken = JSON.parse(JSON.stringify(c.serialize()));
  broken.claimed = [1, null, '', 'atlas-0', 'atlas-0', 'x'.repeat(80)];
  const fixed = SculptureChallenge.restore(broken);
  assert.deepEqual(fixed.claimed, ['atlas-0'], '只留合法且去重（超长串被丢）');
  assert.equal(fixed.money, 300 + V12.rewards.atlasPerScene);

  const old = JSON.parse(JSON.stringify(c.serialize()));
  delete old.claimed;
  const legacy = SculptureChallenge.restore(old);
  assert.deepEqual(legacy.claimed, [], '旧档没这个字段就是空');
  assert.equal(legacy.money, 300 + V12.rewards.atlasPerScene);
});

test('奖励发到 UI 时是可直接渲染的整数', () => {
  const c = new SculptureChallenge({tutorial: false});
  c.pieces = turn([piece(c.scene, 1), piece(c.scene, 2), piece(c.scene, 3)]);
  const [reward] = c.claimRewards();
  assert.ok(Number.isSafeInteger(reward.coins) && reward.coins > 0);
  assert.ok(Number.isSafeInteger(reward.scene) && reward.scene >= 0 && reward.scene < 4);
  assert.equal(c.piece.pixels.length, SIZE * SIZE, '领奖不动正在做的作品');
});
