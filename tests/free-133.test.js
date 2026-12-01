import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, FREE_SHELF_SLOTS, designById} from '../src/sculpture.js';
import {FREE_COLORS, MATERIALS, materialStep} from '../src/assets/data/materials.js';
import {V12} from '../src/assets/data/v12.js';

const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function pass(c){
 assert.equal(c.collectClay(),true);
 c.shapeEdits=1;c.piece.pixels=c.target.slice();
 assert.equal(c.fire(),true);
 c.tick(12);
 assert.equal(c.submit().passed,true);
}
// 通关世界 0 并落签：之后 phase 进 crafted，canWork 才为真。
function cleared(scene=0){
 const c=new SculptureChallenge({tutorial:false});
 for(let i=0;i<3;i++)pass(c);
 c.money=2000;assert.equal(c.buyDecal(),true);assert.equal(c.applyDecal(),true);
 if(scene!==0)assert.equal(c.selectScene(scene),true);
 return c;
}
// 自由创作闭环：领空白泥胚 → 塑形 → 上色 → 入窑烧成。
function freeRun(c,form,{paint=true}={}){
 assert.equal(c.collectFree(form),true,'领得到空白泥胚');
 assert.equal(c.startStation('wheel'),true);
 c.shapeEdits=1;
 c.piece.pixels=c.target.slice();
 c.endStation();
 if(paint){
  assert.equal(c.startStation('paint'),true);
  assert.equal(c.stroke(56,56,56,56,6,'paint',FREE_COLORS[1]),true);
  c.endStation();
 }
 assert.equal(c.fire(),true,'能入窑');
 c.tick(12);
 return c.freeWork(c.freeWorks[c.freeWorks.length-1].id);
}

test('器型范围：全部非遗体验课 + 本站三件文物，不给别站的文物',()=>{
 const c=cleared();
 const forms=c.freeForms();
 const lessons=forms.filter(f=>f.scene===undefined),local=forms.filter(f=>f.scene===0);
 assert.equal(lessons.length,5,'五件非遗体验课器型全开');
 assert.deepEqual(lessons.map(f=>f.id),['band-pot','tall-pot','dot-jar','rim-pot','moon-jar']);
 assert.equal(local.length,3,'本站三件文物器型');
 for(const f of forms)assert.ok(designById(f.id),'每个器型都能回查到设计');
 assert.equal(forms.length,8);
 assert.equal(c.collectFree('moon-jar'),true,'体验课器型也能领空白泥胚');
});
test('没通关的世界不开放自由创作',()=>{
 const c=cleared(1);
 assert.equal(c.scene,1);
 assert.equal(c.sceneComplete,false);
 assert.equal(c.freeUnlocked,false,'世界 1 三单没交付，自由创作不开');
 assert.equal(c.collectFree(c.freeForms()[0].id),false);
});

test('自由闭环：空白泥胚走正常工序，烧成后自动入册并上架',()=>{
 const c=cleared();
 const form=c.freeForms()[0].id;
 assert.equal(c.collectFree(form),true);
 assert.deepEqual(c.steps,['shape','underglaze'],'自由创作是塑形 + 上色两步，上色不评对错');
 assert.equal(c.pendingPreFire,'shape','空白泥胚先塑形');
 c.shapeEdits=1;c.piece.pixels=c.target.slice();
 assert.equal(c.pendingPreFire,'underglaze','塑完形之后还要上色');
 const run=c.freeRun;
 assert.deepEqual(run,{scene:0,form,workId:null});
 // 参考层只有轮廓：器内在、器外空，且没有彩绘色。
 const colors=new Set(Array.from(c.target));
 assert.ok(!Array.from(colors).some(v=>v>1),'自由创作的参考图不带彩绘颜色');
 assert.ok(Array.from(c.target).some(v=>v===1),'轮廓本身还在，塑形有参考线');
 assert.equal(c.startStation('paint'),true);
 assert.equal(c.stroke(56,56,56,56,6,'paint',FREE_COLORS[1]),true);
 c.endStation();
 assert.equal(c.fire(),true,'能入窑');
 c.tick(12);
 const work=c.freeWorks[0];
 assert.ok(work&&work.id);
 assert.equal(work.form,form);
 assert.equal(c.freeShelf(0).length,1,'自动上架');
 assert.equal(c.freeShelf(0)[0].id,work.id);
 const entry=c.albumEntries({filter:'free'})[0];
 assert.equal(entry.key,work.id);
 assert.equal(entry.displayed,true,'架上那件在相册里标成已陈列');
 assert.equal(c.canSubmit,false,'自由创作不进交付台');
});

test('窑变复烧只更新同一件，相册里不会多出一件',()=>{
 const c=cleared();
 const work=freeRun(c,c.freeForms()[0].id);
 assert.equal(c.freeWorks.length,1);
 assert.equal(c.freeShelf(0).length,1);
 assert.equal(c.canRefire(),true);
 assert.equal(c.fire('normal',{second:true,zone:V12.kiln.zones[1].id,glaze:V12.kiln.glazes[0].id}),true);
 c.tick(12);
 assert.equal(c.kilnResult.refired,true);
 assert.equal(c.freeWorks.length,1,'复烧不再记第二件');
 const same=c.freeWork(work.id);
 assert.ok(same,'还是同一件');
 assert.equal(c.freeShelf(0).length,1);
 assert.equal(c.albumEntries({filter:'free'}).length,1);
});

test('自由创作不进经济：钱、进度、图鉴、效率都不动',()=>{
 const c=cleared();
 const before={money:c.money,passed:c.scenePassed,atlas:c.albumEntries().filter(e=>e.kind==='order').length,pieces:c.pieces.length};
 freeRun(c,c.freeForms()[0].id);
 assert.deepEqual({money:c.money,passed:c.scenePassed,atlas:c.albumEntries().filter(e=>e.kind==='order').length,pieces:c.pieces.length},before);
 assert.equal(c.efficiency.eligible,false,'自由创作不计效率');
 assert.equal(c.efficiency.elapsedMs,0);
});

test('展示柜第四层只留最新三件，更早的仍留在相册',()=>{
 const c=cleared();
 const forms=c.freeForms();
 const ids=[];
 for(let i=0;i<FREE_SHELF_SLOTS+1;i++){
  // 每件之间要先把手上那件收掉——领新泥会重置 run
  assert.equal(c.collectFree(forms[i%forms.length].id),true);
  c.shapeEdits=1;c.piece.pixels=c.target.slice();
  c.startStation('paint');c.stroke(56,56,56,56,6,'paint',FREE_COLORS[2]);c.endStation();
  assert.equal(c.fire(),true);c.tick(12);
  ids.push(c.freeWorks[c.freeWorks.length-1].id);
 }
 assert.equal(c.freeWorks.length,FREE_SHELF_SLOTS+1);
 const shelf=c.freeShelf(0).map(w=>w.id);
 assert.equal(shelf.length,FREE_SHELF_SLOTS);
 assert.equal(shelf[0],ids[ids.length-1],'最新的排最前');
 assert.ok(!shelf.includes(ids[0]),'最早那件被挤出架子');
 assert.equal(c.albumEntries({filter:'free'}).length,FREE_SHELF_SLOTS+1,'相册一件都不少');
});

test('上色台八色全开：色板与订单目标无关',()=>{
 assert.deepEqual(FREE_COLORS,[1,6,7,8,9,10,11,12]);
 for(const index of FREE_COLORS){
  assert.ok(MATERIALS[index],'每个色号都是真实材料');
  assert.ok(['body','underglaze','glaze','onglaze'].includes(materialStep(index)));
 }
 assert.ok(FREE_COLORS.filter(v=>v>1).length>=6,'至少六种彩料');
});

test('删除自由作品：架子和相册一起少一件，订单作品不受影响',()=>{
 const c=cleared();
 freeRun(c,c.freeForms()[0].id);
 const first=c.freeWorks[0].id;
 assert.equal(c.freeShelf(0).some(w=>w.id===first),true);
 const orders=c.albumEntries().filter(e=>e.kind==='order').length;
 assert.equal(c.deleteFreeWork(first),true);
 assert.equal(c.freeShelf(0).length,0);
 assert.equal(c.albumEntries({filter:'free'}).length,0);
 assert.equal(c.albumEntries().filter(e=>e.kind==='order').length,orders);
 assert.equal(c.deleteFreeWork('nope'),false);
});

test('存读：手上的自由创作、架子和作品都能存回来',()=>{
 const c=cleared();
 freeRun(c,c.freeForms()[0].id);
 const saved={work:c.freeWorks[0].id,shelf:c.freeShelf(0).map(w=>w.id)};
 const back=reload(c);
 assert.equal(back.freeWorks.length,1);
 assert.deepEqual(back.freeShelf(0).map(w=>w.id),saved.shelf);
 assert.equal(back.freeRun.form,c.freeForms()[0].id,'手上那件的器型还在');
 assert.equal(back.freeRun.scene,0);
});

test('老档兼容：1.3.1/1.3.2 的 free.works 读得进，旧 draft 字段忽略',()=>{
 const c=cleared();
 freeRun(c,c.freeForms()[0].id);
 const saved=JSON.parse(JSON.stringify(c.serialize()));
 const work=saved.free.works[0];
 delete saved.sceneProgress[0].freeRun;
 // 老档没有 shelf / run，只有 draft + works
 const legacy={...saved,free:{draft:{scene:0,form:work.form,pixels:work.thumb},works:[work]}};
 const back=SculptureChallenge.restore(legacy);
 assert.equal(back.freeWorks.length,1,'老作品一件不丢');
 assert.equal(back.freeRun,null,'草稿不是进行中的作品，不假装在做');
 assert.deepEqual(back.freeShelf(0),[],'老档没有架子记录');
 assert.equal(back.freeWork(work.id).variant,null,'缺 variant 按空读入');
});

test('坏的存读：坏作品逐条丢、坏器型不许领',()=>{
 const c=cleared();
 const saved=JSON.parse(JSON.stringify(c.serialize()));
 saved.free.works=[{id:'a',scene:0,form:'nope-design',at:1,thumb:'zz'},{id:'b',scene:9,form:'x'}];
 saved.free.shelf={0:['a','b']};
 const back=SculptureChallenge.restore(saved);
 assert.equal(back.free.works.length,0);
 assert.deepEqual(back.freeShelf(0),[]);
 assert.equal(c.collectFree('nope-design'),false,'没这个器型');
 assert.equal(c.collectFree(c.freeForms()[0].id),true);
 assert.equal(c.collectFree(c.freeForms()[1].id),false,'手上有活时不能换');
 assert.equal(Array.from(c.target).length,SIZE*SIZE);
});

test('空白泥胚：取泥台只发一团泥，器型参考在塑形台挑（也可以一直空白）',()=>{
 const c=cleared();
 assert.equal(c.collectFree(),true,'不选器型也能领');
 assert.equal(c.freeForm,null,'默认是空白器');
 assert.ok(c.piece.pixels.filter(v=>v>0).length>0,'空白泥胚是一团能推的泥，不是空画布');
 assert.equal(c.target.filter(v=>v>0).length,0,'空白器没有参考纹样');
 const before=c.piece.pixels.slice();
 assert.equal(c.setFreeForm('moon-jar'),true,'还没塑形就能换器型参考');
 assert.equal(c.freeForm,'moon-jar');
 assert.ok(c.target.filter(v=>v>0).length>0,'挑器型后有了参考轮廓');
 assert.notDeepEqual(c.piece.pixels,before,'换器型会换一块新泥');
 assert.equal(c.startStation('wheel'),true);
 c.shapeEdits=1;
 const shaped=c.piece.pixels.slice(),guide=c.target.slice();
 assert.equal(c.setFreeForm('band-pot'),true,'塑形后也可换参考');
 assert.deepEqual(c.piece.pixels,shaped);
 assert.notDeepEqual(c.target,guide);
 assert.equal(c.hasShape,true);
 assert.equal(c.setFreeForm(null),true);
 assert.deepEqual(c.piece.pixels,shaped);
 assert.ok(c.target.every(v=>v===0),'可以关掉器型参考');
 assert.deepEqual(reload(c).piece.pixels,shaped);
});

test('存读之后窑变，同一件只更新釉面，不会多记一件',()=>{
 const c=cleared();
 c.collectFree();
 c.startStation('wheel');c.stroke(56,30,56,44,8,'push');c.endStation();
 c.startStation('paint');c.stroke(56,56,56,56,8,'paint',FREE_COLORS[1]);c.endStation();
 assert.equal(c.fire(),true);c.tick(12);
 assert.equal(c.freeWorks.length,1);
 const reopened=SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
 assert.equal(reopened.freeWorks.length,1,'刷新后作品还在（workId 也要存回来）');
 assert.equal(reopened.freeRun.workId,c.freeWorks[0].id,'手上的活记着刚才那件');
 assert.equal(reopened.fire('normal',{second:true,zone:V12.kiln.zones[1].id,glaze:V12.kiln.glazes[0].id}),true);
 reopened.tick(12);
 assert.equal(reopened.kilnResult.refired,true);
 assert.equal(reopened.freeWorks.length,1,'窑变只更新这一件的釉面');
 assert.equal(reopened.freeShelf(0).length,1);
});

test('自由作品出窑后和重新读档都稳定指向展示柜',()=>{
 const c=cleared();
 freeRun(c,'band-pot');
 assert.equal(c.nextStation(),'cabinet');
 assert.equal(c.stationAccess('serve').allowed,false);
 assert.equal(c.stationAccess('serve').next,'cabinet');
 assert.equal(c.stationAccess('wheel').next,'cabinet');
 const reopened=reload(c);
 assert.equal(reopened.nextStation(),'cabinet');
 assert.ok(reopened.fire('normal',{second:true}));
 assert.equal(reopened.nextStation(),'kiln');
 reopened.tick(12);
 assert.equal(reopened.nextStation(),'cabinet');
 assert.equal(reopened.albumEntries({scene:0,filter:'free'}).length,1);
});

test('旧档同一作品只计一次，复烧保留制作日期和相册作品 ID',()=>{
 const c=cleared();
 const work=freeRun(c,'band-pot');
 const saved=c.serialize();
 const copy={...saved.free.works[0],name:'null'};
 saved.free.works.push(copy);
 saved.free.shelf[0].push(work.id,work.id);
 saved.free.run.workId=null;
 delete saved.sceneProgress[0].freeRun;
 const back=SculptureChallenge.restore(saved);
 assert.equal(back.freeShelf(0).length,1);
 assert.equal(back.albumEntries({scene:0,filter:'free'}).length,1);
 assert.equal(back.albumEntries({scene:0,filter:'free'})[0].name,'');
 assert.equal(back.albumEntries({scene:0,filter:'free'})[0].title.zh,'自由创作');
 assert.ok(back.fire('normal',{second:true}));
 back.tick(12);
 assert.equal(back.freeWorks.length,1);
 assert.equal(back.freeWorks[0].id,work.id);
 assert.equal(back.freeWorks[0].at,work.at);
});

test('跨工坊保留自由创作归属且不会带到新站',()=>{
 const c=cleared();
 assert.ok(c.collectFree('band-pot'));
 assert.ok(c.selectScene(1));
 assert.equal(c.freeRun,null);
 const back=reload(c);
 assert.equal(back.freeRun,null);
 assert.ok(back.selectScene(0));
 assert.equal(back.freeRun.form,'band-pot');
 assert.equal(back.freeRun.scene,0);
 assert.equal(back.hasClay,true);
});
