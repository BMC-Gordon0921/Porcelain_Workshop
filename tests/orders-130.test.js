import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRESETS,SculptureChallenge} from '../src/sculpture.js';

const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function pass(c,choice){
 assert.equal(c.collectClay(choice),true,'领泥');
 c.shapeEdits=1;c.piece.pixels=c.target.slice();
 assert.equal(c.fire(),true,'入窑');
 c.tick(12);
 const r=c.submit();
 assert.equal(r.passed,true,'这一单要能过');
 return r;
}
// 通关一个场景：三单按顺序做完，再买题签落签，回到可以自由开工的 crafted。
function cleared(){
 const c=new SculptureChallenge({tutorial:false});
 for(let i=0;i<3;i++)pass(c);
 c.money=2000;assert.equal(c.buyDecal(),true);assert.equal(c.applyDecal(),true);
 assert.equal(c.phase,'crafted');
 return c;
}

test('通关前取泥台没有选单，照旧按顺序领泥',()=>{
 const c=new SculptureChallenge({tutorial:false});
 assert.deepEqual(c.orderOptions(),[]);
 assert.equal(c.collectClay(),true);
 assert.equal(c.orderLevel,1);
 assert.equal(c.collectClay({level:3}),true,'通关前传进来的选择要被忽略');
 assert.equal(c.orderLevel,1);
});

test('通关后清单列出全部体验课与本站三单',()=>{
 const c=cleared();
 const options=c.orderOptions();
 const lessons=options.filter(o=>o.lesson),orders=options.filter(o=>!o.lesson);
 assert.deepEqual(lessons.map(o=>o.design),PRESETS.map(p=>p.id));
 assert.deepEqual(orders.map(o=>o.level),[1,2,3]);
 assert.ok(orders.every(o=>o.passed),'三单都标成已通过');
 assert.equal(c.collectClay(),false,'通关后不点名就不发泥');
 assert.equal(c.collectClay({lesson:'unknown'}),false);
 for(const lesson of lessons){
  assert.equal(c.collectClay({lesson:lesson.design}),true);
  assert.equal(c.preset.id,lesson.design);
  const back=reload(c);
  assert.equal(back.preset.id,lesson.design);
  assert.equal(back.orderLevel,lesson.level);
  back.restart();
  assert.equal(back.collectClay(),true);
  assert.equal(back.preset.id,lesson.design);
  const result=pass(c,{lesson:lesson.design});
  assert.equal(result.level,lesson.level);
  assert.equal(result.recorded?.level,lesson.level);
 }
 assert.equal(c.scenePassed,3);
});

test('重做已通过的单：不进柜子、不发首通，其余照常结算',()=>{
 const c=cleared();
 const before={money:c.money,pieces:c.pieces.length,passed:c.scenePassed,scores:c.pieces.map(p=>p.score)};
 const target=c.orderOptions().find(o=>!o.lesson&&o.level===2);
 const r=pass(c,{level:2});
 assert.equal(r.extra,true);
 assert.equal(r.level,2);
 assert.equal(r.design,target.design);
 assert.equal(r.firstPassBonus,0,'额外制作没有首通奖励');
 assert.equal(c.scenePassed,before.passed,'进度不动');
 assert.equal(c.pieces.length,before.pieces,'柜里不多一件');
 assert.deepEqual(c.pieces.map(p=>p.score),before.scores,'原作分数不被覆盖');
 assert.ok(c.money>before.money,'硬币照常进账');
});

test('通关后非遗体验课还能再上，而且照常发奖',()=>{
 const c=cleared();
 const before={passed:c.scenePassed,collection:c.collection.length,money:c.money};
 const r=pass(c,{lesson:true});
 assert.equal(r.practice,true);
 assert.ok(r.earned>0,'体验课也要有钱');
 assert.equal(c.scenePassed,before.passed);
 assert.equal(c.collection.length,before.collection);
});

test('挑的哪一单写进存档，读档后还是这一单',()=>{
 const c=cleared();
 assert.equal(c.collectClay({level:3}),true);
 const design=c.preset.id;
 const back=reload(c);
 assert.equal(back.preset.id,design);
 assert.equal(back.orderLevel,3);
 assert.equal(back.hasClay,true);
});

test('换站时体验课选择留在原工坊，回站后继续同一课',()=>{
 const c=cleared();
 const lesson=PRESETS.at(-1).id;
 assert.equal(c.collectClay({lesson}),true);
 assert.equal(c.selectScene(1),true);
 assert.equal(c.experience,false);
 assert.equal(c.choice,null);
 assert.equal(c.selectScene(0),true);
 assert.equal(c.preset.id,lesson);
 assert.equal(c.experience,true);
 assert.equal(c.hasClay,true);
});
