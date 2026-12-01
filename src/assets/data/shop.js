export const SHOP_INTERVAL_MS = 5 * 60 * 1000;
export const SHOP_TIER_LABELS = ['I', 'II', 'III'];

// 每轮必出一个折扣位，等级按这张表掷：8 折最常见，4 折是运气奖。
export const DISCOUNT_TABLE = [
 {factor:.8, weight:40}, {factor:.9, weight:27}, {factor:.7, weight:18},
 {factor:.6, weight:9}, {factor:.5, weight:4}, {factor:.4, weight:2},
];
// 同一自然轮里连刷的价格，第 10 次起封顶。
export const SHOP_REFRESH_COSTS = [10, 10, 25, 25, 50, 50, 50, 90, 120];
export const SHOP_REFRESH_CAP = 150;
export const refreshCost = count => SHOP_REFRESH_COSTS[count] ?? SHOP_REFRESH_CAP;

// 确定性掷档：同样的轮次永远给同样的折扣，存档重放与测试才能断言。
function rollDiscount(round) {
 const total = DISCOUNT_TABLE.reduce((sum, entry) => sum + entry.weight, 0);
 let hash = Math.imul(round + 1, 2654435761) ^ 0x9e3779b9;
 hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
 hash ^= hash >>> 13;
 let roll = Math.abs(hash) % total;
 for (const entry of DISCOUNT_TABLE) {
  if (roll < entry.weight) return entry.factor;
  roll -= entry.weight;
 }
 return DISCOUNT_TABLE[0].factor;
}

// 本次刷新的现价：计数只在时间自然换轮时归零，手动连刷不清零。
export function shopRefreshCost(shop, now = Date.now()) {
 const count = shop?.refreshBase === shopRound(now) ? Math.max(0, shop.refreshes | 0) : 0;
 return {count, cost:refreshCost(count)};
}

const ITEMS = [
 {id:'clay', name:'顺泥', timing:'取泥时生效', prices:[80,130,185], clayBoost:[.10,.18,.26]},
 {id:'kiln', name:'守窑顺风', timing:'开窑时生效', prices:[80,130,185], bandFactor:[1.15,1.25,1.40]},
 {id:'quote', name:'加急报价', timing:'交付通过时生效', prices:[100,155,220], incomeFactor:[1.25,1.40,1.60]},
 {id:'rush', name:'加急窑位', timing:'开窑时生效', prices:[70,120,170], durationFactor:[.60,.50,.40]},
 {id:'refire', name:'重烧凭证', timing:'复烧时生效', prices:[80,130,185], bandFactor:[1,1.15,1.30]},
];

export const SHOP_IDS = ITEMS.map(item => item.id);
export const SHOP_ITEMS = ITEMS.flatMap(({id, name, timing, prices, ...effects}) =>
 prices.map((price, index) => ({
  id: id + '-' + (index + 1), family:id, tier:index + 1, name, timing, price,
  ...Object.fromEntries(Object.entries(effects).map(([key, values]) => [key,values[index]])),
 }))
);

export const shopItem = (family,tier) => SHOP_ITEMS.find(item => item.family===family&&item.tier===tier);
export const shopRound = (now=Date.now()) => Math.floor(now / SHOP_INTERVAL_MS);
export const shopTier = (shop,family) => shop?.[family]===true?1:(Number.isInteger(shop?.[family])&&shop[family]>=1&&shop[family]<=3?shop[family]:0);
export const activeShopItem = (shop,family) => shopItem(family,shopTier(shop,family));

export function shopOffers(round) {
 const start = round % ITEMS.length;
 const single = [0, 1].map(slot => shopItem(ITEMS[(start+slot)%ITEMS.length].id,1+(round+slot)%3));
 const contents = [2, 3].map(slot => shopItem(ITEMS[(start+slot)%ITEMS.length].id,1+(round+slot+Math.floor(round/ITEMS.length))%3));
 const sum = contents.reduce((total,item) => total+item.price,0);
 const bundle = {id:'bundle-'+contents.map(item=>item.id).join('+'),contents, singleTotal:sum, price:Math.round(sum*.9)};
 const discountSlot = Math.floor(round/2)%3;
 const factor = rollDiscount(round);
 return [...single.map(item=>({...item,contents:[item]})),bundle].map((offer,slot)=>{
  const discount=slot===discountSlot?factor:1;
  return {...offer,discount,pay:Math.round(offer.price*discount)};
 });
}

export function freshShopState() {
 return {...Object.fromEntries(SHOP_IDS.map(id=>[id,0])),round:null,sold:[],refreshes:0,refreshBase:null,openedAt:null};
}

export function restoreShopState(data) {
 const result=freshShopState();
 for(const id of SHOP_IDS)result[id]=shopTier(data,id);
 if(Number.isSafeInteger(data?.round)&&data.round>=0){
  result.round=data.round;
  const ids=new Set(shopOffers(result.round).map(offer=>offer.id));
  result.sold=Array.isArray(data.sold)?[...new Set(data.sold.filter(id=>ids.has(id)))]:[];
  result.refreshes=Number.isSafeInteger(data.refreshes)&&data.refreshes>0?data.refreshes:0;
  if(Number.isSafeInteger(data.refreshBase))result.refreshBase=data.refreshBase;
  if(Number.isSafeInteger(data.openedAt))result.openedAt=data.openedAt;
 }
 return result;
}

export function availableShopRound(shop,now) {
 const natural=shopRound(now);
 if(!Number.isSafeInteger(shop?.openedAt))return Math.max(shop.round??0,natural);
 const manual=(shop.round??0)+Math.floor(Math.max(0,now-shop.openedAt)/SHOP_INTERVAL_MS);
 return Math.max(manual,natural);
}

export function shopStock(shop,now) {
 const round=availableShopRound(shop,now);
 const sold=shop.round===round?shop.sold:[];
 // 花铜钱刷出来的货从此刻起算满 5 分钟，时间到了自然换下一轮。
 const manual=Number.isSafeInteger(shop?.openedAt)&&round>shopRound(now);
 const remainingMs=manual
  ?SHOP_INTERVAL_MS-Math.max(0,now-shop.openedAt)%SHOP_INTERVAL_MS
  :Math.max(0,(round+1)*SHOP_INTERVAL_MS-now);
 return {round,remainingMs,offers:shopOffers(round).map(offer=>({
  ...offer,sold:sold.includes(offer.id),owned:offer.contents.some(item=>shopTier(shop,item.family)>0),
 }))};
}

