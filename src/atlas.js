// 图鉴（v1.2 P4）：按纹样组织的 12 页，每页 = 4 站之一 × 3 单之一。
// 只做纯逻辑：解锁判定与渲染数据；文案全部来自 src/assets/data/atlas.js（中英各一份）。
import {ATLAS} from './assets/data/atlas.js';

export const ATLAS_PAGES = ATLAS.pages;

export const pageKey = (scene, level) => `${scene}:${level}`;

// 收录过这一单（展示柜里有件）就算解锁——图鉴跟着作品走，不看订单进度。
export function isUnlocked(page, pieces = []) {
  return pieces.some(p => !p.practice && p.scene === page.scene && p.level === page.level);
}

export function unlockedCount(pieces = []) {
  return ATLAS_PAGES.filter(page => isUnlocked(page, pieces)).length;
}

export function pageFor(scene, level) {
  return ATLAS_PAGES.find(page => page.scene === scene && page.level === level) || null;
}

// 「你的这件与它的差」：真品那侧是页内固定文案，你这侧永远用真实分项。
export function diffLine(page, piece) {
  if (!piece) return null;
  const shape = Number.isFinite(piece.shape) ? Math.round(piece.shape * 10) / 10 : null;
  const paint = Number.isFinite(piece.paint) ? Math.round(piece.paint * 10) / 10 : null;
  const score = Math.round(piece.score * 10) / 10;
  return {score, shape, paint, compare: page.compare};
}

// 渲染数据：页面 + 你的作品（可能为 null）。上色只认瓷白/钴蓝两色，故不再逐色统计。
export function pageView(page, pieces = []) {
  const piece = pieces.find(p => !p.practice && p.scene === page.scene && p.level === page.level) || null;
  return {page, piece, unlocked: !!piece, diff: diffLine(page, piece)};
}
