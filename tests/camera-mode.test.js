import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAMERA_PRESETS, POLAR_LIMITS, ZOOM_LIMITS, PRESET_TWEEN_MS, clampPreset, easeInOut, photoFilename, paperColor} from '../src/camera-mode.js';

test('机位：三档、各有名字，且都在世界相机的可达范围内', () => {
  assert.equal(CAMERA_PRESETS.length, 3);
  assert.deepEqual(CAMERA_PRESETS.map((p) => p.id), ['front', 'close', 'top']);
  const ids = new Set(CAMERA_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 3, 'id 不重名');
  for (const preset of CAMERA_PRESETS) {
    assert.ok(preset.label, `${preset.id} 有中文名`);
    assert.ok(preset.polar >= POLAR_LIMITS.min && preset.polar <= POLAR_LIMITS.max, `${preset.id} 俯仰不越界`);
    assert.ok(preset.zoom >= ZOOM_LIMITS.min && preset.zoom <= ZOOM_LIMITS.max, `${preset.id} 远近不越界`);
    const safe = clampPreset(preset);
    assert.deepEqual(safe, preset, `${preset.id} 本身就在界内，clamp 不该改它`);
  }
});

test('clampPreset：越界的机位被夹回世界里允许的范围', () => {
  const wild = clampPreset({id: 'x', polar: -2, zoom: 99});
  assert.equal(wild.polar, POLAR_LIMITS.min);
  assert.equal(wild.zoom, ZOOM_LIMITS.max);
  const under = clampPreset({id: 'y', polar: 9, zoom: 0});
  assert.equal(under.polar, POLAR_LIMITS.max);
  assert.equal(under.zoom, ZOOM_LIMITS.min);
});

test('photoFilename：带日期时间，扩展名是 png，浏览器才肯直接下载', () => {
  const name = photoFilename(new Date(2026, 11, 1, 9, 5, 3));
  assert.equal(name, 'terra-workshop-20261201-090503.png');
  assert.match(photoFilename(), /^terra-workshop-\d{8}-\d{6}\.png$/);
});

test('paperColor：画布是透底的，导出前要铺纸色', () => {
  assert.equal(paperColor({backgroundColor: 'rgba(0, 0, 0, 0)'}), '#ede9dc');
  assert.equal(paperColor({backgroundColor: 'transparent'}), '#ede9dc');
  assert.equal(paperColor({backgroundColor: ''}), '#ede9dc');
  assert.equal(paperColor({backgroundColor: 'rgb(236, 226, 202)'}), 'rgb(236, 226, 202)');
});

test('world 仍然导出相机模式依赖的那几个入口', () => {
  const source = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  const returned = source.slice(source.indexOf('resize();return {'));
  for (const name of ['orbit', 'placeCamera', 'resetView', 'renderer', 'scene', 'camera', 'setInteractionEnabled']) {
    assert.match(returned, new RegExp(`\\b${name}\\b`), `world 要暴露 ${name}`);
  }
});

test('换机位是补间而不是瞬移：缓动单调、两端收敛、时长在人眼舒服区间', () => {
  assert.ok(PRESET_TWEEN_MS >= 200 && PRESET_TWEEN_MS <= 800, `补间 ${PRESET_TWEEN_MS}ms 太短或太长`);
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.equal(easeInOut(0.5), 0.5);
  // 越界输入夹回 0..1，requestAnimationFrame 偶尔会给过期的 progress。
  assert.equal(easeInOut(-1), 0);
  assert.equal(easeInOut(2), 1);
  let previous = -Infinity;
  for (let i = 0; i <= 100; i += 1) {
    const value = easeInOut(i / 100);
    assert.ok(value >= previous, `缓动必须单调，第 ${i} 步掉了`);
    previous = value;
  }
  // 两头慢：起步比线性慢，中途比线性快。
  assert.ok(easeInOut(0.1) < 0.1);
  assert.ok(easeInOut(0.6) > 0.6);
});

test('相机模式铺满整屏：CSS 要收回 #world-wrap 的 inset，并让 world 重算画布尺寸', () => {
  const css = readFileSync(new URL('../src/camera.css', import.meta.url), 'utf8');
  const photoRule = css.match(/#app\.is-photo #world-wrap \{[^}]*\}/);
  assert.ok(photoRule, '缺少 is-photo 下收 #world-wrap 边框的规则');
  assert.match(photoRule[0], /inset:\s*0\s*!important/, '必须用 inset:0 覆盖给订单栏让出的 310px');
  const source = readFileSync(new URL('../src/camera-mode.js', import.meta.url), 'utf8');
  assert.match(source, /world\.resize\?\.\(\)/, '进入/退出相机模式后要 world.resize()，否则画布还是旧尺寸');
});
