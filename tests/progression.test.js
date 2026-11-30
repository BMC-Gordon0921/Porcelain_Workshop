import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge,SIZE,PRESETS,CAMPAIGN_PRESETS,makeBlank,createTarget,suppliedClay,compareSculpture,clayEdge,pushClay,pixelsEqual} from '../src/sculpture.js';
import {WORKBENCH_IDS,FIRE_DURATION,fireBand,fireRatio,fireGrade,orderIncome,clockPolicy} from '../src/workshop.js';
import {createKilnModel} from '../src/kiln-view.js';
import {V12} from '../src/assets/data/v12.js';
const restore=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
// 泥形按取泥台等级变，测试不能再假设「整块大方泥」：坐标一律从当前泥的真实边缘取。
const rowEdge=(pixels,row)=>{let x=0;while(x<SIZE&&!pixels[row*SIZE+x])x++;return x;};
function pushAt(c,row,dx,options){const b=c.piece.pixels.slice(),x=rowEdge(b,row)-1,g=clayEdge(b,x,row,34);c.beginStroke();const ok=c.stroke(x,row+.5,x+dx,row+.5,34,'push',2,b,g,options);c.finishStroke();return ok;}
function shape(c){c.startStation('wheel');pushAt(c,40,-12);}
// v1.2.6：三类工艺的彩绘都在窑前完成（v1.2.5 起单色釉单也要画一遍纹样）。
function paint(c){c.startStation('paint');c.beginStroke();c.stroke(45,50,60,50,4,'paint',c.paintMaterial);c.finishStroke();}
// v1.2.4：施釉并入窑炉，进窑那一刻自动整器满釉，这里不再有单独的上釉工位。
function glaze(c){void c;}
function fire(c,seconds=null){c.fire();if(!seconds){c.tick(60);return;}c.kiln.seconds=seconds;c.kiln.remaining=0;c.finishFiring();}
function pass(c,ms=0){c.collectClay();shape(c);paint(c);c.piece.pixels=c.target.slice();glaze(c);c.advanceEfficiency(ms);fire(c);return c.submit();}

test('every workbench upgrade debits exact costs once, caps at three, and does not alter current clay',()=>{
  const c=new SculptureChallenge({tutorial:false});c.collectClay();const before=c.piece.pixels.slice();c.money=99;assert.equal(c.upgradeStation('clay'),false);
  c.money=WORKBENCH_IDS.length*300;const start=c.money;
  for(const id of WORKBENCH_IDS){assert.equal(c.upgradeStation(id,1),true);const balance=c.money;assert.equal(c.upgradeStation(id,1),false);assert.equal(c.money,balance);assert.equal(c.upgradeStation(id,2),true);assert.equal(c.upgradeStation(id,3),false);}
  assert.equal(start-c.money,WORKBENCH_IDS.length*300);assert.equal(c.money,0);assert.ok(pixelsEqual(before,c.piece.pixels));assert.equal(c.upgradeStation('invalid'),false);assert.deepEqual(restore(c).workshopLevels,c.workshopLevels);
});
test('upgrades remain local to each scene and practice can fund a decal after investment',()=>{
  let c=new SculptureChallenge({tutorial:false});c.money=1700;for(let i=0;i<3;i++)pass(c,300001);c.money=WORKBENCH_IDS.length*300+V12.signTiers[0].price-20;const purse=c.money;for(const id of WORKBENCH_IDS){c.upgradeStation(id,1);c.upgradeStation(id,2);}
  // 六台各两级升级一共 300×6：花掉的必须恰好是这个数，且花完买不起题签。
  assert.equal(purse-c.money,WORKBENCH_IDS.length*300);assert.equal(c.canPurchase,false);
  assert.equal(c.beginPractice(),true);const r=pass(c);assert.equal(r.firstPassBonus,0);assert.ok(r.earned>0);assert.equal(c.scenePassed,3);assert.equal(c.sellPiece(r.recorded),r.price);assert.ok(c.canPurchase);c.buyDecal();c.applyDecal();c.nextScene();c=restore(c);assert.equal(c.stationLevel('clay'),1);assert.equal(c.workshopLevels[0].clay,3);
});
test('supplied clay is a different starting shape per level, and升级确实更省事',()=>{
 for(const p of PRESETS){
  const target=createTarget(p.id),clays=[1,2,3].map(l=>suppliedClay(target,l)),scores=clays.map(c=>compareSculpture(c,target).shape);
  assert.ok(clays.every(c=>c.every(v=>v===0||v===1)));
  assert.ok(clays.every(c=>!pixelsEqual(c,target)),'泥不能一上手就是成品');
  // Lv1 是等宽泥柱，Lv2/Lv3 是逐行收窄的瘦器形：形态确实不同，且 Lv3 起点最接近。
  assert.ok(!pixelsEqual(clays[0],clays[1])&&!pixelsEqual(clays[1],clays[2]),p.id);
  // 正式订单里 Lv3 的起点必须比 Lv1 省事；练习单形态不同，不参与这条比较。
  if(CAMPAIGN_PRESETS.some(x=>x.id===p.id))assert.ok(scores[2]>scores[0],`${p.id} Lv3 ${scores[2].toFixed(1)} 应高于 Lv1 ${scores[0].toFixed(1)}`);
 }
});
test('symmetric shaping preserves symmetry, paint, undo and a no-op return',()=>{
 const c=new SculptureChallenge({tutorial:false});c.collectClay();c.startStation('wheel');const b=c.piece.pixels.slice();
 pushAt(c,56,16);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)assert.equal(c.piece.pixels[y*SIZE+x],c.piece.pixels[y*SIZE+SIZE-1-x]);
 assert.ok(!pixelsEqual(b,c.piece.pixels));c.undo();assert.ok(pixelsEqual(b,c.piece.pixels));c.redo();const shaped=c.piece.pixels.slice();
 const x=rowEdge(shaped,56)-1,g=clayEdge(shaped,x,56,34);c.beginStroke();c.stroke(x,56.5,x+16,56.5,34,'push',2,shaped,g);c.stroke(x,56.5,x,56.5,34,'push',2,shaped,g);assert.equal(c.finishStroke(),false);assert.ok(pixelsEqual(shaped,c.piece.pixels));
});
test('vertical drag mirrors left and right, not top and bottom',()=>{
 const base=makeBlank(),g=clayEdge(base,56,8);assert.equal(g.horizontal,false);assert.equal(g.fromLeft,true);
 const pushed=base.slice();assert.equal(pushClay(pushed,56,8,56,20,18,g,{symmetric:true}),true);
 let mirrored=0;for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(pushed[y*SIZE+x]!==pushed[y*SIZE+SIZE-1-x])mirrored++;
 assert.equal(mirrored,0,'every row must stay symmetric about the vertical axis');
 const column=(px,x)=>{let top=0,bottom=SIZE-1;while(top<SIZE&&!px[top*SIZE+x])top++;while(bottom>=top&&!px[bottom*SIZE+x])bottom--;return {top,bottom};};
 const before=column(base,56),after=column(pushed,56);
 assert.ok(Math.abs(after.top-before.top)>3,'the dragged top edge must move');assert.equal(after.bottom,before.bottom,'the opposite edge must not follow');
});
test('shaping displacement is bounded and identical for sparse or dense pointer streams',()=>{
 function run(steps,dx=80){const c=new SculptureChallenge({tutorial:false});c.collectClay();c.startStation('wheel');const b=c.piece.pixels.slice(),x=rowEdge(b,38)-1,g=clayEdge(b,x,38,34);c.beginStroke();for(let i=1;i<=steps;i++)c.stroke(x,38,x+dx*i/steps,38+14*i/steps,34,'push',2,b,g);c.finishStroke();return c;}
 assert.ok(pixelsEqual(run(1).piece.pixels,run(50).piece.pixels));assert.ok(pixelsEqual(run(1).piece.pixels,run(1,28).piece.pixels));
});
test('carving protection removes excess but preserves the target, and can be disabled',()=>{
 const c=new SculptureChallenge({tutorial:false});c.workshopLevels[0].carve=3;c.collectClay();const keep=c.piece.pixels.slice();c.shapeEdits=1;c.startStation('carve');c.stroke(56,0,56,112,60,'cut');assert.ok(c.piece.pixels.every((v,i)=>!!v===(!!keep[i]&&!!c.target[i])));c.stroke(56,0,56,112,60,'cut',2,null,undefined,{protect:false});assert.equal(c.piece.pixels.filter(Boolean).length,0);
 const d=new SculptureChallenge({tutorial:false});d.workshopLevels[0].carve=2;d.collectClay();d.shapeEdits=1;d.startStation('carve');d.stroke(56,0,56,112,60,'cut');assert.ok(d.piece.pixels[56*SIZE+56]);assert.ok(d.piece.pixels.filter(Boolean).length<c.target.filter(Boolean).length);
});
test('straight painting replaces the live preview and mirror paint respects clay bounds',()=>{
 const c=new SculptureChallenge({tutorial:false});c.workshopLevels[0].paint=3;c.collectClay();shape(c);c.startStation('paint');const b=c.piece.pixels.slice();
 // 只往泥上画：坐标跟着当前泥形走，不再假设整块方泥。
 const row=58,left=rowEdge(b,row);assert.ok(b[row*SIZE+left]);
 // 预览端点要落在泥上：从泥形的真实边缘往上找一行，保证 left+16 也是瓷。
 const top=[...Array(40).keys()].map(i=>30+i).find(r=>{const l=rowEdge(b,r);return b[r*SIZE+l+2]&&b[r*SIZE+l+16];});
 assert.ok(top>=0,'泥形里要存在一条可画的竖向带');
 const mirror=SIZE-1-(left+2);
 c.beginStroke();c.stroke(left+2,top,left+16,60,3,'paint',2,b,undefined,{line:true,mirror:true});c.stroke(left+2,top,left+2,60,3,'paint',2,b,undefined,{line:true,mirror:true});c.finishStroke();
 assert.equal(c.piece.pixels[60*SIZE+left+2],2,'正式笔迹落在泥上');
 assert.equal(c.piece.pixels[top*SIZE+left+16],1,'直线笔的实时预览要被正式笔迹替换');
 assert.equal(c.piece.pixels[top*SIZE+(left+2)],2);
 assert.equal(c.piece.pixels[top*SIZE+mirror],2,'镜像笔迹落在对侧');
 assert.equal(c.piece.pixels[0],0);c.undo();assert.ok(pixelsEqual(c.piece.pixels,b));
});
test('firing lasts a fixed twelve seconds and needs shape plus paint (glaze is automatic)',()=>{
 const c=new SculptureChallenge({tutorial:false});c.collectClay();assert.equal(c.fire(),false);shape(c);assert.equal(c.fire(),false,'单色釉单没画纹样不能入窑');c.piece.pixels=c.target.slice();assert.equal(c.fire(),true);
 assert.ok(c.glazeCoverage()>=.9,'入窑自动整器满釉');
 assert.equal(c.kiln.duration,FIRE_DURATION);assert.equal(c.kiln.remaining,FIRE_DURATION);assert.ok(c.kiln.center>=.48&&c.kiln.center<=.72);
 c.setStoking(true);c.tick(1);assert.ok(c.kiln.heat>.18);c.setStoking(false);const hot=c.kiln.heat;c.tick(1);assert.ok(c.kiln.heat<hot);
 c.tick(10);assert.equal(c.kiln,null);assert.ok(c.kilnResult);assert.equal(c.kilnResult.duration,FIRE_DURATION);assert.equal(c.canSubmit,true);assert.equal(c.fire(),false);
});
test('grade thresholds reward the share of perfect and good seconds',()=>{
 assert.equal(fireGrade({perfect:9,good:0,fair:3}),'perfect');assert.equal(fireGrade({perfect:5,good:4,fair:3}),'good');assert.equal(fireGrade({perfect:0,good:0,fair:12}),'plain');
 assert.ok(Math.abs(fireRatio({perfect:6,good:4,fair:2})-8/12)<1e-12);assert.ok(Math.abs(fireBand(2).good-.132)<1e-9);assert.ok(Math.abs(fireBand(2).perfect-.049)<1e-9);assert.ok(fireBand(3).good>fireBand(2).good);
 const c=new SculptureChallenge({tutorial:false});c.collectClay();shape(c);glaze(c);c.piece.pixels=c.target.slice();c.fire();c.kiln.seconds={perfect:8,good:3,fair:1};c.kiln.remaining=0;c.finishFiring();assert.equal(c.kilnResult.grade,'perfect');assert.equal(c.kilnResult.multiplier,1.25);
 const d=new SculptureChallenge({tutorial:false});d.collectClay();shape(d);glaze(d);d.piece.pixels=d.target.slice();d.money=100;d.upgradeStation('kiln');d.fire();d.kiln.seconds={perfect:12,good:0,fair:0};d.kiln.remaining=0;d.finishFiring();assert.equal(d.kilnResult.multiplier,1.35);assert.deepEqual(restore(d).kilnResult,d.kilnResult);
});
test('efficiency uses the order difficulty limit, never discounts, and excludes failed work',()=>{
  const probe=new SculptureChallenge({tutorial:false});const limit=probe.efficiency.limitMs;assert.equal(limit,360000,'第 0 区首单是难度 2，限时六分钟');for(const [ms,bonus] of [[limit-1,20],[limit,20],[limit+0.001,0],[limit*2,0]]){const c=new SculptureChallenge({tutorial:false}),r=pass(c,ms);assert.equal(r.efficiencyBonus,bonus);assert.equal(r.earned,160+bonus);assert.equal(r.regularEarned,100);}
 const c=new SculptureChallenge({tutorial:false});c.collectClay();c.shapeEdits=1;c.piece.pixels=c.target.map((v,i)=>Math.floor(i/SIZE)<60?(v>1?v:0):v);glaze(c);fire(c);const r=c.submit();assert.equal(r.passed,false);assert.equal(r.efficiencyBonus,0);assert.equal(r.firstPassBonus,0);
 const failed=orderIncome(70,{passed:false,eligible:true,elapsedMs:100,kiln:1.25,serve:1.2});assert.equal(failed.regularEarned,105);assert.equal(failed.earned,105);
});
test('reward rounding and first pass bonuses remain outside efficiency multiplication',()=>{
 const r=orderIncome(90,{passed:true,eligible:true,elapsedMs:300000,kiln:1.45,serve:1.2,firstPass:true});assert.equal(r.regularEarned,157);assert.equal(r.efficiencyBonus,31);assert.equal(r.earned,248);assert.equal(90+r.kilnBonus+r.serveBonus+r.efficiencyBonus+r.firstPassBonus,r.earned);
});
test('efficiency survives saves and edits, resets only for new clay, and pays once',()=>{
 let c=new SculptureChallenge({tutorial:false});c.collectClay();shape(c);c.advanceEfficiency(1000.25);c=restore(c);assert.equal(c.efficiency.elapsedMs,1000.25);c.startStation('paint');c.beginStroke();c.stroke(40,40,60,60,3,'paint',2);c.finishStroke();c.undo();c.redo();assert.equal(c.efficiency.elapsedMs,1000.25);c.collectClay();assert.equal(c.efficiency.elapsedMs,0);shape(c);paint(c);c.piece.pixels=c.target.slice();glaze(c);fire(c);const r=c.submit(),balance=c.money;assert.equal(r.efficiencyBonus,20);assert.equal(c.submit().earned,0);assert.equal(c.money,balance);assert.equal(restore(c).results[0].efficiencyBonus,20);
});
test('old saves retain income and clay, with efficiency starting on the next new piece',()=>{
 const c=new SculptureChallenge({tutorial:false});pass(c);c.collectClay();c.advanceEfficiency(12);for(const version of [4,5]){const legacy={...c.serialize(),version};if(version===4)legacy.results=legacy.results.map(({scene,...r})=>r);const d=SculptureChallenge.restore(legacy);assert.equal(d.money,c.money);assert.equal(d.hasClay,true);assert.equal(d.efficiency.eligible,false);assert.equal(d.stationLevel('clay'),1);d.collectClay();assert.equal(d.efficiency.eligible,true);}
});
test('unfinished firings resume paused on reload without resetting efficiency, bad optional fields do not erase progress',()=>{
 const c=new SculptureChallenge({tutorial:false});c.collectClay();shape(c);glaze(c);c.piece.pixels=c.target.slice();c.advanceEfficiency(12345);c.fire();c.setStoking(true);c.tick(.5);const saved=c.serialize();saved.workshopLevels=[{clay:99}];const d=SculptureChallenge.restore(saved);assert.equal(d.kiln.remaining,c.kiln.remaining);assert.equal(d.kiln.stoking,false);assert.equal(d.efficiency.elapsedMs,12345);assert.equal(d.stationLevel('clay'),1);
});
test('clock policy separates workshop efficiency time from kiln-only time and all pauses',()=>{
 const base={started:true,helpOpen:false,hidden:false,focused:true,hasClay:true,canWork:true};
 for(const kind of [null,'editor','review','brief','supply'])assert.deepEqual(clockPolicy({...base,kind}),{efficiency:true,kiln:false});assert.deepEqual(clockPolicy({...base,kind:'kiln'}),{efficiency:true,kiln:true});
 for(const kind of ['citymap','travel','upgrades'])assert.deepEqual(clockPolicy({...base,kind}),{efficiency:false,kiln:false});
 for(const changes of [{helpOpen:true},{hidden:true},{focused:false},{started:false}])assert.deepEqual(clockPolicy({...base,kind:'kiln',...changes}),{efficiency:false,kiln:false});
 assert.deepEqual(clockPolicy({...base,kind:'kiln',idle:true}),{efficiency:false,kiln:false});
 assert.deepEqual(clockPolicy({...base,idle:false}),{efficiency:true,kiln:false});
});
test('passed orders add one display piece per scene up to nine and persist',()=>{
 let c=new SculptureChallenge({tutorial:false});for(let i=0;i<3;i++){assert.equal(pass(c).passed,true);assert.equal(c.shelf[0],i+1);}
 for(let i=0;i<6;i++){assert.equal(c.beginPractice(),true);assert.equal(pass(c).passed,true);}assert.equal(c.shelf[0],9);
 c.pieces.filter(p=>!p.practice).forEach(p=>c.sellPiece(p));
 assert.equal(c.buyDecal(),true);assert.equal(c.applyDecal(),true);assert.equal(c.nextScene(),true);assert.deepEqual(restore(c).shelf,[9,0,0,0]);
 const failed=new SculptureChallenge({tutorial:false});failed.collectClay();failed.shapeEdits=1;failed.piece.pixels=failed.target.map((v,i)=>Math.floor(i/SIZE)<60?(v>1?v:0):v);glaze(failed);fire(failed);assert.equal(failed.submit().passed,false);assert.equal(failed.shelf[0],0);
});
test('kiln replaces a new piece even if its revision repeats and disposes the old geometry',()=>{
 const kiln=createKilnModel(),first=new Uint8Array(SIZE*SIZE),next=first.slice();first[56*SIZE+56]=1;next[56*SIZE+60]=2;
 const find=()=>{let result;kiln.group.traverse(m=>{if(m.userData.customRelief)result=m;});return result;};
 kiln.setPiece(first,2);const original=find();let disposed=false;original.geometry.addEventListener('dispose',()=>disposed=true);kiln.setPiece(first,2);assert.equal(find(),original);
 kiln.setPiece(next,2);assert.notEqual(find(),original);assert.equal(disposed,true);assert.notEqual(find().geometry.attributes.position.getX(0),original.geometry.attributes.position.getX(0));kiln.dispose();
});

test('normal firing uses 70% heat and cooling rates and legacy saves restore at fast pace',()=>{
 const prepare=()=>{const c=new SculptureChallenge({tutorial:false});c.collectClay();shape(c);glaze(c);c.piece.pixels=c.target.slice();return c;};
 const slow=prepare(),fast=prepare();
 slow.fire();fast.fire('fast');
 const initial=slow.kiln.heat;
 for(const c of [slow,fast]){c.setStoking(true);c.tick(.25);}
 assert.ok(Math.abs((slow.kiln.heat-initial)/(fast.kiln.heat-initial)-.7)<1e-9);
 const [s,f]=[slow.kiln.heat,fast.kiln.heat];
 for(const c of [slow,fast]){c.setStoking(false);c.tick(.25);}
 assert.ok(Math.abs((s-slow.kiln.heat)/(f-fast.kiln.heat)-.7)<1e-9);
 assert.equal(SculptureChallenge.restore(slow.serialize()).kiln.pace,'normal');
 const legacy=fast.serialize();delete legacy.sceneProgress[legacy.scene].kiln.pace;
 const resumed=SculptureChallenge.restore(legacy);
 assert.equal(resumed.kiln.pace,'fast');
 assert.equal(resumed.kiln.heat,fast.kiln.heat);
 assert.equal(resumed.kiln.remaining,fast.kiln.remaining);
});

test('从菜单重看教学：按现有进度挑步骤，不逼玩家重领瓷泥',()=>{
 const c=new SculptureChallenge({tutorial:false});
 assert.equal(c.restartTutorial().id,'move');
 c.hasClay=true;
 assert.equal(c.restartTutorial().id,'wheel');
 c.shapeEdits=1;
 // 单色釉单的工序表是 shape→underglaze：形制做完后教学挑上色（v1.2.5），烧成后才是交付。
 assert.equal(c.restartTutorial().id,'paint');
 // 这道彩绘工序也要画完（形制之外还有纹样），再标烧成，教学才该挑交付。
 c.piece.pixels=c.target.slice();
 c.fired=true;
 assert.equal(c.restartTutorial().id,'serve');
 assert.equal(c.tutorialStep.id,'serve');
 assert.equal(c.tutorial.status,'active');
 // 已有瓷泥时不会退回 move，玩家的进行中作品不会被重领冲掉
 c.hasClay=true;
 assert.notEqual(c.restartTutorial().id,'move');
});
