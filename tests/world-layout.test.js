// v1.2.4：施釉台删掉之后，剩下六台必须真的不打架——碰撞盒两两不相交，走近点落在盒外且在面前。
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STATIONS} from '../src/world.js';

const boxes = STATIONS.map((s) => ({
  id: s.id,
  x0: s.x - s.w / 2,
  x1: s.x + s.w / 2,
  z0: s.z - s.d / 2,
  z1: s.z + s.d / 2,
}));

test('工作台碰撞盒两两不相交', () => {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const overlapX = a.x0 < b.x1 && b.x0 < a.x1;
      const overlapZ = a.z0 < b.z1 && b.z0 < a.z1;
      assert.ok(!(overlapX && overlapZ), `${a.id} 与 ${b.id} 的碰撞盒重叠`);
    }
  }
});

test('每个工作台的接近点都在盒外，且离开时不会掉进别的盒子', () => {
  for (const s of STATIONS) {
    const [ax, az] = s.approach;
    for (const b of boxes) {
      const inside = ax > b.x0 && ax < b.x1 && az > b.z0 && az < b.z1;
      assert.equal(inside, false, `${s.id} 的接近点落在 ${b.id} 的碰撞盒里`);
    }
  }
});

test('站点 id 不重复，且六个工位都在', () => {
  const ids = STATIONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['clay', 'wheel', 'carve', 'paint', 'kiln', 'serve']) assert.ok(ids.includes(id), `缺少工位 ${id}`);
});
