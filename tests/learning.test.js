import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge} from '../src/sculpture.js';
import {learningHint,restoreLearning} from '../src/learning.js';

const newGame=()=>new SculptureChallenge({tutorial:false});
const reload=save=>SculptureChallenge.restore(JSON.parse(JSON.stringify(save)));
const press=(game,perfect=true)=>{
 assert.equal(game.collectClay(),true);
 game.shapeEdits=1;
 game.piece.pixels=perfect?game.target.slice():new Uint8Array(game.target.length);
 if(!perfect){
  const first=game.target.findIndex(v=>v>1);
  game.piece.pixels[first]=game.target[first];
 }
 assert.equal(game.fire(),true);
 game.tick(12);
 return game.submit();
};

test('引导等待正式订单通过和结算关闭，保留已读的图鉴提示',()=>{
 const game=newGame();
 assert.equal(press(game,false).passed,false);
 assert.equal(learningHint(game),null);
 assert.equal(press(game).passed,true);
 assert.equal(learningHint(game,{panel:'result'}),null);
 assert.equal(learningHint(game).id,'atlas');
 game.learning.novice.atlas=true;
 assert.equal(learningHint(reload(game.serialize())).id,'album');
 assert.equal(learningHint(game,{panel:'atlas'}).id,'story');
});

test('三单通关立即解锁自由创作，解锁提醒在换站和读档后不重复',()=>{
 const game=newGame();
 for(let i=0;i<3;i++)assert.equal(press(game).passed,true);
 assert.equal(game.phase,'ready');
 assert.equal(game.freeUnlocked,true);
 assert.equal(learningHint(game,{panel:'result'}),null);
 assert.equal(learningHint(game).id,'unlocked');
 game.learning.free.unlocked=true;
 assert.equal(game.selectScene(1),true);
 assert.equal(game.selectScene(0),true);
 const restored=reload(game.serialize());
 assert.notEqual(learningHint(restored).id,'unlocked');
 assert.equal(learningHint(restored,{panel:'free'}).id,'take');
 assert.equal(restored.collectFree(),true);
 assert.equal(restored.startStation('wheel'),true);
 assert.equal(learningHint(restored,{panel:'editor',station:'wheel'}).id,'form');
 restored.learning.free.form=true;
 const resumed=reload(restored.serialize());
 assert.equal(learningHint(resumed,{panel:'editor',station:'wheel'}),null);
 assert.equal(learningHint(resumed,{panel:'editor',station:'paint'}).id,'paint');
});

test('已有自由作品的旧档补一次提醒，跳过与重看不改动草稿',()=>{
 const game=newGame();
 for(let i=0;i<3;i++)press(game);
 assert.equal(game.collectFree(),true);
 game.shapeEdits=1;
 assert.equal(game.startStation('paint'),true);
 game.stroke(56,56,56,56,8,'paint',6);
 game.endStation();
 assert.equal(game.fire(),true);
 game.tick(12);
 assert.equal(game.freeWorks.length,1);
 assert.equal(game.learning.free.fired,true);
 assert.equal(learningHint(game,{panel:'kiln'}),null);
 game.learning.free.unlocked=true;
 assert.equal(learningHint(game).id,'freeAlbum');
 assert.equal(game.fire('normal',{second:true}),true);
 game.tick(12);
 assert.equal(game.freeWorks.length,1);
 const legacy=game.serialize();
 delete legacy.learning;
 const old=reload(legacy);
 assert.equal(old.tutorialStep,null);
 assert.equal(old.freeWorks.length,1);
 assert.equal(learningHint(old).id,'unlocked');
 old.learning.free.skipped=true;
 assert.equal(learningHint(reload(old.serialize())),null);
 const before=old.sceneSnapshot();
 old.learning.free=restoreLearning().free;
 old.learning.free.unlocked=true;
 assert.deepEqual(old.sceneSnapshot(),before);
 assert.equal(learningHint(old,{panel:'free'}).id,'take');
});
