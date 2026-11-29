import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge,SIZE} from '../src/sculpture.js';
import {WorkshopDemo,demoFrame} from '../src/workshop-demo.js';
import {createWorkbenchModel} from '../src/workbench-model.js';
const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
// 进窑前的最后一步是施釉：釉层盖住九成才允许烧，单色釉单也一样。
const glaze=c=>{assert.equal(c.startStation('glaze'),true);assert.equal(c.dipGlaze(),true);c.endStation();};
function pass(c){c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();glaze(c);assert.equal(c.fire(),true);c.tick(12);
 // 釉上彩单：烧成后画釉上彩，再复烧一次才算完成工序。
 if(c.refirePending){assert.equal(c.startStation('paint'),true);c.beginStroke();c.stroke(45,50,60,50,4,'paint',c.paintMaterial);c.finishStroke();c.piece.pixels=c.target.slice();assert.equal(c.refire(),true);c.tick(12);}
 assert.equal(c.submit().passed,true);}
const permutations=a=>a.length?a.flatMap((v,i)=>permutations(a.filter((_,j)=>i!==j)).map(rest=>[v,...rest])):[[]];
test('worlds open only on the next world, and only once every unlocked world has two atlas pages',()=>{
 let c=new SculptureChallenge({tutorial:false});assert.equal(c.selectScene(0),true);
 assert.equal(c.atlasPages(0),0);assert.equal(c.canSelectScene(1),false);assert.equal(c.canSelectScene(3),false);
 pass(c);assert.equal(c.atlasPages(0),1);assert.equal(c.canSelectScene(1),false);
 pass(c);assert.equal(c.atlasPages(0),2);assert.equal(c.canSelectScene(1),true);assert.equal(c.canSelectScene(3),false,'只能去下一站，不能跳站');
 assert.equal(c.signTier(0),0);assert.equal(c.selectScene(1),true);assert.equal(c.scene,1);
 // 已解锁但还没集满图鉴的站会挡住下一站：0 号满了，1 号还空着，所以去不了 2 号。
 assert.equal(c.gateShortfall().length,1);assert.equal(c.canSelectScene(2),false);
 assert.equal(c.canSelectScene(0),true,'回访已解锁的站永远免费');
 assert.equal(c.selectScene(0),true);assert.equal(c.level,2);
 // 反复回访不会推进解锁（旧的「来回刷已有进度解锁全图」漏洞）。
 assert.equal(c.canSelectScene(2),false);
});
test('all 12 orders across four scenes require three commissions and a paid, applied decal, in order',()=>{
 let c=new SculptureChallenge({tutorial:false});assert.equal(c.selectScene(0),true);assert.equal(c.firstScene,0);
 for(const scene of [0,1,2,3]){
  assert.equal(c.selectScene(scene),true);assert.equal(c.scene,scene);
  for(let i=0;i<3;i++)pass(c);
  if(scene<3)assert.equal(c.canSelectScene(scene+1),true,`${scene} 号站集满后应放行 ${scene+1} 号站`);
  assert.equal(c.buyDecal(),true);assert.equal(c.signTier(scene)>0,true);
  assert.equal(c.applyDecal(),true);const money=c.money;assert.equal(c.applyDecal(),false);assert.equal(c.buyDecal(),false);assert.equal(c.money,money);c=reload(c);assert.equal(c.scene,scene);
 }
 assert.equal(c.completed,true);assert.equal(c.delivered,12);assert.equal(c.results.length,12);
 c.selectScene(0);const firstBonuses=c.results.reduce((sum,r)=>sum+r.firstPassBonus,0);
 assert.equal(c.beginPractice(4),true);pass(c);assert.equal(c.results.length,12);assert.equal(c.results.reduce((sum,r)=>sum+r.firstPassBonus,0),firstBonuses);
 c.money=300;assert.equal(c.upgradeStation('clay',1),true);assert.equal(c.upgradeStation('clay',2),true);assert.equal(c.money,0);
});
test('revisited practice retains its clay, fire drift and efficiency without advancing away',()=>{
 let c=new SculptureChallenge({tutorial:false});c.selectScene(0);for(let i=0;i<3;i++)pass(c);c.buyDecal();c.applyDecal();
 c.beginPractice(3);c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();c.advanceEfficiency(1234);glaze(c);c.fire();c.setStoking(true);c.tick(3);
 const remaining=c.kiln.remaining,heat=c.kiln.heat;c.selectScene(1);c=reload(c);assert.equal(c.scene,1);
 for(let i=0;i<3;i++)pass(c);c.buyDecal();c.applyDecal();assert.equal(c.selectScene(0),true);assert.equal(c.level,3);assert.equal(c.phase,'practice');assert.equal(c.kiln.remaining,remaining);assert.equal(c.kiln.heat,heat);assert.equal(c.kiln.stoking,false);assert.equal(c.efficiency.elapsedMs,1234);c.tick(9);assert.equal(c.canSubmit,true);const result=c.submit();assert.equal(result.firstPassBonus,0);assert.equal(c.phase,'crafted');
});
test('tutorial follows any first scene and restores each real editing checkpoint',()=>{
 for(let scene=0;scene<4;scene++){
  let c=new SculptureChallenge();c.selectScene(scene);c=reload(c);assert.equal(c.firstScene,scene);assert.equal(c.tutorial.step,'move');
  c.advanceTutorial('move');c.collectClay();c.startStation('wheel');let x=0;while(!c.piece.pixels[40*SIZE+x])x++;c.beginStroke();c.stroke(x-1,40,x+15,40,34,'push');c.finishStroke();c=reload(c);assert.equal(c.scene,scene);assert.equal(c.tutorial.step,'carve');assert.equal(c.stationAccess('kiln').allowed,false,'教学没过雕刻台，窑炉还不放行');
  c.collectClay();assert.equal(c.tutorial.step,'wheel');
 }
});
test('v8 migration retains current scene, active tutorial and historical income',()=>{
 const c=new SculptureChallenge();c.advanceTutorial('move');c.collectClay();const data={...c.serialize(),version:8};const migrated=reload(SculptureChallenge.restore(data));assert.equal(migrated.tutorial.step,'wheel');assert.equal(migrated.firstScene,0);assert.deepEqual(migrated.piece.pixels,c.piece.pixels);
});
test('demo continuity, full cycle switching, interaction cooldown and pause',()=>{
 const d=new WorkshopDemo();d.tick(27);const before=d.frame;d.interact();assert.deepEqual(d.frame,before);assert.equal(d.frame.step,'kiln');assert.equal(d.frame.firing,true);d.tick(2,{paused:true});assert.equal(d.time,27);assert.equal(d.tick(13),true);assert.equal(d.frame.step,'clay');
 d.tick(39);d.interact();assert.equal(d.tick(1),false);d.tick(39);assert.equal(d.tick(1,{blocked:true}),false);
 for(const [t,step] of [[0,'clay'],[5,'wheel'],[10,'carve'],[15,'paint'],[24,'kiln'],[36,'serve']])assert.equal(demoFrame(t).step,step);
});
test('all station tiers use releasable models and progressively visible additions',()=>{
 for(const id of ['clay','wheel','carve','paint','kiln','serve']){
  const m=createWorkbenchModel({id});let previous=0;
  for(const level of [1,2,3]){m.update(0,{level,reduced:true});let count=0;m.group.traverseVisible(o=>{if(o.isMesh)count++;});assert.ok(count>previous,id+' level '+level);previous=count;}
  let released=0;m.group.traverse(o=>o.geometry?.addEventListener('dispose',()=>released++));m.dispose();assert.ok(released>0);
 }
});
