// 展示柜（v1.2 P3）：评级、柜格取样、离线结算。
// 纯函数，不碰 DOM，也不改 state；由 sculpture.js / main.js 调用。
import {V12} from './assets/data/v12.js';

export const RATING_ORDER = ['common', 'fine', 'master'];

// 评级：绝品 ≥95、精品 ≥88，其余普通；带窑变上浮一档（上限绝品）。
export function ratingFor(score, glazed = false) {
  const {master, fine} = V12.rating;
  let index = score >= master ? 2 : score >= fine ? 1 : 0;
  if (glazed) index = Math.min(RATING_ORDER.length - 1, index + 1);
  return RATING_ORDER[index];
}

export function pieceRate(rarity) {
  return V12.offline.rate[rarity] ?? V12.offline.rate.common;
}

// 一件藏品的评级：窑变（有 variant）上浮一档。
export function pieceRarity(piece) {
  return ratingFor(piece?.score || 0, !!piece?.variant);
}

// 每站柜格最多取最近 N 件。
export function showcase(pieces, scene, limit = V12.showcase.perScene) {
  return pieces.filter(piece => piece.scene === scene && !piece.sold).slice(-limit);
}

// 离线结算：小时数封顶 24h；每站按自身题签倍率放大；单次总额封顶 240。
// 门槛不足（<10 分钟）或挣不到钱时返回 null，调用方不弹结算卡。
export function offlineSettlement({pieces = [], multipliers = [], lastAt = 0, now = Date.now()}) {
  const {capCoins, capHours, minIntervalMs} = V12.offline;
  const safeLast = Number.isFinite(lastAt) ? lastAt : 0;
  const elapsed = Math.max(0, now - safeLast);
  if (elapsed < minIntervalMs) return null;
  const hours = Math.min(capHours, elapsed / 3600000);
  const perScene = [];
  let raw = 0, gross = 0;
  for (let scene = 0; scene < 4; scene++) {
    const list = pieces.filter(piece => piece.scene === scene && !piece.sold);
    if (!list.length) continue;
    const sceneRaw = list.reduce((sum, piece) => sum + pieceRate(pieceRarity(piece)) * (piece.practice ? V12.showcase.lessonValueFactor : 1) * hours, 0);
    const multiplier = multipliers[scene] || 1;
    raw += sceneRaw; gross += sceneRaw * multiplier;
    perScene.push({scene, count: list.length, raw: Math.round(sceneRaw), multiplier, coins: Math.round(sceneRaw * multiplier)});
  }
  const coins = Math.min(capCoins, Math.round(gross));
  if (coins <= 0) return null;
  return {coins, raw: Math.round(raw), gross: Math.round(gross), hours, count: perScene.reduce((sum, row) => sum + row.count, 0), capped: gross > capCoins, perScene};
}
