// 订单难度（1–5）：由 docs/关卡设计-1.2.4.md 的 A–F 判据实测得出，站内严格递增。
// 难度只管两件事：结算面板上的星数，以及「效率」那一栏的限时（=工作台的 EFFICIENCY_LIMITS_MS）。
// 纹样本身的像素数据在 patterns.js；工艺在 orders.js。三者都不依赖本文件。
import {EFFICIENCY_LIMITS_MS, efficiencyLimitFor} from '../../workshop.js';

// 12 个 pattern id → 难度。逐行对应 docs/关卡设计-1.2.4.md 的速查表，测试把两边钉在一起。
export const ORDER_DIFFICULTY = {
 's0-1-yingqing-bowl': 2,
 's0-2-lotus-meiping': 3,
 's0-3-huozhao-shard': 4,
 's1-1-figure-jar': 2,
 's1-2-linglong-bowl': 3,
 's1-3-yuhuchun-vase': 4,
 's2-1-official-bowl': 3,
 's2-2-monk-cap-ewer': 4,
 's2-3-restored-vat': 5,
 's3-1-decal-plate': 3,
 's3-2-bird-flower-vase': 4,
 's3-3-lidded-jar': 5,
};

// 五张练习单、旧存档、没登记的 id 一律按 1 算（跟以前一档到底的行为一致）。
export function difficultyOf(id){ return ORDER_DIFFICULTY[id] ?? 1; }

// 效率限时由难度换算：1→5 分钟 … 4→8 分钟、5→10 分钟。
// 分钟数从工作台的毫秒表推导，两边只有一个来源。
export const EFFICIENCY_MINUTES = EFFICIENCY_LIMITS_MS.map(ms => ms / 60000);

export function efficiencyLimitMs(id){ return efficiencyLimitFor(difficultyOf(id)); }
