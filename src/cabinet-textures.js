// 展示柜的程序化贴图：柜体木纹 + 四站纹样布。
// 一律用 canvas 现画，再用 THREE.CanvasTexture 贴到柜体/层板的网格上——不新增任何图片资产。
// 木纹是“一层板纹 + 少量结疤”的低对比纹理，退到材质细节里；布纹带本站纹样与包边，
// 供层板（铺一层布）使用，站点色系取自 campaign.js 的 accent / light。
import * as THREE from 'three';
import {SCENES} from './campaign.js';

const WOOD_SIZE = 512;
const CLOTH_W = 640; // 层板面约 2.6:1，布面按这个比例画，贴上去不扁
const CLOTH_H = 256;

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// 统一收尾：sRGB + 重复包裹 + 各向异性（斜看层板时不糊）
function toTexture(canvas, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// 伪随机：固定种子，保证同一次构建每次画出来一样（截图对比不会漂）
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function woodTexture({anisotropy = 8, seed = 7} = {}) {
  const canvas = makeCanvas(WOOD_SIZE, WOOD_SIZE);
  const ctx = canvas.getContext('2d');
  const rand = seeded(seed);
  const gradient = ctx.createLinearGradient(0, 0, WOOD_SIZE, WOOD_SIZE * 0.4);
  gradient.addColorStop(0, '#8a6740');
  gradient.addColorStop(0.55, '#6d4d2c');
  gradient.addColorStop(1, '#4f361d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WOOD_SIZE, WOOD_SIZE);

  // 顺纹长条：细长、低对比，横竖各来一点，避免一眼看出单一方向
  for (let i = 0; i < 220; i += 1) {
    const y = rand() * WOOD_SIZE;
    const len = 80 + rand() * 420;
    const x = rand() * WOOD_SIZE - 40;
    const dark = rand() < 0.55;
    ctx.strokeStyle = dark ? `rgba(32,20,11,${0.06 + rand() * 0.12})` : `rgba(186,148,102,${0.05 + rand() * 0.1})`;
    ctx.lineWidth = 0.6 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + (rand() - 0.5) * 26, x + len, y + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  // 结疤：三五处，给木板一点成因
  for (let i = 0; i < 5; i += 1) {
    const cx = rand() * WOOD_SIZE;
    const cy = rand() * WOOD_SIZE;
    const r = 3 + rand() * 6;
    ctx.strokeStyle = `rgba(26,16,9,${0.16 + rand() * 0.12})`;
    for (let k = 0; k < 3; k += 1) {
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r + k * 2.4, (r + k * 2.4) * 0.6, rand() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return toTexture(canvas, anisotropy);
}

// 织物底：底色 + 经纬（横竖各一层细线）+ 轻微明暗起伏，之后叠本站纹样
function weave(ctx, base, rand) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, CLOTH_W, CLOTH_H);
  for (let x = 0; x < CLOTH_W; x += 3) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + rand() * 0.05})`;
    ctx.fillRect(x, 0, 1, CLOTH_H);
  }
  for (let y = 0; y < CLOTH_H; y += 3) {
    ctx.fillStyle = `rgba(0,0,0,${0.04 + rand() * 0.05})`;
    ctx.fillRect(0, y, CLOTH_W, 1);
  }
}

// 本站纹样：只画这一个站点会出现的母题，四站各不相同
function motif(ctx, scene, accent) {
  const rand = seeded(101 + scene * 17);
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineCap = 'round';
  if (scene === 0) {
    // 青花：缠枝卷草，两行对称的卷须
    for (let row = 0; row < 2; row += 1) {
      const y = CLOTH_H * (0.34 + row * 0.32);
      for (let x = 28; x < CLOTH_W; x += 74) {
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(x, y, 13, Math.PI * 0.15, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 26, y + 9);
        ctx.quadraticCurveTo(x, y - 20, x + 26, y + 9);
        ctx.stroke();
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.ellipse(x + 22, y - 12, 5.5, 2.6, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (scene === 1) {
    // 玲珑：米粒状透光的窗格，规整点阵（本站配色本身很淡，纹样要压得住）
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        const cx = 40 + col * 70 + (row % 2) * 35;
        const cy = CLOTH_H * (0.26 + row * 0.24);
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 10, 4.8, rand() * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 12, 6.2, rand() * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (scene === 2) {
    // 窑变：自下而上的流焰笔触，长短不一，别整片糊满
    for (let i = 0; i < 22; i += 1) {
      const x = 16 + i * 28 + rand() * 10;
      const low = CLOTH_H - rand() * 30;
      const high = 30 + rand() * 120;
      ctx.globalAlpha = 0.16 + rand() * 0.24;
      ctx.lineWidth = 2 + rand() * 5;
      ctx.beginPath();
      ctx.moveTo(x, low);
      ctx.bezierCurveTo(x + (rand() - 0.5) * 40, low * 0.7, x + (rand() - 0.5) * 60, high * 1.6, x + (rand() - 0.5) * 26, high);
      ctx.stroke();
    }
  } else {
    // 粉彩：五瓣小团花 + 细枝
    for (let i = 0; i < 11; i += 1) {
      const cx = 34 + i * 56 + (i % 2) * 12;
      const cy = CLOTH_H * (i % 2 ? 0.34 : 0.62);
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + 26);
      ctx.quadraticCurveTo(cx, cy + 6, cx, cy);
      ctx.stroke();
      for (let p = 0; p < 5; p += 1) {
        const a = -Math.PI / 2 + p * Math.PI * 2 / 5;
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 6, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// 层板布面：织物底 + 本站纹样 + 内包边（布是一块块铺上去的，所以四边走一圈缝线）
export function clothTexture(scene = 0, {anisotropy = 8} = {}) {
  const index = ((Number(scene) | 0) % SCENES.length + SCENES.length) % SCENES.length;
  const palette = SCENES[index] || {};
  const canvas = makeCanvas(CLOTH_W, CLOTH_H);
  const ctx = canvas.getContext('2d');
  const rand = seeded(31 + index * 13);
  weave(ctx, palette.light || '#eadfca', rand);
  // 整块布再压一层本站主色（很淡），层板才不会读成一块白板
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = palette.accent || '#254e8a';
  ctx.fillRect(0, 0, CLOTH_W, CLOTH_H);
  ctx.restore();
  motif(ctx, index, palette.accent || '#254e8a');
  // 包边：外面一圈暗边 + 里面两道缝线，读起来是“布包在层板上”
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(0, 0, CLOTH_W, 5);
  ctx.fillRect(0, CLOTH_H - 5, CLOTH_W, 5);
  ctx.fillRect(0, 0, 5, CLOTH_H);
  ctx.fillRect(CLOTH_W - 5, 0, 5, CLOTH_H);
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = palette.accent || '#254e8a';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(10.5, 10.5, CLOTH_W - 21, CLOTH_H - 21);
  ctx.restore();
  return toTexture(canvas, anisotropy);
}
