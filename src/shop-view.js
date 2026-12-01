import {SHOP_IDS, SHOP_TIER_LABELS, activeShopItem, shopRefreshCost, shopStock} from './assets/data/shop.js';
import {formatElapsed} from './workshop.js';

const names = {
 clay:'Smoother clay', kiln:'Fair wind at the kiln', quote:'Rush quote',
 rush:'Rush kiln slot', refire:'Refire voucher',
};

export function createShopView(host, {state, onBuy, localize} = {}) {
 const bilingual=(zh,en)=>localize({zh,en});
 const title=item=>bilingual(item.name,names[item.family])+' '+SHOP_TIER_LABELS[item.tier-1];
 const coins=value=>bilingual(value+' 币',value+' coins');
 const pct=factor=>Math.round(factor*100);
 const descriptions = {
  clay: item=>bilingual('下一块泥坯的器壁更贴近订单形制（+'+pct(item.clayBoost)+' 个百分点）。','The next clay blank starts closer to the target (+'+pct(item.clayBoost)+' percentage points).'),
  kiln: item=>bilingual('下一次首烧的火候带放宽 '+pct(item.bandFactor-1)+'%。','Widens the next first firing’s heat bands by '+pct(item.bandFactor-1)+'%.'),
  quote: item=>bilingual('下一单通过后的收益 +'+pct(item.incomeFactor-1)+'%。','Adds '+pct(item.incomeFactor-1)+'% to the next passed order’s earnings.'),
  rush: item=>bilingual('下一次首烧缩短 '+pct(1-item.durationFactor)+'%。','Shortens the next first firing by '+pct(1-item.durationFactor)+'%.'),
  refire: item=>item.tier===1
   ?bilingual('常规复烧用完后，可额外复烧一次。','Adds one refire after the regular refire is used.')
   :bilingual('可额外复烧一次，火候带放宽 '+pct(item.bandFactor-1)+'%。','Adds one extra refire with '+pct(item.bandFactor-1)+'% wider heat bands.'),
 };
 let stock=null,selected=null;
 host.innerHTML='<div class="shop-summary"><div class="upgrade-wallet">当前余额 <b data-balance></b> 币</div><div class="upgrade-wallet"><span>货架刷新</span> <b data-rotation role="timer"></b></div><button type="button" class="primary-button shop-refresh" data-refresh></button></div>'+
  '<div class="workbench-grid" data-stock></div><div class="upgrade-confirmation">'+
  '<p data-selection role="status"></p><button type="button" class="primary-button" data-confirm disabled>购买</button></div>'+
  '<p class="shop-note" data-inventory></p>';
 const grid=host.querySelector('[data-stock]');
 const confirm=host.querySelector('[data-confirm]');
 const selection=host.querySelector('[data-selection]');
 const timer=host.querySelector('[data-rotation]');
 const refreshButton=host.querySelector('[data-refresh]');

 function priceMarkup(offer) {
  const reference=offer.singleTotal??offer.price;
  const discount=offer.discount<1
   ?' <b class="shop-deal">'+bilingual('限时 '+pct(offer.discount)/10+' 折',pct(1-offer.discount)+'% off this round')+'</b>':'';
  return (reference===offer.pay?'':'<s>'+coins(reference)+'</s> ')+coins(offer.pay)+discount;
 }

 function render(data) {
  stock=data;
  host.querySelector('[data-balance]').textContent=state.money;
  const held=SHOP_IDS.map(id=>activeShopItem(state.shop,id)).filter(Boolean).map(title);
  host.querySelector('[data-inventory]').textContent=bilingual('随身道具','Items held')+' · '+(held.join(' · ')||bilingual('暂无','None'));
  grid.innerHTML=stock.offers.map(offer=>{
   const bundle=offer.contents.length>1;
   const name=bundle?bilingual('道具组合装','Item bundle'):title(offer);
   const details=offer.contents.map(item=>'<span>'+ (bundle?'<strong>'+title(item)+'</strong> · ':'')+descriptions[item.family](item)+'</span>').join('');
   const status=offer.sold?bilingual('本轮售罄','Sold this round'):offer.owned?bilingual('已持有同类道具','You already hold this item type'):offer.pay>state.money?bilingual('余额不足','Not enough coins'):bilingual('点击选定','Select');
   return '<button type="button" class="workbench-card shop-card'+(selected===offer.id?' selected':'')+'" data-shop="'+offer.id+'" aria-pressed="'+(selected===offer.id)+'"'+(offer.sold||offer.owned?' disabled':'')+'>'+
    '<span class="workbench-heading"><b>'+name+'</b><span>'+priceMarkup(offer)+'</span></span>'+details+'<small>'+status+'</small></button>';
  }).join('');
  const offer=stock.offers.find(entry=>entry.id===selected);
  selection.innerHTML=offer?offer.contents.map(title).join(' + ')+' · '+priceMarkup(offer):bilingual('点击卡片选定要买的道具。','Pick an offer to buy.');
  confirm.disabled=!offer||offer.sold||offer.owned||state.money<offer.pay;
 }
 function refresh() {
  const now=Date.now();
  const data=shopStock(state.shop,now);
  if(stock?.round!==data.round){selected=null;render(data);}
  const time=formatElapsed(Math.ceil(data.remainingMs/1000)*1000);
  if(timer.textContent!==time)timer.textContent=time;
  const {cost}=shopRefreshCost(state.shop,now);
  const label=bilingual('刷新 '+cost+' 币','Refresh for '+cost+' coins');
  if(refreshButton.textContent!==label)refreshButton.textContent=label;
  const short=state.money<cost;
  if(refreshButton.disabled!==short)refreshButton.disabled=short;
 }

 grid.onclick=event=>{
  const button=event.target.closest('[data-shop]');
  if(!button||button.disabled)return;
  const id=button.dataset.shop;
  const previous=stock.round;
  refresh();
  if(previous!==stock.round)return;
  selected=id;
  render(stock);
  [...grid.querySelectorAll('[data-shop]')].find(node=>node.dataset.shop===id)?.focus({preventScroll:true});
 };
 refreshButton.onclick=()=>{
  if(!state.refreshShop(Date.now())){refresh();return;}
  selected=null;
  render(shopStock(state.shop,Date.now()));
  refresh();
 };
 confirm.onclick=()=>{
  const id=selected;
  if(!id)return;
  if(state.buyShopItem(id,stock.round)){
   selected=null;
   onBuy?.(id);
   render(shopStock(state.shop,Date.now()));
  }else{
   refresh();
   render(shopStock(state.shop,Date.now()));
  }
 };
 refresh();
 const interval=setInterval(refresh,250);
 return {relocalize(){render(stock);},dispose(){clearInterval(interval);host.replaceChildren();}};
}

