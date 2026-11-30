import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, artPixels} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';
import {materialIndexOf, BODY_WHITE} from '../src/assets/data/materials.js';
const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function pass(c){c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.slice();assert.equal(c.startStation('glaze'),true);assert.equal(c.dipGlaze(),true);c.endStation();assert.equal(c.fire(),true);c.tick(12);assert.equal(c.submit().passed,true);}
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
