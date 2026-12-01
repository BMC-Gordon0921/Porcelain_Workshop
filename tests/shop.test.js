import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SculptureChallenge, SIZE, KILN_SECONDS, suppliedClay} from '../src/sculpture.js';
import {SHOP_INTERVAL_MS, SHOP_IDS, shopOffers, shopStock, shopItem, freshShopState, restoreShopState, shopRefreshCost, DISCOUNT_TABLE} from '../src/assets/data/shop.js';
import {fireBand} from '../src/workshop.js';
import {V12} from '../src/assets/data/v12.js';

const fresh=()=>new SculptureChallenge({tutorial:false});
const reload=c=>SculptureChallenge.restore(JSON.parse(JSON.stringify(c.serialize())));
const time=round=>round*SHOP_INTERVAL_MS;
const prepare=c=>{
 assert.equal(c.collectClay(),true);
 c.shapeEdits=1;
 c.piece.pixels=c.target.slice();
};
function buy(c,family,tier){
 for(let round=(c.shop.round??0)+1;round<(c.shop.round??0)+32;round++){
  const offer=shopOffers(round).find(o=>o.id===shopItem(family,tier).id);
  if(offer)return c.buyShopItem(offer.id,round,time(round));
 }
 throw Error('Item not found in rotation');
}

test('货架每五分钟换两件单品和一个组合，交单不改变货位',()=>{
 const c=fresh(), now=time(9)+SHOP_INTERVAL_MS-100;
 const before=shopStock(c.shop,now);
 assert.deepEqual(before.offers.map(o=>o.contents.length),[1,1,2]);
 assert.equal(before.remainingMs,100);
 assert.equal(before.offers.filter(o=>o.discount<1).length,1);
 assert.ok(before.offers[2].pay<before.offers[2].singleTotal);
 prepare(c);assert.equal(c.fire(),true);c.tick(KILN_SECONDS);assert.equal(c.submit().passed,true);
 assert.deepEqual(shopStock(c.shop,now),before);
 const after=shopStock(c.shop,now+100);
 assert.equal(after.round,before.round+1);
 assert.notDeepEqual(after.offers.map(o=>o.id),before.offers.map(o=>o.id));
 assert.equal(after.remainingMs,SHOP_INTERVAL_MS);
 assert.equal(shopStock(reload(c).shop,now+100).round,after.round);
});

test('商品与折扣按同一轮校验，组合购买原子扣款，售罄延续到读档',()=>{
 let c=fresh();
 const round=5, now=time(round), offers=shopStock(c.shop,now).offers;
 const bundle=offers[2], discounted=offers.find(o=>o.discount<1);
 assert.equal(discounted.pay,Math.round(discounted.price*discounted.discount));
 c.money=bundle.pay-1;
 assert.equal(c.buyShopItem(bundle.id,round,now),false);
 assert.equal(c.money,bundle.pay-1);
 c.money=1000;
 assert.equal(c.buyShopItem(bundle.id,round,now+SHOP_INTERVAL_MS),false);
 assert.equal(c.money,1000);
 assert.equal(c.buyShopItem(bundle.id,round,now),true);
 assert.equal(c.money,1000-bundle.pay);
 for(const item of bundle.contents)assert.equal(c.shop[item.family],item.tier);
 c=reload(c);
 assert.equal(shopStock(c.shop,now).offers.at(-1).sold,true);
 for(const item of bundle.contents)c.shop[item.family]=0;
 assert.equal(c.buyShopItem(bundle.id,round,now),false);
});

test('三档顺泥与泥台升级叠加，使用一次后恢复原泥形',()=>{
 for(const tier of [1,2,3]){
  const c=fresh();
  c.money=1000;c.workshopLevels[c.scene].clay=3;
  assert.equal(buy(c,'clay',tier),true);
  assert.equal(c.collectClay(),true);
  assert.deepEqual(c.piece.pixels,suppliedClay(c.target,3,shopItem('clay',tier).clayBoost));
  assert.notDeepEqual(c.piece.pixels,suppliedClay(c.target,3));
  assert.equal(c.shop.clay,0);
  c.newPiece();
  assert.deepEqual(c.piece.pixels,suppliedClay(c.target,3));
 }
});

test('高级守窑与加急窑位叠加工作台，缩短的首烧可读档续烧',()=>{
 let c=fresh();c.money=1500;c.workshopLevels[c.scene].kiln=3;
 assert.equal(buy(c,'kiln',3),true);
 assert.equal(buy(c,'rush',2),true);
 prepare(c);assert.equal(c.fire(),true);
 assert.equal(c.kiln.duration,KILN_SECONDS*.5);
 assert.deepEqual(c.kiln.bands,fireBand(3,1.4));
 assert.equal(c.shop.kiln,0);assert.equal(c.shop.rush,0);
 c.tick(1);const remaining=c.kiln.remaining;c=reload(c);
 assert.equal(c.kiln.remaining,remaining);assert.equal(c.kiln.stoking,false);
 c.tick(KILN_SECONDS);assert.equal(c.canSubmit,true);
});

test('加急报价仅在通过时消耗，III 档按结算收益加六成',()=>{
 const c=fresh();c.money=1000;assert.equal(buy(c,'quote',3),true);
 prepare(c);assert.equal(c.fire(),true);c.tick(KILN_SECONDS);
 c.piece.pixels=new Uint8Array(SIZE*SIZE);
 assert.equal(c.submit().passed,false);assert.equal(c.shop.quote,3);
 prepare(c);assert.equal(c.fire(),true);c.tick(KILN_SECONDS);
 const result=c.submit();
 assert.equal(result.shopBonus,Math.round((result.earned-result.shopBonus)*.6));
 assert.equal(c.shop.quote,0);
});

test('高级重烧凭证只在额外复烧消耗，保留首烧成绩与效率记录',()=>{
 let c=fresh();c.money=1000;assert.equal(buy(c,'refire',3),true);
 prepare(c);assert.equal(c.fire(),true);c.tick(KILN_SECONDS);
 const first=c.kilnResult;
 assert.equal(c.fire('normal',{second:true}),true);c.tick(KILN_SECONDS);
 assert.equal(c.shop.refire,3);
 assert.equal(c.fire('normal',{second:true}),true);
 assert.deepEqual(c.kiln.bands,fireBand(1,V12.kiln.bandFactor*1.30));
 assert.equal(c.shop.refire,0);
 c=reload(c);assert.ok(c.efficiency.rebateMs>0);
 c.tick(KILN_SECONDS);assert.equal(c.canRefire(),false);
 assert.equal(c.kilnResult.firings,3);
 const result=c.submit();
 assert.equal(result.kiln.grade,first.grade);
 assert.equal(result.kiln.multiplier,first.multiplier);
});

test('旧档布尔值保留为 I 档，旧订单折扣不写入新货架',()=>{
 const legacy=restoreShopState({clay:true,kiln:'yes',deal:'clay'});
 assert.deepEqual(legacy,{...freshShopState(),clay:1});
 assert.deepEqual(restoreShopState(null),freshShopState());
 for(const family of SHOP_IDS){
  const prices=[1,2,3].map(tier=>shopItem(family,tier).price);
  assert.ok(prices[0]<prices[1]&&prices[1]<prices[2]);
 }
});

test('花钱刷新：价格 10-10-25-25-50-50-50-90-120，第 10 次起 150',()=>{
 const c=fresh();c.money=5000;
 const now=time(10)+1000;
 const costs=[];
 for(let index=0;index<12;index++){
  const before=c.money;
  assert.equal(c.refreshShop(now),true);
  costs.push(before-c.money);
 }
 assert.deepEqual(costs,[10,10,25,25,50,50,50,90,120,150,150,150]);
 assert.equal(c.shop.refreshes,12);
});

test('刷新立刻换货、清售罄、倒计时回五分钟；钱不够不动',()=>{
 const c=fresh();c.money=200;
 const now=time(10);
 const before=shopStock(c.shop,now);
 c.shop.sold=[before.offers[0].id];
 assert.equal(c.refreshShop(now),true);
 assert.equal(c.money,190);
 const after=shopStock(c.shop,now);
 assert.equal(after.round,before.round+1);
 assert.notDeepEqual(after.offers.map(offer=>offer.id),before.offers.map(offer=>offer.id));
 assert.deepEqual(after.offers.map(offer=>offer.id),shopOffers(after.round).map(offer=>offer.id));
 assert.equal(after.offers.some(offer=>offer.sold),false);
 assert.equal(after.remainingMs,SHOP_INTERVAL_MS);
 const later=shopStock(c.shop,now+SHOP_INTERVAL_MS);
 assert.notDeepEqual(later.offers.map(offer=>offer.id),after.offers.map(offer=>offer.id));
 assert.equal(later.remainingMs,SHOP_INTERVAL_MS);
 const poor=fresh();poor.money=9;
 const stuck=shopStock(poor.shop,now).round;
 assert.equal(poor.refreshShop(now),false);
 assert.equal(poor.money,9);
 assert.equal(shopStock(poor.shop,now).round,stuck);
});

test('手动连刷不清零，时间自然换轮后价格归零',()=>{
 const c=fresh();c.money=500;
 const now=time(10);
 assert.equal(c.refreshShop(now),true);
 assert.equal(shopRefreshCost(c.shop,now).cost,10);
 assert.equal(c.refreshShop(now),true);
 assert.equal(shopRefreshCost(c.shop,now).cost,25);
 assert.equal(shopRefreshCost(c.shop,now+SHOP_INTERVAL_MS).cost,10);
});

test('刷新状态随存档往返',()=>{
 const c=fresh();c.money=300;
 const now=time(10);
 c.refreshShop(now);c.refreshShop(now);
 const reloaded=reload(c);
 assert.equal(reloaded.shop.refreshes,2);
 assert.equal(reloaded.shop.refreshBase,10);
 assert.equal(reloaded.shop.round,c.shop.round);
 assert.equal(shopRefreshCost(reloaded.shop,now).cost,25);
 assert.deepEqual(shopStock(reloaded.shop,now).offers.map(offer=>offer.id),shopStock(c.shop,now).offers.map(offer=>offer.id));
});

test('每轮正好一个折扣位，折扣按概率表掷出且 4 折会出现',()=>{
 const counts=new Map(DISCOUNT_TABLE.map(entry=>[entry.factor,0]));
 const rounds=400;
 for(let round=0;round<rounds;round++){
  const offers=shopOffers(round);
  const discounted=offers.filter(offer=>offer.discount<1);
  assert.equal(discounted.length,1);
  counts.set(discounted[0].discount,counts.get(discounted[0].discount)+1);
  assert.deepEqual(shopOffers(round).map(offer=>offer.pay),offers.map(offer=>offer.pay));
 }
 const total=DISCOUNT_TABLE.reduce((sum,entry)=>sum+entry.weight,0);
 for(const entry of DISCOUNT_TABLE){
  const share=counts.get(entry.factor)/rounds*100;
  assert.ok(Math.abs(share-entry.weight/total*100)<=5,entry.factor+' 占比 '+share.toFixed(1)+'%');
 }
 assert.ok(counts.get(.4)>0);
});

