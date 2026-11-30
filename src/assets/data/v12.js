// v1.2 可调数值集中在此。代码只读配置，不写死数字。
// 取值与可调范围见 docs/gdd-v1.2.md §10。
export const V12 = {
  // 取泥台三级泥形：每行宽度 = 目标该行宽度 × ratio（Lv1 是竖长泥柱，只取目标最大宽度）
  clayRatios: [0.5, 0.6, 0.66],
  clayCornerRadius: 7,
  handRadius: {min: 14, max: 34, default: 22},
  // 题签三档：价 / 离线收益倍率 / 该区展示柜最大等级（v1.2.1 起不再当开站门票）
  signTiers: [
    {price: 200, mult: 1, name: '签条'},
    {price: 350, mult: 1.1, name: '配盖'},
    {price: 500, mult: 1.2, name: '锦盒'},
  ],
  // 展示柜评级线
  rating: {master: 95, fine: 88},
  // 离线结算：每件每小时速率按评级取，单次与时长都封顶
  offline: {
    rate: {common: 6, fine: 9, master: 14},
    capCoins: 240,
    capHours: 24,
    minIntervalMs: 600000,
  },
  // 展示柜每站格位与存档缩略图边长（112 → 28 降采样）
  showcase: {perScene: 3, thumb: 112, pieceLimit: 12, lessonValueFactor: .2},
  // v1.2.1 展示柜：每区独立，Lv1 免费 1 层 3 格，最多 3 层 9 格；
  // 上限由该区题签档位决定（签条 1 / 配盖 2 / 锦盒 3），升级另付硬币。
  cabinet: {tiers: 3, slotsPerTier: 3, baseLevel: 1, upgradeCost: [0, 120, 260]},
  // v1.2.1 世界切换：本站图鉴收录够 2 / 3 页即可前往下一站，去过的世界自由往返
  worldGate: {atlasPagesRequired: 2, atlasPagesPerScene: 3},
  // v1.2.1 首页文物轮播：空闲 5 秒自动切换，只预载相邻 1 件
  heroCarousel: {idleSeconds: 5, preloadRadius: 1},
  // v1.2.1 效率计时：60 秒没有任何键鼠/触屏输入即视为挂机，计时暂停；一动就续
  efficiency: {idlePauseMs: 60000},
  // 一次性奖励：目前只有「集齐某站 3 页图鉴」，每站发一次；将来接道具只改 rewards.js 的定义
  rewards: {atlasPerScene: 120},
  // 窑变：每件最多烧两次，第二次火候带收窄到 0.60，只改外观不改分数
  kiln: {
    maxFirings: 2,
    bandFactor: 0.6,
    palette: ['瓷白', '影青', '钴蓝', '霁蓝', '祭红', '郎窑红', '茶叶末', '窑变紫'],
    // 窑位只决定偏色方向：前窑偏亮、中窑最稳、后窑偏深
    zones: [
      {id: 'front', name: '前窑', bias: -1},
      {id: 'middle', name: '中窑', bias: 0},
      {id: 'back', name: '后窑', bias: 1},
    ],
    // 釉料决定成功率与偏色表；success 越高越容易出正色
    glazes: [
      {id: 'qingbai', name: '影青', success: 0.9, colors: ['影青', '瓷白', '霁蓝']},
      {id: 'blue', name: '青花', success: 0.8, colors: ['钴蓝', '霁蓝', '影青']},
      {id: 'sacrificial', name: '祭红', success: 0.55, colors: ['祭红', '郎窑红', '窑变紫']},
      {id: 'copper', name: '铜红', success: 0.4, colors: ['郎窑红', '祭红', '茶叶末']},
      {id: 'flare', name: '窑变釉', success: 0.3, colors: ['窑变紫', '茶叶末', '霁蓝']},
    ],
    // 稀有度权重：普通/精品/绝世，由火候比例与釉料成功率加权
    rarity: {common: 1, fine: 0.42, master: 0.12},
  },
};
