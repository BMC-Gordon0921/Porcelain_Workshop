import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge,SIZE,clayEdge,pushClay,makeBlank,applyBrush,pixelsEqual,compareSculpture} from '../src/sculpture.js';
import {fireBand,fireGrade,fireRatio,FIRE_DURATION} from '../src/workshop.js';
import {HeroPlayback} from '../src/hero-playback.js';
import {translateText} from '../src/i18n.js';
import {V12} from '../src/assets/data/v12.js';

// 泥形随取泥台等级变，起笔位置从当前泥的真实边缘推出来。
const rowEdge=(pixels,row)=>{let x=0;while(x<SIZE&&!pixels[row*SIZE+x])x++;return x;};
const shape=c=>{const x=rowEdge(c.piece.pixels,40)-1;assert.equal(c.startStation('wheel'),true);assert.equal(c.stroke(x,40,x+16,40,34,'push'),true);c.endStation();};
const paint=c=>{assert.equal(c.startStation('paint'),true);assert.equal(c.stroke(45,50,60,50,4,'paint',c.paintMaterial),true);c.endStation();};
// 施釉：单色釉单与釉下彩单都在彩绘之后（v1.2.5 起单色釉也要画一遍）。必须先有器形，且必须在施釉台上。
const glaze=c=>{assert.equal(c.startStation('glaze'),true);assert.equal(c.dipGlaze(),true);c.endStation();};
// v1.2.6 取消复烧：所有工艺都是「制胚 → 上色 → 一次烧成」，没有烧后补绘这一步。
// 备一件能入窑的活：形制手推、彩绘一笔。
const prepare=(c,pixels)=>{c.collectClay();shape(c);paint(c);c.piece.pixels=pixels?pixels.slice():c.target.map((v,i)=>v>1?v:c.piece.pixels[i]);glaze(c);};
const fire=(c,p=1)=>{if(!c.hasGlaze)glaze(c);assert.equal(c.fire(),true);if(p===1){c.tick(60);return;}c.kiln.seconds=p===.66?{perfect:10,good:1.5,fair:.5}:{perfect:0,good:10,fair:2};c.kiln.remaining=0;c.finishFiring();};
const restore=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
test('carousel waits five seconds, fades one specimen at a time and cycles all four',()=>{
 const c=new HeroPlayback();
 for(let i=0;i<4;i++){assert.equal(c.index,i);c.tick(4.99);assert.equal(c.opacity,1);c.tick(.16);assert.ok(c.opacity>0&&c.opacity<1);assert.equal(c.index,i);c.tick(.15);assert.equal(c.index,(i+1)%4);assert.ok(c.opacity<1e-8);c.tick(.3);assert.equal(c.opacity,1);}
});
test('carousel interactions restart inactivity and hidden time does not advance it',()=>{
 const c=new HeroPlayback();c.tick(4);c.interact();c.tick(20,{paused:true});assert.equal(c.index,0);c.tick(4.99);assert.equal(c.index,0);c.tick(.61);assert.equal(c.index,1);
 c.tick(3);c.tick(100,{paused:true});c.tick(2,{reduced:true});assert.equal(c.index,2);assert.equal(c.opacity,1);
});
test('drifting fire grades reward the share of perfect and good seconds',()=>{
 const grade=(r)=>fireGrade({perfect:r*12,good:0,fair:(1-r)*12});
 assert.equal(grade(1),'perfect');assert.equal(grade(.72),'perfect');assert.equal(grade(.7199),'good');assert.equal(grade(.38),'good');assert.equal(grade(.3799),'plain');assert.equal(grade(0),'plain');
 assert.equal(fireRatio({perfect:6,good:4,fair:2}),8/12);
 for(let level=1;level<=3;level++){const b=fireBand(level);assert.ok(b.perfect>0&&b.good>b.perfect);assert.ok(b.good<.2);}
});

test('new input and reward copy translate including dynamic kiln verdicts',()=>{
 assert.equal(translateText('按 F'),'Press F');assert.equal(translateText('火候成功 · 金币 ×1.1'),'Heat: Success · coins ×1.1');assert.equal(translateText('火候 完美 · 金币 ×1.25'),'Heat: Perfect · coins ×1.25');
});
test('firing is mandatory, cannot be repeated, and each submission pays once',()=>{
 const c=new SculptureChallenge({tutorial:false});prepare(c,c.target);assert.equal(c.submit().reason,'firing-required');assert.equal(c.money,0);assert.equal(c.attempt,1);
 assert.equal(c.fire(),true);c.tick(2);assert.equal(c.submit().valid,false);c.tick(60);assert.equal(c.kilnResult.grade,'plain');assert.equal(c.fire(),false);assert.equal(c.setStoking(true),false);
 const r=c.submit();assert.equal(r.earned,360);assert.equal(r.baseEarned,250);assert.equal(r.kilnBonus,0);assert.equal(c.submit().valid,false);assert.equal(c.money,0);assert.equal(c.sellPiece(r.recorded),360);assert.equal(c.sellPiece(r.recorded),null);assert.equal(c.money,360);
});
test('three grades multiply rewards, round to coins, and persist actual historic income',()=>{
 for(const [p,multiplier] of [[1,1],[.55,1.1],[.66,1.25]]){
  const c=new SculptureChallenge({tutorial:false});prepare(c,c.target);fire(c,p);const saved=restore(c);assert.equal(saved.canSubmit,true);assert.equal(saved.fire(),false);assert.deepEqual(saved.kilnResult,c.kilnResult);
  const r=saved.submit();assert.equal(r.regularEarned,Math.round(250*multiplier));assert.equal(r.kilnBonus,r.regularEarned-250);assert.equal(restore(saved).results[0].earned,r.earned);const loaded=restore(saved);assert.equal(loaded.money,0);assert.equal(loaded.sellPiece(loaded.pieces[0]),r.price);
 }
 const c=new SculptureChallenge({tutorial:false});prepare(c,null);
 // 分数 = 形制 65% + 上色 35%：按行切掉一部分器形、纹样保留，落到 90–99 分带。
 let total=null;for(let rows=1;rows<SIZE&&!total;rows++){const cut=c.target.map((v,i)=>Math.floor(i/SIZE)<rows?0:v);const cand=cut.map((v,i)=>c.target[i]>1?c.target[i]:v);const s=compareSculpture(cand,c.target).score;if(s>=90&&s<100)total=cand;}
 assert.ok(total,'need a 90–99 score');c.piece.pixels=total;glaze(c);fire(c,.66);assert.equal(c.submit().regularEarned,288);
 // 烧成了但分不够 60 一样不给钱：器形全毁、只剩纹样。
 const ink=new SculptureChallenge({tutorial:false});prepare(ink,ink.target);ink.piece.pixels=ink.target.map(v=>v>1?v:0);fire(ink,.66);assert.equal(ink.submit().earned,0);
});
test('legacy fired work gets fair heat; unfinished firings restore paused with their elapsed time',()=>{
 const c=new SculptureChallenge({tutorial:false});prepare(c,null);c.fire();c.tick(3);const loaded=restore(c);assert.equal(loaded.hasClay,true);assert.equal(loaded.kiln.remaining,c.kiln.remaining);assert.equal(loaded.kiln.stoking,false);assert.equal(loaded.canSubmit,false);assert.equal(loaded.fire(),false);
 const legacy={...c.serialize(),version:8,fired:true};delete legacy.kilnResult;delete legacy.kilnGrade;assert.deepEqual(SculptureChallenge.restore(legacy).kilnResult,{grade:'plain',progress:1,multiplier:1,legacy:true});
});
test('fired pieces are final: no reshaping and no repainting after the kiln',()=>{
 // v1.2.6 只有一次烧成：烧完就定稿，形制与彩绘都锁死；想改只能领新泥重做。
 const c=new SculptureChallenge({tutorial:false});c.scene=3;c.piece=null;c.newPiece();prepare(c,c.target);fire(c,.66);const result=c.kilnResult,base=c.piece.pixels.slice();
 assert.equal(c.craft,'onglaze');
 assert.equal(c.startStation('wheel'),false);assert.equal(c.startStation('carve'),false);
 assert.equal(c.canSubmit,true,'一次烧成之后就能交付，不用再画一轮');
 assert.equal(c.startStation('paint'),false,'出窑即定稿，上色台不再开');
 assert.equal(c.stationAccess('paint').allowed,false);
 assert.deepEqual(c.piece.pixels,base);assert.equal(c.kilnResult,result);
 assert.equal(c.canSubmit,true);
});
test('all four exterior edges support push and pull; interior does not grab',()=>{
 const base=makeBlank();assert.equal(clayEdge(base,56,56),null);
 for(const [x,y,dx,dy] of [[8,56,12,0],[104,56,-12,0],[56,8,0,12],[56,104,0,-12]])for(const direction of [1,-1]){const p=base.slice();assert.equal(pushClay(p,x,y,x+dx*direction,y+dy*direction,18),true);assert.ok(p.every(v=>v===0||v===1));assert.equal(p[56*112+56],1);}
});
test('diagonal dragging follows every pointer sample and stays reversible',()=>{
 const base=makeBlank();
 const c=new SculptureChallenge({tutorial:false});c.collectClay();c.piece.pixels=base.slice();c.startStation('wheel');c.beginStroke();
 for(let i=1;i<=20;i++)c.stroke(8+(i-1)*.8,38+(i-1)*.8,8+i*.8,38+i*.8,18,'push',2);
 assert.equal(c.finishStroke(),true);const dragged=c.piece.pixels.slice();assert.ok(dragged.some((v,i)=>v!==base[i]));
 assert.equal(c.undoStack.length,1);c.undo();assert.deepEqual(c.piece.pixels,base);c.redo();assert.deepEqual(c.piece.pixels,dragged);
});
test('three minimum passes still pay for a decal with fair firing',()=>{
 const c=new SculptureChallenge({tutorial:false});for(let level=0;level<3;level++){prepare(c,null);
  for(let rows=1;rows<SIZE;rows++){const cut=c.target.map((v,i)=>Math.floor(i/SIZE)<rows?0:v);const px=cut.map((v,i)=>c.target[i]>1?c.target[i]:v);const score=compareSculpture(px,c.target).score;if(score>=80&&score<90){c.piece.pixels=px;break;}}
  glaze(c);fire(c);const r=c.submit();assert.equal(r.passed,true);assert.equal(r.baseEarned,210);assert.equal(c.sellPiece(r.recorded),r.price);}
 assert.equal(c.money,936);assert.equal(c.buyDecal(),true);assert.equal(c.money,936-V12.signTiers[0].price);
});

test('首烧与窑变独立结算，存档中的复烧可以续烧',()=>{
 const c=new SculptureChallenge({tutorial:false});prepare(c,c.target);fire(c,.55);
 assert.equal(c.kilnResult.multiplier,1.1);
 assert.equal(c.fire('normal',{second:true}),true);
 c.tick(2);
 let saved=restore(c);
 assert.equal(saved.kiln.remaining,c.kiln.remaining);
 assert.equal(saved.kiln.stoking,false);
 assert.equal(saved.canSubmit,false);
 saved.kiln.seconds={perfect:12,good:0,fair:0};
 saved.finishFiring();
 saved=restore(saved);
 const r=saved.submit();
 assert.equal(r.kiln.grade,'good');
 assert.equal(r.kiln.multiplier,1.1);
 assert.equal(r.kilnBonus,25);
 assert.equal(r.refire.grade,'perfect');
 assert.equal(r.refire.multiplier,1.25);
 assert.equal(r.refireBonus,63);
 assert.equal(r.efficiencyBonus,55);
 assert.equal(r.earned,453);
 assert.equal(restore(saved).results[0].refireBonus,63);
 assert.equal(saved.money,0);
 assert.equal(r.price,453+(r.kiln.variant&&!r.kiln.variant.failed?136:0));
 assert.equal(restore(saved).pieces[0].price,r.price);
 assert.equal(saved.sellPiece(r.recorded),r.price);
});
