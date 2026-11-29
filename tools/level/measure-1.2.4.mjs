// 实测 12 单纹样：像素统计 + A-F 判据命中 + 难度复算 + 预览图
// 用法：node tools/level/measure-1.2.4.mjs [preview.ppm]
// 判据见 docs/关卡设计-1.2.4.md；1 世界单位 = SIZE/100 = 1.12 画布像素。
import { writeFileSync } from 'node:fs';
import { SIZE, PALETTE, createTarget } from '../../src/sculpture.js';
import { PATTERNS } from '../../src/assets/data/patterns.js';
import { craftOf } from '../../src/assets/data/orders.js';

const UNITS_PER_PX = SIZE / 100;      // 1.12 像素/单位
const THIN_PX = 2.5;                  // 窄带阈值（画布像素）
const SHARE_OK = .6;                  // D：主色占比阈值
const MIRROR_OK = .95;                // E：左右一致率阈值
const STROKES_A = 8;                  // A：笔划数阈值
const ISLAND_MIN = 20;                // C：封闭区最小像素数（小于此值的夹缝是取样噪声，玩家看不见也刻不出来）

// 一条 stroke 的最小带宽（世界单位）；只有能判宽度的形状参与 B
function thinWidth(s) {
  if (s.shape === 'rect') return Math.min(s.w, s.h);
  if (s.shape === 'ring') return s.thickness ?? (s.r - (s.inner ?? 0));
  if (s.shape === 'arc') return s.thickness ?? 2;
  if (s.shape === 'dots' && s.points) return s.radius * 2;
  if (s.shape === 'dots') return s.radius * 2;
  return Infinity; // poly / ellipse：靠折线描边，不算窄带
}

// 4-连通域：返回 {label, count}，并标记是否触边
function components(pixels, test) {
  const seen = new Uint8Array(SIZE * SIZE);
  const out = [];
  for (let i = 0; i < pixels.length; i++) {
    if (seen[i] || !test(pixels[i])) continue;
    const stack = [i];
    seen[i] = 1;
    let n = 0, edge = false, cells = [], sx = 0, sy = 0;
    while (stack.length) {
      const k = stack.pop();
      n++; cells.push(k);
      const x = k % SIZE, y = (k - x) / SIZE;
      sx += x; sy += y;
      if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) edge = true;
      const push = j => { if (!seen[j] && test(pixels[j])) { seen[j] = 1; stack.push(j); } };
      if (x > 0) push(k - 1);
      if (x < SIZE - 1) push(k + 1);
      if (y > 0) push(k - SIZE);
      if (y < SIZE - 1) push(k + SIZE);
    }
    out.push({ n, edge, cells, cx: sx / n, cy: sy / n });
  }
  return out;
}

function measure(p) {
  const px = createTarget(p.id, p.scene);
  const clay = [], paint = [];
  let clayN = 0, paintN = 0;
  const primaryOf = new Map();
  for (let i = 0; i < px.length; i++) {
    const v = px[i];
    if (v === 0) continue;
    if (v === 1) { clayN++; clay.push(i); }
    else { paintN++; paint.push(i); primaryOf.set(v, (primaryOf.get(v) ?? 0) + 1); }
  }
  // 主色 = 出现最多的彩/釉材料号（釉上彩单取面积大的那支）
  let primary = 2, best = -1;
  for (const [v, n] of primaryOf) if (n > best) { best = n; primary = v; }
  const share = paintN / Math.max(1, clayN + paintN);

  // E：主色掩模镜像一致率
  const mask = new Uint8Array(SIZE * SIZE);
  for (const i of paint) mask[i] = 1;
  let inter = 0, union = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const a = mask[y * SIZE + x], b = mask[y * SIZE + (SIZE - 1 - x)];
      if (a || b) union++;
      if (a && b) inter++;
    }
  }
  const mirror = union ? inter / union : 1;

  // C：空腔（0 域不触边）与被釉围住的白泥（1 域不与任何 0 4-相邻）
  const cavities = components(px, v => v === 0).filter(c => !c.edge && c.n >= ISLAND_MIN);
  const enclosed = [];
  for (const comp of components(px, v => v === 1)) {
    if (comp.n < ISLAND_MIN) continue;
    let open = false;
    for (const k of comp.cells) {
      const x = k % SIZE, y = (k - x) / SIZE;
      if ((x > 0 && px[k - 1] === 0) || (x < SIZE - 1 && px[k + 1] === 0) ||
          (y > 0 && px[k - SIZE] === 0) || (y < SIZE - 1 && px[k + SIZE] === 0)) { open = true; break; }
    }
    if (!open) enclosed.push(comp);
  }
  const enclosedClay = enclosed.length;
  // 镜像误差最大的行，用来定位不对称的手绘点
  const rowMiss = [];
  for (let y = 0; y < SIZE; y++) {
    let m = 0;
    for (let x = 0; x < SIZE; x++) if (mask[y * SIZE + x] !== mask[y * SIZE + (SIZE - 1 - x)]) m++;
    if (m) rowMiss.push([y, m]);
  }
  rowMiss.sort((a, b) => b[1] - a[1]);
  const detail = {
    cavities: cavities.map(c => [Math.round(c.cx), Math.round(c.cy), c.n]),
    enclosed: enclosed.map(c => [Math.round(c.cx), Math.round(c.cy), c.n]),
    rows: rowMiss.slice(0, 3)
  };

  // B：最窄的一条带（世界单位 → 像素）
  const widths = p.strokes.map(thinWidth).filter(w => Number.isFinite(w));
  const minUnit = widths.length ? Math.min(...widths) : Infinity;
  const minPx = minUnit * UNITS_PER_PX;

  const hits = {
    A: p.strokes.length >= STROKES_A,
    B: minPx <= THIN_PX,
    C: cavities.length + enclosed.length > 0,
    D: share >= SHARE_OK,
    E: mirror < MIRROR_OK,
    F: (p.craftSet ?? []).length >= 2
  };
  const hitKeys = Object.keys(hits).filter(k => hits[k]);
  return {
    id: p.id, scene: p.scene, level: p.level, craft: craftOf(p.id), declared: p.difficulty,
    strokes: p.strokes.length, shapePx: clayN + paintN, clayPx: clayN, paintPx: paintN,
    share, mirror, minPx, cavities: cavities.length, enclosedClay, detail,
    hits: hitKeys, difficulty: Math.min(5, 1 + hitKeys.length), primary
  };
}

// ---- 预览图：12 张 112×112 拼成 4×3 的 PPM（scale 倍放大）----
function preview(rows, file) {
  const scale = 3, gap = 6, cols = 4;
  const tile = SIZE * scale;
  const W = cols * tile + (cols + 1) * gap;
  const H = Math.ceil(rows.length / cols) * tile + (Math.ceil(rows.length / cols) + 1) * gap;
  const buf = Buffer.alloc(W * H * 3, 24);
  const order = [...rows].sort((a, b) => a.scene - b.scene || a.level - b.level);
  order.forEach((row, idx) => {
    const px = createTarget(row.id, row.scene);
    const ox = gap + (idx % cols) * (tile + gap);
    const oy = gap + Math.floor(idx / cols) * (tile + gap);
    for (let y = 0; y < tile; y++) {
      for (let x = 0; x < tile; x++) {
        const v = px[Math.floor(y / scale) * SIZE + Math.floor(x / scale)];
        const hex = v === 0 ? '#111318' : (PALETTE[v] ?? '#ff00ff');
        const o = ((oy + y) * W + ox + x) * 3;
        buf[o] = parseInt(hex.slice(1, 3), 16);
        buf[o + 1] = parseInt(hex.slice(3, 5), 16);
        buf[o + 2] = parseInt(hex.slice(5, 7), 16);
      }
    }
  });
  writeFileSync(file, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), buf]));
  return { W, H };
}

const craftSets = new Map();
for (const p of PATTERNS) {
  if (!craftSets.has(p.scene)) craftSets.set(p.scene, new Set());
  craftSets.get(p.scene).add(craftOf(p.id));
}
for (const p of PATTERNS) p.craftSet = [...craftSets.get(p.scene)];

const rows = PATTERNS.map(measure);
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('id', 22) + pad('区/关', 7) + pad('工艺', 11) + pad('笔', 4) + pad('目标px', 8) +
  pad('主色px', 8) + pad('占比', 7) + pad('镜像', 7) + pad('最窄px', 8) + pad('腔/围', 7) + pad('命中', 12) + pad('难度', 5) + '声明');
let bad = 0;
for (const r of rows) {
  const flag = r.difficulty === r.declared ? '' : '  <-- 与声明不符';
  if (flag) bad++;
  console.log(pad(r.id, 22) + pad(`${r.scene}/${r.level}`, 7) + pad(r.craft, 11) + pad(r.strokes, 4) +
    pad(r.shapePx, 8) + pad(r.paintPx, 8) + pad((r.share * 100).toFixed(1) + '%', 7) +
    pad((r.mirror * 100).toFixed(1) + '%', 7) + pad(Number.isFinite(r.minPx) ? r.minPx.toFixed(2) : '-', 8) +
    pad(`${r.cavities}/${r.enclosedClay}`, 7) + pad(r.hits.join('') || '-', 12) + pad(r.difficulty, 5) + r.declared + flag);
}
// 站内严格递增检查
for (let scene = 0; scene < 4; scene++) {
  const ds = rows.filter(r => r.scene === scene).sort((a, b) => a.level - b.level).map(r => r.difficulty);
  const ok = ds.length === 3 && ds[0] < ds[1] && ds[1] < ds[2];
  if (!ok) { bad++; console.log(`!! 第 ${scene} 区难度不递增：${ds.join(',')}`); }
  else console.log(`第 ${scene} 区难度 ${ds.join(' < ')} ✓`);
}
// 诊断：命中 C 的封闭区、命中 E 的镜像误差行（定位要改的点）
for (const r of rows) {
  if (!r.hits.includes('C') && !r.hits.includes('E')) continue;
  const bits = [];
  if (r.detail.cavities.length) bits.push('空腔 ' + r.detail.cavities.map(c => `(${c[0]},${c[1]})n${c[2]}`).join(' '));
  if (r.detail.enclosed.length) bits.push('围住白泥 ' + r.detail.enclosed.map(c => `(${c[0]},${c[1]})n${c[2]}`).join(' '));
  if (r.hits.includes('E')) bits.push('镜像误差行 ' + r.detail.rows.map(([y, m]) => `y${y}:${m}`).join(' '));
  console.log(`   ${r.id} → ${bits.join('；')}`);
}
const out = process.argv[2];
if (out) { const { W, H } = preview(rows, out); console.log(`预览 ${out} ${W}x${H}`); }
console.log(bad ? `!! ${bad} 处需要修` : '全部一致 ✓');
