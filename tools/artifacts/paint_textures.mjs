// 12 件文物的程序化纹饰贴图（1024x512，u=绕器身一圈，v=从底到口）。
// 画在 Edge 的 canvas 里（playwright-core），toDataURL 后写 tools/artifacts/textures/<id>.png。
// 风格锚：釉下彩的「线」，不是色块；与 src/decals.js 的细线花瓣/叶脉/双线边饰同密度。
// u 无缝：所有环形/藤蔓/边饰都用整数周期的周期函数画；离散纹样用 seam() 在 -1024/0/+1024 各画一遍。
import {writeFileSync, mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import zlib from 'node:zlib';

const ROOT = 'D:/ECNU/BOKE/Porcelain_Workshop_Code';
const OUT = join(ROOT, 'tools/artifacts/textures');
const PW = 'D:/ECNU/BOKE/Porcelain_Workshop_Code/qa/pw/node_modules/playwright-core/index.mjs';

// z0/z1：该件器身的 z 范围（米），贴图 v 与它线性对应；mode='r' 的平器件用半径做 v。
export const SPECS = [
  {id: 'yingqing-bowl',    z0: 0, z1: 0.085, mode: 'z', tw: 2048, th: 1024, ncol: 160, boost: 1.3},
  {id: 'yuan-meiping',     z0: 0, z1: 0.306, mode: 'z'},
  {id: 'huozhao-shard',    z0: 0, z1: 0.012, mode: 'r', r0: 0.013, r1: 0.062},
  {id: 'yuan-jar-figures', z0: 0, z1: 0.240, mode: 'z'},
  {id: 'linglong-bowl',    z0: 0, z1: 0.080, mode: 'z'},
  {id: 'yuhuchun',         z0: 0, z1: 0.292, mode: 'z'},
  {id: 'official-bowl',    z0: 0, z1: 0.066, mode: 'z'},
  {id: 'monk-cap-ewer',    z0: 0, z1: 0.235, mode: 'z', boost: 1.0},
  {id: 'ming-vat',         z0: 0, z1: 0.230, mode: 'z'},
  {id: 'decal-plate',      z0: 0, z1: 0.030, mode: 'r', r0: 0.0, r1: 0.118},
  {id: 'famille-vase',     z0: 0, z1: 0.272, mode: 'z'},
  {id: 'lidded-jar',       z0: 0, z1: 0.235, mode: 'z'},
];

const {chromium} = await import(pathToFileURL(PW).href);

const browser = await chromium.launch({channel: 'msedge', headless: true});
const page = await browser.newPage();
await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');

const painted = await page.evaluate(([SPECS, NCOL]) => {
  // W/H 逐件可覆盖（S.tw/S.th）：只有需要放大的件改分辨率，其余 10 件保持 1024×512，
  // 不连带改动别人的 GLB。所有绘制工具都在调用时读 W/H，所以换档不用改画法。
  let W = 1024, H = 512;
  const TAU = Math.PI * 2;
  // 线宽乘子：1024px 贴到 0.5m 周长上，1px 线在屏幕上细到看不见，统一加粗。
  const LW = 1.85;
  // 确定性伪随机：同一 index 永远同一个数，跨运行可复现。
  const nz = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  function canvas() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    // 统一成「y 向上」：y=0 是底（v=0），y=512 是口（v=1）。所有纹饰按器物的米数坐标算 y。
    g.translate(0, H); g.scale(1, -1);
    return [c, g];
  }
  // 器物 z（米）→ 画布 y
  const V = (z, S) => (z - S.z0) / (S.z1 - S.z0) * H;

  function base(g, stops) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // 极细釉面颗粒：只铺少量，PNG 体积主要吃在这里。
  function grain(g, n, a = 0.07) {
    for (let i = 0; i < n; i++) {
      const x = nz(i + 3) * W, y = nz(i + 9000) * H;
      g.fillStyle = i % 2 ? `rgba(255,255,255,${a})` : `rgba(70,58,44,${a * 0.55})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  // 离散纹样跨接缝：在 -1024 / 0 / +1024 各画一次。
  function seam(g, fn) {
    for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); fn(); g.restore(); }
  }
  function path(g, pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  }
  function stroke(g, pts, o = {}) {
    const {w = 2, c = '#2c4f8f', a = 1, jit = 0, dash = null} = o;
    g.save();
    g.strokeStyle = c; g.lineWidth = (w) * LW; g.globalAlpha = a;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (dash) g.setLineDash(dash);
    g.beginPath();
    pts.forEach(([x, y], i) => {
      // 手绘抖动：低频正弦，不是逐点随机（逐点随机像锯齿，不像笔）
      const jx = jit ? Math.sin(x * 0.031 + i) * jit * 0.55 + Math.sin(x * 0.11 + i * 1.7) * jit * 0.25 : 0;
      const jy = jit ? Math.sin(x * 0.024 + i * 2.1) * jit * 0.6 + Math.sin(x * 0.083 + 1.3) * jit * 0.3 : 0;
      i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy);
    });
    g.stroke(); g.restore();
  }
  // 环形横线（整数周期，天生无缝）
  function ring(g, y, o = {}) { stroke(g, [[-2, y], [W + 2, y]], o); }
  // 花瓣：贝塞尔尖瓣，可渐变填充（粉彩要「白尖」）
  function petal(g, x, y, ang, len, wid, fill, edge, ew = 1.2, alpha = 1) {
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-wid, -len * 0.35, -wid * 0.72, -len * 0.88, 0, -len);
    g.bezierCurveTo(wid * 0.72, -len * 0.88, wid, -len * 0.35, 0, 0);
    if (Array.isArray(fill)) {
      const gr = g.createLinearGradient(0, -len, 0, 0);
      fill.forEach((c, i) => gr.addColorStop(i / (fill.length - 1), c));
      g.fillStyle = gr;
    } else g.fillStyle = fill;
    g.fill();
    if (edge) { g.strokeStyle = edge; g.lineWidth = (ew) * LW; g.stroke(); }
    g.restore();
  }
  // 青花莲：勾线花瓣 + 莲心留白 + 花心点
  function lotus(g, x, y, r, o = {}) {
    const {c = '#2c4f8f', a = 0.95, n = 8, ink = null, fill = null} = o;
    for (let j = 0; j < n; j++) {
      const ang = j / n * TAU + 0.2;
      const inner = 0.58;
      petal(g, x + Math.cos(ang) * r * inner, y + Math.sin(ang) * r * inner, ang + Math.PI / 2,
        r * 0.62, r * 0.2, fill || 'rgba(255,255,255,0)', c, 1.5, a);
      petal(g, x, y, ang + Math.PI / 2, r * 0.72, r * 0.16, fill || 'rgba(255,255,255,0)', c, 1.2, a * 0.8);
    }
    g.save(); g.globalAlpha = a * 0.9;
    for (let j = 0; j < 7; j++) {
      const ang = j / 7 * TAU;
      g.beginPath(); g.arc(x + Math.cos(ang) * r * 0.1, y + Math.sin(ang) * r * 0.1, Math.max(1.4, r * 0.04), 0, TAU);
      g.fillStyle = ink || c; g.fill();
    }
    g.restore();
  }
  function leaf(g, x, y, ang, len, wid, fill, edge, alpha = 1) {
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    g.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    if (Array.isArray(fill)) {
      const gr = g.createLinearGradient(0, 0, 0, -len);
      fill.forEach((c, i) => gr.addColorStop(i / (fill.length - 1), c));
      g.fillStyle = gr;
    } else g.fillStyle = fill;
    g.fill();
    if (edge) { g.strokeStyle = edge; g.lineWidth = (1.1) * LW; g.stroke(); }
    g.restore();
    if (edge) stroke(g, [[x + Math.cos(ang + Math.PI / 2) * 0.6, y + Math.sin(ang + Math.PI / 2) * 0.6],
      [x + Math.cos(ang + Math.PI / 2) * 0.6 + Math.sin(ang) * -len, y + Math.sin(ang + Math.PI / 2) * 0.6 - Math.cos(ang) * len]],
    {w: 0.7, c: edge, a: 0.5 * alpha});
  }
  // 尖瓣带（莲瓣 / 蕉叶 / 云肩）：周期 = 整数等分，接缝自动对齐
  // fill = 瓣内淡色（青花的标准画法是「勾线 + 平涂」，只勾线会读成草叶）；
  // c2 = 外侧淡晕（积釉/重笔）。两层一起才有瓷器的厚度。
  function lappets(g, yBase, yTip, n, o = {}) {
    const {c = '#2c4f8f', c2 = null, a = 0.95, tip = 0, w = 1.6, inner = null, fill = null, chord = false} = o;
    const p = W / n;
    seam(g, () => {
      for (let i = -1; i <= n; i++) {
        const x = i * p;
        const mx = x + p / 2;
        const petalPath = () => {
          g.beginPath(); g.moveTo(x, yBase);
          g.quadraticCurveTo(x + p * 0.18, yBase + (yTip - yBase) * 0.55, mx, yTip + tip);
          g.quadraticCurveTo(x + p * 0.82, yBase + (yTip - yBase) * 0.55, x + p, yBase);
          g.closePath();
        };
        g.save(); g.lineJoin = 'round';
        if (fill) { petalPath(); g.fillStyle = fill; g.globalAlpha = a; g.fill(); }
        if (c2) { petalPath(); g.strokeStyle = c2; g.lineWidth = (w * 2.8) * LW; g.globalAlpha = a * 0.24; g.stroke(); }
        petalPath();
        g.strokeStyle = c; g.lineWidth = (w) * LW; g.globalAlpha = a; g.stroke();
        if (inner) { // 瓣内主筋
          g.beginPath(); g.moveTo(mx, yBase + 2); g.quadraticCurveTo(mx, (yBase + yTip) / 2, mx, yTip + tip * 0.8);
          g.lineWidth = (w * 0.55) * LW; g.globalAlpha = a * 0.6; g.stroke();
        }
        if (chord) { // 底线：让一组瓣读成「带」而不是一排三角
          g.beginPath(); g.moveTo(x, yBase); g.lineTo(x + p, yBase);
          g.strokeStyle = c; g.lineWidth = (w * 0.9) * LW; g.globalAlpha = a * 0.85; g.stroke();
        }
        g.restore();
      }
    });
  }
  // 回纹（雷纹）：方折螺旋，等分周期
  function fret(g, yBase, h, n, o = {}) {
    const {c = '#2c4f8f', a = 0.95, w = 1.7} = o;
    const p = W / n;
    g.save(); g.strokeStyle = c; g.lineWidth = (w) * LW; g.globalAlpha = a; g.lineJoin = 'miter';
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const x = i * p + 3, y = yBase, u = p - 6, v = h;
      g.moveTo(x, y);
      g.lineTo(x, y + v * 0.12); g.lineTo(x + u, y + v * 0.12);
      g.lineTo(x + u, y + v * 0.88); g.lineTo(x + u * 0.28, y + v * 0.88);
      g.lineTo(x + u * 0.28, y + v * 0.42); g.lineTo(x + u * 0.68, y + v * 0.42);
      g.lineTo(x + u * 0.68, y + v * 0.66);
      g.moveTo(x + u * 0.28, y + v * 0.12);
    }
    g.stroke(); g.restore();
  }
  function doubleLine(g, y, gap, o = {}) {
    ring(g, y, o); ring(g, y + gap, o);
  }
  // 稀疏深料斑点（苏麻离青沉料）
  function speckle(g, y0, y1, n, a = 0.4) {
    for (let i = 0; i < n; i++) {
      const x = nz(i * 2.7 + 11) * W, y = y0 + nz(i * 5.3 + 7) * (y1 - y0);
      g.fillStyle = `rgba(24,40,74,${a * (0.4 + nz(i) * 0.6)})`;
      const s = 1 + nz(i + 41) * 1.4;
      g.fillRect(x, y, s, s * 0.8);
    }
  }

  // —— 二方连续（scrolling band）三件套公用件：花头 + 卷叶 + 枝干 ——
  // 卷叶：一段卷曲的藤尾（青花「卷草」），dir=-1 镜像。所有带的连续感靠它。
  function curl(g, x, y, len, dir, o = {}) {
    const {w = 1.4, c = '#2c4f8f', a = 0.8} = o;
    g.save(); g.translate(x, y); g.scale(dir, 1);
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.55, len * 0.05, len * 0.98, -len * 0.22, len * 0.70, -len * 0.64);
    g.bezierCurveTo(len * 0.54, -len * 0.92, len * 0.16, -len * 0.78, len * 0.26, -len * 0.44);
    g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = (w) * LW; g.lineCap = 'round'; g.stroke();
    g.restore();
  }
  // 主装饰带：n 组「花头 + 左右卷叶 + 叶」挂在一条双色枝干上。
  // 周期 = 整数 → 跨接缝无缝；大花/小花交替，保证 3–4 个完整 motif 落在可见面（约 1/3 周长）。
  function scrollBand(g, yC, amp, n, o = {}) {
    const {c = '#2c4f8f', c2 = '#5f7fb4', r = 30, a = 0.9, ink = null, fill = null, scale = 1} = o;
    const amp2 = amp * 0.35;
    const yAt = x => yC + Math.sin(x / W * TAU * n) * amp + Math.sin(x / W * TAU * n * 2 + 1.1) * amp2;
    const pts = [];
    for (let x = -8; x <= W + 8; x += 4) pts.push([x, yAt(x)]);
    stroke(g, pts, {w: 5.4, c: c2, a: 0.26});              // 淡档：积釉/晕
    stroke(g, pts, {w: 1.9, c, a: a * 0.9});               // 深档：笔锋
    seam(g, () => {
      for (let i = 0; i < n; i++) {
        const x = i * W / n + W / (2 * n);
        const y = yAt(x);
        const big = i % 2 === 0;
        const rr = (big ? r : r * 0.64) * scale;
        lotus(g, x, y + rr * 0.12, rr, {c, a, n: big ? 8 : 7, ink, fill});
        // 一对卷叶 + 一对叶：把花「托」起来
        for (const s of [-1, 1]) {
          curl(g, x + s * rr * 0.5, y - rr * 0.2, rr * 1.05, s, {w: 1.5, c, a: a * 0.85});
          leaf(g, x + s * rr * 1.02, y - rr * 0.02, s > 0 ? -0.5 : Math.PI + 0.5,
            rr * 0.72, rr * 0.27, fill || 'rgba(44,79,143,0.14)', c, a * 0.8);
        }
        stroke(g, [[x, y - rr * 0.52], [x, y - rr * 0.18]], {w: 1.4, c, a: a * 0.55});
      }
    });
    return yAt;
  }
  // 边饰带：两道弦 + 中间连续回纹，占高度 4–8%
  function edgeBand(g, y0, y1, n, o = {}) {
    const {c = '#2c4f8f', a = 0.9, w = 1.5} = o;
    ring(g, y0, {w, c, a});
    ring(g, y1, {w, c, a});
    fret(g, y0 + (y1 - y0) * 0.16, (y1 - y0) * 0.68, n, {c, a: a * 0.95, w: w * 1.05});
  }

  // —— 影青「双刀刻花」工具（内外壁共用）——
  // 影青不靠颜色画，靠釉在刀槽里积厚：一条刻线 = 积釉晕 + 主刀 + 侧向阴影 + 刀棱反光。
  // 线宽是写死的像素（主 2.6 / 副 1.4 @2048），不乘 LW —— 换分辨率时刻花不会跟着糊掉。
  const YQ = {POOL: '#93b3a7', MAIN: '#6b8b82', DARK: '#41605a', LIT: '#ffffff'};
  // 折线法向偏移：双刀的「侧线」就是同一刀口横向错开一点点。
  const offx = (pts, d) => pts.map((p, i, a) => {
    const q0 = a[Math.max(0, i - 1)], q1 = a[Math.min(a.length - 1, i + 1)];
    const dx = q1[0] - q0[0], dy = q1[1] - q0[1], L = Math.hypot(dx, dy) || 1;
    return [p[0] - dy / L * d, p[1] + dx / L * d];
  });
  function carveG(g, pts, o = {}) {
    const {mw = 2.6, sw = 1.4, a = 0.92} = o;
    // 积釉晕要够宽够「青」，否则缩到 540px 屏幕宽时整条刻花会被平均成一片白。
    // 缩到 540px = 4× 降采样，主刀 2.6px 只剩 0.65px —— 真正撑住远看观感的是这圈晕。
    stroke(g, pts, {w: mw * 6.5 / LW, c: YQ.POOL, a: a * 0.34, jit: 0.8});
    stroke(g, pts, {w: mw / LW, c: YQ.MAIN, a, jit: 0.8});
    stroke(g, offx(pts, -3.4), {w: sw / LW, c: YQ.DARK, a: a * 0.62, jit: 0.8});
    stroke(g, offx(pts, 3.0), {w: 1.0 / LW, c: YQ.LIT, a: a * 0.5, jit: 0.8});
  }

  const PAINT = {
    // 1 影青刻花碗：双刀刻花（主刀 2.6px + 侧向阴影 1.4px @2048），青白偏冷，全图无钴蓝
    'yingqing-bowl'(g, S) {
      base(g, [[0, '#d5e3db'], [0.32, '#dfeae3'], [0.72, '#e7f0ea'], [1, '#d9e6de']]);
      const carve = (pts, o) => carveG(g, pts, o);
      const line = y => [[-4, y], [W + 4, y]];
      // 口沿：一圈主刀 + 一圈细刻
      carve(line(V(0.0796, S)), {mw: 3.0, sw: 1.6});
      carve(line(V(0.0770, S)), {mw: 1.7, sw: 1.1, a: 0.7});
      // 腹下莲瓣 12 瓣：双刀轮廓 + 瓣内中脊刻线
      const nP = 12, pP = W / nP, yB = V(0.0325, S), yT = V(0.0510, S);
      const midY = yB + (yT - yB) * 0.52;
      seam(g, () => {
        for (let i = 0; i <= nP; i++) {
          const x = i * pP, mx = x + pP / 2;
          const q = (t, x0, cx, x1, y0, cy, y1) => {
            const u = 1 - t;
            return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
          };
          // 先画中脊（主刀 2.0 + 侧影），再压轮廓，中脊才不会被轮廓盖住
          carve([[mx, yB + 3], [mx + 1, midY], [mx, yT - 5]], {mw: 2.0, sw: 1.2, a: 0.78});
          const pts = [];
          // 控制点外扩 = 瓣侧向外鼓，才不会画成一排尖栅栏
          for (let k = 0; k <= 9; k++) pts.push(q(k / 9, x, x - pP * 0.09, mx, yB, midY, yT));
          for (let k = 9; k >= 0; k--) pts.push(q(k / 9, mx, x + pP * 1.09, x + pP, yT, midY, yB));
          carve(pts, {mw: 2.6, sw: 1.4});
        }
      });
      // 胫部一圈刻线
      carve(line(V(0.0272, S)), {mw: 1.8, sw: 1.2, a: 0.72});
      carve(line(V(0.0232, S)), {mw: 1.4, sw: 1.0, a: 0.55});
      // 主带：缠枝刻花 8 组（全刻线、无平涂 —— 影青不填色）
      const nS = 8, yC = V(0.0700, S), amp = 26;
      const yAt = x => yC + Math.sin(x / W * TAU * nS) * amp + Math.sin(x / W * TAU * nS * 2 + 1.1) * amp * 0.35;
      const stem = [];
      for (let x = -10; x <= W + 10; x += 10) stem.push([x, yAt(x)]);
      carve(stem, {mw: 3.0, sw: 1.5, a: 0.9});
      carve(line(V(0.0640, S)), {mw: 1.6, sw: 1.1, a: 0.6});
      const curlPts = (x, y, r, dir) => {
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const a = Math.PI * 1.2 - k / 8 * Math.PI * 1.45;
          pts.push([x + Math.cos(a) * r * dir, y + Math.sin(a) * r * 0.72]);
        }
        return pts;
      };
      seam(g, () => {
        for (let i = 0; i < nS; i++) {
          const x = i * W / nS + W / (2 * nS), y = yAt(x);
          const rr = i % 2 ? 34 : 52;      // 大小花交替 = 二方连续的节奏（2048 档按像素放大）
          for (let j = 0; j < 8; j++) {
            const ang = j / 8 * TAU + 0.2;
            const px = x + Math.cos(ang) * rr * 0.40, py = y + Math.sin(ang) * rr * 0.40;
            const tx = px + Math.cos(ang) * rr * 0.58, ty = py + Math.sin(ang) * rr * 0.58;
            const nx = -Math.sin(ang) * rr * 0.10, ny = Math.cos(ang) * rr * 0.10;
            carve([[px + nx, py + ny], [tx, ty], [px - nx, py - ny]], {mw: 1.9, sw: 1.1, a: 0.8});
          }
          // 花心：一小圈刻线，把八片瓣收成「一朵花」而不是一根星芒
          const cn = [];
          for (let k = 0; k <= 8; k++) {
            const a2 = k / 8 * TAU;
            cn.push([x + Math.cos(a2) * rr * 0.21, y + Math.sin(a2) * rr * 0.21]);
          }
          carve(cn, {mw: 1.6, sw: 1.0, a: 0.7});
          for (const s of [-1, 1]) {
            carve(curlPts(x + s * rr * 0.42, y - rr * 0.18, rr * 0.62, s), {mw: 1.7, sw: 1.0, a: 0.7});
          }
        }
      });
      grain(g, 7000, 0.045);
    },

    // 1b 影青刻花碗「内壁」独立小贴图（1024×256）：内壁是单独材质，v 映射到 z 0.018→0.0843。
    // 只做一圈简单刻花（14 瓣 + 两道弦），不抢外壁的缠枝主带。
    'yingqing-bowl-inner'(g, S) {
      base(g, [[0, '#e1ece6'], [0.45, '#e9f1ec'], [1, '#e3ece7']]);
      const line = y => [[-4, y], [W + 4, y]];
      carveG(g, line(V(0.0812, S)), {mw: 2.8, sw: 1.6, a: 0.7});
      carveG(g, line(V(0.0432, S)), {mw: 2.4, sw: 1.4, a: 0.65});
      const nP = 16, pP = W / nP, yB = V(0.0520, S), yT = V(0.0700, S);
      const midY = yB + (yT - yB) * 0.5;
      const q = (t, x0, cx, x1, y0, cy, y1) => {
        const u = 1 - t;
        return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
      };
      seam(g, () => {
        for (let i = 0; i <= nP; i++) {
          const x = i * pP, mx = x + pP / 2;
          const pts = [];
          for (let k = 0; k <= 8; k++) pts.push(q(k / 8, x, x + pP * 0.26, mx - pP * 0.06, yB, midY, yT));
          for (let k = 8; k >= 0; k--) pts.push(q(k / 8, mx + pP * 0.06, x + pP * 0.74, x + pP, yT, midY, yB));
          carveG(g, pts, {mw: 2.6, sw: 1.5, a: 0.62});
          carveG(g, [[mx, yB + 3], [mx, yT - 4]], {mw: 1.8, sw: 1.0, a: 0.5});
        }
      });
      // 瓣脚横线：把一圈尖角连成「瓣」而不是悬空的锯齿带
      carveG(g, line(V(0.0518, S)), {mw: 2.4, sw: 1.4, a: 0.6});
      grain(g, 900, 0.04);
    },

    // 2 元青花缠枝莲纹梅瓶：云肩 / 腹部大莲 / 胫部变形莲瓣，苏麻离青沉料
    'yuan-meiping'(g, S) {
      base(g, [[0, '#ebe5d7'], [0.25, '#f2ecdf'], [0.75, '#f4efe4'], [1, '#ece6d9']]);
      const C = '#2c4f8f';
      // 弦纹：脚 / 胫上 / 腹上 / 颈根
      doubleLine(g, V(0.0180, S), 4, {w: 1.3, c: C, a: 0.9});
      doubleLine(g, V(0.0910, S), 4, {w: 1.4, c: C, a: 0.92});
      doubleLine(g, V(0.2035, S), 4, {w: 1.5, c: C, a: 0.92});
      doubleLine(g, V(0.2885, S), 3, {w: 1.2, c: C, a: 0.85});
      // 胫部变形莲瓣（12 瓣，瓣内一筋 + 云头）
      lappets(g, V(0.0230, S), V(0.0730, S), 12,
        {c: C, c2: '#5f7fb4', a: 0.9, w: 1.6, inner: true, fill: 'rgba(44,79,143,0.10)', chord: true});
      seam(g, () => {
        const p = W / 12;
        for (let i = 0; i < 14; i++) {
          const cx = i * p + p / 2;
          g.beginPath(); g.arc(cx, V(0.0745, S), 2.2, 0, TAU);
          g.fillStyle = C; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1;
          // 瓣内云头
          stroke(g, [[cx - 11, V(0.0480, S)], [cx, V(0.0535, S)], [cx + 11, V(0.0480, S)]], {w: 1.2, c: C, a: 0.7});
        }
      });
      // 腹部主带：缠枝莲 11 组（大花 / 小花交替 = 二方连续的节奏），双色枝干 + 卷叶
      scrollBand(g, V(0.1500, S), 19, 11, {c: C, c2: '#5f7fb4', r: 30, a: 0.92});
      // 腰下再压一道小卷草，把中段填满
      scrollBand(g, V(0.1090, S), 6, 12, {c: C, c2: '#7f97c2', r: 10, a: 0.78});
      // 胫部回纹边饰（占高约 4%）
      edgeBand(g, V(0.0085, S), V(0.0205, S), 40, {c: C, a: 0.88, w: 1.3});
      // 肩部云肩纹：12 片（可见面 4 片），每片内一朵花 + 一对卷叶
      lappets(g, V(0.2180, S), V(0.2760, S), 12,
        {c: C, c2: '#5f7fb4', a: 0.9, w: 1.7, fill: 'rgba(44,79,143,0.07)', chord: true});
      seam(g, () => {
        const p = W / 12;
        for (let i = 0; i < 12; i++) {
          const x = i * p + p / 2;
          // 云肩内框
          g.save(); g.globalAlpha = 0.5; g.strokeStyle = C; g.lineWidth = (1) * LW;
          g.beginPath(); g.moveTo(x - 20, V(0.2260, S));
          g.quadraticCurveTo(x - 18, V(0.2570, S), x, V(0.2710, S));
          g.quadraticCurveTo(x + 18, V(0.2570, S), x + 20, V(0.2260, S));
          g.stroke(); g.restore();
          lotus(g, x, V(0.2415, S), 11, {c: C, a: 0.85, n: 7});
          // 角隅小花：补三角之间的空白（不加碎点，只加一枚）
          lotus(g, i * p, V(0.2470, S), 7, {c: C, a: 0.58, n: 6});
        }
      });
      // 颈部小蕉叶
      lappets(g, V(0.2905, S), V(0.3050, S), 16, {c: C, a: 0.72, w: 1.1});
      speckle(g, V(0.02, S), V(0.30, S), 200, 0.34);
      grain(g, 800, 0.055);
    },

    // 3 火照：径向 v（u=角度，v=半径）。米色胎 + 酱色釉斑 + 刻痕 + 残破釉界
    'huozhao-shard'(g, S) {
      base(g, [[0, '#d9c49f'], [0.5, '#e2d0ae'], [1, '#d5bf99']]);
      // 酱色釉：从 v≈0.30 起，边界不规则（几段谐波，跨接缝连续）
      g.save();
      g.beginPath(); g.moveTo(-2, 512);
      for (let x = -2; x <= W + 2; x += 4) {
        const t = x / W * TAU;
        const yv = 0.62 + 0.26 * Math.sin(t * 1 + 0.9) + 0.06 * Math.sin(t * 3 + 2.1) + 0.02 * Math.sin(t * 11 + 0.2);
        g.lineTo(x, yv * H);
      }
      g.lineTo(W + 2, 512); g.closePath();
      const gr = g.createLinearGradient(0, 0.58 * H, 0, H);
      gr.addColorStop(0, '#97613e'); gr.addColorStop(0.45, '#855234'); gr.addColorStop(1, '#6d4026');
      g.fillStyle = gr; g.globalAlpha = 0.92; g.fill();
      g.restore();
      // 釉面浓淡（大块低频）
      for (let i = 0; i < 5; i++) {
        const x = nz(i + 5) * W, y = (0.42 + nz(i + 60) * 0.5) * H, r = 60 + nz(i + 20) * 120;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(30,16,8,0.18)'); rg.addColorStop(1, 'rgba(30,16,8,0)');
        g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // 釉界积釉暗线
      g.beginPath();
      for (let x = -2; x <= W + 2; x += 4) {
        const t = x / W * TAU;
        const yv = 0.62 + 0.26 * Math.sin(t * 1 + 0.9) + 0.06 * Math.sin(t * 3 + 2.1) + 0.02 * Math.sin(t * 11 + 0.2);
        x === -2 ? g.moveTo(x, yv * H) : g.lineTo(x, yv * H);
      }
      g.strokeStyle = 'rgba(38,20,10,0.55)'; g.lineWidth = (2.4) * LW; g.stroke();
      // 刻痕 / 记号：几道短划线 + 一个叉
      const ink = '#33241a';
      for (let i = 0; i < 5; i++) {
        const x = 92 + i * 40, y = 0.10 * H;
        stroke(g, [[x, y], [x + 3, y + 44]], {w: 4.2, c: ink, a: 0.8, jit: 1});
      }
      stroke(g, [[236, 0.06 * H], [300, 0.30 * H]], {w: 4.0, c: ink, a: 0.75, jit: 1.2});
      stroke(g, [[302, 0.06 * H], [238, 0.30 * H]], {w: 4.0, c: ink, a: 0.75, jit: 1.2});
      // 一片没挂上釉的干胎面（左下角，露胎）
      g.save(); g.globalAlpha = 0.5;
      g.beginPath(); g.moveTo(640, 0); g.lineTo(760, 0);
      g.quadraticCurveTo(700, 0.10 * H, 640, 0); g.closePath();
      g.fillStyle = '#c9b189'; g.fill(); g.restore();
      // 边缘残破：外圈一道参差的暗边
      g.save();
      g.beginPath(); g.moveTo(-2, H);
      for (let x = -2; x <= W + 2; x += 6) {
        const t = x / W * TAU;
        g.lineTo(x, H - (4 + 7 * nz(x * 0.7) + 3 * Math.sin(t * 11)));
      }
      g.lineTo(W + 2, H); g.closePath();
      g.fillStyle = 'rgba(120,98,68,0.55)'; g.fill();
      g.restore();
      grain(g, 5200, 0.09);
    },

    // 4 元青花人物纹罐：腹部人物（剪影 + 衣纹线），肩缠枝，胫莲瓣
    'yuan-jar-figures'(g, S) {
      base(g, [[0, '#ece6d8'], [0.3, '#f3eee3'], [1, '#efe9dc']]);
      const C = '#2c4f8f';
      doubleLine(g, V(0.0480, S), 4, {w: 1.3, c: C, a: 0.88});
      doubleLine(g, V(0.1900, S), 4, {w: 1.4, c: C, a: 0.9});
      doubleLine(g, V(0.2320, S), 3, {w: 1.2, c: C, a: 0.85});
      // 胫部莲瓣（12 瓣）
      lappets(g, V(0.0120, S), V(0.0450, S), 12, {c: C, a: 0.82, w: 1.4, inner: true});
      // 肩部缠枝小卷：10 组二方连续
      scrollBand(g, V(0.2115, S), 7, 10, {c: C, c2: '#5f7fb4', r: 13, a: 0.86});
      // 腹部：4 组人物，每组 2 人 + 一石一树
      const figure = (x, yBase, h, flip, alpha) => {
        const s = flip ? -1 : 1;
        const q = h / 74;                       // 尺寸一把尺子：改 h 就整体缩放
        g.save(); g.globalAlpha = alpha;
        // 袍（下摆张开）
        g.beginPath();
        g.moveTo(x - 7 * q * s, yBase);
        g.lineTo(x - 5 * q * s, yBase + h * 0.52);
        g.quadraticCurveTo(x, yBase + h * 0.62, x + 6 * q * s, yBase + h * 0.52);
        g.lineTo(x + 9 * q * s, yBase);
        g.closePath();
        g.fillStyle = 'rgba(44,79,143,0.13)'; g.fill();
        g.strokeStyle = C; g.lineWidth = (1.5) * LW; g.stroke();
        // 头 + 髻
        g.beginPath(); g.arc(x, yBase + h * 0.70, 5.2 * q, 0, TAU);
        g.fillStyle = C; g.globalAlpha = alpha * 0.95; g.fill();
        g.beginPath(); g.arc(x, yBase + h * 0.78, 2.2 * q, 0, TAU); g.fill();
        // 衣纹
        g.globalAlpha = alpha * 0.8;
        for (const k of [-3, 0, 3]) {
          g.beginPath();
          g.moveTo(x + k * q, yBase + h * 0.14);
          g.quadraticCurveTo(x + k * 1.6 * q, yBase + h * 0.34, x + k * 0.7 * q, yBase + h * 0.48);
          g.lineWidth = (0.9) * LW; g.strokeStyle = C; g.stroke();
        }
        // 袖（一条弧形）
        g.beginPath(); g.moveTo(x + 5 * q * s, yBase + h * 0.50);
        g.quadraticCurveTo(x + 14 * q * s, yBase + h * 0.44, x + 13 * q * s, yBase + h * 0.30);
        g.lineWidth = (1.4) * LW; g.stroke();
        g.restore();
      };
      seam(g, () => {
        for (let i = 0; i < 4; i++) {
          const x = i * W / 4 + 30;
          figure(x - 26, V(0.0620, S), 128, false, 0.95);
          figure(x + 30, V(0.0600, S), 112, true, 0.9);
          // 树 / 石
          stroke(g, [[x + 4, V(0.062, S)], [x + 6, V(0.135, S)], [x + 2, V(0.185, S)]], {w: 2.0, c: C, a: 0.75});
          for (let k = 0; k < 5; k++) {
            const a = -0.4 + k * 0.45;
            stroke(g, [[x + 4, V(0.170, S)], [x + 4 + Math.cos(a) * 30, V(0.170, S) + Math.sin(a) * 26]], {w: 1.5, c: C, a: 0.6});
          }
          g.beginPath(); g.arc(x - 66, V(0.070, S), 16, Math.PI, 0);
          g.strokeStyle = C; g.lineWidth = (1.5) * LW; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
        }
      });
      speckle(g, V(0.02, S), V(0.23, S), 240, 0.32);
      grain(g, 1800, 0.05);
    },

    // 5 青花玲珑碗：米粒孔已改成几何真开孔（见 build_artifacts_hd.py / spec_linglong_bowl），
    // 所以贴图里不再画「白点米粒」——孔区留白，让真孔和透光米粒自己说话。
    'linglong-bowl'(g, S) {
      base(g, [[0, '#f2f2e8'], [0.35, '#f8f8ef'], [1, '#f6f5ea']]);
      const C = '#2c4f8f';
      // 口沿双弦
      ring(g, V(0.0757, S), {w: 1.5, c: C, a: 0.9});
      ring(g, V(0.0782, S), {w: 1.2, c: C, a: 0.8});
      // 米粒区上沿：连续缠枝 16 组（腹部青花边饰）
      scrollBand(g, V(0.0690, S), 3.2, 16, {c: C, c2: '#5f7fb4', r: 12, a: 0.88});
      ring(g, V(0.0636, S), {w: 1.4, c: C, a: 0.9});
      // ↓ 米粒区 z 0.0445–0.0630：留白（两排真孔落在 0.0460–0.0510 / 0.0570–0.0620）
      ring(g, V(0.0428, S), {w: 1.4, c: C, a: 0.9});
      // 胫部莲瓣 16 组 + 弦纹
      lappets(g, V(0.0272, S), V(0.0392, S), 16, {c: C, a: 0.86, w: 1.4, inner: true});
      ring(g, V(0.0252, S), {w: 1.6, c: C, a: 0.9});
      ring(g, V(0.0175, S), {w: 1.2, c: C, a: 0.72});
      grain(g, 1400, 0.045);
    },

    // 6 青花玉壶春瓶：颈蕉叶 / 腹缠枝 / 胫回纹
    'yuhuchun'(g, S) {
      base(g, [[0, '#ece6d8'], [0.4, '#f4efe4'], [1, '#f0ead f'.replace(' ', '')]]);
      const C = '#2c4f8f';
      doubleLine(g, V(0.0440, S), 4, {w: 1.3, c: C, a: 0.88});
      doubleLine(g, V(0.1700, S), 4, {w: 1.3, c: C, a: 0.88});
      // 胫部回纹
      fret(g, V(0.0120, S), V(0.0400, S) - V(0.0120, S), 32, {c: C, a: 0.9, w: 1.5});
      // 腹部主带：缠枝莲 8 组二方连续
      scrollBand(g, V(0.1065, S), 12, 8, {c: C, c2: '#5f7fb4', r: 25, a: 0.9});
      // 肩上小缠枝带（14 组），与颈蕉叶之间有弦纹兜住
      scrollBand(g, V(0.1790, S), 2.5, 14, {c: C, c2: '#5f7fb4', r: 9, a: 0.84});
      // 颈部蕉叶：12 片长叶，叶心一线
      const nNeck = 12, p = W / nNeck;
      seam(g, () => {
        for (let i = 0; i <= nNeck; i++) {
          const x = i * p;
          g.save(); g.strokeStyle = C; g.lineWidth = (1.4) * LW; g.globalAlpha = 0.85; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(x, V(0.1880, S));
          g.quadraticCurveTo(x + p * 0.12, V(0.2350, S), x + p / 2, V(0.2820, S));
          g.quadraticCurveTo(x + p * 0.88, V(0.2350, S), x + p, V(0.1880, S));
          g.stroke();
          g.beginPath(); g.moveTo(x + p / 2, V(0.1900, S));
          g.lineTo(x + p / 2, V(0.2740, S)); g.globalAlpha = 0.5; g.lineWidth = (0.9) * LW; g.stroke();
          g.restore();
        }
      });
      speckle(g, V(0.02, S), V(0.28, S), 240, 0.3);
      grain(g, 1700, 0.05);
    },

    // 7 御窑缠枝莲碗：等距、等粗、无抖动——官方样稿的「可重复」
    'official-bowl'(g, S) {
      base(g, [[0, '#f0ebdd'], [0.4, '#f7f3e8'], [1, '#f4efe3']]);
      const C = '#2c4f8f';
      // 口沿双弦
      ring(g, V(0.0600, S), {w: 1.8, c: C, a: 0.95});
      ring(g, V(0.0625, S), {w: 1.8, c: C, a: 0.95});
      // 外壁主带：缠枝莲 12 组等距（严格对称，官样的「可重复」）
      scrollBand(g, V(0.0435, S), 8, 12, {c: C, c2: '#5f7fb4', r: 18, a: 0.92});
      // 肩上副带：一圈连续小花（12 组），与主带平行
      scrollBand(g, V(0.0560, S), 2.5, 12, {c: C, c2: '#5f7fb4', r: 8, a: 0.85});
      // 胫部回纹 + 底弦
      fret(g, V(0.0080, S), V(0.0210, S) - V(0.0080, S), 32, {c: C, a: 0.9, w: 1.4});
      ring(g, V(0.0235, S), {w: 1.4, c: C, a: 0.85});
      grain(g, 1400, 0.04);
    },

    // 8 祭红僧帽壶：纯釉色，只有棱线与口沿的一道「釉薄露白」
    'monk-cap-ewer'(g, S) {
      base(g, [[0, '#5c1111'], [0.12, '#6b1414'], [0.42, '#7d1a1a'], [0.72, '#6f1616'], [1, '#5f1212']]);
      // 釉色不匀：低频大块（不是纹饰）
      for (let i = 0; i < 14; i++) {
        const x = nz(i + 2) * W, y = nz(i + 77) * H, r = 70 + nz(i + 30) * 170;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        const dark = i % 2;
        rg.addColorStop(0, dark ? 'rgba(40,4,4,0.20)' : 'rgba(150,42,30,0.14)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.fillRect(x - r, y - r, r * 2, r * 2);
        if (x < r) g.fillRect(x - r + W, y - r, r * 2, r * 2);
        if (x > W - r) g.fillRect(x - r - W, y - r, r * 2, r * 2);
      }
      // 灯草口：口沿一线白（釉在高温下流走）
      const pale = '#f4e3d4';
      ring(g, V(0.1885, S), {w: 9.0, c: pale, a: 0.30});
      ring(g, V(0.1885, S), {w: 3.4, c: pale, a: 0.92});
      // 僧帽盖的棱线：三步各一道
      for (const z of [0.1960, 0.2050, 0.2160, 0.2260]) {
        ring(g, V(z, S), {w: 2.2, c: pale, a: 0.5});
      }
      // 圈足棱线
      ring(g, V(0.0090, S), {w: 2.2, c: pale, a: 0.4});
      grain(g, 3000, 0.05);
    },

    // 9 修复的青花大缸：缠枝莲 + 两道粗弦纹 + 锔钉/裂纹 + 石膏补配
    'ming-vat'(g, S) {
      base(g, [[0, '#e8e2d4'], [0.3, '#f2ecdf'], [1, '#eee8dc']]);
      const C = '#2c4f8f';
      // 两道粗弦纹
      ring(g, V(0.2060, S), {w: 16, c: C, a: 0.9});
      ring(g, V(0.2110, S), {w: 3, c: '#f2ecdf', a: 0.55});
      ring(g, V(0.0340, S), {w: 12, c: C, a: 0.9});
      // 腹部主带：缠枝莲 10 组（大缸壁宽，画得更满）
      scrollBand(g, V(0.1280, S), 18, 10, {c: C, c2: '#5f7fb4', r: 32, a: 0.9});
      // 胫部莲瓣一周 + 瓣内云头
      lappets(g, V(0.0400, S), V(0.0760, S), 14, {c: C, a: 0.85, w: 1.5, inner: true});
      // 裂纹 + 锔钉（修复痕迹）
      const iron = '#3a3833';
      const staples = [[120, 0.075, 0.150], [412, 0.055, 0.128], [412, 0.160, 0.205], [690, 0.090, 0.190], [880, 0.045, 0.105]];
      seam(g, () => {
        for (const [x0, z0, z1] of staples) {
          const y0 = V(z0, S), y1 = V(z1, S);
          // 裂纹
          stroke(g, [[x0 - 3, y0 - 14], [x0, y0], [x0 - 5, (y0 + y1) / 2], [x0, y1], [x0 + 4, y1 + 16]],
            {w: 1.6, c: 'rgba(60,50,40,0.55)', jit: 2});
          // 锔钉：两只蝴蝶扣
          for (const yy of [y0 + (y1 - y0) * 0.3, y0 + (y1 - y0) * 0.7]) {
            g.save(); g.globalAlpha = 0.9;
            g.fillStyle = iron;
            g.beginPath();
            g.moveTo(x0 - 13, yy - 5); g.lineTo(x0 - 2, yy - 2); g.lineTo(x0 + 2, yy + 2);
            g.lineTo(x0 + 13, yy + 5); g.lineTo(x0 + 12, yy + 8); g.lineTo(x0 - 1, yy + 5);
            g.lineTo(x0 - 12, yy + 2); g.closePath(); g.fill();
            g.globalAlpha = 0.35; g.strokeStyle = '#b9b2a4'; g.lineWidth = (0.9) * LW; g.stroke();
            g.restore();
          }
        }
      });
      // 石膏补配：略低于釉面、哑光、可识别
      for (const [x, y, w, h] of [[250, 0.160, 86, 54], [600, 0.082, 64, 40]]) {
        seam(g, () => {
          g.save(); g.globalAlpha = 0.5;
          g.beginPath();
          g.moveTo(x, V(y, S));
          for (let k = 0; k <= 8; k++) {
            const t = k / 8;
            g.lineTo(x + t * w, V(y, S) + Math.sin(t * 9) * 4 + (t > 0.5 ? h * (t - 0.5) * 2 : 0));
          }
          g.lineTo(x + w, V(y, S) + h); g.lineTo(x, V(y, S) + h * 1.1); g.closePath();
          g.fillStyle = '#cfc7b6'; g.fill();
          g.globalAlpha = 0.25; g.strokeStyle = '#8d8272'; g.lineWidth = (1) * LW; g.stroke();
          g.restore();
        });
      }
      speckle(g, V(0.02, S), V(0.22, S), 260, 0.28);
      grain(g, 1900, 0.055);
    },

    // 10 贴花纸盘：径向 v（v=半径）。机印感——等宽线、严格对称、无笔触
    'decal-plate'(g, S) {
      base(g, [[0, '#f4f0e4'], [0.5, '#f8f5eb'], [1, '#f5f1e6']]);
      const C = '#2d5a96';
      // 盘心：径向小花（极坐标里就是一朵正面花）
      seam(g, () => {
        for (let j = 0; j < 6; j++) {
          const ang = j / 6 * TAU;
          petal(g, 512, 0.10 * H, ang + Math.PI / 2, 0.115 * H, 26, 'rgba(45,90,150,0.10)', C, 1.6);
        }
        g.beginPath(); g.arc(512, 0.115 * H, 5, 0, TAU); g.fillStyle = C; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
        // 中心两侧对称小叶
        for (const s of [-1, 1]) {
          leaf(g, 512 + s * 30, 0.135 * H, s > 0 ? -0.9 : Math.PI + 0.9, 46, 13,
            'rgba(45,90,150,0.12)', C, 0.9);
        }
      });
      // 双蓝线（内）
      for (const v of [0.500, 0.535]) ring(g, v * H, {w: 2.0, c: C, a: 0.95});
      // 盘沿连续小花（24 朵，等距）
      const n = 24, p = W / n;
      for (let i = 0; i < n; i++) {
        const x = i * p + p / 2, y = 0.685 * H;
        seam(g, () => {
          for (let j = 0; j < 6; j++) {
            const ang = j / 6 * TAU;
            petal(g, x, y, ang + Math.PI / 2, 15, 6.5, 'rgba(45,90,150,0.14)', C, 1.1);
          }
          g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fillStyle = C; g.fill();
          // 两侧对叶
          for (const s of [-1, 1]) {
            stroke(g, [[x + s * 9, y + 4], [x + s * 20, y + 12], [x + s * 17, y + 19]], {w: 1.2, c: C, a: 0.9});
          }
        });
      }
      // 双蓝线（外）
      for (const v of [0.845, 0.878]) ring(g, v * H, {w: 2.0, c: C, a: 0.95});
      // 最外一道细线
      ring(g, 0.955 * H, {w: 1.2, c: C, a: 0.8});
      grain(g, 1800, 0.03);
    },

    // 11 粉彩花鸟瓶：折枝花鸟，花瓣粉→白渐变，绿叶，鸟剪影，象牙白底
    'famille-vase'(g, S) {
      base(g, [[0, '#f7f1e1'], [0.45, '#faf5e7'], [1, '#f6f0e1']]);
      // 腹部淡粉腮（釉上彩的底子）
      const blush = g.createRadialGradient(512, V(0.135, S), 0, 512, V(0.135, S), 330);
      blush.addColorStop(0, 'rgba(233,190,190,0.20)'); blush.addColorStop(1, 'rgba(233,190,190,0)');
      g.fillStyle = blush; g.fillRect(0, 0, W, H);

      const bloom = (x, y, r) => {
        // 三层花瓣：外圈大、中圈错位、内圈小；瓣根压胭脂，瓣尖留玻璃白
        for (let ring2 = 0; ring2 < 3; ring2++) {
          const n2 = [7, 6, 4][ring2], rr = [1, 0.66, 0.38][ring2], off = [0, 0.5, 0.9][ring2];
          for (let j = 0; j < n2; j++) {
            const ang = j / n2 * TAU + off;
            petal(g, x + (ring2 ? Math.cos(ang) * r * 0.2 : 0), y + (ring2 ? Math.sin(ang) * r * 0.2 : 0),
              ang + Math.PI / 2, r * 1.05 * rr, r * 0.42 * rr,
              ['#ffffff', '#f7cdd8', '#e08ba2', '#b8556f'], '#9c4358', 1.0, 0.97);
          }
        }
        // 花心
        g.save();
        for (let j = 0; j < 9; j++) {
          const ang = j / 9 * TAU;
          g.beginPath(); g.arc(x + Math.cos(ang) * r * 0.16, y + Math.sin(ang) * r * 0.16, 1.8, 0, TAU);
          g.fillStyle = '#c8a33f'; g.fill();
        }
        g.beginPath(); g.arc(x, y, r * 0.1, 0, TAU); g.fillStyle = '#f2e2a8'; g.fill();
        g.restore();
      };
      const bird = (x, y, s, flip) => {
        const f = flip ? -1 : 1;
        g.save(); g.globalAlpha = 0.95;
        // 身
        g.beginPath(); g.ellipse(x, y, 13 * s, 8 * s, f * 0.25, 0, TAU);
        g.fillStyle = '#6d5b47'; g.fill();
        // 胸（浅）
        g.beginPath(); g.ellipse(x + f * 5 * s, y + 3 * s, 7 * s, 5 * s, 0, 0, TAU);
        g.fillStyle = '#e9dcc4'; g.fill();
        // 头 + 喙
        g.beginPath(); g.arc(x + f * 11 * s, y + 7 * s, 5.2 * s, 0, TAU); g.fillStyle = '#5f4e3c'; g.fill();
        g.beginPath(); g.moveTo(x + f * 15 * s, y + 7 * s);
        g.lineTo(x + f * 22 * s, y + 6 * s); g.lineTo(x + f * 15 * s, y + 4.5 * s); g.closePath();
        g.fillStyle = '#b8873f'; g.fill();
        // 尾
        g.beginPath();
        g.moveTo(x - f * 11 * s, y - 1 * s);
        g.lineTo(x - f * 30 * s, y - 10 * s);
        g.lineTo(x - f * 28 * s, y - 3 * s);
        g.lineTo(x - f * 12 * s, y + 3 * s);
        g.closePath(); g.fillStyle = '#5a4a39'; g.fill();
        // 翅
        g.beginPath(); g.ellipse(x - f * 2 * s, y - 1 * s, 9 * s, 5 * s, f * 0.2, 0, TAU);
        g.strokeStyle = '#3f3327'; g.lineWidth = (1.1) * LW; g.stroke();
        // 腿
        g.strokeStyle = '#8a6a3c'; g.lineWidth = (1.2) * LW;
        g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x - 1 * s, y - 12 * s); g.stroke();
        g.restore();
      };
      // 蝶（粉彩「花鸟」的另一半戏）：两对翅膀 + 细身
      const butterfly = (x, y, s, flip = false) => {
        const f = flip ? -1 : 1;
        g.save(); g.globalAlpha = 0.95;
        for (const side of [-1, 1]) {
          g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + f * side * 14 * s, y - 19 * s, x + f * side * 26 * s, y - 7 * s, x + f * side * 8 * s, y + 3 * s);
          g.bezierCurveTo(x + f * side * 19 * s, y + 15 * s, x + f * side * 8 * s, y + 14 * s, x, y + 3 * s);
          g.closePath();
          g.fillStyle = side < 0 ? '#eeb9c8' : '#d98fa8'; g.fill();
          g.strokeStyle = '#8f4a60'; g.lineWidth = (0.9) * LW; g.stroke();
        }
        g.beginPath(); g.ellipse(x, y + 2 * s, 2.0 * s, 8 * s, 0, 0, TAU); g.fillStyle = '#6f5d44'; g.fill();
        g.restore();
      };
      // 主枝：四条斜出的折枝（一圈 4 组，二方连续的粉彩版）
      seam(g, () => {
        for (let k = 0; k < 4; k++) {
          const ox = 96 + k * 258;
          const bx = 90, by = V(0.085, S);
          stroke(g, [[ox - bx * 0.3, by - 10], [ox - 10, V(0.115, S)], [ox + 30, V(0.152, S)], [ox + 44, V(0.192, S)]],
            {w: 3.4, c: '#6f5d44', a: 0.92, jit: 1.4});
          // 分枝（主 + 副）
          stroke(g, [[ox + 6, V(0.122, S)], [ox - 36, V(0.148, S)], [ox - 56, V(0.172, S)]],
            {w: 2.2, c: '#6f5d44', a: 0.85, jit: 1.2});
          stroke(g, [[ox + 22, V(0.166, S)], [ox + 60, V(0.182, S)], [ox + 74, V(0.198, S)]],
            {w: 1.8, c: '#6f5d44', a: 0.8, jit: 1.2});
          // 叶：六片，深浅两档绿
          for (const [lx, lz, ang, ln, dark] of [[-52, 0.166, 2.4, 34, 0], [-24, 0.142, 0.9, 30, 1],
            [20, 0.172, -0.5, 32, 0], [46, 0.194, -1.1, 27, 1], [62, 0.186, -0.7, 24, 0],
            [-8, 0.126, 1.5, 26, 1]]) {
            leaf(g, ox + lx, V(lz, S), ang, ln, ln * 0.34,
              dark ? ['#b9c99c', '#7f9a63'] : ['#dbe4c2', '#a8bd88'], '#5f7749', 0.95);
          }
          // 花：一大一小一苞
          bloom(ox + 10, V(0.166, S), 46);
          bloom(ox - 48, V(0.186, S), 28);
          petal(g, ox + 58, V(0.202, S), -0.4, 24, 11, ['#ffffff', '#f0bfcc', '#c96f88'], '#9c4358', 0.95);
          // 鸟：落在枝上
          bird(ox + 28, V(0.108, S), 1.9, k % 2 === 0);
          // 组间只补一枝斜出小花 + 一只蝶（补白，不铺满）
          const gx = ox + 129;
          stroke(g, [[gx - 30, V(0.106, S)], [gx - 4, V(0.128, S)], [gx + 14, V(0.152, S)]],
            {w: 2.0, c: '#6f5d44', a: 0.9, jit: 1.2});
          leaf(g, gx - 14, V(0.117, S), 1.1, 26, 9, ['#dbe4c2', '#a8bd88'], '#5f7749', 0.95);
          leaf(g, gx + 6, V(0.142, S), -0.8, 23, 8, ['#b9c99c', '#7f9a63'], '#5f7749', 0.95);
          bloom(gx + 24, V(0.156, S), 21);
          butterfly(gx + 46, V(0.118, S), 1.15, k % 2 === 0);
        }
      });
      // 肩部细弦 + 一圈小折枝（8 组）
      ring(g, V(0.2270, S), {w: 1.4, c: '#a8705f', a: 0.5});
      seam(g, () => {
        for (let i = 0; i < 8; i++) {
          const x = i * W / 8 + 32;
          stroke(g, [[x - 26, V(0.2420, S)], [x, V(0.2520, S)], [x + 26, V(0.2460, S)]], {w: 1.4, c: '#8a7a5a', a: 0.75});
          for (const s of [-1, 1]) {
            leaf(g, x + s * 13, V(0.2490, S), s > 0 ? -0.8 : Math.PI + 0.8, 18, 7, ['#c3d2a4', '#8ea574'], '#6d8455', 0.9);
          }
          bloom(x, V(0.2520, S), 11);
        }
      });
      // 胫部一圈卷草（粉彩的底边饰）
      scrollBand(g, V(0.0330, S), 3, 16, {c: '#7d9663', c2: '#b9c99c', r: 9, a: 0.7, fill: 'rgba(157,179,129,0.3)'});
      grain(g, 700, 0.04);
    },

    // 12 手绘青花盖罐：笔触略抖、浓淡不匀 + 两道弦纹 + 简笔缠枝
    'lidded-jar'(g, S) {
      base(g, [[0, '#eae4d6'], [0.35, '#f3eee2'], [1, '#eee8da']]);
      const C = '#2c4f8f';
      // 两道手绘弦纹（粗、抖、浓淡不一）
      ring(g, V(0.0450, S), {w: 4.6, c: C, a: 0.82, jit: 1.6});
      ring(g, V(0.0490, S), {w: 2.2, c: C, a: 0.55, jit: 1.6});
      ring(g, V(0.1600, S), {w: 4.2, c: C, a: 0.78, jit: 1.6});
      ring(g, V(0.1640, S), {w: 2.4, c: C, a: 0.5, jit: 1.6});
      // 腹部主带：手绘缠枝 9 组（重笔的抖 + 淡档晕，模拟一笔接一笔）
      const yAt = scrollBand(g, V(0.1080, S), 10, 9, {c: C, c2: '#5f7fb4', r: 19, a: 0.9});
      seam(g, () => {
        // 手绘痕迹：主枝上几处顿笔（浓点）
        for (let i = 0; i < 9; i++) {
          const x = i * W / 9 + W / 18;
          g.beginPath(); g.arc(x, yAt(x) + 2, 2.6, 0, TAU);
          g.fillStyle = C; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
        }
      });
      // 盖子：一圈小缠枝 + 盖顶两道
      const yl = V(0.2020, S);
      stroke(g, [[-2, yl], [W + 2, yl]], {w: 3.0, c: C, a: 0.7, jit: 1.4});
      seam(g, () => {
        for (let i = 0; i < 8; i++) {
          const x = i * W / 8 + 32;
          stroke(g, [[x - 14, yl + 8], [x, yl + 16], [x + 14, yl + 8]], {w: 1.6, c: C, a: 0.65, jit: 1.2});
          g.beginPath(); g.arc(x, yl + 20, 1.8, 0, TAU); g.fillStyle = C; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
        }
      });
      speckle(g, V(0.02, S), V(0.22, S), 280, 0.32);
      grain(g, 1600, 0.05);
    },
  };

  // —— 中位切分量化：细纹贴图用真彩 PNG 单张 130–400 KB，装不进 60 KB/张；
  // 96 色索引 PNG 视觉几乎无差，体积降到 20 KB 级。像素本来在浏览器里，量化就地做。
  function medianCut(px, N) {
    const hist = new Float64Array(32768);
    const sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
    for (let i = 0; i < px.length; i += 4) {
      const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
      hist[k]++; sr[k] += px[i]; sg[k] += px[i + 1]; sb[k] += px[i + 2];
    }
    const keys = [];
    for (let k = 0; k < 32768; k++) if (hist[k]) keys.push(k);
    const mk = (lo, hi) => {
      let r0 = 31, r1 = 0, g0 = 31, g1 = 0, b0 = 31, b1 = 0, cnt = 0;
      for (let i = lo; i < hi; i++) {
        const k = keys[i], r = (k >> 10) & 31, g = (k >> 5) & 31, b = k & 31;
        if (r < r0) r0 = r; if (r > r1) r1 = r;
        if (g < g0) g0 = g; if (g > g1) g1 = g;
        if (b < b0) b0 = b; if (b > b1) b1 = b;
        cnt += hist[k];
      }
      return {lo, hi, r0, r1, g0, g1, b0, b1, cnt};
    };
    let boxes = [mk(0, keys.length)];
    while (boxes.length < N) {
      let bi = -1, best = 0;
      for (let i = 0; i < boxes.length; i++) {
        const B = boxes[i];
        if (B.hi - B.lo < 2) continue;
        const sc = B.cnt * (B.r1 - B.r0 + 1) * (B.g1 - B.g0 + 1) * (B.b1 - B.b0 + 1);
        if (sc > best) { best = sc; bi = i; }
      }
      if (bi < 0) break;
      const B = boxes[bi];
      const dr = B.r1 - B.r0, dg = B.g1 - B.g0, db = B.b1 - B.b0;
      const sh = (dr >= dg && dr >= db) ? 10 : (dg >= db ? 5 : 0);
      const arr = keys.slice(B.lo, B.hi).sort((a, b) => ((a >> sh) & 31) - ((b >> sh) & 31));
      let acc = 0, cut = 1;
      for (let i = 0; i < arr.length - 1; i++) { acc += hist[arr[i]]; if (acc >= B.cnt / 2) { cut = i + 1; break; } }
      for (let i = 0; i < arr.length; i++) keys[B.lo + i] = arr[i];
      boxes.splice(bi, 1, mk(B.lo, B.lo + cut), mk(B.lo + cut, B.hi));
    }
    const pal = [];
    for (const B of boxes) {
      let r = 0, g = 0, b = 0, c = 0;
      for (let i = B.lo; i < B.hi; i++) {
        const k = keys[i], h = hist[k];
        r += sr[k]; g += sg[k]; b += sb[k]; c += h;
      }
      pal.push(Math.round(r / c), Math.round(g / c), Math.round(b / c));
    }
    return pal;
  }
  function mapTo(px, pal) {
    const n = pal.length / 3, cache = new Int16Array(32768).fill(-1), out = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < px.length; i += 4, p++) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let ci = cache[k];
      if (ci < 0) {
        let bd = 1e9;
        for (let j = 0; j < n; j++) {
          const dr = r - pal[j * 3], dg = g - pal[j * 3 + 1], db = b - pal[j * 3 + 2];
          const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
          if (d < bd) { bd = d; ci = j; }
        }
        cache[k] = ci;
      }
      out[p] = ci;
    }
    return out;
  }
  const b64 = u8 => {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };

  // 内壁独立小贴图（不参与 12 件联图）：只有影青碗有内壁刻花，v 映射到 z 0.0180→0.0843。
  const EXTRA = [
    {id: 'yingqing-bowl-inner', z0: 0.0180, z1: 0.0843, tw: 1024, th: 256, boost: 1.0, extra: true},
  ];

  return [...SPECS, ...EXTRA].map(S => {
    // 逐件分辨率：放大件（S.tw/S.th）自己改档，其余件仍是 1024×512。
    W = S.tw || 1024; H = S.th || 512;
    const [c, g] = canvas();
    PAINT[S.id](g, S);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    // 瓷器对比：把「离白釉的距离」拉开 —— 底色几乎不动，纹样变实。
    const boost = S.boost || 1.45;
    if (boost !== 1) {
      for (let q = 0; q < px.length; q += 4) {
        px[q] = 255 - Math.min(255, (255 - px[q]) * boost);
        px[q + 1] = 255 - Math.min(255, (255 - px[q + 1]) * boost);
        px[q + 2] = 255 - Math.min(255, (255 - px[q + 2]) * boost);
      }
    }
    const pal = medianCut(px, S.ncol || NCOL);
    const idx = mapTo(px, pal);
    // 接缝：量化后左右两列的平均色差（每行 |ΔR|+|ΔG|+|ΔB| / 3）
    let sum = 0;
    for (let y = 0; y < H; y++) {
      const a = idx[y * W], b = idx[y * W + W - 1];
      for (let k = 0; k < 3; k++) sum += Math.abs(pal[a * 3 + k] - pal[b * 3 + k]);
    }
    return {id: S.id, pal, idx: b64(idx), seam: sum / (H * 3), tw: W, th: H, extra: !!S.extra};
  });
}, [SPECS, 96]);

// 肉眼复核用的拼图（写临时目录，不进仓库）：只画 12 件正品，内壁小贴图不参与。
const sheetUrl = await page.evaluate((list) => {
  const cols = 4, rows = 3, tw = 512, th = 256;
  const c = document.createElement('canvas');
  c.width = cols * tw; c.height = rows * th;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, c.width, c.height);
  list.forEach((it, n) => {
    const idx = Uint8Array.from(atob(it.idx), ch => ch.charCodeAt(0));
    const pal = it.pal;
    const tmp = document.createElement('canvas'); tmp.width = it.tw; tmp.height = it.th;
    const tg = tmp.getContext('2d');
    const im = tg.createImageData(it.tw, it.th);
    for (let i = 0, j = 0; i < idx.length; i++, j += 4) {
      const k = idx[i] * 3;
      im.data[j] = pal[k]; im.data[j + 1] = pal[k + 1]; im.data[j + 2] = pal[k + 2]; im.data[j + 3] = 255;
    }
    tg.putImageData(im, 0, 0);
    const ox = (n % cols) * tw, oy = Math.floor(n / cols) * th;
    g.drawImage(tmp, ox, oy, tw, th);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(ox, oy, 210, 20);
    g.fillStyle = '#fff'; g.font = '13px monospace';
    g.fillText(n + ' ' + it.id + ' ' + it.tw + 'x' + it.th, ox + 5, oy + 15);
  });
  return c.toDataURL('image/png');
}, painted.filter(q => !q.extra).map(q => ({idx: q.idx, pal: q.pal, id: q.id, tw: q.tw, th: q.th})));
await browser.close();

// —— 索引色 PNG 编码（color type 3，filter None；node 自带 zlib，不引依赖）——
const CRC_T = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
const crc32 = buf => {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (~c) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function pngIndexed(w, h, idx, pal) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) raw.set(idx.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('PLTE', Buffer.from(pal)),
    chunk('IDAT', zlib.deflateSync(raw, {level: 9})),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, {recursive: true});
const report = [];
for (const q of painted) {
  const png = pngIndexed(q.tw, q.th, Buffer.from(q.idx, 'base64'), q.pal);
  writeFileSync(join(OUT, q.id + '.png'), png);
  report.push({id: q.id, w: q.tw, h: q.th, bytes: png.length, colors: q.pal.length / 3, seam: +q.seam.toFixed(2)});
}

// 1:1 裁一条影青（1024×512，约 180° 器身）→ 临时目录，用来看刀法层次到底成不成立
let cropPath = null;
try {
  const q = painted.find(p => p.id === 'yingqing-bowl');
  const src = Buffer.from(q.idx, 'base64'), cw = 1024, ch = 600, y0 = 130;
  const crop = Buffer.alloc(cw * ch);
  for (let y = 0; y < ch; y++) src.copy(crop, y * cw, (y0 + y) * q.tw, (y0 + y) * q.tw + cw);
  cropPath = join(process.env.TEMP || process.env.TMP || '/tmp', 'pw_yq_crop.png');
  writeFileSync(cropPath, pngIndexed(cw, ch, crop, q.pal));
} catch (e) { cropPath = null; }

// 仅供肉眼复核的拼图（写系统临时目录，不进仓库）
let sheetPath = null;
try {
  const tmp = process.env.TEMP || process.env.TMP || '/tmp';
  sheetPath = join(tmp, 'pw_tex_sheet.png');
  writeFileSync(sheetPath, Buffer.from(sheetUrl.split(',')[1], 'base64'));
} catch (e) { sheetPath = null; }

const total = report.reduce((s, r) => s + r.bytes, 0);
console.log(JSON.stringify({textures: report, total, out: OUT, sheetPath, cropPath}, null, 1));
