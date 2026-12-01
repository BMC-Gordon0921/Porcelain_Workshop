import {CITY_MAP,PLACES,ROUTE_SEGMENTS,OPENING_DURATION,INTRO_DURATION,INTRO_LINES,beatAt,openingFrame} from './places.js';
import logoMark from './assets/logo-mark.png';
import teamLogo from './assets/team-logo.png';
import {createSceneCarousel} from './scene-carousel.js';
import {ORDERS_PER_SCENE,SCENES} from './campaign.js';
import {V12} from './assets/data/v12.js';
import {createOpeningTitle} from './opening-title.js';
import {openOverlay,closeOverlay} from './overlay.js';

export function mapMarkup({selected=0,completed=[],mode='atlas',from=null}={}){
 const owned=Array.isArray(completed)?completed:Array.from({length:completed},(_,i)=>i);
 return `<div class="city-map-art" data-map-mode="${mode}"><img class="city-map-image" src="${CITY_MAP}" alt="景德镇四处工坊地图" draggable="false"/><button class="map-image-retry secondary-button" type="button" hidden>重新加载地图</button>${PLACES.map((place,i)=>`<button class="city-pin ${i===selected?'selected':''} ${owned.includes(i)?'collected':''} ${i===from?'departure':''}" data-place="${i}" style="left:${place.point[0]/10.24}%;top:${place.point[1]/10.24}%;--pin-color:${place.themeColor??place.color}" aria-label="${place.name}" aria-pressed="${i===selected}"><span>${owned.includes(i)?'✓':i+1}</span></button>`).join('')}<div class="map-paper-shine" aria-hidden="true"></div></div>`;
}
export function sceneRequirementsMarkup(state){
 if(!state.startedJourney)return '<p class="scene-gate unlocked">任选一处工坊，开启你的制瓷旅程。</p>';
 // v1.2.4：解锁改成「累计判定」——已解锁的每一处工坊都满 2 页图鉴，才放行下一处城市。
 // 回访旧地不推进解锁，所以反复返回旧世界刷不出全图。
 const required=V12.worldGate.atlasPagesRequired;
 const unlocked=SCENES.map((_,i)=>i).filter(i=>state.isUnlockedScene(i));
 const next=state.nextLockedScene();
 if(next===null){
  const allCompleted=unlocked.every(i=>state.hasCompletedScene(i));
  const rows=unlocked.map(i=>{
   const completed=state.hasCompletedScene(i);
   return `<li class="${completed?'met':''}">${completed?'✓':'○'} ${PLACES[i].shortName} · 仿制 ${state.stamps(i)} / ${ORDERS_PER_SCENE} 单</li>`;
  }).join('');
  return `<div class="scene-gate unlocked"><b>${allCompleted?'✓ 四站全通':'四站均已解锁'}</b><ul>${rows}</ul></div>`;
 }
 const shortfall=state.gateShortfall(),open=shortfall.length===0;
 const rows=unlocked.map(i=>`<li class="${state.worldUnlocked(i)?'met':''}">${state.worldUnlocked(i)?'✓':'○'} ${PLACES[i].shortName} · 图鉴 ${state.atlasPages(i)} / ${required} 页</li>`).join('');
 return `<div class="scene-gate ${open?'unlocked':'locked'}"><b>${open?`✓ 可以前往 ${PLACES[next].shortName}`:`🔒 还差 ${shortfall.map(i=>PLACES[i].shortName).join('、')} 的图鉴页`}</b><ul><li class="met">规则：已解锁的每一处工坊都满 ${required} 页，才放行下一处城市</li>${rows}<li class="met">${open?`下一站：${PLACES[next].shortName}`:'回访旧地不会解锁新城市'}</li><li class="met">题签仍是本站展示柜的等级与装饰凭证</li></ul></div>`;
}

export function createOpening(host,{getState,onStart,onNewGame,onPorcelain}){
 let selected=0,busy=false;
 let raf=0,last=0,introElapsed=0,narrative=-1,stage='intro',stopped=true,sceneCarousel=null,paused=false,title=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 host.className='opening-screen';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','景德镇瓷器之旅开场');
 function render(){
  const state=getState();
  host.innerHTML=`<div class="opening-background" id="opening-background" aria-hidden="true"></div><header class="opening-header"><button class="opening-brand" type="button" aria-label="返回首页"><img class="opening-mark" src="${teamLogo}" alt=""/><strong class="opening-wordmark" data-no-i18n>釉见</strong><span>景德镇 · 瓷器之旅</span></button><button class="icon-button opening-sound" data-sound-toggle type="button" aria-label="关闭声音"></button><button class="opening-updates" data-changelog-open type="button" aria-label="查看更新说明">更新说明</button><button class="opening-lang" data-lang-toggle type="button" aria-label="切换语言">EN</button><button class="opening-skip" id="skip-opening">跳过介绍，进入工坊 ↗</button></header><section class="city-prologue"><div class="prologue-copy"><span class="prologue-kicker">文旅融合 · 江西 · 景德镇</span><h1 class="opening-title" data-no-i18n>开窑啦！</h1><h2>千年瓷都 · 窑火不息</h2><p id="prologue-text" aria-live="polite"></p><button id="intro-start" class="prologue-unfold intro-primary">走进工坊 <span>→</span></button><button id="unfold-map" class="prologue-unfold intro-secondary">先看地图 <span>→</span></button><div class="prologue-beats" role="group" aria-label="开场白轮播">${INTRO_LINES.map((_,i)=>`<button type="button" class="prologue-beat" data-intro-beat="${i}" aria-label="第 ${i+1} 句旁白"><span></span></button>`).join('')}</div></div><div class="prologue-porcelain"><span class="porcelain-halo"></span><div class="prologue-carousel" id="prologue-carousel"></div><div class="porcelain-seal">瓷<br/>韵</div><span class="porcelain-caption">一抔泥，一炉火，一城瓷。</span></div></section><div class="opening-map-phase" inert><div class="opening-layout"><section class="opening-copy"><div class="opening-kicker"><span></span>千年瓷都 · 一城窑火</div><h1>走进工坊，<br/>看见<span>景德镇。</span></h1><p class="opening-lead">四处工坊，四种瓷韵。<br/>转动场景，欣赏每一站的建筑与烟火，<br/>把城市的故事做成亲手收藏的瓷碗。</p><div class="opening-chapter" aria-live="polite"><span id="opening-chapter-number">01</span><div><small id="opening-chapter-tag"></small><h2 id="opening-chapter-name"></h2><p id="opening-chapter-story"></p></div></div><div class="opening-actions"><button class="opening-start" id="start-button">${state.completed?'重温景德镇 · 查看藏品':state.scene>0||state.hasClay||state.level>0||state.money>0?'继续旅程 · '+PLACES[state.scene].shortName:'从古窑出发'} <span>→</span></button><button class="secondary-button" id="start-selected"></button></div><div id="opening-gate"></div><div class="opening-rules"><span>每站 ${ORDERS_PER_SCENE} 单</span><span>80% 通关</span><span>400 币兑换贴画</span></div>${state.scene>0||state.money>0||state.hasClay||state.completed?'<button class="opening-reset" id="opening-new-game">重新开始旅程</button>':''}</section><section class="opening-scene-section" aria-label="四站工坊全景"><div id="opening-scene-carousel"></div><div class="opening-map-caption"><span>景德镇 · 工坊全景</span><span class="opening-map-hint">拖动旋转 · 点最下方 01–04 切换工坊</span><span class="opening-chapter-jump"><button type="button" data-chapter-step="-1">‹ 上一站</button><button type="button" data-chapter-step="1">下一站 ›</button></span></div></section></div><footer class="opening-footer"><div class="opening-timeline">${PLACES.map((place,i)=>`<button data-chapter="${i}" aria-pressed="${i===0}"><span>0${i+1}</span><b>${place.shortName}</b><i></i></button>`).join('')}</div><span class="opening-footnote">山水之间，人文与烟火。</span></footer></div>`;
  host.querySelector('#start-button').onclick=()=>start(getState().startedJourney?getState().scene:selected);host.querySelector('#start-selected').onclick=()=>start(selected);host.querySelector('#skip-opening').onclick=skip;
  host.querySelector('#unfold-map').onclick=unfold;host.querySelector('#intro-start').onclick=()=>start(getState().startedJourney?getState().scene:selected);
  host.querySelector('.opening-brand').onclick=returnHome;
   host.querySelectorAll('[data-chapter]').forEach(button=>button.onclick=()=>sceneCarousel?.show(Number(button.dataset.chapter)));
 host.querySelectorAll('[data-chapter-step]').forEach(button=>button.onclick=()=>{const step=Number(button.dataset.chapterStep)||0;sceneCarousel?.show((selected+step+PLACES.length)%PLACES.length);});
  host.querySelector('#opening-new-game')?.addEventListener('click',()=>{stop();closeOverlay(host);onNewGame();});
  onPorcelain?.(host.querySelector('#prologue-carousel'));
  title=createOpeningTitle(host.querySelector('.opening-title'));
  host.querySelectorAll('[data-intro-beat]').forEach(button=>button.onclick=()=>showBeat(Number(button.dataset.introBeat)));
 }
 function syncPause(){host.dataset.introState=paused?'paused':'playing';}
   function drawIntro(){const beat=beatAt(introElapsed);if(beat===narrative)return;narrative=beat;host.querySelector('#prologue-text').textContent=INTRO_LINES[beat];host.querySelectorAll('[data-intro-beat]').forEach((b,i)=>{b.classList.toggle('active',i===beat);b.classList.toggle('done',i<beat);b.setAttribute('aria-pressed',i===beat?'true':'false');});}
 function tick(time){if(stopped||stage!=='intro')return;const dt=last&&!document.hidden?Math.min(80,time-last):0;last=time;const holding=!!host.querySelector('.prologue-beats:hover,.prologue-beats:focus-within');if(!holding)introElapsed=(introElapsed+dt)%INTRO_DURATION;drawIntro();raf=requestAnimationFrame(tick);}
  function showBeat(i){introElapsed=i*INTRO_DURATION/3;narrative=-1;last=0;drawIntro();cancelAnimationFrame(raf);if(!stopped&&stage==='intro')raf=requestAnimationFrame(tick);}
 function stop(){stopped=true;cancelAnimationFrame(raf);sceneCarousel?.dispose();sceneCarousel=null;title?.dispose();title=null;onPorcelain?.(null);}
 function unfold(){
  if(stage==='map'||busy)return;
  cancelAnimationFrame(raf);onPorcelain?.(null);stage='map';host.scrollTop=0;host.dataset.openingStage=stage;
  host.querySelector('.city-prologue').inert=true;host.querySelector('.opening-map-phase').inert=false;host.querySelector('#skip-opening').textContent='进入工坊 ↗';
  sceneCarousel.mount(host.querySelector('#opening-scene-carousel'),{presentation:'interactive'});syncPause();updateChoice();
  host.querySelector('#start-button').focus({preventScroll:true});
 }
 function returnHome(){
  if(busy)return;host.scrollTop=0;
  if(stage==='intro')return;
  stage='intro';host.dataset.openingStage=stage;
  host.querySelector('.city-prologue').inert=false;host.querySelector('.opening-map-phase').inert=true;
  host.querySelector('#skip-opening').textContent='跳过介绍，进入工坊 ↗';
  sceneCarousel.mount(host.querySelector('#opening-background'),{presentation:'background'});
  onPorcelain?.(host.querySelector('#prologue-carousel'));
  introElapsed=0;last=0;narrative=-1;drawIntro();title.replay();syncPause();
  if(!reduced.matches)raf=requestAnimationFrame(tick);
  host.querySelector('.opening-brand').focus({preventScroll:true});
 }
 function updateScene(index){
   selected=index;updateChoice();const place=PLACES[index];host.dataset.chapter=String(index);host.querySelector('#opening-chapter-number').textContent=`0${index+1}`;host.querySelector('#opening-chapter-tag').textContent=place.chapter;host.querySelector('#opening-chapter-name').textContent=place.name;host.querySelector('#opening-chapter-story').textContent=place.story;
   host.querySelectorAll('[data-chapter]').forEach((button,i)=>{button.classList.toggle('active',i===index);button.setAttribute('aria-pressed',String(i===index));button.style.setProperty('--chapter-progress',i===index?1:0);});
 }
 function updateChoice(){
  const state=getState(),primary=host.querySelector('#start-button'),other=host.querySelector('#start-selected');
  primary.textContent=state.startedJourney?'继续当前工坊 · '+PLACES[state.scene].shortName:'从这里开始 · '+PLACES[selected].shortName;
  other.hidden=!state.startedJourney||selected===state.scene;
  other.disabled=!state.canSelectScene(selected)||busy;other.textContent=state.canSelectScene(selected)?'前往此工坊 · '+PLACES[selected].shortName:'🔒 先补齐已解锁工坊的图鉴';
  primary.disabled=busy;host.querySelector('#opening-gate').innerHTML=sceneRequirementsMarkup(state);
 }
 async function start(index){
  if(busy||!getState().canSelectScene(index))return;busy=true;updateChoice();sceneCarousel?.setPaused(true);
  const success=await onStart(index);busy=false;
  if(success!==false){stop();closeOverlay(host);}else{sceneCarousel?.setPaused(paused);updateChoice();}
 }
 function skip(){if(stage==='intro'&&!getState().startedJourney){unfold();return;}start(getState().startedJourney?getState().scene:selected);}

 function show(animate=true,startAt='intro'){
  stop();stage='intro';introElapsed=0;last=0;narrative=-1;paused=false;stopped=false;
  openOverlay(host);host.dataset.openingStage='intro';render();host.scrollTop=0;
  sceneCarousel=createSceneCarousel(host.querySelector('#opening-background'),{initial:getState().startedJourney?getState().scene:0,presentation:'background',onChange:updateScene});
  syncPause();drawIntro();if(startAt==='map'){unfold();return;}if(animate&&!reduced.matches)raf=requestAnimationFrame(tick);
 }
 show(true);return {show,stop,skip};
}

export function createCityMap(host,{state,onContinue,onReplay,onSelect,from=null}){
 let selected=state.scene,busy=false,disposed=false;
 const panel=host.closest('[data-panel="citymap"]')??host;
 host.innerHTML=`<div class="atlas-layout"><div class="atlas-map-column">${mapMarkup({selected,completed:PLACES.map((_,i)=>i).filter(i=>state.hasCompletedScene(i)),from})}<p class="atlas-caption">点击地点，选择下一处工坊或回访。解锁规则：已解锁的每处工坊各满 2 页图鉴，才放行下一处城市。</p></div><section class="atlas-detail"><div class="atlas-place-details"></div>${sceneRequirementsMarkup(state)}<div class="atlas-passport">${PLACES.map((p,i)=>`<span class="${state.hasCompletedScene(i)?'stamped':''}"><b>${p.stamp}</b><small>${state.hasCompletedScene(i)?'已集章':`${state.stamps(i)}/${ORDERS_PER_SCENE} 单`}</small></span>`).join('')}</div><p data-travel-error role="status"></p><div class="task-action-row"><button class="primary-button" id="map-select"></button></div><button class="atlas-replay" id="map-replay-opening">重播地图开场 ↗</button></section></div>`;
 const image=host.querySelector('.city-map-image'), retry=host.querySelector('.map-image-retry');
 const showRetry=()=>{retry.hidden=false;image.classList.add('load-failed');};
 // 主行动按钮在渲染后会被搬到面板页脚，先拿住引用，之后只认这个节点。
 const selectBtn=host.querySelector('#map-select');
 image.onerror=showRetry;
 image.onload=()=>{retry.hidden=true;image.classList.remove('load-failed');};
 if(image.complete&&!image.naturalWidth)showRetry();
 retry.onclick=()=>{image.src=CITY_MAP;};
 const render=()=>{const p=PLACES[selected];
  panel.style.setProperty('--xz-station',p.themeColor??p.color);
  panel.toggleAttribute('data-themed-place',Boolean(p.themeColor));
  host.querySelector('.atlas-place-details').innerHTML=`<h3>${p.name}</h3><p>${p.story}</p><div class="atlas-guide"><small>导览牌 · 这里是真实地点</small><b>${p.guide.look}</b><span>${p.guide.hours}</span></div><div class="atlas-sticker"><small>纪念章</small><b>${p.stamp}</b><span>${state.hasCompletedScene(selected)?'✓ 已集章':`${state.stamps(selected)}/${ORDERS_PER_SCENE} 单 · 三单全通盖一章`}</span><span class="atlas-motif">${p.sticker}</span></div>`;host.querySelectorAll('[data-place]').forEach(b=>{const active=Number(b.dataset.place)===selected;b.classList.toggle('selected',active);b.classList.toggle('locked',!state.canSelectScene(Number(b.dataset.place)));b.setAttribute('aria-pressed',String(active));});const unlocked=state.canSelectScene(selected);selectBtn.disabled=busy||!unlocked;selectBtn.textContent=busy?'正在准备工坊…':!unlocked?'🔒 图鉴不足，暂不可前往':selected===state.scene&&state.hasCompletedScene(selected)?'重温这间工坊':selected===state.scene?'继续当前工坊':'从这里开始';};
 host.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{if(!busy){selected=Number(b.dataset.place);render();}});
 const travel=async()=>{busy=true;render();const ok=await onSelect(selected);if(disposed)return;busy=false;if(!ok)host.querySelector('[data-travel-error]').textContent='场景加载失败，请重试。';render();};
 const confirm=document.createElement('dialog');confirm.className='travel-confirm';confirm.setAttribute('aria-labelledby','travel-confirm-title');
 confirm.innerHTML='<h3 id="travel-confirm-title">继续体验已通关的工坊？</h3><p></p><div class="task-action-row"><button class="secondary-button" data-cancel>先看看别处</button><button class="primary-button" data-go>继续体验</button></div>';
 host.append(confirm);
 const askReplay=()=>{confirm.querySelector('p').textContent='这间工坊的三单与题签都已完成，收藏、金币与评分记录会保留；继续体验将以体验课模式重做这件瓷碗。';confirm.showModal();};
 confirm.querySelector('[data-cancel]').onclick=()=>confirm.close();
 confirm.querySelector('[data-go]').onclick=()=>{confirm.close();void travel();};
 selectBtn.onclick=()=>{if(busy)return;if(selected===state.scene){onContinue();return;}if(state.isCollected(selected)&&state.hasCompletedScene(selected)){askReplay();return;}void travel();};
 host.querySelector('#map-replay-opening').onclick=onReplay;render();
 return {dispose(){disposed=true;panel.style.removeProperty('--xz-station');panel.removeAttribute('data-themed-place');host.replaceChildren();}};
}
