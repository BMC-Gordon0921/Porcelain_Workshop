import {V12} from './assets/data/v12.js';
import {ORDERS_PER_SCENE} from './campaign.js';

// 一次性奖励的统一入口。新增一类奖励 = 往 REWARD_DEFS 加一条，不用改领取流程。
// 每条奖励的形状固定为 {id, kind, scene, coins, items}：
//   id     存档里去重用的键，改了等于重新发一次，别随手改
//   kind   奖励类别，UI 与文案按它分派
//   coins  金币数，0 表示不给钱
//   items  道具列表，v1.2 恒为空数组（先留接口，将来接道具不用动存档结构）
export const REWARD_DEFS = Array.from({length: 4}, (_, scene) => ({
  id: `atlas-${scene}`,
  kind: 'atlas',
  scene,
  coins: V12.rewards.atlasPerScene,
  items: [],
}));

// 某站的图鉴是否集齐：该站的 ORDERS_PER_SCENE 单各有一件入柜。
export function sceneAtlasDone(pieces, scene) {
  const levels = new Set(pieces.filter((p) => p?.scene === scene && !p.practice && p.level <= ORDERS_PER_SCENE).map((p) => p.level));
  return levels.size >= ORDERS_PER_SCENE;
}

// 纯函数：算出还没领、且当前条件已满足的奖励。已领的看 claimed。
export function pendingRewards({pieces = [], claimed = []} = {}) {
  const taken = new Set(claimed);
  return REWARD_DEFS.filter((def) => !taken.has(def.id) && sceneAtlasDone(pieces, def.scene)).map((def) => ({
    ...def,
    items: [...def.items],
  }));
}
