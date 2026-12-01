import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, artPixels} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';
import {materialIndexOf, BODY_WHITE} from '../src/assets/data/materials.js';
import {offlineSettlement} from '../src/gallery.js';
import {ATLAS_PAGES, pageView} from '../src/atlas.js';
const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function pass(c,collect=true){if(collect)c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();assert.equal(c.startStation('glaze'),true);assert.equal(c.dipGlaze(),true);c.endStation();assert.equal(c.fire(),true);c.tick(12);assert.equal(c.submit().passed,true);}
test('a fresh cabinet opens one row of three slots and cannot grow before a sign',()=>{
 const c=new SculptureChallenge({tutorial:false});
 assert.equal(c.cabinetOpenSlots(0),V12.cabinet.slotsPerTier);
 assert.equal(c.cabinetMaxLevel(0),V12.cabinet.baseLevel);
 assert.equal(c.cabinetUpgradeCost(0),null);
 c.money=999;assert.equal(c.upgradeCabinet(0),false);assert.equal(c.cabinetOf(0).level,V12.cabinet.baseLevel);
});
test('each scene keeps its own cabinet, tier caps the level and upgrades cost coins',()=>{
 const c=new SculptureChallenge({tutorial:false});c.gallery=[3,0,0,0];c.money=V12.cabinet.upgradeCost[1]+V12.cabinet.upgradeCost[2];
 assert.equal(c.cabinetMaxLevel(0),V12.cabinet.tiers);
 assert.equal(c.upgradeCabinet(1),false);assert.equal(c.upgradeCabinet(0),true);
 assert.equal(c.money,V12.cabinet.upgradeCost[2]);assert.equal(c.cabinetOpenSlots(0),V12.cabinet.slotsPerTier*2);assert.equal(c.cabinetOf(1).level,V12.cabinet.baseLevel);
 assert.equal(c.upgradeCabinet(0),true);assert.equal(c.cabinetOpenSlots(0),V12.cabinet.slotsPerTier*V12.cabinet.tiers);assert.equal(c.upgradeCabinet(0),false);
});
test('kept pieces auto-fill open slots and placement stays inside this scene',()=>{
 const c=new SculptureChallenge({tutorial:false});c.selectScene(0);pass(c);
 assert.equal(c.cabinetSlots(0)[0].level,1);
 assert.equal(c.placeInCabinet(c.cabinetOpenSlots(0),'0:1',0),false);
 assert.equal(c.placeInCabinet(2,'1:1',0),false);
 assert.equal(c.placeInCabinet(2,'0:1',0),true);assert.equal(c.cabinetSlots(0)[0],null);assert.equal(c.cabinetSlots(0)[2].level,1);
 assert.equal(c.clearCabinetSlot(2,0),true);assert.equal(c.cabinetSlots(0)[2],null);
});
test('cabinet and skin choices survive a reload and degrade safely',()=>{
 const c=new SculptureChallenge({tutorial:false});c.gallery=[3,0,0,0];c.money=400;c.upgradeCabinet(0);c.selectScene(0);pass(c);c.toggleCabinetSkin(0);
 const back=reload(c);assert.equal(back.cabinetOf(0).level,2);assert.equal(back.cabinetSkin(0),true);assert.equal(back.cabinetSlots(0)[0].level,1);
 const broken=SculptureChallenge.restore(JSON.parse(JSON.stringify({...c.serialize(),cabinet:[{level:9,slots:['9:1','0:1','0:1',null,'x',7]},null,null,null],cabinetSkins:'nope'})));
 assert.equal(broken.cabinetOf(0).level,V12.cabinet.tiers);
 assert.equal(broken.cabinetOf(0).slots[0],null);assert.equal(broken.cabinetOf(0).slots[1],'0:1');assert.equal(broken.cabinetOf(0).slots[2],null);
 assert.equal(broken.cabinetSkins.every(v=>v===false),true);assert.equal(broken.cabinetOf(3).level,V12.cabinet.baseLevel);
});
test('the decorative skin stays off until bought and player-chosen',()=>{
 const c=new SculptureChallenge({tutorial:false});
 assert.equal(c.toggleCabinetSkin(0),false);assert.equal(c.cabinetSkin(0),false);
 c.gallery=[1,0,0,0];assert.equal(c.cabinetSkin(0),false);assert.equal(c.toggleCabinetSkin(0),true);assert.equal(c.toggleCabinetSkin(0),false);
});
test('a signed site can top the certificate up to a higher tier by paying the difference',()=>{
 const c=new SculptureChallenge({tutorial:false});c.gallery=[1,0,0,0];c.money=200;
 assert.equal(c.signUpgradeCost(2),V12.signTiers[1].price-V12.signTiers[0].price);
 assert.equal(c.signUpgradeCost(1),null);assert.equal(c.signUpgradeCost(3),V12.signTiers[2].price-V12.signTiers[0].price);
 assert.equal(c.upgradeSign(2),true);assert.equal(c.signTier(0),2);assert.equal(c.money,200-(V12.signTiers[1].price-V12.signTiers[0].price));
 assert.equal(c.cabinetMaxLevel(0),2);assert.equal(c.upgradeSign(1),false);assert.equal(c.upgradeSign(2),false);
 assert.equal(c.upgradeSign(3),false);c.money=999;assert.equal(c.upgradeSign(3),true);assert.equal(c.signTier(0),3);assert.equal(c.cabinetMaxLevel(0),3);
 assert.equal(reload(c).signTier(0),3);
});
test('cabinet thumbnails drop site glaze and keep only what the player painted',()=>{
const glaze=materialIndexOf('glaze-guyao'),paint=materialIndexOf('ug-cobalt');
const shown=artPixels([0,BODY_WHITE,glaze,paint,glaze]);
assert.deepEqual(shown,[0,BODY_WHITE,BODY_WHITE,paint,BODY_WHITE]);
});

// 柜子里的缩略图不能再比模型分辨率小：28×28 那张是「糊成色块」的老路，112 之下不许再降。
test('cabinet thumbnails keep the full model resolution', () => {
  assert.equal(V12.showcase.thumb, 112);
  const c = new SculptureChallenge({tutorial: false});
  c.collectClay();
  c.shapeEdits = 1;
  c.piece.pixels = c.target.slice();
  assert.equal(c.piece.pixels.length, V12.showcase.thumb * V12.showcase.thumb);
});

test('legacy pieces are flagged and can be repainted in place',()=>{
 const c=new SculptureChallenge({tutorial:false});c.selectScene(0);
 pass(c);pass(c);pass(c);
 assert.equal(c.sceneComplete,true);
 const raw=JSON.parse(JSON.stringify(c.serialize()));
 const legacyThumb=new Array(28*28).fill(1);legacyThumb[0]=6;
 raw.pieces=[{...raw.pieces[0],level:1,score:33.3,thumb:legacyThumb}];
 const back=SculptureChallenge.restore(raw);
 const old=back.pieces.find(p=>p.scene===0&&p.level===1);
 assert.equal(old.legacy,true,'老存档 28×28 缩略图要标成旧作');
 assert.equal(old.thumb.length,V12.showcase.thumb*V12.showcase.thumb);
 assert.equal(back.beginRepaint(0,1),true);
 assert.equal(back.phase,'practice');
 assert.equal(back.preset.level,1,'重绘要用那一单自己的纹样');
 pass(back);
 assert.equal(back.pieces.filter(p=>p.scene===0&&p.level===1).length,1,'同单只留最新一件');
 assert.ok(!back.pieces.find(p=>p.scene===0&&p.level===1).legacy,'重画过的作品不再是旧作');
});

test('legacy cabinet quotes preserve the resale schedule for works that were already paid on delivery',()=>{
 const c=new SculptureChallenge({tutorial:false});
 c.selectScene(0);pass(c);
 const [piece]=c.pieces;
 delete piece.price;
 const kilnChange={glaze:'test'};
 for(const [score, ordinary, premium] of [[80,40,52],[90,45,59],[100,50,65]]){
  piece.score=score;
  piece.variant=null;
  assert.equal(c.saleQuote(piece),ordinary);
  piece.variant={...kilnChange,failed:true};
  assert.equal(c.saleQuote(piece),ordinary);
  piece.variant=kilnChange;
  assert.equal(c.saleQuote(piece),premium);
 }
 assert.equal(c.sellPiece({...piece}),null);
 c.scene=1;
 assert.equal(c.sellPiece(piece),null);
 c.scene=0;piece.score=79;
 assert.equal(c.saleQuote(piece),null);
});

test('selling releases the display slot and income but preserves atlas progress across a reload',()=>{
 const c=new SculptureChallenge({tutorial:false});
 c.selectScene(0);pass(c);pass(c);pass(c);
 const [first, second, third]=c.pieces;
 c.clearCabinetSlot(1);
 const income=()=>offlineSettlement({pieces:c.cabinetSlots().filter(Boolean),lastAt:0,now:3600000});
 const before=income(),money=c.money;
 assert.equal(before.count,2);
 assert.equal(c.sellPiece(first),first.price);
 assert.equal(c.sellPiece(first),null);
 assert.equal(c.money,money+first.price);
 assert.equal(c.cabinetSlots()[0],null);
 assert.equal(c.placeInCabinet(0,'0:1'),false);
 assert.equal(income().count,1);
 assert.equal(income().coins,before.coins-V12.offline.rate.master);
 assert.equal(c.atlasPages(),3);
 assert.equal(c.canSelectScene(1),true);
 assert.equal(c.claimRewards().length,1);
 const save=JSON.parse(JSON.stringify(c.serialize()));
 save.cabinet[0].slots[0]='0:1';
 save.pieces[1].sold='invalid';
 const restored=SculptureChallenge.restore(save);
 const archived=pageView(ATLAS_PAGES.find(p=>p.scene===0&&p.level===1),restored.pieces);
 assert.equal(archived.unlocked,true);
 assert.equal(archived.piece.sold,true);
 assert.equal(archived.diff.score,100);
 assert.equal(restored.money,c.money);
 assert.ok(!restored.cabinetSlots().some(p=>p?.level===1));
 assert.equal(restored.saleQuote(restored.pieces[1]),second.price);
 assert.equal(restored.saleQuote(restored.pieces[2]),third.price);
 assert.equal(restored.cabinetSlots()[1],null);
 assert.equal(restored.claimRewards().length,0);
 assert.equal(restored.sellPiece(restored.pieces[1]),second.price);
});

test('a failed redraw preserves the sold record and a pass replaces it with a sellable work',()=>{
 const c=new SculptureChallenge({tutorial:false});
 c.selectScene(0);pass(c);pass(c);pass(c);
 const [sold]=c.pieces;
 c.sellPiece(sold);
 assert.equal(c.beginRepaint(0,1),true);
 c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();
 assert.equal(c.startStation('glaze'),true);
 assert.equal(c.dipGlaze(),true);
 c.endStation();
 assert.equal(c.fire(),true);c.tick(12);
 c.piece.pixels.fill(0);
 const failed=c.submit();
 assert.equal(failed.valid,true);
 assert.equal(failed.passed,false);
 assert.equal(c.pieces.find(p=>p.level===1),sold);
 assert.equal(c.beginRepaint(0,1),true);
 pass(c);
 const replacement=c.pieces.find(p=>p.level===1);
 assert.notEqual(replacement,sold);
 assert.equal(c.sellPiece(sold),null);
 assert.equal(c.saleQuote(replacement),replacement.price);
 assert.equal(c.sellPiece(replacement),replacement.price);
});

test('a lesson keeps its own slot and lower quote without advancing the formal order',()=>{
 const c=new SculptureChallenge();
 c.selectScene(0);c.advanceTutorial('move');assert.equal(c.collectClay(),true);
 c.tutorial={status:'complete',step:null};
 pass(c,false);
 const [lesson]=c.pieces;
 assert.equal(lesson.practice,true);
 assert.equal(lesson.price,136);
 assert.equal(c.money,0);
 assert.equal(c.atlasPages(),0);
 assert.equal(c.canSelectScene(1),false);
 const firstPage=ATLAS_PAGES.find(p=>p.scene===0&&p.level===1);
 assert.equal(pageView(firstPage,c.pieces).unlocked,false);
 assert.deepEqual(c.claimRewards(),[]);
 assert.equal(c.cabinetSlots()[0],lesson);
 c.markSeen(0);
 assert.equal(c.collectOffline(3600000).coins,Math.round(V12.offline.rate.master*.2));
 pass(c);
 assert.equal(c.pieces.length,2);
 const order=c.pieces.find(p=>!p.practice);
 assert.equal(order.level,lesson.level);
 assert.equal(c.saleQuote(order),360);
 assert.equal(pageView(firstPage,c.pieces).piece,order);
 const restored=reload(c);
 const restoredLesson=restored.cabinetSlots()[0];
 assert.equal(restoredLesson.practice,true);
 const before=restored.money;
 assert.equal(restored.sellPiece(restoredLesson),136);
 assert.equal(restored.money,before+136);
 assert.equal(restored.sellPiece(restoredLesson),null);
 assert.equal(restored.atlasPages(),1);
});

test('a full cabinet keeps the lesson in storage until a player displays it',()=>{
 const c=new SculptureChallenge({tutorial:false});
 c.selectScene(0);pass(c);pass(c);pass(c);
 assert.equal(c.beginPractice(4),true);pass(c);
 const saved=reload(c);
 const lesson=saved.pieces.find(piece=>piece.practice);
 assert.ok(lesson);
 assert.ok(saved.cabinetSlots().every(piece=>!piece.practice));
 saved.markSeen(0);
 assert.equal(saved.collectOffline(3600000).count,3);
 assert.equal(saved.clearCabinetSlot(1),true);
 assert.equal(saved.placeInCabinet(1,saved.cabinetKey(lesson)),true);
 const restored=reload(saved);
 assert.equal(restored.cabinetSlots()[1].practice,true);
 assert.equal(restored.atlasPages(),3);
});
