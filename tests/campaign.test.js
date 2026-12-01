import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, compareSculpture, SIZE} from '../src/sculpture.js';
import {orderBaseValue, rewardForScore, SCENES} from '../src/campaign.js';
import {V12} from '../src/assets/data/v12.js';
const shape=c=>{c.startStation('wheel');c.beginStroke();c.stroke(8,40,24,40,18,'push',2);c.finishStroke();};
// v1.2.6：三类工艺都是「制胚 → 上色 → 一次烧成」，paint 对每一单都跑（v1.2.5 起单色釉也要画一遍）。
const paint=c=>{c.startStation('paint');c.beginStroke();c.stroke(45,50,60,50,4,'paint',c.paintMaterial);c.finishStroke();};
const glaze=c=>{assert.equal(c.startStation('glaze'),true);assert.equal(c.dipGlaze(),true);c.endStation();};
const pass=c=>{c.collectClay();shape(c);paint(c);c.piece.pixels=c.target.slice();glaze(c);c.fire();c.tick(60);const result=c.submit();if(result.recorded)c.sellPiece(result.recorded);return result;};
const passThree=c=>{for(let i=0;i<3;i++)pass(c);};
const restore=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));

test('reward brackets include every lower boundary and perfect scores',()=>{
 for(const [score,coins] of [[-1,0],[0,0],[59.999,0],[60,60],[60.1,60],[69.999,60],[70,70],[79.999,70],[80,80],[89.999,80],[90,90],[99.999,90],[100,100],[101,100],[NaN,0],[Infinity,0]])assert.equal(rewardForScore(score),coins,String(score));
});
test('new formal orders and lessons use separate base values before bonuses',()=>{
 for(const [score,formal,lesson] of [[59,0,0],[60,60,27],[79,70,32],[80,210,95],[89.9,210,95],[90,230,104],[100,250,113]]){
  assert.equal(orderBaseValue(score),formal);
  assert.equal(orderBaseValue(score,{lesson:true}),lesson);
 }
});
test('60–79% submissions pay without unlocking the next level or paying twice',()=>{
 const c=new SculptureChallenge({tutorial:false});c.collectClay();shape(c);paint(c);
 // 形制 65% + 上色 35% 一起算：按行切掉一部分器形、纹样保留，把分数压进 60–79 区间。
 let score=0,dropped=null;
 for(let rows=1;rows<SIZE&&!dropped;rows++){const cut=c.target.map((v,i)=>Math.floor(i/SIZE)<rows?0:v);const cand=cut.map((v,i)=>c.target[i]>1?c.target[i]:v);const s=compareSculpture(cand,c.target).score;if(s>=60&&s<80){score=s;dropped=cand;}}
 assert.ok(dropped,'need a 60–79 score');c.piece.pixels=dropped;glaze(c);
 c.fire();c.tick(60);const r=c.submit();assert.equal(r.passed,false);assert.equal(r.earned,rewardForScore(score));assert.equal(c.money,r.earned);assert.equal(c.level,0);assert.equal(c.attempt,2);assert.equal(c.hasClay,false);assert.equal(c.submit().earned,0);assert.equal(c.money,r.earned);
});
test('题签可提前买，集满半数图鉴后落签，保留正在制作的第三单',()=>{
 const price=V12.signTiers[0].price;
 let c=new SculptureChallenge({tutorial:false});
 c.money=price-1;assert.equal(c.buyDecal(),false);
 c.money=price;c.collectClay();shape(c);
 const pixels=c.piece.pixels.slice();
 assert.equal(c.canPurchase,true);assert.equal(c.buyDecal(1),true);
 assert.equal(c.money,0);assert.equal(c.phase,'levels');assert.deepEqual(c.piece.pixels,pixels);
 c=restore(c);assert.equal(c.signTier(),1);assert.equal(c.hasClay,true);assert.deepEqual(c.piece.pixels,pixels);
 assert.equal(c.buyDecal(),false);assert.equal(c.applyDecal(),false);assert.equal(c.canSelectScene(1),false);
 pass(c);
 assert.equal(c.applyDecal(),false);assert.equal(c.canSelectScene(1),false);
 pass(c);
 assert.equal(c.atlasPages(),2);
 assert.equal(c.canSelectScene(1),true);assert.equal(c.canChoosePractice,false);
 c.collectClay();shape(c);
 const third=c.piece.pixels.slice(),before=Date.now();
 assert.equal(c.applyDecal(),true);assert.equal(c.isCollected(0),true);assert.equal(c.hasCompletedScene(0),false);assert.ok(c.signedAt>=before);assert.equal(c.phase,'levels');assert.equal(c.level,2);
 assert.equal(c.applyDecal(),false);
 const signedAt=c.signedAt;
 c=restore(c);assert.equal(c.hasCompletedScene(0),false);assert.equal(c.signedAt,signedAt);assert.equal(c.hasClay,true);assert.deepEqual(c.piece.pixels,third);
 assert.equal(c.nextScene(),true);assert.equal(c.selectScene(0),true);
 assert.deepEqual(c.piece.pixels,third);
 pass(c);assert.equal(c.hasCompletedScene(0),true);assert.equal(c.hasCompletedScene(1),false);assert.equal(c.phase,'crafted');assert.equal(c.canChoosePractice,true);
});
test('旧存档可选本站三单，重做中的订单及落签日期按存档恢复',()=>{
 const initial=new SculptureChallenge({tutorial:false});passThree(initial);initial.buyDecal();initial.applyDecal();
 const old=initial.serialize();delete old.collection[0].signedAt;
 let c=SculptureChallenge.restore(old);
 assert.equal(c.signedAt,null);assert.equal(c.canChoosePractice,true);
 for(let level=1;level<=3;level++){
  const design=c.pieces.find(p=>p.level===level);
  assert.ok(design);
  assert.equal(c.beginRepaint(c.scene,level),true);
  const id=c.preset.id;c.collectClay();shape(c);
  c=restore(c);assert.equal(c.preset.id,id);assert.equal(c.hasClay,true);
  assert.equal(c.repaint.level,level);
  const result=pass(c);assert.equal(result.design,id);assert.equal(result.firstPassBonus,0);
  assert.equal(c.scenePassed,3);assert.equal(c.delivered,3);assert.equal(c.phase,'crafted');
 }
 assert.equal(c.beginPractice(4),true);
 assert.equal(restore(c).repaint,null);
});
test('a dearer sign tier costs more and carries a bigger offline multiplier',()=>{
 const c=new SculptureChallenge({tutorial:false});passThree(c);c.money=1000;
 assert.equal(c.buyDecal(3),true);assert.equal(c.money,1000-V12.signTiers[2].price);assert.equal(c.signTier(),3);
 assert.equal(c.signMultiplier(),V12.signTiers[2].mult);assert.equal(c.buyDecal(1),false,'一站只能签一次');
 assert.equal(c.applyDecal(),true);assert.equal(c.signMultiplier(),V12.signTiers[2].mult,'落签后倍率不变');
});
test('only applying the purchased sign creates a bowl; scene changes require it',()=>{
 const c=new SculptureChallenge({tutorial:false});assert.equal(c.applyDecal(),false);assert.equal(c.nextScene(),false);passThree(c);const before=c.money;assert.equal(c.applyDecal(),false);
 c.buyDecal();assert.equal(c.collection.length,0);assert.equal(c.nextScene(),false);assert.equal(c.applyDecal(),true);assert.equal(c.applyDecal(),false);assert.equal(c.collection.length,1);assert.equal(c.collection[0].product,'青花瓷');assert.equal(c.phase,'crafted');
 assert.equal(c.nextScene(),true);assert.equal(c.scene,1);assert.equal(c.level,0);assert.equal(c.phase,'levels');assert.equal(c.scenePassed,0);assert.equal(c.money,before-V12.signTiers[0].price);assert.equal(c.nextScene(),false);assert.equal(c.hasClay,false);
});
test('all four scenes complete in reference order after 12 passes, four purchases and applications',()=>{
 let c=new SculptureChallenge({tutorial:false});
 for(let scene=0;scene<4;scene++){
  assert.equal(c.sceneInfo.id,SCENES[scene].id);passThree(c);c=restore(c);assert.equal(c.completed,false);assert.equal(c.scenePassed,3);
  assert.equal(c.buyDecal(),true);c=restore(c);assert.equal(c.phase,'decal');assert.equal(c.applyDecal(),true);c=restore(c);assert.equal(c.collection.length,scene+1);
  assert.equal(c.nextScene(),true);c=restore(c);
 }
 assert.equal(c.completed,true);assert.equal(c.delivered,12);assert.equal(c.collection.length,4);assert.deepEqual(c.collection.map(x=>x.id),SCENES.map(x=>x.id));assert.equal(c.money,4*(1080-V12.signTiers[0].price));assert.equal(c.collectClay(),true);assert.equal(c.buyDecal(),false);assert.equal(c.applyDecal(),false);assert.equal(c.submit().earned,0);assert.equal(c.nextScene(),false);
});
test('saved progress restores every phase including a paid but unapplied decal',()=>{
 let c=new SculptureChallenge({tutorial:false});pass(c);c.collectClay();c.piece.pixels[5000]=2;c=restore(c);assert.equal(c.level,1);assert.equal(c.hasClay,true);assert.equal(c.piece.pixels[5000],2);
 for(let i=0;i<2;i++)pass(c);c=restore(c);assert.equal(c.phase,'ready');c.buyDecal();const balance=c.money;c=restore(c);assert.equal(c.phase,'decal');assert.equal(c.money,balance);assert.equal(c.buyDecal(),false);assert.equal(c.applyDecal(),true);c=restore(c);assert.equal(c.phase,'crafted');assert.equal(c.collection.length,1);
});
test('practice can top up migrated low balances without increasing scene pass count',()=>{
 const c=new SculptureChallenge({tutorial:false});assert.equal(c.beginPractice(),false);passThree(c);c.money=350;
 assert.equal(c.beginPractice(5),false);assert.equal(c.beginPractice(0),true);assert.equal(restore(c).phase,'practice');pass(c);assert.equal(c.money,486);assert.equal(c.scenePassed,3);assert.equal(c.delivered,3);assert.equal(c.phase,'ready');assert.equal(c.submit().earned,0);assert.equal(c.buyDecal(),true);
});
test('legacy saves preserve clay, passed levels and coins without treating five levels as final completion',()=>{
 const original=new SculptureChallenge({tutorial:false});for(let i=0;i<2;i++)pass(original);original.collectClay();original.piece.pixels[5050]=2;
 const legacy={...original.serialize(),version:4,completed:false,results:original.results.map(({scene,...r})=>r)};
 let c=SculptureChallenge.restore(legacy);assert.equal(c.scene,0);assert.equal(c.level,2);assert.equal(c.money,720);assert.equal(c.piece.pixels[5050],2);
 pass(c);const oldComplete={...c.serialize(),level:4,version:4,completed:true,money:350,results:[...c.results,...[4,5].map(level=>({...c.results[0],level}))]};c=SculptureChallenge.restore(oldComplete);assert.equal(c.phase,'ready');assert.equal(c.scenePassed,3);assert.equal(c.completed,false);assert.equal(c.money,350);assert.equal(c.beginPractice(),true);
});
test('corrupt or inconsistent saves reset safely without breaking the UI',()=>{
 const c=new SculptureChallenge({tutorial:false});const good=c.serialize();
 for(const corrupt of [null,{}, {...good,phase:'oops'}, {...good,scene:4}, {...good,pixels:[1]}, {...good,phase:'complete'}, {...good,level:4}, {...good,collection:[null]}]){
  const restored=SculptureChallenge.restore(corrupt);assert.equal(restored.scene,0);assert.equal(restored.level,0);assert.equal(restored.phase,'levels');
 }
 const numeric=SculptureChallenge.restore({...good,money:Infinity,attempt:NaN});assert.equal(numeric.money,0);assert.equal(numeric.attempt,1);
});
