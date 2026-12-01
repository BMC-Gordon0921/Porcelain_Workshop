// 相机模式（v1.4.0）：三档机位 + 一键截图。
// 不新开 WebGL 上下文、不改 world 的相机实现，只用它已导出的 orbit / placeCamera / resetView：
//   取景 = 写 orbit 三个角度（方位 / 俯仰 / 远近）再 placeCamera；
//   截图 = 先同步渲染一帧，再立刻 drawImage —— 同一个任务里读，不需要 preserveDrawingBuffer。
export const CAMERA_PRESETS = [
  {id: 'front', label: '正面平视', azimuth: 0.16, polar: 1.29, zoom: 1.35},
  {id: 'close', label: '近景 45°', azimuth: 0.62, polar: 1.02, zoom: 1.9},
  {id: 'top', label: '俯视全景', azimuth: 0.42, polar: 0.46, zoom: 0.86},
];
// 和 world.js 里的 POLAR_MIN / ZOOM_MIN / ZOOM_MAX 对齐，机位不会把镜头甩到地板下面。
export const POLAR_LIMITS = {min: 0.419, max: Math.PI / 2};
export const ZOOM_LIMITS = {min: 0.62, max: 2.6};
const SETTLE_MS = 720;
// 换机位补间时长：和 world.resetView() 的 650ms 同量级，比它短一点，先落地再被它接走。
export const PRESET_TWEEN_MS = 460;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, t) => from + (to - from) * t;
// ease-in-out quad：两头慢、中间快，换机位像镜头滑过去，不像切镜。
export function easeInOut(t) {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
}

export function clampPreset(preset) {
  return {
    ...preset,
    polar: clamp(preset.polar, POLAR_LIMITS.min, POLAR_LIMITS.max),
    zoom: clamp(preset.zoom, ZOOM_LIMITS.min, ZOOM_LIMITS.max),
  };
}

export function photoFilename(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `terra-workshop-${date}-${time}.png`;
}

// 画布是 alpha:true，直接导出会得到透底 PNG；先铺纸色再画，相片才和工坊一个调子。
export function paperColor(style) {
  const color = style?.backgroundColor ?? '';
  if (!color || color === 'transparent' || /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(color)) return '#ede9dc';
  return color;
}

export function createCameraMode({world, isTouch = false, onEnter, onExit, onCapture} = {}) {
  let active = false;
  let bar = null;
  let status = null;
  let pending = null;
  let settleAt = 0;
  let current = -1;
  let tween = null;
  let tweenFrame = 0;

  function wantsInstant() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function setStatus(text) {
    if (status) status.textContent = text;
  }

  function writeOrbit(view) {
    world.orbit.azimuth = view.azimuth;
    world.orbit.polar = view.polar;
    world.orbit.zoom = view.zoom;
    world.placeCamera();
  }

  function stopTween() {
    tween = null;
    if (tweenFrame) cancelAnimationFrame(tweenFrame);
    tweenFrame = 0;
  }

  // 一帧一帧把 orbit 推到目标机位；world 的渲染循环照常跑，placeCamera 每帧重算一次镜头。
  function step() {
    tweenFrame = 0;
    if (!tween || !active) {
      tween = null;
      return;
    }
    const progress = (performance.now() - tween.start) / PRESET_TWEEN_MS;
    if (progress >= 1) {
      writeOrbit(tween.to); // 收尾写精确目标，不吃浮点尾巴
      tween = null;
      return;
    }
    const eased = easeInOut(progress);
    writeOrbit({
      azimuth: lerp(tween.from.azimuth, tween.to.azimuth, eased),
      polar: lerp(tween.from.polar, tween.to.polar, eased),
      zoom: lerp(tween.from.zoom, tween.to.zoom, eased),
    });
    tweenFrame = requestAnimationFrame(step);
  }

  function applyPreset(index, {instant = false} = {}) {
    const preset = CAMERA_PRESETS[index];
    if (!preset) return;
    const safe = clampPreset(preset);
    current = index;
    for (const button of bar?.querySelectorAll('[data-view]') || []) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.view) === index));
    }
    stopTween();
    if (instant || wantsInstant() || !world.orbit) {
      writeOrbit(safe);
      return;
    }
    tween = {
      from: {azimuth: world.orbit.azimuth, polar: world.orbit.polar, zoom: world.orbit.zoom},
      to: {azimuth: safe.azimuth, polar: safe.polar, zoom: safe.zoom},
      start: performance.now(),
    };
    tweenFrame = requestAnimationFrame(step);
  }

  // 进出场会触发 world.resetView() 的 650ms 补间；补间期间写 orbit 会被它每帧覆盖，
  // 所以换机位统一排队，等补间落地再写（期间玩家再点只保留最后一次）。
  function flush() {
    const index = pending;
    pending = null;
    if (index !== null && active) applyPreset(index);
  }

  function requestPreset(index) {
    if (!active) return;
    pending = index;
    const wait = settleAt - performance.now();
    if (wait > 0) setTimeout(flush, wait + 20);
    else flush();
  }

  function frame() {
    const canvas = world.renderer.domElement;
    world.renderer.render(world.scene, world.camera);
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = paperColor(getComputedStyle(document.body));
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
    return out.toDataURL('image/png');
  }

  function saveAs(url) {
    const link = document.createElement('a');
    link.href = url;
    link.download = photoFilename();
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  }

  // 小工具 / 手机 webview 里 <a download> 基本不落地，改成看图 + 长按保存。
  function preview(url) {
    const dialog = document.createElement('dialog');
    dialog.className = 'photo-lightbox';
    dialog.setAttribute('aria-label', '工坊相片');
    dialog.innerHTML = `<img alt="工坊相片" src="${url}"><p>长按图片保存到相册</p>`;
    const close = () => {
      if (dialog.open) dialog.close();
      dialog.remove();
    };
    dialog.addEventListener('click', close);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close();
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  function shoot() {
    if (!active) return null;
    const url = frame();
    onCapture?.();
    if (isTouch) {
      preview(url);
      setStatus('相片已生成，长按或右键保存');
    } else {
      saveAs(url);
      setStatus('相片已保存');
    }
    return url;
  }

  function mountBar() {
    bar = document.createElement('div');
    bar.className = 'photo-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', '相机模式');
    bar.innerHTML = [
      '<span class="photo-label">机位</span>',
      ...CAMERA_PRESETS.map((preset, index) => `<button type="button" data-view="${index}" aria-pressed="false">${preset.label}</button>`),
      '<button type="button" class="photo-shoot" data-shoot>拍照</button>',
      '<button type="button" class="photo-exit" data-exit>退出</button>',
    ].join('');
    document.body.append(bar);
    // 提示单独挂在 body 上：工具条自带 transform，fixed 子元素会被它当参照物。
    status = document.createElement('p');
    status.className = 'photo-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.append(status);
    for (const button of bar.querySelectorAll('[data-view]')) button.onclick = () => requestPreset(Number(button.dataset.view));
    bar.querySelector('[data-shoot]').onclick = shoot;
    bar.querySelector('[data-exit]').onclick = close;
  }

  // 进出场要重算渲染缓冲：常态下 #world-wrap 被订单栏挤掉 310px，进相机模式铺满整屏后
  // 若不让 world 重新 resize，画布还是旧尺寸，四周留一圈纸色。等一帧让布局先落。
  function syncSize() {
    requestAnimationFrame(() => world.resize?.());
  }

  // 玩家自己拖动取景时就别跟补间抢 orbit 了。
  function cancelOnDrag() {
    stopTween();
  }

  function open() {
    if (active) return false;
    active = true;
    current = -1;
    document.getElementById('app')?.classList.add('is-photo');
    mountBar();
    syncSize();
    world.renderer?.domElement?.addEventListener('pointerdown', cancelOnDrag, {passive: true});
    world.resetView();
    settleAt = performance.now() + SETTLE_MS;
    setStatus('相机模式：拖动画布取景，按 1 2 3 换机位，P 拍照，Esc 退出。');
    requestPreset(0);
    onEnter?.();
    return true;
  }

  function close() {
    if (!active) return;
    active = false;
    pending = null;
    stopTween();
    world.renderer?.domElement?.removeEventListener('pointerdown', cancelOnDrag);
    bar?.remove();
    bar = null;
    status?.remove();
    status = null;
    document.getElementById('app')?.classList.remove('is-photo');
    syncSize();
    world.resetView();
    onExit?.();
  }

  return {
    get active() {
      return active;
    },
    get preset() {
      return current;
    },
    open,
    close,
    toggle: () => (active ? close() : open()),
    shoot,
    presetIndex: requestPreset,
  };
}
