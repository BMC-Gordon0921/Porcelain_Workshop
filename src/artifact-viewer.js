// 图鉴里的真品 3D 展示：按需建 renderer，关闭面板必须 dispose（仓库里不养常驻 renderer）。
// 小工具 / 加载失败时返回 null，调用方保留静态大图即可。
import * as THREE from 'three';
import {canvasSize} from './platform/canvas-metrics.js';
import {createRenderer} from './platform/renderer.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ARTIFACT_MODELS} from './assets/data/artifacts.js';
import {loadArtifact} from './artifact-model.js';

const MINITOOL = typeof __MINITOOL__ !== 'undefined' && __MINITOOL__;

export function canViewArtifact3D(){
  return !MINITOOL && typeof WebGL2RenderingContext !== 'undefined';
}

export function createArtifactViewer(canvas,{id,animate=true}={}){
  if (!canViewArtifact3D() || !canvas || !ARTIFACT_MODELS[id]) return null;
  let renderer;
  try {
    renderer = createRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const view = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  view.environment = environment.texture;
  view.environmentIntensity = 0.7;
  room.dispose();
  pmrem.dispose();
  view.add(new THREE.HemisphereLight(0xf8fbff, 0x9aa0a4, 0.8));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-2.4, 3.2, 2.6);
  view.add(key);
  const fill = new THREE.DirectionalLight(0xfff2dd, 0.6);
  fill.position.set(2.6, 1.2, -1.8);
  view.add(fill);

  const pivot = new THREE.Group();
  view.add(pivot);

  let model = null, disposed = false, raf = 0, last = 0, yaw = -0.4, pitch = 0.16, distance = 5, drag = null, ready = false;
  const MAX_PITCH = THREE.MathUtils.degToRad(14); // 最低平视（0），最高略俯
  const maxEye = 0.30; // 模型归一化到 1 单位高、器心在原点，眼高超过 0.30 就会看进碗里

  // 相机绕器心在球面上：pitch=0 是平视，抬到上限也只是略俯；眼高另有硬顶，保证看不到器口内壁。
  const applyCamera = () => {
    const eye = Math.min(Math.sin(pitch) * distance, maxEye);
    camera.position.set(0, eye, Math.cos(pitch) * distance);
    camera.lookAt(0, 0, 0);
  };

  const frame = () => {
    if (!model) return;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    model.position.sub(center);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const aspect = Math.max(camera.aspect || 1, 0.2);
    const fitY = (size.y / 2) / half;
    const fitX = (size.x / 2) / (half * aspect);
    distance = Math.max(fitY, fitX) * 1.16;
    applyCamera();
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    const { w, h } = canvasSize(canvas);
    renderer.setSize(w, h, false);
    camera.aspect = w / h || 1;
    camera.updateProjectionMatrix();
    if (model) frame();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function render(ms = 0) {
    if (disposed) return;
    const dt = Math.min(0.05, (ms - last) / 1000);
    last = ms;
    if (ready && !drag) yaw += dt * 0.28;
    pivot.rotation.y = yaw;
    renderer.render(view, camera);
    if (animate) raf = requestAnimationFrame(render);
  }
  render();

  const down = event => { drag = {lastX: event.clientX, lastY: event.clientY}; canvas.setPointerCapture?.(event.pointerId); };
  const move = event => {
    if (!drag) return;
    yaw += (event.clientX - drag.lastX) * 0.011;
    const next = pitch + (event.clientY - drag.lastY) * 0.006;
    pitch = Math.min(MAX_PITCH, Math.max(0, next));
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    applyCamera();
  };
  const up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  loadArtifact(id).then(clone => {
    if (disposed) { clone.userData.release?.(); return; }
    const height = new THREE.Box3().setFromObject(clone).getSize(new THREE.Vector3()).y;
    clone.scale.setScalar(1 / Math.max(height, 1e-4)); // 归一化到 1 单位高，相机再按包围盒取景
    model = clone;
    pivot.add(model);
    frame();
    ready = true;
    if (!animate) renderer.render(view, camera);
  }).catch(() => {
    canvas.dataset.failed = '1';
  });

  return {
    get ready() { return ready; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      for (const [event, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]) canvas.removeEventListener(event, fn);
      if (model) { pivot.remove(model); model.userData.release?.(); }
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
