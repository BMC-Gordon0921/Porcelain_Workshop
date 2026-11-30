import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, freeBlank, PALETTE} from '../src/sculpture.js';
import {createFreeEditor, FREE_COLORS} from '../src/free-studio.js';

const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
function pass(c){
 assert.equal(c.collectClay(),true);
 c.shapeEdits=1;c.piece.pixels=c.target.slice();
 assert.equal(c.fire(),true);
 c.tick(12);
 const r=c.submit();
 assert.equal(r.passed,true);
 return r;
}
function cleared(){
 const c=new SculptureChallenge({tutorial:false});
 for(let i=0;i<3;i++)pass(c);
 c.money=2000;assert.equal(c.buyDecal(),true);assert.equal(c.applyDecal(),true);
 return c;
}

test('相册把订单、体验课和自由创作摊成同一条记录，按时间倒序',()=>{
 const c=cleared();
 c.free.draft={scene:0,form:c.freeForms()[0].id,pixels:freeBlank(c.freeForms()[0].id)};
 const work=c.finishFree();
 assert.ok(work&&work.id);
 const entries=c.albumEntries();
 assert.equal(entries.length,4);
 assert.equal(entries[0].key,work.id,'最新的自由创作排在最前面');
 assert.equal(entries[0].kind,'free');
 const orders=entries.filter(e=>e.kind==='order');
 assert.equal(orders.length,3);
 for(const entry of orders){
  assert.ok(entry.title&&entry.title.zh,'作品要有默认名');
  assert.equal(typeof entry.displayed,'boolean');
  assert.ok(entry.level>=1&&entry.level<=3);
 }
 assert.ok(orders.some(e=>e.displayed),'自动入柜的作品应当标成已陈列');
 assert.equal(c.albumEntries({filter:'free'}).length,1);
 assert.equal(c.albumEntries({scene:1}).length,0,'本站筛选不带别的工坊');
});

test('改名与心得存得住，清空回到默认名',()=>{
 const c=cleared();
 const key=c.albumEntries()[0].key;
 c.setEntryMeta(key,{name:'  我的第一件  ',note:'拉坯的时候手抖了。'});
 const back=reload(c).albumEntries().find(e=>e.key===key);
 assert.equal(back.name,'我的第一件');
 assert.equal(back.note,'拉坯的时候手抖了。');
 back.length;
 c.setEntryMeta(key,{name:'x'.repeat(40),note:'y'.repeat(300)});
 const long=c.albumEntries().find(e=>e.key===key);
 assert.equal(long.name.length,20,'作品名最多 20 字');
 assert.equal(long.note.length,120,'心得最多 120 字');
 c.setEntryMeta(key,{name:'',note:''});
 assert.equal(c.albumEntries().find(e=>e.key===key).name,'');
});

test('自由创作只对交付过的器型开放，空白坯器内全瓷白',()=>{
 const c=new SculptureChallenge({tutorial:false});
 assert.equal(c.freeUnlocked,false);
 assert.equal(c.beginFree('band-pot'),false,'没通关不给开');
 pass(c);
 assert.equal(c.freeForms().length,1,'只解锁做过的那一单');
 assert.equal(c.freeUnlocked,false,'三单没做完之前不给自由创作');
 pass(c);pass(c);
 assert.equal(c.freeUnlocked,true);
 const form=c.freeForms()[0].id;
 assert.equal(c.beginFree('meander-rim'),false,'没做过的器型不给开');
 const draft=c.beginFree(form);
 assert.ok(draft);
 const blank=freeBlank(form);
 const inside=blank.reduce((n,v)=>n+(v?1:0),0);
 assert.ok(inside>0,'器内应当有像素');
 for(let i=0;i<blank.length;i++){
  if(blank[i])assert.equal(draft.pixels[i],1,'器内一律瓷白');
  else assert.equal(draft.pixels[i],0,'器外留空');
 }
});

test('自由草稿和订单作品互不干扰，刷新后各自保留',()=>{
 const c=cleared();
 const form=c.freeForms()[0].id;
 assert.equal(c.collectClay({level:1}),true,'同时开一件正式订单');
 c.shapeEdits=1;c.piece.pixels=c.target.slice();
 const orderShot=Array.from(c.piece.pixels);
 const draft=c.beginFree(form);
 const editor=createFreeEditor(draft);
 editor.beginStroke();
 assert.equal(editor.stroke(56,56,56,56,4,'paint',6),true);
 assert.equal(editor.finishStroke(),true);
 c.saveFreeDraft(editor.piece.pixels);
 const back=reload(c);
 assert.deepEqual(Array.from(back.piece.pixels),orderShot,'订单那件的像素没被动过');
 assert.ok(back.freeDraft,'草稿还在');
 const draftInk=Array.from(back.freeDraft.pixels).filter(v=>v===6).length;
 assert.ok(draftInk>0,'草稿的笔迹没丢');
});

test('画板：只能在器内落笔，瓷白能盖回去，撤销重做各回一步',()=>{
 const draft={scene:0,form:'band-pot',pixels:freeBlank('band-pot')};
 const editor=createFreeEditor(draft);
 assert.equal(editor.stroke(0,0,0,0,3,'paint',6),false,'器外画不上');
 editor.beginStroke();editor.stroke(56,56,56,56,6,'paint',6);editor.finishStroke();
 const inked=Array.from(draft.pixels).filter(v=>v===6).length;
 assert.ok(inked>0,'器内画得上');
 editor.beginStroke();editor.stroke(56,56,56,56,6,'paint',1);editor.finishStroke();
 assert.equal(Array.from(draft.pixels).filter(v=>v===6).length,0,'瓷白能盖掉颜料');
 assert.equal(editor.undo(),true);
 assert.equal(Array.from(draft.pixels).filter(v=>v===6).length,inked,'撤销回到上一步');
 assert.equal(editor.redo(),true);
 assert.equal(Array.from(draft.pixels).filter(v=>v===6).length,0,'重做再盖回去');
 const before=editor.edits;
 editor.beginStroke();editor.finishStroke();
 assert.equal(editor.edits,before,'没画出行也不记一步');
});

test('入册只生成一件、重复点不出第二件，删除只影响自由作品',()=>{
 const c=cleared();
 const form=c.freeForms()[0].id;
 c.beginFree(form);
 const first=c.finishFree();
 assert.ok(first);
 assert.equal(c.freeDraft,null,'入册后清掉草稿');
 assert.equal(c.finishFree(),null,'再点一次不会多出一件');
 c.beginFree(form,{force:true});
 const second=c.finishFree();
 assert.notEqual(first.id,second.id,'同器型也是独立作品');
 assert.equal(c.albumEntries({filter:'free'}).length,2);
 const orders=c.albumEntries().filter(e=>e.kind==='order').length;
 assert.equal(c.deleteFreeWork(first.id),true);
 assert.equal(c.albumEntries({filter:'free'}).length,1);
 assert.equal(c.albumEntries().filter(e=>e.kind==='order').length,orders,'正式作品不受影响');
 assert.equal(c.deleteFreeWork('nope'),false);
});

test('自由创作前后，钱、进度、图鉴页数都不动',()=>{
 const c=cleared();
 const before={money:c.money,passed:c.scenePassed,atlas:c.collection.length};
 c.beginFree(c.freeForms()[0].id);
 c.finishFree();
 const after={money:c.money,passed:c.scenePassed,atlas:c.collection.length};
 assert.deepEqual(after,before);
 assert.equal(c.pieces.length,before.passed,'自由作品不混进作品件里');
});

test('坏的自由创作记录逐条丢掉，缺字段按空读入',()=>{
 const c=cleared();
 c.beginFree(c.freeForms()[0].id);
 const saved=c.serialize();
 saved.free.works=[{id:'a',scene:0,form:'nope-design',at:1,thumb:saved.free.draft.pixels},{id:'b',scene:9,form:saved.free.draft.form}];
 saved.free.draft={scene:0,form:'nope-design',pixels:saved.free.draft.pixels};
 const back=SculptureChallenge.restore(JSON.parse(JSON.stringify(saved)));
 assert.equal(back.free.works.length,0);
 assert.equal(back.freeDraft,null,'坏草稿丢掉，不让人对着空画板');
 const plain=SculptureChallenge.restore({version:11});
 assert.equal(plain.freeDraft,null);
 assert.deepEqual(plain.free.works,[]);
});
