// 1.3.2：相册入口上提、取泥台的自由创作入口、自由创作开放全部彩料。
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SculptureChallenge, SIZE, freeBlank, PALETTE, COLOR_NAMES} from '../src/sculpture.js';
import {createFreeEditor, FREE_COLORS} from '../src/free-studio.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function cleared(){
 const c=new SculptureChallenge({tutorial:false});
 for(let i=0;i<3;i++){c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();c.fire();c.tick(12);c.submit();}
 c.money=2000;c.buyDecal();c.applyDecal();
 return c;
}

test('自由创作开放全部彩料：瓷白 + 7 种颜料都能落笔', () => {
 assert.deepEqual(FREE_COLORS, [1,6,7,8,9,10,11,12]);
 for (const index of FREE_COLORS) {
  assert.ok(PALETTE[index], `材料 ${index} 要有色值`);
  assert.ok(COLOR_NAMES[index], `材料 ${index} 要有色名`);
 }
 const c = cleared();
 const form = c.freeForms()[0].id;
 c.beginFree(form);
 const editor = createFreeEditor(c.freeDraft);
 for (const index of FREE_COLORS) {
  // 瓷白画在瓷白上不会有变化（applyBrush 返回 false 是正确行为），所以先铺一层另一种颜色。
  const base = freeBlank(form);
  if (index === 1) base.fill(7);
  editor.piece.pixels.set(base);
  editor.beginStroke();
  assert.equal(editor.stroke(56, 56, 56, 56, 3, 'paint', index), true, `材料 ${index} 应当能落笔`);
  editor.finishStroke();
  assert.ok(Array.from(editor.piece.pixels).includes(index), `画布上要留下材料 ${index}`);
 }
});

test('色号只落在器内，瓷白能把已画的颜色刷回去', () => {
 const c = cleared();
 const form = c.freeForms()[0].id;
 c.beginFree(form);
 const editor = createFreeEditor(c.freeDraft);
 editor.beginStroke(); editor.stroke(56, 56, 56, 56, 4, 'paint', 11); editor.finishStroke();
 assert.ok(Array.from(editor.piece.pixels).includes(11));
 editor.beginStroke(); editor.stroke(56, 56, 56, 56, 4, 'paint', 1); editor.finishStroke();
 assert.equal(Array.from(editor.piece.pixels).includes(11), false);
 assert.equal(editor.piece.pixels[0], 0, '器外的像素不受影响');
});

test('相册入口挂在订单卡片层，和图鉴入口同一排', () => {
 const links = main.slice(main.indexOf('class="collection-link" id="view-cabinet"'), main.indexOf('class="collection-link" id="view-atlas"') + 400);
 assert.match(links, /id="view-album"/);
 assert.match(links, /albumEntries\(\)\.length/);
 assert.match(main, /\$\('view-album'\)\.onclick/);
});

test('取泥台的自由创作入口只在通关后出现，且直接进画板', () => {
 assert.match(main, /state\.freeUnlocked\?'<button class="secondary-button free-entry" id="supply-free"/);
 assert.match(main, /\$\('supply-free'\)\.onclick=\(\)=>\{freeReturn='supply';closeTask\(\);openFree\(\);\}/);
});
