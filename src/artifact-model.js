// 文物真品模型的按需加载与 LRU 缓存。
// 每次 loadArtifact() 返回一份新的 clone（geometry / material 共享），
// 调用方用完调用 clone.userData.release()（或直接 releaseArtifact(id)）。
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import {ARTIFACT_MODELS, artifactDisplay} from './assets/data/artifacts.js';
import {isPackedSceneMode, loadPackedEnvironment} from './platform/model-source.js';

const MINITOOL = typeof __MINITOOL__ !== 'undefined' && __MINITOOL__;
const BASE = import.meta.env?.BASE_URL || '/';
const MAX_CACHED = 4;

const cache = new Map(); // id -> {group, at, clones, stale}
const pending = new Map(); // id -> Promise<entry>
let clock = 0;

function resourceDir(file) {
  const cut = file.lastIndexOf('/');
  return BASE + (cut === -1 ? '' : file.slice(0, cut + 1));
}

function disposeTree(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (!object.material) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) if (material) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose?.();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) value.dispose?.();
    }
    material.dispose?.();
  }
}

function releaseEntry(entry) {
  // 还有 clone 在外面用时只打标记，等最后一个 clone 释放再真正 dispose。
  if (entry.clones > 0) {
    entry.stale = true;
    return;
  }
  disposeTree(entry.group);
  entry.group.clear();
}

function evictOverflow() {
  while (cache.size > MAX_CACHED) {
    let oldestId = null;
    let oldest = null;
    for (const [id, entry] of cache) {
      if (!oldest || entry.at < oldest.at) {
        oldest = entry;
        oldestId = id;
      }
    }
    cache.delete(oldestId);
    releaseEntry(oldest);
  }
}

// 玲珑碗的米粒透光：glTF 里那几片是自发光几何，但标准材质吃光照，最后看着像凸起的小疙瘩。
// 换成不吃光的暖白 + 加色光晕，才读得出「光从孔里透过来」。
const GRAIN_CORE = new THREE.MeshBasicMaterial({color: 0xfff4de, toneMapped: false, side: THREE.DoubleSide});
const GRAIN_HALO = new THREE.MeshBasicMaterial({
  color: 0xffd9a8, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending, toneMapped: false,
});

function normalizeMaterials(scene) {
  scene.traverse(object => {
    if (!object.isMesh) return;
    const name = String(object.material?.name || '');
    if (name.startsWith('GrainCore')) object.material = GRAIN_CORE;
    else if (name.startsWith('GrainHalo')) object.material = GRAIN_HALO;
  });
  return scene;
}

async function loadTemplate(id) {
  const data = ARTIFACT_MODELS[id];
  if (!data || !data.file) throw new Error(`未知文物模型: ${id}`);

  if (MINITOOL || isPackedSceneMode()) {
    try {
      const packed = await loadPackedEnvironment(id);
      packed.group.name = `artifact-${id}`;
      return normalizeMaterials(packed.group);
    } catch (error) {
      throw new Error(`文物模型加载失败: ${id}（${error?.message || error}）`);
    }
  }

  try {
    const response = await fetch(BASE + data.file);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    const gltf = await new GLTFLoader().parseAsync(buffer, resourceDir(data.file));
    gltf.scene.name = `artifact-${id}`;
    return normalizeMaterials(gltf.scene);
  } catch (error) {
    throw new Error(`文物模型加载失败: ${id}（${error?.message || error}）`);
  }
}

// 平放的盘/片平着摆看不见纹饰：抬起来斜立在托架上。
const STAND_MATERIAL = new THREE.MeshStandardMaterial({color: 0x4a3526, roughness: 0.72, metalness: 0.05});

function poseForDisplay(group, id) {
  const display = artifactDisplay(id);
  if (!display) return group;
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) / 2 || 0.05;
  group.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(group);
  pivot.rotation.x = THREE.MathUtils.degToRad(display.tilt); // 器口朝上抬，盘面转向观者
  const bounds = new THREE.Box3().setFromObject(pivot);
  const rig = new THREE.Group();
  rig.add(pivot);

  // 底盘 + 与盘面同角度的背撑：只在器身下沿与背面接触，不挡住纹饰
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.8, radius * 0.06, radius * 0.46), STAND_MATERIAL);
  base.position.set(0, bounds.min.y + radius * 0.03, -(bounds.max.z - bounds.min.z) * 0.14);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.62, radius * 0.62, radius * 0.025), STAND_MATERIAL);
  prop.position.set(0, bounds.min.y + radius * 0.3, bounds.min.z + radius * 0.16);
  prop.rotation.x = THREE.MathUtils.degToRad(display.tilt);
  rig.add(base, prop);

  const settled = new THREE.Box3().setFromObject(rig);
  rig.position.y = -settled.min.y;
  rig.position.z = -(settled.min.z + settled.max.z) / 2;
  const wrapper = new THREE.Group();
  wrapper.add(rig);
  return wrapper;
}

function template(id) {  const cached = cache.get(id);
  if (cached) {
    cached.at = ++clock;
    return Promise.resolve(cached);
  }
  const flight = pending.get(id);
  if (flight) return flight;

  const task = loadTemplate(id)
    .then(group => {
      group.traverse(object => {
        if (object.isMesh) object.castShadow = object.receiveShadow = true;
      });
      const entry = {group, at: ++clock, clones: 0, stale: false};
      cache.set(id, entry);
      evictOverflow();
      return entry;
    })
    .finally(() => {
      pending.delete(id);
    });
  pending.set(id, task);
  return task;
}

export async function loadArtifact(id) {
  const entry = await template(id);
  entry.clones += 1;
  const clone = poseForDisplay(entry.group.clone(true), id);
  clone.name = `artifact-${id}-view`;
  clone.userData.release = () => {
    entry.clones = Math.max(0, entry.clones - 1);
    if (entry.stale && entry.clones === 0) releaseEntry(entry);
  };
  return clone;
}

export function releaseArtifact(id) {
  const entry = cache.get(id);
  if (!entry) return;
  cache.delete(id);
  releaseEntry(entry);
}

export function artifactStats() {
  return {cached: cache.size, loading: pending.size};
}
