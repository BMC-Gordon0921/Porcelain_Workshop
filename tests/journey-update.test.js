import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge,SIZE,PRESETS,createTarget,makeBlank,suppliedClay,compareSculpture} from '../src/sculpture.js';
import {SCENES,ORDERS_PER_SCENE} from '../src/campaign.js';
import {V12} from '../src/assets/data/v12.js';
import {HeroPlayback} from '../src/hero-playback.js';

const restore=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function stroke(c,station,coords,tool){assert.equal(c.startStation(station),true);c.beginStroke();assert.equal(c.stroke(...coords,tool,2),true);assert.equal(c.finishStroke(),true);}
// 泥形随取泥台等级变，推泥的起笔点从当前泥的真实左缘算。
function wheelStroke(c){let x=0;while(x<SIZE&&!c.piece.pixels[40*SIZE+x])x++;stroke(c,'wheel',[x-1,40,x+15,40,34],'push');}
function carveStroke(c){let x=0;while(x<SIZE&&!c.piece.pixels[75*SIZE+x])x++;stroke(c,'carve',[x+1,75,x+4,75,2],'cut');}
// 单色釉单的彩绘步用本单釉料（c.paintMaterial），落笔位置无所谓，够到目标纹样才算画完。
function paintStroke(c){assert.equal(c.startStation('paint'),true);c.beginStroke();assert.equal(c.stroke(45,50,60,50,4,'paint',c.paintMaterial),true);assert.equal(c.finishStroke(),true);}
// 一笔只盖住目标纹样的一小部分，手画达不到覆盖率门槛：直接按目标补满纹样像素。
function paintTarget(c){for(let i=0;i<c.target.length;i++)if(c.target[i]>1)c.piece.pixels[i]=c.target[i];}
function prepareTutorial(c){
 c.advanceTutorial('move');assert.equal(c.collectClay(),true);
 wheelStroke(c);
 carveStroke(c);
 // v1.2.5：教学在雕刻和入窑之间多了一步上色，单色釉单不画纹样进不了窑。
 paintStroke(c);
 c.beginStroke();
 paintTarget(c);
 c.finishStroke();
}
test('tutorial requires real ordered actions, persists, and undo no longer rewinds teaching',()=>{
 let c=new SculptureChallenge();assert.equal(c.collectClay(),false);assert.equal(c.tutorial.step,'move');
 c.advanceTutorial('move');c=restore(c);assert.equal(c.tutorial.step,'clay');c.collectClay();
 assert.equal(c.startStation('carve'),false);assert.equal(c.startStation('paint'),false);
 c.startStation('wheel');c.beginStroke();c.finishStroke();assert.equal(c.tutorial.step,'wheel');
 wheelStroke(c);assert.equal(c.tutorial.step,'carve');
 assert.equal(c.hasShape,true);
 c.undo();assert.equal(c.tutorial.step,'carve');assert.equal(c.hasShape,false);
 c.redo();assert.equal(c.tutorial.step,'carve');assert.equal(c.hasShape,true);
 c=restore(c);assert.equal(c.tutorial.step,'carve');assert.equal(c.stationAccess('paint').allowed,false);
 carveStroke(c);assert.equal(c.tutorial.step,'paint');
 c.collectClay();assert.equal(c.tutorial.step,'wheel');assert.deepEqual(c.piece.pixels,suppliedClay(c.target,1));
});
test('first valid submission ends teaching even on failure, and pays the experience course only',()=>{
 const c=new SculptureChallenge();prepareTutorial(c);assert.equal(c.tutorial.step,'kiln');
 assert.equal(c.submit().valid,false);assert.equal(c.tutorial.status,'active');
 c.fire();c.tick(3);let saved=restore(c);assert.equal(saved.tutorial.step,'kiln');assert.equal(saved.kiln.remaining,c.kiln.remaining);assert.equal(saved.kiln.stoking,false);
 c.tick(9);assert.equal(c.tutorial.step,'serve');saved=restore(c);assert.equal(saved.tutorial.step,'serve');
 const result=saved.submit();assert.equal(result.valid,true);assert.equal(result.passed,false);assert.equal(saved.tutorial.status,'complete');
 // 体验课不占订单：没过也不推进关次，交完就回到可挑订单的状态。
 assert.equal(saved.scenePassed,0);assert.equal(saved.phase,'levels');assert.equal(saved.level,0);assert.equal(restore(saved).tutorial.status,'complete');
 assert.equal(saved.collectClay(),true);
});
test('a passing tutorial counts as the experience course and does not pay twice',()=>{
 const c=new SculptureChallenge();prepareTutorial(c);c.piece.pixels=c.target.slice();c.fire();c.tick(12);
 const result=c.submit();assert.equal(result.passed,true);assert.equal(result.practice,true);
 assert.equal(c.scenePassed,0);assert.equal(c.phase,'levels');assert.equal(c.level,0);assert.equal(c.tutorial.status,'complete');
 const balance=c.money;assert.equal(c.submit().valid,false);assert.equal(c.money,balance);
});
function legacy({scene=0,level=3,phase='levels',hasClay=true,version=7}={}){
 const c=new SculptureChallenge({tutorial:false}),data=c.serialize();
 data.version=version;data.scene=scene;data.level=level;data.phase=phase;data.hasClay=hasClay;data.money=987;data.shapeEdits=2;data.edits=2;
 data.pixels=Array.from(createTarget(PRESETS[level].id));data.fired=hasClay;data.kilnResult={grade:'good',progress:.6,multiplier:1.1,legacy:true};
 data.results=[];
 for(let s=0;s<=scene;s++)for(let i=1;i<=(s<scene||phase!=='levels'?5:level);i++)data.results.push({scene:s,level:i,score:90,earned:177,baseEarned:90,firstPassBonus:60});
 data.collection=SCENES.slice(0,scene+(['crafted','complete'].includes(phase)?1:0)).map((s,i)=>({scene:i,id:s.id,product:s.product}));
 data.workshopLevels[0].paint=3;data.shelf=[5,4,3,2];return data;
}
test('v4-v7 unfinished fourth and fifth orders migrate to optional practice without loss',()=>{
 for(const version of [4,5,6,7])for(const level of [3,4]){
  const data=legacy({version,level});if(version===4)data.results=data.results.map(({scene,...r})=>r);
  let c=SculptureChallenge.restore(data);assert.equal(c.phase,'practice');assert.equal(c.preset.id,PRESETS[level].id);assert.equal(c.scenePassed,3);assert.equal(c.money,987);
  assert.deepEqual(Array.from(c.piece.pixels),data.pixels);assert.equal(c.kilnResult.grade,'good');assert.equal(c.tutorial.status,'complete');
  c=restore(c);assert.equal(c.phase,'practice');const result=c.submit();assert.equal(result.valid,true);assert.equal(result.firstPassBonus,0);assert.equal(c.scenePassed,3);assert.equal(c.phase,'ready');
 }
 const c=SculptureChallenge.restore(legacy({hasClay:false}));assert.equal(c.phase,'ready');assert.equal(c.canPurchase,true);
});
test('legacy purchased decals, complete collections and historic income survive migration',()=>{
 for(const phase of ['ready','decal','crafted','complete']){
  const data=legacy({scene:3,level:4,phase,hasClay:false}),c=SculptureChallenge.restore(data);
  assert.equal(c.phase,phase);assert.equal(c.money,987);assert.deepEqual(c.collection,data.collection);assert.equal(c.results.length,20);assert.equal(c.delivered,12);
  assert.ok(c.results.every(r=>r.earned===177));assert.equal(c.workshopLevels[0].paint,3);assert.deepEqual(c.shelf,data.shelf);assert.equal(restore(c).phase,phase);
  if(phase==='decal')assert.equal(c.buyDecal(),false);
 }
});
test('three minimum passes fund a decal without efficiency or kiln bonuses',()=>{
 const c=new SculptureChallenge({tutorial:false});
 for(let i=0;i<ORDERS_PER_SCENE;i++){
  c.collectClay();c.shapeEdits=1;
  // 满形制 + 远超限时：拿到 100 分底薪与首通 +60，但没有效率 +20%、也不鼓风拿火候加成。
  c.piece.pixels=c.target.slice();
  c.advanceEfficiency(3_600_000);c.fire();c.tick(12);
  const result=c.submit();assert.equal(result.passed,true);assert.equal(result.earned,160);assert.equal(c.sellPiece(result.recorded),160);
 }
 assert.equal(c.money,480);assert.equal(c.orders.length,0);assert.equal(c.buyDecal(),true);assert.equal(c.money,480-V12.signTiers[0].price);
});
test('manual carousel selection wraps and cancels an in-progress fade',()=>{
 const c=new HeroPlayback(4);c.tick(5.1);c.show(-1);assert.equal(c.index,3);assert.equal(c.opacity,1);assert.equal(c.fade,null);
 c.tick(4.99);assert.equal(c.index,3);c.show(4);assert.equal(c.index,0);assert.equal(c.idle,0);
});

test('体验课落一笔即开放窑炉，撤销至空白后回到上色',()=>{
 const c=new SculptureChallenge();
 c.advanceTutorial('move');c.collectClay();
 wheelStroke(c);carveStroke(c);
 assert.equal(c.fire(),false);
 assert.equal(c.startStation('paint'),true);
 const i=c.piece.pixels.findIndex((v,i)=>v===1&&c.target[i]===1);
 const x=i%SIZE+.5,y=Math.floor(i/SIZE)+.5;
 c.beginStroke();assert.equal(c.stroke(x,y,x,y,.4,'paint',c.paintMaterial),true);
 assert.equal(c.nextStation(),'paint');
 assert.equal(c.finishStroke(),true);
 assert.equal(c.paintCoverage,0);
 assert.equal(c.nextStation(),'kiln');
 assert.equal(c.undo(),true);
 assert.equal(c.nextStation(),'paint');
 const old=c.serialize();old.tutorial.step='kiln';
 assert.equal(SculptureChallenge.restore(old).tutorial.step,'paint');
 assert.equal(c.redo(),true);
 assert.equal(c.nextStation(),'kiln');
 assert.equal(c.fire(),true);
});
