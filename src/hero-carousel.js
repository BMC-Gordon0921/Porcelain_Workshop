// 开场首页的文物真品轮播：12 件 GLB，按真实尺寸归一化后同屏展示。
// 对外只暴露 createHeroCarousel(host)，返回 {pause, resume, show, dispose}（与旧版一致）。
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {canvasSize} from './platform/canvas-metrics.js';
import {createRenderer} from './platform/renderer.js';
import {ARTIFACT_MODELS, ARTIFACT_ORDER, artifactBlurb, artifactImages} from './assets/data/artifacts.js';
import {publicAsset} from './public-assets.js';
import {ATLAS} from './assets/data/atlas.js';
import {SCENES} from './campaign.js';
import {HeroPlayback} from './hero-playback.js';
import {createCarouselControls} from './carousel-controls.js';
import {loadArtifact, releaseArtifact} from './artifact-model.js';
import {getLang, onLangChange} from './i18n.js';

const TARGET_HEIGHT = 0.36; // 立件统一到 0.36 场景单位高
const MAX_FOOTPRINT = 0.44; // 盘/碗/薄片的横向直径上限，防止高度归一化后飞出画面
const FLAT_BOOST = 1.6; // 薄片补偿：作为“按高度归一化”的加权，最终仍受横向钳制
const FLAT_IDS = new Set(['huozhao-shard']);
const PRELOAD_RADIUS = 1;
const CACHE_LIMIT = 3;
const FRAME_HEIGHT = 0.52;
const BASE_ROTATION = -0.38;
const MINITOOL = typeof __MINITOOL__ !== 'undefined' && __MINITOOL__;

// 纯函数：给定实测包围盒，返回归一化缩放。height 反比缩放，footprint 兜底钳制。
export function artifactScale(id, {height, footprint} = {}) {
  const rawHeight = Number(height);
  if (!Number.isFinite(rawHeight) || rawHeight <= 0) return null;
  const boost = FLAT_IDS.has(id) ? FLAT_BOOST : 1;
  const byHeight = (TARGET_HEIGHT * boost) / rawHeight;
  const span = Number(footprint);
  if (!Number.isFinite(span) || span <= 0) return byHeight;
  return Math.min(byHeight, MAX_FOOTPRINT / span);
}

function pick(value, lang) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return (lang === 'en' ? value.en || value.zh : value.zh || value.en) || '';
}

// 纯函数：模型 id → 文案（名称/朝代/馆藏/简介/归属地图），全部来自 ATLAS。
export function artifactInfo(id, lang = 'zh') {
  const model = ARTIFACT_MODELS[id] || {};
  const page = ATLAS.pages.find(entry => entry.id === model.page)
    || ATLAS.pages[ARTIFACT_ORDER.indexOf(id)]
    || null;
  const hero = page?.hero;
  const artifacts = page?.artifacts || [];
  const artifact = artifacts.find(entry => entry.model === id)
    || (typeof hero === 'number' ? artifacts[hero] : hero)
    || artifacts[0]
    || {};
  const scene = Number.isInteger(page?.scene) ? SCENES[page.scene] : null;
  return {
    name: pick(artifact.name, lang),
    dynasty: pick(artifact.dynasty, lang),
    collection: pick(artifact.collection, lang),
    summary: pick(artifact.summary, lang),
    blurb: artifactBlurb(id, lang),
    scene: scene?.name || '',
  };
}

function captionHTML(info) {
  const meta = [info.dynasty, info.collection].filter(Boolean).join(' · ');
  const chip = info.scene ? `<span class="terra-chip">${info.scene}</span>` : '';
  const small = meta ? `<small>${meta}</small>` : '';
  const blurb = info.blurb || info.summary;
  return `<h3 class="hero-name">${info.name}</h3><p class="hero-meta">${chip}${small}</p>`
    + (blurb ? `<p class="hero-blurb">${blurb}</p>` : '');
}

export function createHeroCarousel(host) {
  if (MINITOOL) return createImageCarousel(host);
  host.classList.add('hero-carousel');
  host.innerHTML = `
    <canvas class="hero-canvas" tabindex="0" aria-label="十二件陶瓷展品，可拖动旋转，悬停查看简介"></canvas>
    <div class="hero-caption" aria-live="polite" data-no-i18n></div>
    <div class="hero-skeleton" aria-hidden="true"></div>
    <div class="hero-fallback" role="alert" hidden><span>模型加载失败</span><small></small><button type="button">重新加载</button></div>
    <span class="hero-hint">拖动旋转 · 悬停查看</span>
  `;

  const canvas = host.querySelector('.hero-canvas');
  const caption = host.querySelector('.hero-caption');
  const fallback = host.querySelector('.hero-fallback');
  const fallbackDetail = fallback.querySelector('small');
  const retry = fallback.querySelector('button');

  const playback = new HeroPlayback(ARTIFACT_ORDER.length);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const renderer = createRenderer({canvas, antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xfbfdff, 0x8d9096, 0.9));
  const key = new THREE.DirectionalLight(0xfff6e6, 1.75);
  key.position.set(-3.4, 5.6, 4.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe9ff, 0.85);
  rim.position.set(3.2, 2.4, -4.6);
  scene.add(rim);

  const models = new Map(); // id -> {group}
  const inflight = new Set();
  const removers = [];
  let raf = 0;
  let lastFrame = 0;
  let disposed = false;
  let suspended = false;
  let active = -1;
  let shownId = null;
  let captionKey = '';
  let errorId = '';
  let hovered = false;
  let focused = false;
  let drag = null;

  function on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    removers.push(() => target.removeEventListener(type, handler, options));
  }

  function drop(id) {
    const entry = models.get(id);
    if (!entry) return;
    scene.remove(entry.group);
    entry.group.userData.release?.();
    models.delete(id);
    if (shownId === id) shownId = null;
  }

  function trim() {
    const count = ARTIFACT_ORDER.length;
    if (!count) return;
    const keep = new Set();
    for (let offset = -PRELOAD_RADIUS; offset <= PRELOAD_RADIUS; offset += 1) {
      keep.add(ARTIFACT_ORDER[(playback.index + offset + count) % count]);
    }
    for (const id of [...models.keys()]) if (!keep.has(id)) drop(id);
    while (models.size > CACHE_LIMIT) drop(models.keys().next().value);
  }

  function sync() {
    const id = ARTIFACT_ORDER[playback.index];
    const current = models.get(id);
    if (current) {
      for (const [modelId, entry] of models) entry.group.visible = modelId === id;
      shownId = id;
    }
    // 当前件没到位时用 .hero-skeleton 占位，到位后 240ms 淡出（CSS 过渡），不露上一件的错位画面。
    const ready = Boolean(current);
    host.classList.toggle('is-ready', ready);
    host.dataset.state = fallback.hidden ? (ready ? 'ready' : 'loading') : 'error';
    host.dataset.index = String(playback.index);
    host.dataset.visibleCount = String(ready ? 1 : 0);
    controls.update();
  }

  function present() {
    const index = playback.index;
    const id = ARTIFACT_ORDER[index];
    if (active !== index) {
      active = index;
      if (errorId && errorId !== id) {
        errorId = '';
        fallback.hidden = true;
      }
      renderCaption(index);
      request(id);
      const count = ARTIFACT_ORDER.length;
      for (let offset = 1; offset <= PRELOAD_RADIUS; offset += 1) {
        request(ARTIFACT_ORDER[(index + offset) % count]);
        request(ARTIFACT_ORDER[(index - offset + count) % count]);
      }
      sync();
    }
    canvas.style.opacity = String(playback.opacity);
    host.dataset.rotation = String(models.get(shownId)?.group.rotation.y ?? 0);
  }

  function renderCaption(index, force = false) {
    const id = ARTIFACT_ORDER[index];
    const lang = getLang();
    const key = `${id}|${lang}`;
    if (!force && key === captionKey) return;
    captionKey = key;
    const info = artifactInfo(id, lang);
    caption.innerHTML = captionHTML(info);
    caption.dataset.model = id;
  }

  function request(id) {
    if (!id || disposed || models.has(id) || inflight.has(id) || errorId === id) return;
    inflight.add(id);
    loadArtifact(id)
      .then(group => {
        inflight.delete(id);
        if (disposed) {
          group.userData.release?.();
          releaseArtifact(id);
          return;
        }
        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = artifactScale(id, {height: size.y, footprint: Math.max(size.x, size.z)}) || 1;
        group.scale.setScalar(scale);
        group.position.set(-center.x * scale, -center.y * scale + size.y * scale * 0.1, -center.z * scale);
        group.rotation.y = BASE_ROTATION;
        group.visible = false;
        scene.add(group);
        models.set(id, {group});
        trim();
        sync();
      })
      .catch(error => {
        inflight.delete(id);
        if (!disposed) fail(id, error);
      });
  }

  function fail(id, error) {
    if (ARTIFACT_ORDER[playback.index] !== id) return;
    errorId = id;
    host.dataset.state = 'error';
    fallbackDetail.textContent = error?.message ? String(error.message).split('\n')[0] : '';
    fallback.hidden = false;
    controls.update();
  }

  let viewDistance = 1, pitch = Math.atan(0.18);
  const MAX_PITCH = THREE.MathUtils.degToRad(14); // 最低平视（0），最高略俯
  // 真实约束不是角度而是眼高：眼位一旦高过器口，就会看进碗里。所以按器高压一个硬顶。
  const maxEye = () => FRAME_HEIGHT * 0.30;

  const applyCamera = () => {
    const eye = Math.min(Math.sin(pitch) * viewDistance, maxEye());
    camera.position.set(0, eye, Math.cos(pitch) * viewDistance);
    camera.lookAt(0, 0, 0);
  };

  function resize() {
    const {w, h} = canvasSize(canvas);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    viewDistance = FRAME_HEIGHT / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
      / Math.min(1, camera.aspect / 1.3);
    applyCamera();
    camera.updateProjectionMatrix();
  }

  const names = ARTIFACT_ORDER.map(id => artifactInfo(id, getLang()).name);
  const controls = createCarouselControls(host, playback, {names, onChange: () => present()});

  const unsubscribeLang = onLangChange(() => {
    if (active >= 0) renderCaption(active, true);
  });

  on(canvas, 'pointerenter', event => {
    if (event.pointerType !== 'touch') hovered = true;
  });
  on(canvas, 'pointerleave', () => {
    hovered = false;
  });
  on(host, 'focusin', () => {
    focused = true;
  });
  on(host, 'focusout', event => {
    if (!host.contains(event.relatedTarget)) focused = false;
  });
  on(canvas, 'pointerdown', event => {
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
    canvas.setPointerCapture?.(event.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  on(canvas, 'pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const entry = models.get(shownId);
    if (entry) entry.group.rotation.y += dx * 0.01;
    if (dy) {
      pitch = Math.min(MAX_PITCH, Math.max(0, pitch + dy * 0.005));
      applyCamera();
    }
  });
  const endDrag = event => {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    drag = null;
    canvas.style.cursor = '';
  };
  on(canvas, 'pointerup', endDrag);
  on(canvas, 'pointercancel', endDrag);
  on(canvas, 'lostpointercapture', endDrag);
  on(canvas, 'keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const entry = models.get(shownId);
    if (entry) entry.group.rotation.y += event.key === 'ArrowLeft' ? -0.15 : 0.15;
  });
  on(window, 'blur', () => {
    hovered = false;
    focused = false;
    drag = null;
  });
  on(document, 'visibilitychange', () => {
    lastFrame = 0;
  });
  on(retry, 'click', () => {
    const id = ARTIFACT_ORDER[playback.index];
    if (!id) return;
    errorId = '';
    fallback.hidden = true;
    fallbackDetail.textContent = '';
    request(id);
    sync();
  });
  on(window, 'resize', resize);

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(host);

  function frame(ms) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden || host.offsetParent === null) {
      lastFrame = 0;
      return;
    }
    const dt = lastFrame ? Math.min(0.1, Math.max(0, ms - lastFrame) / 1000) : 0;
    lastFrame = ms;
    if (suspended) return;
    const interacting = hovered || focused || drag !== null;
    playback.tick(dt, {paused: interacting, reduced: reduced.matches});
    if (shownId && !interacting && !reduced.matches) {
      const entry = models.get(shownId);
      if (entry) entry.group.rotation.y += dt * 0.16;
    }
    host.classList.toggle('is-reading', interacting);
    present();
    renderer.render(scene, camera);
  }

  resize();
  present();
  raf = requestAnimationFrame(frame);

  return {
    pause() {
      suspended = true;
      lastFrame = 0;
    },
    resume() {
      suspended = false;
      lastFrame = 0;
      playback.interact();
    },
    show(index) {
      playback.show(index);
      present();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      removers.forEach(remove => remove());
      unsubscribeLang?.();
      for (const id of [...models.keys()]) {
        drop(id);
        releaseArtifact(id);
      }
      for (const id of [...inflight]) releaseArtifact(id);
      env.dispose();
      controls.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss?.();
      host.replaceChildren();
      host.classList.remove('hero-carousel', 'is-ready', 'is-reading');
    },
  };
}

function createImageCarousel(host) {
  host.classList.add('hero-carousel', 'is-ready');
  host.innerHTML = '<img class="hero-canvas hero-image" alt=""><div class="hero-caption" aria-live="polite" data-no-i18n></div>';
  const image = host.querySelector('img');
  const caption = host.querySelector('.hero-caption');
  const playback = new HeroPlayback(ARTIFACT_ORDER.length);
  const controls = createCarouselControls(host, playback, {
    names: ARTIFACT_ORDER.map(id => artifactInfo(id, getLang()).name),
    onChange: render,
  });
  let timer;
  function render() {
    const id = ARTIFACT_ORDER[playback.index];
    const info = artifactInfo(id, getLang());
    const path = publicAsset(artifactImages(id).full);
    if (image.getAttribute('src') !== path) image.src = path;
    image.alt = info.name;
    caption.innerHTML = captionHTML(info);
    controls.update();
  }
  function pause() { clearInterval(timer); }
  function resume() {
    pause();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(() => {
      if (document.hidden || host.contains(document.activeElement)) return;
      controls.show(playback.index + 1);
    }, 6500);
  }
  const unsubscribe = onLangChange(render);
  render();
  resume();
  return {pause, resume, show: controls.show, dispose() {
    pause();
    unsubscribe();
    controls.dispose();
  }};
}
