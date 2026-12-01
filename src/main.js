import {installPreviewRetry} from './platform/preview-retry.js';
import {openInitialOrder} from './tutorial.js';
import {renderCoach, renderLearningCoach, enableCoach, coachEnabled, panelStep} from './coach.js';
import {learningHint,restoreLearning} from './learning.js';
import {startSpotlight, maybeStartSpotlight} from './spotlight.js';
import {createPanelTapCooldown} from './platform/tap-cooldown.js';
import {canvasPoint} from './platform/canvas-metrics.js';
import {openOverlay,closeOverlay,isOverlayOpen,OVERLAY_MS} from './overlay.js';
import './platform/three-compat.js';
import './style.css';
import './challenge.css';
import './journey.css';
import './cabinet.css';
import './city-map.css';
import './upgrade.css';
import './camera.css';
import './workshop.css';
import './tutorial.css';
import './coach.css';
import './spotlight.css';
import './carousel.css';
import './experience.css';
import './opening-home.css';
import './platform/minitool.css';
import {createUpgradesView} from './upgrades-view.js';
import {createShopView} from './shop-view.js';
import {createCameraMode} from './camera-mode.js';
import {createGuidance} from './guidance.js';
import {WORKBENCHES,WORKBENCH_IDS,UPGRADE_COSTS,fireBand,fireRatio,fireGrade,FIRE_DURATION,formatElapsed,clockPolicy} from './workshop.js';
import {createKilnPreview} from './kiln-view.js';
import {PLACES} from './places.js';
import {createOpening, createCityMap} from './city-map.js';
import {SculptureChallenge, PRESETS, CAMPAIGN_PRESETS, DESIGNS, createTarget, KILN_GRADES, compareSculpture, SIZE, PALETTE, COLOR_NAMES, designById} from './sculpture.js';
import {FREE_COLORS, paletteForTarget} from './assets/data/materials.js';
import {V12} from './assets/data/v12.js';
import {PAINT_TOOLS,paintTool,paintToolTier} from './assets/data/paint-tools.js';
import {SAVE_KEY, SCENES, ORDERS_PER_SCENE} from './campaign.js';
import {updateQuestRail,enrichResult,refreshSteps} from './redesign.js';
import {pieceRarity} from './gallery.js';
import {ATLAS_PAGES, unlockedCount} from './atlas.js';
import {supplyPickerMarkup} from './supply-picker.js';
import {createAtlasPanel} from './atlas-panel.js';
import {pieceImage} from './piece-image.js';
import {attachEditor, thumbnail, drawSculpture} from './sculpture-view.js';
import {decalImage} from './decals.js';
import {createCabinetPreview} from './cabinet-preview.js';
// 自由创作的色板：全部彩料 + 瓷白，不看目标纹样（v1.3.3 起画什么由玩家决定）。
const FREE_PALETTE=FREE_COLORS.map(index=>({index,hex:PALETTE[index],name:{zh:COLOR_NAMES[index]||'彩料',en:COLOR_NAMES[index]||'Colour'}}));
import {createWorld, STATIONS} from './world.js';
import {createHeroCarousel} from './hero-carousel.js';
import {initI18n, setLang, toggleLang, onLangChange, langButtonLabel, getLang} from './i18n.js';
import {parseChangelog, latestVersion} from './changelog.js';
import rawChangelog from '../CHANGELOG.md?raw';
import {icon} from './art.js';
import {createSfx} from './sfx.js';
import {createMusic} from './music.js';
import {defaultJoystick, readSettings, SETTINGS_KEY} from './settings.js';
import {TUTORIAL_STEPS} from './tutorial.js';
import logoMark from './assets/logo-mark.png';
import {initStorage, readStorage, writeStorage, flushStorage} from './platform/storage.js';
import {initPlatformChrome, onLayoutChange, onRotateChange, toggleRotate, isRotated} from './platform/safe-area.js';
import {isPackedSceneMode, preloadSites} from './platform/model-source.js';
import {PATTERNS, patternFor, patternsOfScene} from './assets/data/patterns.js';
import {redeemCode} from './redeem.js';
const $=id=>document.getElementById(id);
// 输入方式判定：真实触屏 / 小工具容器里的小屏 => 摇杆；大屏（桌面预览、PC 浏览器）=> 键盘。
// 容器的 WebView 在模拟器与部分安卓平板上都把 pointer 报成 fine，所以不能只看 (pointer: coarse)。
const detectInputMode=()=>{
 if(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches)return 'touch';
 if(navigator.maxTouchPoints>0&&Math.min(innerWidth,innerHeight)<=600)return 'touch';
 if(innerWidth>=900&&innerWidth>innerHeight)return 'keyboard';
 if(typeof __MINITOOL__!=='undefined'&&__MINITOOL__)return innerWidth>=900?'keyboard':'touch';
 return 'keyboard';
};
let inputMode=detectInputMode();
const touchUI=()=>inputMode==='touch';
const tutorialCopy=step=>touchUI()&&step.touchCopy?step.touchCopy:step.copy;
// 制作面板底部的操作提示：触屏没有 Esc / Ctrl+Z / [ ] 键盘，换成滑杆说法，避免给出按不到的键位。
const editorHints=()=>touchUI()
?'<span>拖动操作</span><span>用下方滑杆调整笔刷大小</span><span>点「保存并离开」结束本次制作</span>'
:'<span>拖动操作</span><span><kbd>⌘ / Ctrl Z</kbd> 撤销本次操作</span><span><kbd>[</kbd><kbd>]</kbd> 工具大小</span><span><kbd>Esc</kbd> 保存并关闭</span>';
let saved=null;
async function boot(){
// 小工具容器：先拿到状态栏/胶囊/home 条的让位尺寸，再渲染首帧，避免顶部被盖住。
await initPlatformChrome();
// 小工具容器里 Storage 是异步的：先把已知 key 读进内存，再照常同步读取，
// 否则首帧会读到空档，随后的自动存档会把真实进度覆盖掉。
await initStorage([SAVE_KEY,'terra-porcelain-journey-v5','terra-porcelain-challenge-v4','terra-sound-enabled','terra-lang','terra-changelog-seen','terra-tour-seen',SETTINGS_KEY]);
try{saved=JSON.parse(readStorage(SAVE_KEY)||readStorage('terra-porcelain-journey-v5')||readStorage('terra-porcelain-challenge-v4')||'null');}catch{}
let state=SculptureChallenge.restore(saved);
// 打开游戏先结算展示柜的离线收益；门槛不足时返回 null，不打扰玩家。
const pendingSettlement=state.collectOffline();
const world=createWorld($('world'));
const guidance=createGuidance($('world-wrap'),world);
let traveling=false;
// 参考图覆盖全部目标纹样：12 关的图案 + 体验课沿用的 5 个旧器形。
// 每张目标图按自己那一单的釉料材料号上色，不再随所在场景重画（换站不改色）。
const IMAGE_IDS=[...PRESETS.map(p=>p.id),...PATTERNS.map(p=>p.id)];
const presetImages=Object.fromEntries(IMAGE_IDS.map(id=>[id,thumbnail(createTarget(id),224,{background:false})]));
const decalImages=SCENES.map((_,i)=>decalImage(i));
let started=false,helpOpen=false,activeTask=null,nearest=null,previousTime=0,toastTimeout;
let clockAt=performance.now(),efficiencyRunning=false,kilnRunning=false,focused=document.hasFocus(),lastClockSave=0;
// 挂机判定：任何一次输入都算「在玩」，超时未输入就停表（V12.efficiency.idlePauseMs）
let lastInputAt=performance.now(),idleNow=false;
const noteInput=()=>{lastInputAt=performance.now();};
['pointerdown','pointermove','keydown','wheel','touchstart'].forEach(event=>window.addEventListener(event,noteInput,{passive:true,capture:true}));
const keys=new Set();let opening=null;
const sfx=createSfx(),music=createMusic();
const settings=readSettings(readStorage(SETTINGS_KEY));
sfx.setVolume(settings.effects/100);
music.setVolume(settings.music/100);
let soundEnabled=true;
try{soundEnabled=readStorage('terra-sound-enabled')!=='false';}catch{}
if(!soundEnabled)sfx.setEnabled(false);music.setEnabled(soundEnabled);
window.addEventListener('pointerdown',()=>{sfx.unlock();music.unlock();},{capture:true});
window.addEventListener('keydown',()=>{sfx.unlock();music.unlock();},{capture:true});
function save(){state.markSeen();writeStorage(SAVE_KEY,JSON.stringify(state.serialize()));}
function sound(kind,detail){sfx.play(kind,detail);}
function uiButton(target){const button=target?.closest?.('button, [role="button"]');if(!button||button.disabled||button.getAttribute('aria-disabled')==='true')return null;return button;}
let hoveredButton=null,pressedButton=null;
document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const button=uiButton(e.target);if(!button||button===hoveredButton||button.contains(e.relatedTarget))return;hoveredButton=button;sound('hover');},true);
document.addEventListener('pointerout',e=>{const button=uiButton(e.target);if(button&&hoveredButton===button&&!button.contains(e.relatedTarget))hoveredButton=null;},true);
document.addEventListener('pointerdown',e=>{if(e.button!==0)return;const button=uiButton(e.target);if(!button)return;pressedButton=button;sound('click');},true);
document.addEventListener('click',e=>{const button=uiButton(e.target);if(!button||button===pressedButton){pressedButton=null;return;}sound('click');},true);
// tone: 'deny' 拒绝/失败（柔和朱砂）、'ok' 成功（站色深底）、缺省中性（站色浅底）
function toast(message,tone=''){clearTimeout(toastTimeout);const el=$('toast');el.textContent=message;el.classList.toggle('deny',tone==='deny');el.classList.toggle('ok',tone==='ok');el.classList.add('show');toastTimeout=setTimeout(()=>{el.classList.remove('show');},4200);}
$('brand-mark').innerHTML=`<img src="${logoMark}" alt=""/>`;$('coin-icon').innerHTML=icon('coin');
$('sound-button').dataset.soundToggle='';
const toolbarLabels={'sound-button':'声音','settings-button':'设置','lang-toggle':'语言','rotate-button':'横屏','home-button':'回到开场'};
function updateSoundButtons(){document.querySelectorAll('[data-sound-toggle]').forEach(button=>{button.innerHTML=icon(soundEnabled?'sound':'muted');button.title=soundEnabled?'关闭声音':'开启声音';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(soundEnabled));if(button.id==='sound-button')labelToolbar(button.id);});}
document.addEventListener('click',e=>{if(!e.target.closest('[data-sound-toggle]'))return;soundEnabled=!soundEnabled;sfx.setEnabled(soundEnabled);music.setEnabled(soundEnabled);try{writeStorage('terra-sound-enabled',String(soundEnabled));}catch{}updateSoundButtons();if(soundEnabled)sound('tap');});
updateSoundButtons();
const stokeInputs=new Set();
function changeStoke(source,on){syncClocks();if(on&&state.kiln&&!helpOpen&&!document.hidden&&focused)stokeInputs.add(source);else stokeInputs.delete(source);state.setStoking(stokeInputs.size>0);updateKiln();}
function releaseStoke(){stokeInputs.clear();state.setStoking(false);}
const labels={};STATIONS.forEach((s,i)=>{const el=document.createElement('div');el.className='station-label';el.innerHTML=`<span class="station-num">${i+1}</span><span>${s.name}</span>${s.id==='kiln'?'<span class="kiln-small" id="kiln-small"></span>':''}`;$('station-labels').append(el);labels[s.id]=el;});
function syncClocks(now=performance.now()){
 const stamp=Math.max(clockAt,now),elapsed=stamp-clockAt;clockAt=stamp;
 if(efficiencyRunning)state.advanceEfficiency(elapsed);
 const before=state.kilnResult;if(kilnRunning)state.tick(elapsed/1000);
 const idle=stamp-lastInputAt>V12.efficiency.idlePauseMs;
 const policy=clockPolicy({started,helpOpen,hidden:document.hidden,focused,hasClay:state.hasClay,canWork:state.canWork,kind:activeTask?.kind,idle});
 if(idle!==idleNow){idleNow=idle;updateEfficiency();}
 efficiencyRunning=policy.efficiency;kilnRunning=policy.kiln;state.kilnPaused=!kilnRunning;
 // 复烧时 kilnResult 本来就非空，只有换了一个对象才算这一窑烧完（finishFiring 每次新建结果）。
 if(before!==state.kilnResult){stokeInputs.clear();announceKiln();}
}
// 限时不是固定五分钟：本单越难给得越长（见 workshop.js EFFICIENCY_LIMITS_MS）。
const efficiencyLimit=()=>state.efficiency?.limitMs||300000;
function efficiencyText(){
 if(state.freeRun)return '';
 const limit=efficiencyLimit(),cap=formatElapsed(limit);
 if(!state.hasClay)return `${Math.round(limit/60000)} 分钟内通过，订单收益 +20%`;
 if(!state.efficiency.eligible)return '下次领取新坯开始效率计时';
 if(state.efficiency.elapsedMs>limit)return `效率用时 ${formatElapsed(state.efficiency.elapsedMs)} · 超过 ${cap}，继续制作，原有收益保留`;
 if(idleNow||performance.now()-lastInputAt>V12.efficiency.idlePauseMs)return `效率用时 ${formatElapsed(state.efficiency.elapsedMs)} / ${cap} · 挂机中，计时暂停`;
 return `效率用时 ${formatElapsed(state.efficiency.elapsedMs)} / ${cap} · ${efficiencyRunning?'达标 +20%':'已暂停'}`;
}
function updateEfficiency(){const value=efficiencyText();document.querySelectorAll('[data-efficiency]').forEach(el=>{if(el.dataset.source!==value){el.dataset.source=value;el.textContent=value;}});}
function mountStationInfo(id,{showTimer=true}={}){
 activeTask.station=id;document.querySelectorAll('.task-header .task-efficiency').forEach(el=>el.remove());
 if(showTimer&&!state.freeRun){const timer=document.createElement('div');timer.className='efficiency-indicator task-efficiency';timer.dataset.efficiency='';document.querySelector('.task-header').append(timer);}
 const button=document.createElement('button');button.type='button';button.className='secondary-button station-upgrade-entry';button.textContent=`${WORKBENCHES[id].name} · Lv.${state.stationLevel(id)} · 查看升级预览`;button.onclick=()=>openUpgrades(id);($('task-body').querySelector('.editor-more')||$('task-body')).append(button);updateEfficiency();
}
// 兑换码（v1.2.4 第 7 项）：码表是 public/redeem-codes.json，开发直接改文件即可，界面只是入口。
function openRedeem(){
 if(!started)return;
 const used=state.redeemed.length?state.redeemed.join(' · '):'还没有兑换过。';
 taskShell('redeem','设置 · 兑换码','输入兑换码','活动码由工坊发放。一码一次，兑换后写进存档。',
  '<div class="redeem-box"><label class="redeem-label" for="redeem-input">兑换码</label><div class="redeem-row"><input id="redeem-input" type="text" maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="例如 PORCELAIN2024"><button class="primary-button" id="redeem-submit" type="button">兑换</button></div><p id="redeem-status" class="redeem-status" role="status" aria-live="polite"></p></div>',
  '已兑换：'+used);
 const input=$('redeem-input'),status=$('redeem-status'),button=$('redeem-submit');
 const submit=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  const result=await redeemCode(state,input.value);
  button.disabled=false;
  if(result.ok){
   status.textContent='兑换成功：'+result.granted.join('、');
   status.dataset.tone='good';
   input.value='';
   state.save?.();
   save();updateUI();sound('coin');toast('已兑换 '+(result.name||result.key),'ok');
  }else{
   status.textContent=result.reason;
   status.dataset.tone='bad';
  }
  updateEfficiency();
 };
 button.onclick=submit;
 input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();submit();}};
 input.focus();
}
function openUpgrades(initial){
 if(!started)return;if(!WORKBENCH_IDS.includes(initial))initial=state.nextStation()||'clay';
 taskShell('upgrades',`${state.sceneInfo.name} · 独立建设`,'升级你的工作台','悬停预览，点击选定，再确认升级。每个场景独立保存等级。','<div id="upgrade-content"></div><div class="efficiency-indicator" data-efficiency></div>');
 activeTask.upgrades=createUpgradesView($('upgrade-content'),{state,initial,onUpgrade(){save();sound('coin');updateUI();}});updateEfficiency();
}
$('upgrades-button').onclick=openUpgrades;
$('redeem-button').onclick=openRedeem;
function openShop(){
 if(!started)return;
 taskShell('shop','工坊 · 货架','工坊货架','一次性道具，买下后带在身上，下一次对应工序生效，用完即消失。','<div id="shop-content"></div>');
 activeTask.shop=createShopView($('shop-content'),{state,localize:L,onBuy(){save();sound('coin');updateUI();}});
}
$('shop-button').onclick=openShop;
// 相机模式：顶栏按钮和 / 键都进这里；拍照要等面板全关，否则截进去的是半透明的面板。
const camera=createCameraMode({
 world,
 isTouch:matchMedia('(pointer: coarse)').matches,
 onExit(){save();updateUI();},
 onCapture(){sound('shutter');},
});
function enterCamera(){
 if(!started||activeTask||helpOpen||isOverlayOpen($('task-overlay')))return;
 sound('click');camera.open();
}
$('photo-button').onclick=enterCamera;
function currentOrderLabel(){
 if(!state.hasClay&&!state.repaint&&state.phase!=='practice')return '非遗练习单';
 if(state.freeRun)return '自由创作';
 if(state.repaint)return '重做本站订单';
 if(state.experience||state.phase==='practice'||PRESETS.some(p=>p.id===state.choice))return '非遗体验课';
 return `第 ${state.orderLevel} 关 / ${ORDERS_PER_SCENE}`;
}
function updateUI(){
 const p=!state.hasClay&&!state.repaint&&state.phase!=='practice'?state.dailyLesson:state.preset,theme=state.sceneInfo;
 document.documentElement.style.setProperty('--scene-accent',theme.accent);document.documentElement.style.setProperty('--scene-light',theme.light);document.documentElement.style.setProperty('--xz-station',PLACES[state.scene]?.themeColor??PLACES[state.scene]?.color??theme.accent);world.setScene(state.scene);
 $('money').textContent=String(state.money);
 document.querySelector('.day-pill b').textContent=PLACES[state.scene].shortName;
 document.querySelector('.day-pill small').textContent=currentOrderLabel();
 const referenceCard=state.freeRun
  ?`<button class="reference-card free-reference" id="view-brief"><img src="${currentFreeImage(128)}" alt=""/><h3>${state.kilnResult&&!state.kiln?'自由创作已烧成':'自由创作中'}</h3></button>`
  :`<button class="reference-card" id="view-brief"><div class="reference-heading"><span>${currentOrderLabel()}</span><span>80% 通关</span></div><img src="${presetImages[p.id]}" alt="${L(p.name)}参考图"/><h3>${L(p.name)}</h3><p>${state.hasClay&&!state.experience?'60% 起奖励 · 正式挑战首通 +60 币':'练习可获硬币 · 文物挑战推进进度'}</p><div class="efficiency-indicator" data-efficiency></div><span class="reference-link">${state.hasClay?'查看当前作品 ↗':'选择练习或挑战 ↗'}</span></button>`;
 document.querySelector('.commissions').innerHTML=`<div class="scene-heading"><span>瓷器之旅 · ${state.scene+1} / 4</span><h2 title="${theme.name}">${PLACES[state.scene].shortName}</h2></div><div class="scene-path">${SCENES.map((s,i)=>`<span class="${i===state.scene?'current':''} ${state.hasCompletedScene(i)?'done':''}" title="${s.name}">${state.hasCompletedScene(i)?'✓':String(i+1).padStart(2,'0')}</span>`).join('')}</div>${referenceCard}<div class="preset-path">${patternsOfScene(state.scene).map(d=>`<div class="preset-step ${d.level===state.level+1?'current':''} ${state.sceneResults.some(r=>r.level===d.level)?'passed':''}" title="第 ${d.level} 关：${L(d.name)}"><img src="${presetImages[d.id]}" alt="${L(d.name)}"/><span>${state.sceneResults.some(r=>r.level===d.level)?'✓':d.level}</span></div>`).join('')}</div><button class="decal-goal" id="open-journey"><img src="${decalImages[state.scene]}" alt="${theme.decal}纹样"/><div><small>本场景题签 · ${V12.signTiers[0].price} 币起</small><b>${theme.decal}</b><span>${state.phase==='decal'?'已购题签 · 前往落签':state.isCollected()?'已落签':state.signTier()?'已购题签':`${state.scenePassed}/${ORDERS_PER_SCENE} 关 · ${state.money}/${V12.signTiers[0].price} 币`}</span></div><span>↗</span></button><button class="collection-link" id="view-cabinet">本站展示柜 <b>${state.cabinetOf(state.scene).slots.filter(Boolean).length} / ${state.cabinetOpenSlots(state.scene)} 格</b></button><button class="collection-link" id="view-atlas">瓷器图鉴 <b>${unlockedCount(state.pieces)} / ${ATLAS_PAGES.length}</b></button><button class="collection-link" id="view-album">作品相册 <b>${state.albumEntries({scene:state.scene}).length} 件</b></button>`;
 $('view-brief').onclick=routeTask;$('open-journey').onclick=openJourney;$('view-cabinet').onclick=openCabinet;$('view-atlas').onclick=openAtlas;$('view-album').onclick=()=>{albumReturn=null;freeReturn=null;openAlbum({scope:'scene',filter:'all',open:null});};
 for(const station of STATIONS){const el=labels[station.id];el.querySelector('.station-level')?.remove();const badge=document.createElement('span');badge.className='station-level';badge.textContent=`Lv.${station.id==='cabinet'?state.cabinetOf(state.scene).level:state.stationLevel(station.id)}`;el.append(badge);}
 tutorialKey='';updateTutorial();updateEfficiency();$('app').dataset.scene=String(state.scene+1);$('app').dataset.phase=state.phase;updateQuestRail(state,{openStation,routeTask,closeTask,toast,retryOrder:result=>state.collectClay(PRESETS.some(p=>p.id===result.design)?{lesson:result.design}:{level:result.level})});save();
}
let tutorialKey='';
function tutorialGate(station){if(state.allowsStation(station))return true;toast(state.tutorialStep.copy,'deny');return false;}
let learningTarget=null;
function updateTutorial(){
 const step=state.tutorialStep;
 const blocked=!started||helpOpen||isOverlayOpen($('welcome'))||isOverlayOpen($('changelog-overlay'))||document.body.classList.contains('tour-on')||camera.active;
 const panel=blocked?'blocked':(activeTask?.kind||null);
 let hint=blocked?null:learningHint(state,{panel,station:activeTask?.station,noviceEnabled:coachEnabled()});
 if(hint?.id==='unlocked'){
  state.learning.free.unlocked=true;
  save();
  toast(L({zh:'自由创作已解锁。到取泥台选择「自由创作 · 空白坯」。',en:'Free creation unlocked. Choose Free creation · Blank clay at the clay station.'}),'ok');
  hint=null;
 }
 const targets=hint?.target?[...document.querySelectorAll(hint.target)].filter(el=>el.offsetParent!==null):[];
 const shortcut=!panel&&!targets.length&&hint?.target?document.querySelector(hint.target):null;
 if(!targets.length&&!shortcut)hint=null;
 const key=[step?.id,panel,activeTask?.station,started,inputMode,getLang(),hint?.id,coachEnabled()].join('|');
 if(key===tutorialKey&&learningTarget===(targets[0]||null))return;
 learningTarget=targets[0]||null;
 tutorialKey=key;
 save();
 $('app').dataset.tutorial=step?.id||'';
 for(const [id,label] of Object.entries(labels))label.classList.toggle('tutorial-target',!!step&&coachEnabled()&&id===state.nextStation());
 // 全游戏只有一个引导出口：世界里是左下角教练卡，面板里收成正文顶部一条提示。
 if(hint){
  renderLearningCoach({hint,targets,panel,L,onOpen:shortcut?()=>shortcut.click():null,onAction:skip=>{
   const progress=state.learning[hint.section];
   if(skip)progress.skipped=true;
   else progress[hint.id==='freeAlbum'?'album':hint.id]=true;
   if(!skip&&hint.id==='story')progress.atlas=true;
   if(!skip&&hint.id==='freeAlbum')state.learning.novice.album=true;
   save();
   tutorialKey='';
   updateTutorial();
  }});
  return;
 }
 renderCoach({step:blocked?null:panelStep(panel,activeTask?.station,step),panel,touch:touchUI(),onBegin:()=>{if(state.skipWalkthrough()){save();updateTutorial();openSupply();}}});
}
function cleanupTask(){releaseStoke();activeTask?.editor?.finish();activeTask?.preview?.dispose();activeTask?.cityMap?.dispose();activeTask?.upgrades?.dispose();activeTask?.shop?.dispose();}
function syncPanelOpen(){
 const open=isOverlayOpen($('task-overlay'))||isOverlayOpen($('help-overlay'))||isOverlayOpen($('changelog-overlay'));
 const root=document.documentElement;
 if(open)root.dataset.panelOpen='1';else root.removeAttribute('data-panel-open');
}
function taskShell(kind,eyebrow,title,description,body,footer=(touchUI()?'进度自动保存。':'进度自动保存。按 Esc 返回工坊。')){
 syncClocks();cleanupTask();document.querySelector('.task-header .task-efficiency')?.remove();joyEnd();$('close-task').setAttribute('aria-label','关闭面板');activeTask={kind};world.setInteractionEnabled(false);keys.clear();clearTimeout(toastTimeout);$('toast').classList.remove('show');const reopened=isOverlayOpen($('task-overlay'));openOverlay($('task-overlay'));if(reopened&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const shell=document.querySelector('.task-panel');shell.style.animation='none';void shell.offsetWidth;shell.style.animation='';}document.querySelector('.task-panel').classList.toggle('atlas-panel',kind==='citymap'||kind==='travel');document.querySelector('.task-panel').classList.toggle('wide-panel',['supply','editor','kiln','upgrades','result','brief','journey','decal','crafted','collection','citymap','travel','shop'].includes(kind));
 document.querySelector('.task-panel').dataset.panel=kind;
 $('task-eyebrow').textContent=eyebrow;$('task-title').textContent=title;$('task-description').textContent=description;$('task-body').innerHTML=body;tutorialKey='';$('task-footer').innerHTML=footer+'<button type="button" id="task-help" class="secondary-button">玩法说明</button>';$('task-help').onclick=()=>showHelp();const actionRow=$('task-body').querySelector('.task-action-row');if(actionRow)$('task-footer').prepend(actionRow);document.querySelector('.task-panel').scrollTop=0;$('close-task').focus({preventScroll:true});syncPanelOpen();syncClocks();updateEfficiency();save();
}
function closeTask(){const settingsClosed=activeTask?.kind==='settings';syncClocks();releaseStoke();cleanupTask();state.endStation();activeTask=null;keys.clear();closeOverlay($('task-overlay'));syncPanelOpen();syncClocks();updateUI();if(settingsClosed)$('settings-button').focus({preventScroll:true});flushSettlement();}
$('close-task').onclick=closeTask;
function routeTask(){if(!state.hasClay&&!state.repaint&&state.phase!=='practice'&&state.allowsStation('clay'))openSupply();else openBrief();}
function closeLightbox(dialog){
 const finish=()=>{dialog.close();dialog.remove();};
 if(dialog.classList.contains('is-closing'))return;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
 dialog.classList.add('is-closing');
 setTimeout(finish,OVERLAY_MS);
}
function openRefLightbox(){
 if(document.querySelector('.ref-lightbox'))return;
 const p=state.preset,dialog=document.createElement('dialog');
 dialog.className='ref-lightbox';dialog.setAttribute('aria-label','订单参考图');
 dialog.innerHTML=`<figure><canvas width="640" height="640" aria-hidden="true"></canvas><figcaption>${L(p.name)} · 点击任意处关闭</figcaption></figure>`;
 drawSculpture(dialog.querySelector('canvas'),state.target,{background:false});
 dialog.addEventListener('click',()=>closeLightbox(dialog));
 dialog.addEventListener('cancel',event=>{event.preventDefault();closeLightbox(dialog);});
 dialog.addEventListener('close',()=>dialog.remove());
 document.body.append(dialog);dialog.showModal();
}
// 作品放大：相册与展示柜复用同一套 dialog（和订单参考图同一个框）。
function openPieceLightbox(entry){
 if(document.querySelector('.ref-lightbox'))return;
 const dialog=document.createElement('dialog');
 dialog.className='ref-lightbox piece-lightbox';dialog.setAttribute('aria-label','放大查看作品');
 dialog.innerHTML=`<figure><img src="${pieceImage(entry,640,{smooth:false})}" alt=""/><figcaption>${escapeAlbumText(albumTitle(entry))} · ${L(SCENES[entry.scene].name)} · ${albumDate(entry.at)} · 点击任意处关闭</figcaption></figure>`;
 dialog.addEventListener('click',()=>closeLightbox(dialog));
 dialog.addEventListener('cancel',event=>{event.preventDefault();closeLightbox(dialog);});
 dialog.addEventListener('close',()=>dialog.remove());
 document.body.append(dialog);dialog.showModal();
}
function currentFreeImage(size){
 return thumbnail(state.piece.pixels,size,{background:false,glaze:state.piece.glaze,variant:state.kilnResult?.variant});
}
function openBrief(){
 if(!state.canWork){openJourney();return;}
 // 自由创作没有订单：不说参考图、不说 80% 通关，只交代这一件怎么算完成。
 if(state.freeRun){
  const done=!!state.kilnResult&&!state.kiln;
  const body=`<div class="brief-pair free-brief-preview"><figure><span class="board-label">${done?'已烧成的作品':'当前作品'}</span><img src="${currentFreeImage(448)}" alt="当前作品"/></figure></div><div class="brief-rules"><span><b>烧成自动入册</b>出窑后自动收进作品相册，并摆到本站展示柜第四层。</span></div><div class="task-action-row"><button class="primary-button" id="brief-done">${done?'查看作品相册':'继续制作'} <span>→</span></button></div>`;
  taskShell('brief',state.sceneInfo.name,'自由创作',done?'作品已收进相册与展示柜。':'塑成什么样、画成什么样，你自己定。',body);
  $('brief-done').onclick=done?()=>openAlbum({scope:'scene',filter:'all',open:state.freeRun?.workId??null}):closeTask;
  return;
 }

 const p=state.preset;taskShell('brief',`${state.sceneInfo.name} · ${currentOrderLabel()} · 尝试 ${state.attempt}`,L(p.name),L(p.task),`<div class="brief-pair"><figure><span class="board-label">${state.hasClay?'你正在制作的瓷泥':'初始瓷泥'}</span><img src="${thumbnail(state.piece.pixels,448,{background:false})}" alt="当前瓷泥"/><figcaption>${state.hasClay?'保留当前作品，继续完善。':'到取泥台领取一整块瓷泥。'}</figcaption></figure><div class="brief-arrow">→</div><figure><span class="board-label">订单参考图</span><img src="${presetImages[p.id]}" alt="${L(p.name)}"/><figcaption>对照形状与釉色装饰，自由制作。</figcaption></figure></div><div class="brief-rules"><span><b>达到 80% 通关</b>未通过则重试本关，已获得硬币保留。</span><span><b>200 币起购买题签</b>解锁本站半数图鉴后即可落签。档位决定本站展示柜能升到几层、离线收益拿几倍。</span></div><div class="task-action-row"><button class="primary-button" id="brief-done">${state.hasClay?'继续制作':'去领取瓷泥'} <span>→</span></button></div>`);
 // 自由创作的器型参考放在塑形这一步挑（取泥台只发空白泥胚）：这里还能换成别的器型或继续做空白器。

 $('brief-done').onclick=closeTask;
 if(state.hasClay&&!state.tutorialStep){
  const choose=document.createElement('button');choose.type='button';choose.className='secondary-button';
  choose.textContent='选择练习或挑战';choose.onclick=openSupply;
  $('brief-done').before(choose);
 }
}
async function prepareScene(index){
 if(traveling||!state.canSelectScene(index))return false;traveling=true;syncClocks();releaseStoke();
 const curtain=started?$('travel-curtain'):null;let curtainAt=0;
 if(curtain){curtainAt=performance.now();curtain.hidden=false;void curtain.offsetWidth;curtain.classList.add('is-on');}
 try{if(!await world.setScene(index,{force:!!world.loadError})){toast('场景加载失败，请重试。','deny');return false;}if(!state.selectScene(index))return false;music.setScene(index);updateUI();save();return true;}
 finally{
  // 让过渡至少停 420ms，加载很快时也不闪一下就走。
  if(curtain){const wait=Math.max(0,420-(performance.now()-curtainAt));if(wait)await new Promise(r=>setTimeout(r,wait));curtain.classList.remove('is-on');setTimeout(()=>{if(!traveling)curtain.hidden=true;},300);}
  traveling=false;syncClocks();
 }
}
async function enterGame(index=state.scene){if(!await prepareScene(index))return false;heroCarousel?.pause();started=true;world.resize();schedulePreload(state.scene);showSettlementOnce();if(openInitialOrder(state.tutorialStep?.id))routeTask();else if(started&&!activeTask)maybeStartSpotlight();return true;}
// 结息卡只在本次会话第一次进世界时弹一次；当时若有面板开着（委托说明等），等关掉再弹，不吞掉。
let settlementShown=false, settlementQueued=false;
function showSettlementOnce(){
 if(settlementShown)return;settlementShown=true;
 if(!pendingSettlement)return;
 save();
 setTimeout(()=>{if(!started)return;if(activeTask){settlementQueued=true;return;}openSettlement(pendingSettlement);},360);
}
function flushSettlement(){if(!settlementQueued)return;settlementQueued=false;if(started&&!activeTask)openSettlement(pendingSettlement);}
// 首站进入后串行补齐其余站点的几何分块：切站时不再等下载，也避免多站并发注入。
let preloaded=false;
function schedulePreload(activeIndex){
 if(preloaded||!isPackedSceneMode())return;preloaded=true;
 const ids=PLACES.map((place,i)=>i===activeIndex?'':place.id).filter(Boolean);
 const run=()=>{void preloadSites(ids);};
 if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:2500});else setTimeout(run,900);
}

$('map-button').onclick=()=>openCityMap();
$('reset-view').onclick=()=>{if(started&&!activeTask&&!helpOpen)world.resetView();};
function showHelp(section=null){syncHelpUnlock();syncClocks();releaseStoke();activeTask?.editor?.finish();helpOpen=true;world.setInteractionEnabled(false);keys.clear();openOverlay($('help-overlay'));$('help-overlay').querySelector('.reader-body').scrollTop=0;if(section){section.focus({preventScroll:true});section.scrollIntoView({block:'nearest'});}else $('help-done').focus({preventScroll:true});syncPanelOpen();syncClocks();updateEfficiency();save();}
function hideHelp(){syncClocks();helpOpen=false;closeOverlay($('help-overlay'));syncPanelOpen();keys.clear();syncClocks();updateEfficiency();}
$('close-help').onclick=hideHelp;$('help-done').onclick=hideHelp;
$('replay-free-learning').onclick=()=>{
 const reminderSeen=state.learning.free.unlocked;
 state.learning.free=restoreLearning().free;
 state.learning.free.unlocked=reminderSeen||state.freeUnlocked;
 if(state.freeRun&&state.kilnResult)state.learning.free.fired=true;
 save();
 hideHelp();
 tutorialKey='';
 updateTutorial();
 if(!activeTask&&!state.freeRun&&state.freeUnlocked)toast(L({zh:'到取泥台选择「自由创作 · 空白坯」，即可重看引导。',en:'Choose Free creation · Blank clay at the clay station to replay the guide.'}),'ok');
};
$('replay-tutorial').onclick=()=>{setMoreMenu(false);if(helpOpen)hideHelp();else if(activeTask)closeTask();enableCoach();const step=state.restartTutorial();tutorialKey='';updateTutorial();startSpotlight({onDone:()=>toast(step?`教学已重开：${step.title}`:'教学已重开。')});};
// 顶栏 ⋯ 菜单：低频入口（设置/帮助/更新/语言/横屏/声音）收在这里，顶栏只留地图与升级。
const moreMenu=$('more-menu'),moreButton=$('more-button');
const helpDisclosure=$('help-disclosure'),helpMenuButton=$('help-menu-button'),helpSubmenu=$('help-submenu');
let moreOpen=false,helpPinned=false;
function syncHelpUnlock(){
 const unlocked=state.freeUnlocked;
 $('free-mode-intro').disabled=!unlocked;
 $('free-mode-lock').hidden=unlocked;
 $('replay-free-learning').disabled=!unlocked;
}
function setHelpMenu(open){
 helpSubmenu.hidden=!open;
 helpMenuButton.setAttribute('aria-expanded',String(open));
 if(!open)helpPinned=false;
}
function setMoreMenu(open){
 if(open===moreOpen)return;
 moreOpen=open;
 moreButton.setAttribute('aria-expanded',String(open));
 if(open){syncHelpUnlock();openOverlay(moreMenu);}
 else{setHelpMenu(false);closeOverlay(moreMenu);}
}
helpDisclosure.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')setHelpMenu(true);});
helpDisclosure.addEventListener('pointerleave',event=>{
 if(event.pointerType==='mouse'&&!helpPinned&&!helpSubmenu.contains(document.activeElement))setHelpMenu(false);
});
helpDisclosure.addEventListener('focusout',event=>{
 if(!helpPinned&&!helpDisclosure.contains(event.relatedTarget)&&!helpDisclosure.matches(':hover'))setHelpMenu(false);
});
helpMenuButton.onclick=()=>{const open=!helpPinned;setHelpMenu(open);helpPinned=open;};
$('help-menu-guide').onclick=()=>{setMoreMenu(false);showHelp();};
$('free-mode-intro').onclick=()=>{setMoreMenu(false);showHelp($('help-free-intro'));};
moreButton.onclick=()=>setMoreMenu(!moreOpen);
moreMenu.addEventListener('click',event=>{if(event.target.closest('#settings-button,#rotate-button,#replay-tutorial,#redeem-button'))setMoreMenu(false);});
document.addEventListener('click',event=>{if(!event.target.closest('.top-actions'))setMoreMenu(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&moreOpen){if(!helpSubmenu.hidden){setHelpMenu(false);helpMenuButton.focus();}else{setMoreMenu(false);moreButton.focus();}event.stopPropagation();}},true);
const CHANGELOG_SEEN_KEY='terra-changelog-seen';
const changelogSections=parseChangelog(rawChangelog);
let changelogOpen=false;
function readSeenVersion(){return readStorage(CHANGELOG_SEEN_KEY)||null;}
function markSeenVersion(version){if(version)writeStorage(CHANGELOG_SEEN_KEY,version);}
function renderChangelog(){
 const body=$('changelog-body');body.replaceChildren();
 if(!changelogSections.length){const empty=document.createElement('p');empty.textContent='暂无更新说明。';body.append(empty);return;}
 // 「作者说」不是版本段：单独拎出来吸顶，滚多远都在最上面。
 const pinned=changelogSections.filter(section=>section.version==='作者说');
 const versions=changelogSections.filter(section=>section.version!=='作者说');
 for(const section of pinned){
  const card=document.createElement('section');card.className='changelog-pin';
  const heading=document.createElement('h3');heading.textContent=section.version;card.append(heading);
  card.append(renderChangelogItems(section.items));body.append(card);
 }
 for(const section of versions){
  const heading=document.createElement('h3');heading.textContent=[section.version,section.date].filter(Boolean).join(' · ');body.append(heading);
  body.append(renderChangelogItems(section.items));
 }
}
function renderChangelogItems(items){
 const list=document.createElement('ul');
 for(const item of items){const li=document.createElement('li');li.textContent=item;list.append(li);}
 return list;
}
function openChangelog(){
 if(activeTask)return;
 renderChangelog();$('changelog-overlay').querySelector('.reader-body').scrollTop=0;changelogOpen=true;helpOpen=true;releaseStoke();world.setInteractionEnabled(false);keys.clear();
 openOverlay($('changelog-overlay'));$('changelog-done').focus({preventScroll:true});syncClocks();updateEfficiency();
}
function hideChangelog(){
 changelogOpen=false;helpOpen=false;closeOverlay($('changelog-overlay'));markSeenVersion(latestVersion(changelogSections));keys.clear();syncClocks();updateEfficiency();
}
function maybeShowChangelog(){
 const latest=latestVersion(changelogSections);if(!latest)return;
 const seen=readSeenVersion();if(seen===latest)return;
 if(seen===null){markSeenVersion(latest);return;}
 openChangelog();
}
$('changelog-button').onclick=openChangelog;$('close-changelog').onclick=hideChangelog;$('changelog-done').onclick=hideChangelog;
$('welcome').addEventListener('click',event=>{if(event.target.closest('[data-changelog-open]'))openChangelog();});
function openEditor(station){
 if(!state.canWork){openJourney();return;}
 if(nearest?.id!==station)return;
 if(!state.hasClay){toast('请先到取泥台领取瓷泥。','deny');return;}
 const lock=state.stationLock(station);
 if(lock){toast({clay:'先到取泥台领取瓷泥。',fired:'瓷器已经烧成，请前往交付台。',firing:'作品正在烧制，请返回窑炉。',shape:'先到塑形台完成制胚，再上色。'}[lock]||state.tutorialStep?.copy||'这一步还不能进行。','deny');return;}
 if(!state.startStation(station))return;
 const setup={wheel:{mode:'push',name:'粗塑成形',title:'用双手推压瓷泥',description:'沿参考轮廓推压或拉伸瓷泥，做出器形。',tool:'✋ 推压瓷泥 · 宽手掌',min:V12.handRadius.min,max:V12.handRadius.max,size:V12.handRadius.default,note:'这里只能推压塑形，现有颜色会随瓷泥一起移动。雕刻和上色请去对应工作台。'},carve:{mode:'cut',name:'细节雕刻',title:'刻去多余的瓷泥',description:'拖动刻刀去除多余瓷泥，对照右侧图片修整轮廓。刻多了可以撤销。',tool:'✂ 雕刻 · 刻刀',min:1,max:14,size:4,note:'这里只能去除瓷泥。推压造型请去塑形台，绘制颜色请去上色台。'},paint:{mode:'paint',name:'手绘上色',title:'给瓷坯上色',description:'选择颜色，在瓷器表面拖动画笔。上色只改变颜色，不改变轮廓。',tool:'● 上色 · 画笔',min:1,max:16,size:5,note:'这里只能绘画。切去瓷泥请去雕刻台，改变造型请去塑形台。'}}[station];
 // 一级泥是竖长泥柱：这条提示放右栏折叠区，不进上方描述。
 if(station==='wheel'&&state.stationLevel('clay')<=1)setup.note='一级泥是竖长泥柱：先从两边往外推，把器形推出来；单边定形之后再开对称。'+setup.note;
 // 上色台只有一次：烧成之后不再开（stationLock 的 fired 挡在前面）。
 const p=state.preset;
 // 色板 = 这一单目标里真正出现的材料：任一笔都画得出来，也不会给出目标里没有的颜色。
 // 自由创作的器型参考放在塑形这一步挑（取泥台只发空白泥胚）：这里还能换成别的器型或继续做空白器。
 const freePicks=state.freeRun&&(station==='wheel'||station==='carve')?state.freeForms():[];
 const freePickMarkup=freePicks.length?`<div class="free-form-row"><span class="palette-label">器型参考</span><div class="free-forms">${[{id:'',name:{zh:'空白（自己塑）',en:'Blank'}},...freePicks].map(f=>{const on=(state.freeForm||'')===f.id;return `<button type="button" class="free-form${on?' on':''}" data-free-pick="${f.id}" aria-pressed="${on}">${L(f.name)}</button>`;}).join('')}</div><p class="free-form-note">开始塑形后，切换参考线会保留当前泥胚。</p></div>`:'';
 const palette=station==='paint'?(state.freeRun?FREE_PALETTE:paletteForTarget(state.target)):[];
 const paintDefault=palette.find(m=>m.index>1)?.index??palette[0]?.index??1;
 const paintDefaultName=palette.find(m=>m.index===paintDefault)?.name.zh??'';
  // 透明釉只换一个名字，不换数据：写进釉层的仍是本站釉色那一号（不给一处显示加第二种釉层状态）。
 const paintMarkup=station==='paint'?`<div class="palette-label">选择颜色</div><output id="paint-coverage" role="status"></output><div class="paint-colors" role="group" aria-label="彩料与瓷白">${palette.map(m=>`<button type="button" class="paint-color ${m.index===paintDefault?'selected':''}" data-color="${m.index}" style="--paint:${m.hex}" title="${m.name.zh}" aria-label="${m.name.zh}" aria-pressed="${m.index===paintDefault}"><span></span></button>`).join('')}</div><span class="color-name" id="color-name">${paintDefaultName}</span><div class="palette-label">绘画工具</div><div class="paint-tools" role="group" aria-label="绘画工具">${PAINT_TOOLS.map(t=>`<button type="button" class="paint-tool ${t.id==='brush'?'selected':''}" data-paint-tool="${t.id}" data-kind="${t.kind}" aria-pressed="${t.id==='brush'}">${t.zh}${t.tier>state.stationLevel('paint')?`<span class="paint-tool-tier">Lv${t.tier}</span>`:''}</button>`).join('')}</div>`:'';
 taskShell('editor',`${currentOrderLabel()} · ${setup.name} · 尝试 ${state.attempt}`,setup.title,setup.description,`<div class="editor-layout"><section class="work-area"><div class="board-top"><span class="board-label">你的瓷泥 · 正面</span><span id="work-status">已保存</span></div>${freePickMarkup}<div class="sculpt-canvas-wrap"><canvas id="sculpt-canvas" width="560" height="560" tabindex="0" aria-label="${setup.name}. Drag to ${setup.mode==='push'?'push clay':setup.mode==='cut'?'cut clay':'paint clay'}. Compare with the separate reference picture."></canvas><span class="canvas-corner">亲手制作</span><button type="button" class="canvas-zoom" id="canvas-zoom" aria-label="复位画布缩放">1.0× · 滚轮放大</button></div></section><aside class="editor-reference"><div class="editor-views"><figure class="ref-zoom" role="button" tabindex="0" aria-label="放大查看${state.freeRun?'器型参考':'订单参考图'}：${L(p.name)}"><figcaption>${state.freeRun?'器型参考':'订单参考图'}</figcaption><canvas id="editor-target" class="target-preview" width="224" height="224" aria-hidden="true"></canvas><span class="ref-zoom-hint">点击放大</span></figure>${touchUI()?'<figure class="loupe-preview" data-tool="' + setup.mode + '"><figcaption>放大镜</figcaption><canvas class="tool-loupe" id="tool-loupe" width="192" height="192" aria-hidden="true"></canvas></figure>':''}</div><details class="editor-more"><summary>工具说明</summary>${state.freeRun?'':`<h3>${L(p.name)}</h3><p>${L(p.task)}</p>`}<div class="maker-tip station-note"><b>${setup.name}</b><p>${setup.note}</p></div><p class="guide-note" id="tool-hint">对照参考图，观察形状与花纹。</p></details><div class="editor-tools"><div class="tool-row"><span class="station-tool" data-station-tool="${setup.mode}">${setup.tool}</span><button class="small-tool" id="undo-stroke" title="撤销" aria-label="Undo stroke">↶</button><button class="small-tool" id="redo-stroke" title="Redo stroke" aria-label="Redo stroke">↷</button></div><div class="brush-row"><label for="brush-size">${setup.mode==='push'?'手掌宽度':'工具大小'}</label><input type="range" id="brush-size" min="${setup.min}" max="${setup.max}" value="${setup.size}"/><output id="brush-size-value">${setup.size}</output><span class="station-only">${setup.mode==='push'?'仅用于粗塑':'本站专用工具'}</span></div>${paintMarkup}</div></aside></div><div class="editor-bottom"><button class="primary-button" id="save-editor">保存并离开 <span>→</span></button><span>${state.freeRun?'烧成后自动收进相册。':'完成制作后先到窑炉烧制，再到交付台评分。'}</span></div>`, editorHints());
 // F″：说明收进右栏折叠区，画布优先。
 const more=$('task-body').querySelector('.editor-more');
 if(more){
  const desc=$('task-description'),body=document.createElement('div');body.className='brief-body';
  if(desc?.textContent){const copy=document.createElement('p');copy.className='brief-desc';copy.textContent=desc.textContent;body.append(copy);desc.textContent='';}
  const summary=more.querySelector('summary');summary.textContent='制作要求 · 参考与说明';summary.after(body);more.open=state.level===0;
 }
const saveEditorBtn=$('save-editor');
if(saveEditorBtn&&$('task-footer')){$('task-footer').prepend(saveEditorBtn);}
syncPanelOpen();
 drawSculpture($('editor-target'),state.target,{background:false});requestAnimationFrame(sizeEditor);
 const refZoom=$('task-body').querySelector('.ref-zoom');if(refZoom){const zoom=()=>openRefLightbox();refZoom.onclick=zoom;refZoom.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();zoom();}};}
const editor=attachEditor($('sculpt-canvas'),state,{mode:setup.mode,defaultColor:paintDefault,loupe:$('tool-loupe'),zoomChip:$('canvas-zoom'),canInteract:()=>focused&&!document.hidden&&!helpOpen,onHint:message=>{if($('tool-hint').textContent!==message)$('tool-hint').textContent=message;},onChange:()=>{$('work-status').textContent='正在制作…';sfx.shape(setup.mode);tickShape();},onFinish:()=>{updatePaintCoverage();$('work-status').textContent='已保存';sfx.shape(null);save();refreshSteps(state);},defaults:{guides:true,symmetric:!(station==='wheel'&&state.stationLevel('clay')<=1)}});activeTask.editor=editor;activeTask.station=station;editor.setRadius(setup.size);
 const formButtons=[...$('task-body').querySelectorAll('[data-free-pick]')];
 for(const button of formButtons)button.onclick=()=>{
  const form=button.dataset.freePick||null;
  if(form===state.freeForm)return;
  editor.finish();
  if(!state.setFreeForm(form))return;
  for(const option of formButtons){
   const active=option===button;
   option.classList.toggle('on',active);option.setAttribute('aria-pressed',String(active));
  }
  if(refZoom)refZoom.setAttribute('aria-label',form?`放大查看器型参考：${L(designById(form)?.name)}`:'放大查看器型参考');
  drawSculpture($('editor-target'),state.target,{background:false});
  editor.render();
  save();
 };
 function updatePaintCoverage(){
  const label=$('paint-coverage');
  if(!label)return;
  const percent=Math.floor(state.paintCoverage*1000)/10;
  const ready=state.hasAppliedPaint;
  // 自由创作没有目标纹样可比，只报「画没画」，不给覆盖率。
  if(state.freeRun){label.textContent=getLang()==='en'?`Free study · ${ready?'ready to fire':'paint whatever you like'}`:`自由创作 · ${ready?'画完就可以入窑':'想画什么就画什么'}`;return;}
  label.textContent=getLang()==='en'?`Pattern coverage ${percent}% · ${ready?'Ready to fire':'Apply paint to unlock the kiln'}`:`纹样覆盖 ${percent}% · ${ready?'可入窑':'上色后可入窑'}`;
 }
 updatePaintCoverage();
  // 实时形状分（E017）：节流 200ms，别让玩家推完一整套还不知道差多少。
  // 自由创作不评形状：没有参考轮廓可比，这一格干脆不出现。
  const shapeReadout=document.createElement('div');
  shapeReadout.className='shape-readout';
  shapeReadout.innerHTML='<span>形状</span><b>—</b>';
  if(!state.freeRun)(document.querySelector('.brush-row')||document.querySelector('.editor-tools')||document.querySelector('.editor-more')||document.querySelector('.editor-panel'))?.append(shapeReadout);
  let shapeAt=0;
  function tickShape(){
    if(state.freeRun)return;
    const now=performance.now();
    if(now-shapeAt<200)return;
    shapeAt=now;
    const shape=compareSculpture(state.piece.pixels,state.target).shape;
    shapeReadout.querySelector('b').textContent=shape.toFixed(1)+'%';
    shapeReadout.classList.toggle('near',shape>=70);
  }
  tickShape();
 document.querySelectorAll('[data-color]').forEach(b=>{b.onclick=()=>{const value=Number(b.dataset.color);editor.setColor(value);document.querySelectorAll('[data-color]').forEach(c=>{const on=c===b;c.classList.toggle('selected',on);c.setAttribute('aria-pressed',String(on));});$('color-name').textContent=b.getAttribute('aria-label')||'';};});
 document.querySelectorAll('[data-paint-tool]').forEach(b=>{b.onclick=()=>{const id=b.dataset.paintTool,kind=b.dataset.kind,need=paintToolTier(id);if(need>state.stationLevel('paint')){toast(`${paintTool(id).zh} 要上色台 Lv${need}，先升级上色台。`,'warn');return;}if(kind==='modifier'){const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));b.classList.toggle('selected',on);if(id==='mirror')editor.setOption('mirror',on);else editor.setRepeat(on?6:0);return;}document.querySelectorAll('[data-paint-tool]').forEach(o=>{if(o.dataset.kind==='modifier')return;const active=o===b;o.classList.toggle('selected',active);o.setAttribute('aria-pressed',String(active));});editor.setShape(kind==='free'?null:kind);$('tool-hint').textContent=kind==='free'?'按住拖动，按笔刷大小上色。':`在瓷器上拖出一笔${paintTool(id).zh}，松手才上色。`;};});
 bindBrushSize($('brush-size'),editor);$('undo-stroke').onclick=()=>{editor.undo();refreshSteps(state);};$('redo-stroke').onclick=()=>{editor.redo();refreshSteps(state);};$('save-editor').onclick=closeTask;
 const toggles=document.createElement('div');toggles.className='editor-assists';const settings=[['guides','参考线',true,true],...(station==='wheel'?[['symmetric','对称塑形',state.stationLevel('clay')>1,true]]:[]),...(station==='carve'?[['protect','轮廓保护',true,state.stationLevel('carve')>=2]]:[]),...(station==='paint'?[]:[])];
 toggles.innerHTML=settings.map(([name,label,checked,enabled])=>`<label><input type="checkbox" data-assist="${name}" ${checked?'checked':''} ${enabled?'':'disabled'}/> ${label}${enabled?'':' · 升级解锁'}</label>`).join('');(document.querySelector('.editor-tools')||document.querySelector('.editor-more')).append(toggles);toggles.querySelectorAll('input').forEach(input=>{input.onchange=()=>{if(input.dataset.assist==='repeat')editor.setRepeat(input.checked?6:0);else editor.setOption(input.dataset.assist,input.checked);};});mountStationInfo(station);
}

const KILN_ARC=a=>-120+a*240;
const kilnPoint=(angle,r)=>{const rad=angle*Math.PI/180;return [110+r*Math.sin(rad),114-r*Math.cos(rad)];};
function kilnArc(from,to,r0,r1){const [x0,y0]=kilnPoint(from,r0),[x1,y1]=kilnPoint(to,r0),[x2,y2]=kilnPoint(to,r1),[x3,y3]=kilnPoint(from,r1);const large=Math.abs(to-from)>180?1:0;return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r0} ${r0} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r1} ${r1} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;}
function openKiln(){
 if(!tutorialGate('kiln'))return;
 if(!state.hasClay){toast('请先到取泥台领取瓷泥。','deny');return;}
 if(!state.hasShape){toast('先到塑形台完成制胚，再来烧窑。','deny');return;}
 if(!state.preFireReady){toast(state.pendingPreFire==='underglaze'?'请先到上色台完成釉下彩。':'先到塑形台完成制胚，再来烧窑。','deny');return;}
 taskShell('kiln','提交前必经 · 瓷器窑炉','守住窑火，烧出好瓷',(touchUI()?'按住鼓风按钮升温，松开降温。让指针留在目标区间。':'固定 12 秒连续烧制：按住空格或按钮鼓风升温，松开降温。让指针留在漂移的火候带内——完美与成功区间累计越久，金币倍率越高。'), '<div class="kiln-layout"><div class="kiln-stage"><canvas id="kiln-canvas" aria-label="窑炉与实际作品的烧制特写"></canvas><span class="kiln-stage-caption">窑火 · 亲手烧制</span></div><section class="kiln-control"><div class="kiln-head"><span class="kiln-timer" id="kiln-timer">12.0<small>s</small></span><span class="kiln-band-label" id="kiln-band-label">火候带漂移中</span></div><div class="kiln-gauge-wrap"><svg class="kiln-gauge" viewBox="0 0 220 214" role="img" aria-label="火候判定扇环"><path class="kiln-track" d="'+kilnArc(-120,120,93,65)+'"/><path id="kiln-good-zone" class="kiln-good"/><path id="kiln-perfect-zone" class="kiln-perfect"/><g id="kiln-center"><line x1="110" y1="21" x2="110" y2="36"/></g><g id="kiln-needle"><line x1="110" y1="30" x2="110" y2="62"/><circle cx="110" cy="26" r="4"/></g></svg><div class="kiln-readout"><strong id="kiln-percent">0<small>%</small></strong><span id="kiln-grade" role="status" aria-live="polite">等待烧制</span></div></div><p class="kiln-note">第一次烧成后可再入窑试窑变：换一种釉料与窑位，只改釉色、不动分数。</p><div class="task-action-row"><button class="primary-button" id="fire-button">开始烧制</button><button class="secondary-button" id="stoke-button" disabled>按住鼓风 · 空格</button></div><div class="kiln-legend" id="kiln-legend"></div><div class="kiln-times" id="kiln-times"><div class="kiln-time grade-perfect"><span>完美</span><i><em id="kiln-fill-perfect"></em></i><b id="kiln-time-perfect">0.0s</b></div><div class="kiln-time grade-good"><span>成功</span><i><em id="kiln-fill-good"></em></i><b id="kiln-time-good">0.0s</b></div><div class="kiln-time grade-plain"><span>一般</span><i><em id="kiln-fill-fair"></em></i><b id="kiln-time-fair">0.0s</b></div></div><p class="kiln-caption" id="kiln-caption"></p></section></div>', (touchUI()?'按住鼓风 · 松开降温 · 退出面板会暂停烧制':'按住空格或按钮鼓风 · 松开降温 · 退出面板会暂停烧制'));
 activeTask.preview=createKilnPreview($('kiln-canvas'),state);
 // 按钮文案/可用性全部由 state.kilnAction 派生：不会再出现「点了没反应」（v1.2.4 复烧卡死）。
 $('fire-button').onclick=()=>{syncClocks();
  const action=state.kilnAction;
  if(action.kind==='done'){closeTask();return;}
  if(!action.enabled){toast(action.reason||'这一步还不能进行。','deny');return;}
  const started=state.fire();
  if(!started){toast(state.kilnAction.reason||'这一步还不能进行。','deny');updateKiln();return;}
  releaseStoke();sound('fire');save();updateKiln();$('stoke-button').focus({preventScroll:true});
 };
 const stoke=$('stoke-button');
 stoke.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();stoke.setPointerCapture(e.pointerId);changeStoke('pointer',true);};
 const releasePointer=()=>changeStoke('pointer',false);
 stoke.onpointerup=stoke.onpointercancel=stoke.onlostpointercapture=stoke.onpointerleave=releasePointer;
 stoke.onpointermove=e=>{const r=stoke.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)releasePointer();};
 stoke.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!e.repeat)changeStoke('enter',true);}};
 stoke.onkeyup=e=>{if(e.key==='Enter'){e.preventDefault();changeStoke('enter',false);}};
 stoke.onblur=()=>{changeStoke('enter',false);};
 mountStationInfo('kiln');mountRefire();updateKiln();
}
// 窑变（v1.2）：第一次烧完才出现。每件最多两次，第二次 0 币、火候带收窄，只改外观不改分数。
function mountRefire(){
 const host=document.querySelector('.kiln-control');if(!host)return;
 const existing=host.querySelector('.kiln-refire');
 if(!state.canRefire()){existing?.remove();return;}
 if(existing)return;
 const block=document.createElement('div');
 block.className='kiln-refire';
 block.innerHTML=`<span class="board-label">再入窑 · 0 币 · 火候带收窄 ${Math.round((1-V12.kiln.bandFactor)*100)}%</span><label>窑位<select id="refire-zone">${V12.kiln.zones.map(z=>`<option value="${z.id}">${z.name}</option>`).join('')}</select></label><label>釉料<select id="refire-glaze">${V12.kiln.glazes.map(g=>`<option value="${g.id}">${g.name} · 成色 ${Math.round(g.success*100)}%</option>`).join('')}</select></label><button class="primary-button" id="refire-button">再烧一次</button><small>失败会保留第一次的颜色，作品不会毁；分数与形状不受影响。</small>`;
 block.insertAdjacentHTML('beforeend','<small>窑变成功，作品售价 ×1.3。</small>');
 const caption=host.querySelector('.kiln-caption');host.insertBefore(block,caption||null);
 $('refire-button').onclick=()=>{
  const zone=$('refire-zone').value,glaze=$('refire-glaze').value;
  if(!state.fire('normal',{second:true,zone,glaze})){toast('这一件已经烧过两次了。','deny');return;}
  block.remove();releaseStoke();sound('fire');save();updateKiln();$('stoke-button').focus({preventScroll:true});
 };
}
function announceKiln(){if(!state.kilnResult)return;updateUI();sound('strike',state.kilnResult.grade);}
function updateKiln(){
 if(activeTask?.kind!=='kiln')return;
 const k=state.kiln,result=k?null:state.kilnResult,heat=state.kilnProgress();
 const center=k?.center??result?.center??.6;
 const bands=k?.bands??result?.zones??fireBand(state.stationLevel('kiln'));
 $('kiln-good-zone').setAttribute('d',kilnArc(KILN_ARC(center-bands.good),KILN_ARC(center+bands.good),93,65));
 $('kiln-perfect-zone').setAttribute('d',kilnArc(KILN_ARC(center-bands.perfect),KILN_ARC(center+bands.perfect),96,62));
 $('kiln-center').setAttribute('transform','rotate('+KILN_ARC(center)+' 110 114)');
 $('kiln-needle').setAttribute('transform','rotate('+KILN_ARC(heat)+' 110 114)');
 $('kiln-needle').classList.toggle('live',!!k);
 $('kiln-needle').classList.toggle('in-band',!!k&&Math.abs(heat-center)<=bands.perfect);
 const seconds=k?.seconds||result?.seconds||{perfect:0,good:0,fair:0};
 const ratio=result?result.ratio:fireRatio(seconds),grade=result?result.grade:fireGrade(seconds),label=KILN_GRADES[grade].label;
 const key=[k?k.remaining.toFixed(1):'-',seconds.perfect.toFixed(1),seconds.good.toFixed(1),seconds.fair.toFixed(1),grade,!!k?.stoking,!!result].join('|');
 if(activeTask.kilnStatus===key)return;
 activeTask.kilnStatus=key;
 $('kiln-timer').innerHTML=k?Math.max(0,k.remaining).toFixed(1)+'<small>s</small>':result?'0.0<small>s</small>':'12.0<small>s</small>';
 $('kiln-percent').innerHTML=result?'×'+result.multiplier:Math.round(heat*100)+'<small>%</small>';
 $('kiln-grade').textContent=result?label:k?'预计 '+label:'等待烧制';
 $('kiln-grade').className='grade-'+grade;
 for(const zone of ['perfect','good','fair']){
  const value=seconds[zone];
  $('kiln-time-'+zone).textContent=value.toFixed(1)+'s';
  $('kiln-fill-'+zone).style.width=Math.min(100,value/(state.kiln?.duration??state.kilnResult?.duration??FIRE_DURATION)*100)+'%';
 }
 $('kiln-band-label').textContent=result?'完美占比 '+Math.round(ratio*100)+'%':'完美带 ±'+(bands.perfect*100).toFixed(1)+'% · 成功带 ±'+(bands.good*100).toFixed(0)+'%';
 $('kiln-caption').textContent=result?'完美 '+seconds.perfect.toFixed(1)+'s + 成功 '+seconds.good.toFixed(1)+'s，'+(result.refired?'窑变倍率':'首烧倍率')+' ×'+result.multiplier+'。':k?(k.stoking?'鼓风中：窑温上升，松开空格降温。':'降温中：按住空格或按钮把指针推回带内。'):'按住空格鼓风，松开降温。让指针留在金色完美带内。';
 $('stoke-button').disabled=!k;
 $('stoke-button').classList.toggle('active',!!k?.stoking);
 $('stoke-button').textContent=k?.stoking?'鼓风中… · 松开':touchUI()?'按住鼓风':'按住鼓风 · 空格';
 const fire=$('fire-button'),action=state.kilnAction;$('stoke-button').hidden=!k;fire.hidden=!!k;fire.disabled=!!k||!action.enabled;fire.textContent=action.label;fire.classList.toggle('is-blocked',action.kind==='blocked');
 if(result)fire.focus();
 mountRefire();
}
function openReview(){if(!tutorialGate('serve'))return;
 if(nearest?.id!=='serve')return;if(state.kiln){toast('作品正在烧制，请返回窑炉。','deny');return;}if(!state.canWork){openJourney();return;}if(!state.hasClay){toast('先带上你制作的瓷器，再到这里评分。','deny');return;}if(!state.hasShape||!state.preFireReady){toast(state.pendingPreFire==='underglaze'?'请先到上色台完成上色，再烧制提交。':'请先到塑形台完成制胚，再烧制提交。');return;}
 taskShell('review',`${state.sceneInfo.name} · ${currentOrderLabel()}`,'看看这件作品吧',(state.craft==='monochrome'?'这一单是单色釉：只用一种颜色，把纹样画一遍；釉由窑炉自动施。评分由形状 65% 和上色 35% 组成。':'评分由形状 65% 和上色 35% 组成。')+ (state.experience&&!state.repaint?'达到 80% 即通过练习。练习可获得硬币，文物仿制进度由挑战推进。':'达到 80% 通过本关；低于 80% 重试，60% 起仍可获得硬币。'),`<div class="review-pair"><figure><img src="${thumbnail(state.piece.pixels,336,{background:false,variant:state.kilnResult?.variant})}" alt="你的作品"/><figcaption>你的作品</figcaption></figure><figure><img src="${state.legacyPaintTarget?thumbnail(state.target,336,{background:false}):presetImages[state.preset.id]}" alt="参考作品"/><figcaption>参考作品</figcaption></figure></div><div class="task-action-row"><button class="secondary-button" id="keep-working">继续完善</button><button class="primary-button" id="confirm-review">提交评分 <span>→</span></button></div>`);
 $('keep-working').onclick=closeTask;$('confirm-review').onclick=submit;
 if(state.canRefire()){const note=document.createElement('p');note.className='kiln-note';note.textContent='还想试窑变：回窑炉再烧一次即可，只改釉色、不动分数。';document.querySelector('.review-pair')?.after(note);}
 if(!state.canSubmit){$('confirm-review').disabled=true;$('confirm-review').textContent=state.kiln?'请先完成烧制':'请先到窑炉烧制';}
 mountStationInfo('serve');
}
function submit(){
 syncClocks();const result=state.submit();if(!result.valid){if(result.reason==='firing-required')toast('请先到窑炉完成烧制，再提交作品。','deny');return;}save();sound(result.passed?'success':'fail');if(!result.passed&&result.earned)sound('coin');
 const next=result.passed?'选择练习或挑战':'再试一次';
 const piece=result.recorded,displayed=piece&&state.cabinetSlots().includes(piece);
 const keepLabel=displayed?'留在展示柜':'留待陈列';
 // 逐工序细分：形制/上色两个总项保留原样，后面按工序各加一行（没有这道工序的单不显示）。
 const layers=result.layers||{};
 const layerLabel={underglaze:'釉下彩 · 纹样召回',glaze:'釉层覆盖',onglaze:'釉上彩 · 纹样召回'};
 const layerRows=['underglaze','glaze','onglaze'].map(step=>Number.isFinite(layers[step])?`<div class="score-detail layer-detail"><span>${layerLabel[step]}</span><b>${layers[step].toFixed(1)}%</b></div><div class="score-meter layer-meter"><span style="width:${layers[step]}%"></span></div>`:'').join('');
 const scoreRows=`<div class="score-detail"><span>形状 · 权重 65%</span><b>${result.shape.toFixed(1)}%</b></div><div class="score-meter"><span style="width:${result.shape}%"></span></div>${!Number.isFinite(result.paint)?'':`<div class="score-detail"><span>上色 · 权重 35%</span><b>${result.paint.toFixed(1)}%</b></div><div class="score-meter"><span style="width:${result.paint}%"></span></div>`}${layerRows}`;
 taskShell('result',`${SCENES[result.scene].name} · ${result.practice?(patternsOfScene(result.scene).some(order=>order.id===result.design)?'重做本站订单':'非遗体验课'):`第 ${result.level} 关`}`,result.passed?'作品通过啦！':'再完善一点，就更好了',result.passed?'现在出售可领取报价，留展可获得离线收益。':'本关需要达到 80%。这次获得的硬币保留，领取新瓷泥后继续尝试。',`<div class="result-layout"><div class="result-images"><figure><img src="${thumbnail(result.pixels,336,{variant:result.kiln?.variant})}" alt="提交的作品"/><figcaption>你的作品</figcaption></figure><figure><img src="${presetImages[result.design]}" alt="参考作品"/><figcaption>订单参考</figcaption></figure></div><div class="score-card ${result.passed?'pass':'fail'}"><span class="score-label">相似度</span><strong>${result.score.toFixed(1)}<small>%</small></strong><b>${result.passed?'已通过':'未通过 · 重新尝试'}</b><p>通关标准 80%</p></div></div><details class="settlement-details" open><summary>结算详情</summary>${scoreRows}${result.kiln?`<div class="kiln-verdict grade-${result.kiln.grade}">${result.kiln.refired&&!result.refire?'存档火候':'首烧火候'} ${result.kiln.label} · 金币 ×${result.kiln.multiplier}</div>`:''}${result.refire?`<div class="kiln-verdict grade-${result.refire.grade}">窑变火候 ${result.refire.label} · 倍率 ×${result.refire.multiplier} · 窑变加成 +${result.refireBonus} 币</div>`:''}${result.kiln?.variant?`<div class="kiln-variant ${result.kiln.variant.failed?'failed':''}">窑变 · ${result.kiln.variant.glaze}釉 · 稀有度 ${ratingLabel(result.kiln.variant.rarity)}${result.kiln.variant.failed?'（这一窑没烧住，颜色留了第一次的）':''}</div>`:''}<div class="reward-breakdown"><span>基础价值 <b>${result.baseEarned}</b> 币</span><span>${result.kiln.refired&&!result.refire?'火候加成':'首烧加成'} <b>+${result.kilnBonus}</b> 币</span><span>交付台加成 <b>+${result.serveBonus}</b> 币</span><span>效率奖励 <b>+${result.efficiencyBonus}</b> 币</span><span>首次通关 <b>+${result.firstPassBonus}</b> 币</span>${result.shopBonus?`<span>货架加成 <b>+${result.shopBonus}</b> 币</span>`:''}${result.kilnSaleBonus?`<span>窑变售价加成 <b>+${result.kilnSaleBonus}</b> 币</span>`:''}</div><div class="efficiency-result"><b>${result.efficiency.qualified?'效率达标 · +20%':'原有收益完整保留'}</b><span>效率用时 ${formatElapsed(result.efficiency.elapsedMs)} / ${formatElapsed(result.efficiency.limitMs)}</span></div></details><div class="earnings-banner"><b id="result-price">${piece?`${result.price} <small>币</small>`:`+${result.earned} <small>硬币</small>`}</b><span id="result-price-label">${piece?'作品售价':'本次到账'}</span></div><p class="purchase-note" id="result-disposition" role="status">${piece&&!displayed?'展示柜已满，留存作品可在腾出柜格后摆上。':''}</p><div class="task-action-row">${piece?`<button class="primary-button" id="result-sell">立即出售 · ${result.price} 币</button>`:''}<button class="${piece?'secondary':'primary'}-button" id="result-next">${piece?keepLabel:next}</button></div>`);
 activeTask.result=result;
 $('result-next').onclick=openSupply;
 if(piece)$('result-sell').onclick=()=>{
  const coins=state.sellPiece(piece);
  if(coins===null)return;
  save();updateUI();sound('coin');
  $('result-sell').remove();
  $('result-price-label').textContent='本次到账';
  $('result-disposition').textContent='作品已售出 · 收到 '+coins+' 币';
  $('result-next').textContent=next;
  $('result-next').className='primary-button';
  $('result-next').focus();
 };
 // 一次性奖励（目前是图鉴集齐一站）：通过即刻发放，卡片里给一行说明。
 const granted=state.claimRewards();
 if(granted.length){
  save();sound('coin');
  const coins=granted.reduce((sum,reward)=>sum+(reward.coins||0),0);
  const banner=document.createElement('div');
  banner.className='reward-banner';
  banner.innerHTML=`<b>图鉴集齐一站</b><span>一次性奖励 ${coins} 币</span>`;
  ($('result-next')?.closest('.task-action-row')||$('task-panel'))?.before(banner);
  toast(`图鉴集齐一站 · 收到 ${coins} 币`);
 }
 updateUI();if(result.passed)confetti();enrichResult(result);
}
function openSupply(){if(!tutorialGate('clay'))return;
 if(!state.canWork&&!state.freeUnlocked){openJourney();return;}
 const options=state.orderOptions();
 const current=state.hasClay||state.repaint||state.phase==='practice'?state.preset:state.dailyLesson;
 let selected=options.find(option=>!option.locked&&option.design===current.id)||options[0];
 const body=supplyPickerMarkup(options,selected,presetImages,L);
 taskShell('supply',`${state.sceneInfo.name} · 文物仿制 ${state.scenePassed} / ${ORDERS_PER_SCENE}`,'选择练习或挑战','',body);
 const actions=Object.assign(document.createElement('div'),{className:'task-action-row supply-actions'});
 const brief=state.hasClay?'<button class="secondary-button" id="supply-brief">继续当前作品</button>':'';
 actions.innerHTML=`${brief}<button class="primary-button" id="fresh-clay">${state.hasClay?'重新领取瓷泥':'领取完整瓷泥'} <span aria-hidden="true">→</span></button>${state.freeUnlocked?'<button class="secondary-button free-entry" id="supply-free">自由创作 · 空白坯</button>':''}`;
 $('task-footer').prepend(actions);
 if($('supply-free'))$('supply-free').onclick=()=>{freeReturn='supply';closeTask();openFree();};
 if($('supply-brief'))$('supply-brief').onclick=openBrief;
 mountStationInfo('clay',{showTimer:false});
  const cards=[...$('task-body').querySelectorAll('[data-supply-choice]:not(:disabled)')];
  cards.forEach(button=>{button.onclick=()=>{
   selected=options.find(option=>option.design===button.dataset.supplyChoice);
   $('supply-choice-image').src=presetImages[selected.design];
   $('supply-choice-name').textContent=L(selected.name);
   $('supply-choice-limit').textContent=`效率时限 ${selected.minutes} 分`;
   refreshSupplyAction();
   for(const card of cards){
    const active=card===button;
    card.classList.toggle('current',active);
    card.setAttribute('aria-pressed',String(active));
   }
  };});
 const refreshSupplyAction=()=>{
  const label=selected?.lesson?'开始练习':selected?.passed?'重做文物仿制':'挑战文物仿制';
  $('fresh-clay').textContent=label+' →';
 };
 refreshSupplyAction();
 $('fresh-clay').disabled=!!state.kiln;
 $('fresh-clay').onclick=()=>{
  syncClocks();
  const choice=selected?(selected.lesson?{lesson:selected.design}:{level:selected.level}):null;
  if(state.hasClay){openRestart(choice);return;}
  if(!state.collectClay(choice)){toast('这一单现在还不能领。','deny');return;}
  sound('clay');closeTask();toast('瓷泥已领取，去工作台开始制作吧。');
 };
}
function openRestart(choice=null){
 if(!state.canWork){openJourney();return;}
 taskShell('restart','重新制作','换一块新瓷泥？','当前作品会重置，已通过的关卡、藏品与硬币会保留。',`<div class="task-action-row"><button class="secondary-button" id="cancel-restart">保留作品</button><button class="primary-button" id="confirm-restart">领取新瓷泥 <span>↺</span></button></div>`);
 $('cancel-restart').onclick=openSupply;
 $('confirm-restart').onclick=()=>{syncClocks();state.restart();if(state.collectClay(choice))sound('clay');closeTask();};
}
function openJourney(showShop=false){
 if(showShop!==true&&(state.canApplyDecal||state.isCollected())){openDecal();return;}
 const theme=state.sceneInfo,ownedTier=state.signTier();
 let choice=ownedTier||1;
 const tiers=V12.signTiers.map((t,i)=>{
  const tier=i+1,signed=ownedTier===tier,lower=ownedTier>tier,cost=ownedTier?state.signUpgradeCost(tier):t.price;
  const priceText=ownedTier?(lower?'已拥有更高档':signed?'已签下':`补 ${cost} 币`):`${t.price} 币`;
  return `<button class="sign-tier ${signed?'owned':''}" data-sign="${tier}" ${lower?'disabled':''} aria-pressed="${signed}"><b>${t.name}</b><span>${priceText}</span><small>展示柜上限 Lv${tier} · 离线收益 ×${t.mult.toFixed(1)}</small></button>`;
 }).join('');
 taskShell('journey',`场景 ${state.scene+1} / 4 · 题签台`,`本站展示柜 · ${theme.decal}`,'题签决定这台展示柜能升到几层、柜内纹样装扮，以及本站的离线收益倍率。三档可补差价升档。',`<div class="journey-layout"><div class="bowl-stage cabinet-stage"><canvas id="cabinet-preview" aria-label="本站展示柜预览，可拖动旋转"></canvas><span class="preview-caption" id="sign-preview-caption">拖动旋转 · 点档位看效果</span></div><div class="decal-details"><span class="board-label">题签 ${String(state.scene+1).padStart(2,'0')} · 该站纹样</span><div class="reference-texture"><img src="${decalImages[state.scene]}" alt="${theme.decal}纹样"/></div><h3>本站展示柜</h3><p>题签决定展示柜等级上限，并解锁柜内纹样。柜格随展示柜升级开放。</p><div class="purchase-check">硬币余额 <b>${state.money} 币</b></div><div class="sign-tiers">${tiers}</div><div class="task-action-row"><button type="button" class="primary-button" id="sign-confirm"></button>${state.canChoosePractice?'<button class="secondary-button" id="practice-order">选择订单或体验课</button>':''}${state.canWork?'<button class=\'secondary-button\' id=\'return-order\'>继续当前订单</button>':''}</div><small class="purchase-note">${state.isCollected()?'已购题签可随时补差价升档。':`解锁本站至少一半图鉴即可落签 · ${state.atlasPages()} / ${V12.worldGate.atlasPagesRequired} 页`}</small></div></div>`,'题签可提前购买 · 一站一签');
 activeTask.preview=createCabinetPreview($('cabinet-preview'),{scene:state.scene,level:choice,skin:true});
 const caption=$('sign-preview-caption'),confirmBtn=$('sign-confirm');
 const refresh=()=>{
  const tier=V12.signTiers[choice-1],cost=ownedTier?state.signUpgradeCost(choice):tier.price;
  activeTask.preview.setState({level:choice,skin:true});
  if(caption)caption.textContent=`展示柜 Lv${choice} 升级预览`;
  document.querySelectorAll('[data-sign]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.sign)===choice)));
  if(!confirmBtn)return;
  if(ownedTier===choice){confirmBtn.disabled=true;confirmBtn.textContent=`已签下 ${tier.name}`;return;}
  if(ownedTier>choice){confirmBtn.disabled=true;confirmBtn.textContent=`已签下更高的 ${V12.signTiers[ownedTier-1].name}`;return;}
  if(cost===null){confirmBtn.disabled=true;confirmBtn.textContent='暂时不能升档';return;}
  confirmBtn.disabled=ownedTier?state.money<cost:!state.canPurchaseSign(choice);
  confirmBtn.textContent=ownedTier===0?(state.canPurchaseSign(choice)?`购买 ${tier.name} · ${state.tickets?.sign>0?'用题签券':tier.price+' 币'}`:`还差 ${cost-state.money} 币`):(state.money>=cost?`升到 ${tier.name} · 补 ${cost} 币`:`还差 ${cost-state.money} 币升到 ${tier.name}`);
 };
 document.querySelectorAll('[data-sign]').forEach(button=>button.onclick=()=>{choice=Number(button.dataset.sign);refresh();});
 if(confirmBtn)confirmBtn.onclick=()=>{
  if(ownedTier===0){
   if(!state.buyDecal(choice))return;
   save();updateUI();sound('coin');openJourney();return;
  }
  if(!state.upgradeSign(choice))return;
  save();updateUI();sound('coin');openJourney(true);
 };
 refresh();
 if($('practice-order'))$('practice-order').onclick=openPracticePicker;
 if($('return-order'))$('return-order').onclick=openBrief;
}
function openPracticePicker(){
 if(!state.canChoosePractice)return;
 const card=(p,attr,index)=>`<button class="preset-gallery-card" data-${attr}="${index}"><img src="${presetImages[p.id]}" alt=""/><b>${L(p.name)}</b></button>`;
 const orders=patternsOfScene(state.scene).map(p=>card(p,'replay-order',p.level)).join('');
 const lessons=PRESETS.map((p,i)=>card(p,'practice-design',i)).join('');
 taskShell('practice-picker','本站自由制作','选择订单或体验课','重做本站订单或体验非遗课程可获得硬币，首通奖励只发一次。',`<h3>本站订单</h3><div class="preset-gallery">${orders}</div><h3>非遗体验课</h3><div class="preset-gallery">${lessons}</div>`);
 document.querySelectorAll('[data-practice-design], [data-replay-order]').forEach(button=>button.onclick=()=>{
  const {replayOrder,practiceDesign}=button.dataset;
  const started=replayOrder?state.beginRepaint(state.scene,Number(replayOrder)):state.beginPractice(Number(practiceDesign));
  if(started){updateUI();openBrief();}
 });
}
function openDecal(){
 const crafted=state.isCollected(),theme=state.sceneInfo,sign=state.signInfo(),signName=sign?sign.name:'题签',mult=state.signMultiplier();
 const stamp=state.signedAt?new Date(state.signedAt):null;
 const date=stamp?new Intl.DateTimeFormat(getLang()==='en'?'en-GB':'zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'}).format(stamp):null;
 const signedDate=date?`落签日期 <time datetime="${stamp.toISOString()}">${date}</time>`:'落签日期未记录';
 taskShell(crafted?'crafted':'decal',`场景 ${state.scene+1} / 4 · ${crafted?'成品完成':'落签台'}`,crafted?`${theme.product} · 已落签`:`签下${signName}`,crafted?'这件瓷器已经收进本站展示柜。':`题签已购：${signName} · 离线收益 ×${mult.toFixed(1)}。落签后，这件瓷器收进本站展示柜。`,crafted?`<div class="journey-layout"><div class="bowl-stage cabinet-stage"><canvas id="cabinet-preview" aria-label="本站展示柜，拖动旋转"></canvas><span class="preview-caption" id="decal-status">展示柜 Lv${state.cabinetOf(state.scene).level} · 已落签</span></div><div class="decal-details"><span class="board-label">已签 · ${signName}</span><button class="decal-picker selected" id="select-decal" aria-pressed="true"><img src="${decalImages[state.scene]}" alt="${theme.decal}"/><b>${theme.decal}</b><span>✓ 已落签 · 离线收益 ×${mult.toFixed(1)}</span></button><p>${theme.description}</p><div class="completion-seal">✓ 第 ${state.scene+1} 件瓷器已入柜 · ${signedDate}</div><div class="task-action-row">${state.canChoosePractice?'<button class="secondary-button" id="revisit-practice">选择订单或体验课</button>':state.canWork?'<button class="secondary-button" id="continue-after-sign">继续当前订单</button>':''}<button class="secondary-button" id="sign-shop">题签档位</button><button class="secondary-button" id="crafted-collection">查看展示柜</button><button class="primary-button" id="next-scene">${state.completed?'回访工坊 / 继续练习':'选择下一处工坊'} <span>→</span></button></div><small class="purchase-note">剩余硬币 ${state.money} 币，将继续保留。</small></div></div>`:`<div class="journey-layout"><div class="bowl-stage cabinet-stage"><canvas id="cabinet-preview" aria-label="本站展示柜，拖动旋转"></canvas><span class="preview-caption" id="decal-status">展示柜 Lv${state.cabinetOf(state.scene).level} · 待落签</span></div><div class="decal-details"><span class="board-label">你的题签</span><button class="decal-picker selected" id="select-decal" aria-pressed="true"><img src="${decalImages[state.scene]}" alt="${theme.decal}"/><b>${signName} · ${theme.decal}</b><span>离线收益 ×${mult.toFixed(1)}</span></button><p>${theme.description}</p><div class="task-action-row"><button class="primary-button" id="apply-decal">落签 · 收进展柜 <span>✦</span></button>${state.canChoosePractice?'<button class="secondary-button" id="revisit-practice">选择订单或体验课</button>':state.canWork?'<button class="secondary-button" id="continue-after-sign">继续当前订单</button>':''}<button class="secondary-button" id="sign-shop">题签档位</button></div><small class="purchase-note">题签已付款。离开或刷新页面后可以继续落签。</small></div></div>`);
 const apply=()=>{if(!state.applyDecal())return;save();sound('coin');updateUI();openDecal();confetti();};
 activeTask.preview=createCabinetPreview($('cabinet-preview'),{scene:state.scene,level:state.cabinetOf(state.scene).level,skin:true});
 if(!crafted){$('apply-decal').onclick=apply;}
 else{$('select-decal').disabled=true;$('next-scene').onclick=()=>openCityMap();$('crafted-collection').onclick=openCabinet;}
 $('sign-shop').onclick=()=>openJourney(true);
 if($('revisit-practice'))$('revisit-practice').onclick=openPracticePicker;
 if($('continue-after-sign'))$('continue-after-sign').onclick=openBrief;
}
// 本站展示柜（v1.2.1）：只显示、只操作当前工坊的柜子，别站的作品和柜子不进这个面板。
// 槽位 = 柜子等级 × 每层格数；题签档位决定等级上限；题签同时解锁柜内纹样装扮（默认不装）。
// ── 作品相册 / 自由创作（v1.3.1）─────────────────────────────────────────
// 相册是既有作品的另一种看法：订单、体验课、自由创作三种来源都从 state.albumEntries() 拿，
// 这里只管显示与改名，不改动交付、评分、图鉴收录那条主链。
const ALBUM_SCOPES=[['scene','本站'],['all','全部工坊']];
const ALBUM_FILTERS=[['all','全部'],['free','自由创作']];
let albumView={scope:'scene',filter:'all',open:null};
let albumReturn=null,freeReturn=null;
function albumDate(at){return at?new Date(at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}):'未记录';}
function albumTitle(entry){return entry.name||L(entry.title)||'未命名';}
const escapeAlbumText=text=>String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function refreshAlbumCount(){
 const badge=$('view-album')?.querySelector('b');
 if(badge)badge.textContent=`${state.albumEntries({scene:state.scene}).length} 件`;
}
function albumStatus(entry){return entry.kind==='free'?'自由创作':entry.sold?'已售出':entry.displayed?'已陈列':'未陈列';}
function albumEntriesNow(){
 const scene=albumView.scope==='scene'?state.scene:null;
 return state.albumEntries({scene,filter:albumView.filter});
}
function albumDetail(entry){
 const page=entry.kind==='order'?ATLAS_PAGES.find(p=>p.scene===entry.scene&&p.level===entry.level):null;
 return `<div class="album-detail">
  <label class="album-field"><span>作品名</span><input type="text" maxlength="20" value="${escapeAlbumText(entry.name)}" placeholder="${L(entry.title)}" data-album-name="${entry.key}"/></label>
  <label class="album-field"><span>心得</span><textarea maxlength="120" rows="2" placeholder="想写点什么？" data-album-note="${entry.key}">${escapeAlbumText(entry.note)}</textarea></label>
  <div class="album-detail-actions">
   <button type="button" class="secondary-button" data-album-save="${entry.key}">保存资料</button>
   ${page?`<button type="button" class="secondary-button" data-album-atlas="${page.id}">查看对应文物</button>`:''}
   ${entry.kind==='free'?`<button type="button" class="secondary-button" data-album-delete="${entry.key}">删除这件</button>`:''}
   <small>留空即回到默认为止：最多 20 字，心得 120 字。</small>
  </div></div>`;
}
function albumRow(entry){
 const open=albumView.open===entry.key,title=escapeAlbumText(albumTitle(entry)),score=entry.kind==='free'?'':`${entry.score.toFixed(1)} 分`;
 return `<article class="album-row${open?' open':''}">
  <button type="button" class="album-thumb" data-album-zoom="${entry.key}" aria-label="放大查看 ${title}"><img src="${pieceImage({thumb:entry.thumb,variant:entry.variant,legacy:false},112)}" alt=""/></button>
  <div class="album-meta"><strong>${title}</strong><small>${L(SCENES[entry.scene].name)} · ${albumDate(entry.at)}${score?' · '+score:''} · ${albumStatus(entry)}</small></div>
  <button type="button" class="album-expand" data-album-open="${entry.key}" aria-expanded="${open}">${open?'收起':'资料'}</button>
  ${open?albumDetail(entry):''}
 </article>`;
}
function openAlbum(patch={}){
 refreshAlbumCount();
 Object.assign(albumView,patch);
 const entries=albumEntriesNow(),total=state.albumEntries({scene:albumView.scope==='scene'?state.scene:null}).length;
 const chips=(list,current,attr)=>list.map(([value,label])=>`<button type="button" class="album-chip${current===value?' on':''}" data-${attr}="${value}" aria-pressed="${current===value}">${label}</button>`).join('');
 taskShell('album',`${state.sceneInfo.name} · 作品相册`,`作品相册 · ${entries.length} 件`,
  '按制作时间倒序；正式订单的作品可以直接翻到它对应的图鉴页。',
  `<div class="album-panel">
   <div class="album-chips"><span class="board-label">范围</span>${chips(ALBUM_SCOPES,albumView.scope,'album-scope')}<span class="board-label">筛选</span>${chips(ALBUM_FILTERS,albumView.filter,'album-filter')}</div>
   ${entries.length?`<div class="album-list">${entries.map(albumRow).join('')}</div>`:`<p class="purchase-note">${albumView.filter==='free'?'还没有自由创作的作品：通关本站后在这里开一张新坯。':total?'这一筛选下没有作品。':'还没有作品：完成一单并通过评分就会收进来。'}</p>`}
  </div>`,
  '<div class="task-action-row"><button class="secondary-button" id="album-free">自由创作</button><button class="primary-button" id="album-done">回到展示柜</button></div>');
 $('album-done').onclick=()=>{albumReturn=null;openCabinet();};
  $('album-free').onclick=()=>{albumReturn={...albumView};freeReturn='album';openFree();};
 document.querySelectorAll('[data-album-scope]').forEach(b=>b.onclick=()=>openAlbum({scope:b.dataset.albumScope,open:null}));
 document.querySelectorAll('[data-album-filter]').forEach(b=>b.onclick=()=>openAlbum({filter:b.dataset.albumFilter,open:null}));
 document.querySelectorAll('[data-album-open]').forEach(b=>b.onclick=()=>openAlbum({open:albumView.open===b.dataset.albumOpen?null:b.dataset.albumOpen}));
 document.querySelectorAll('[data-album-zoom]').forEach(b=>b.onclick=()=>{const entry=albumEntriesNow().find(e=>e.key===b.dataset.albumZoom);if(entry)openPieceLightbox(entry);});
 document.querySelectorAll('[data-album-save]').forEach(b=>b.onclick=()=>{
  const key=b.dataset.albumSave,name=document.querySelector(`[data-album-name="${key}"]`)?.value||'',note=document.querySelector(`[data-album-note="${key}"]`)?.value||'';
  if(state.setEntryMeta(key,{name,note})){save();toast(name.trim()?'作品名已保存。':'已恢复默认作品名。','ok');openAlbum({open:key});}
 });
 document.querySelectorAll('[data-album-atlas]').forEach(b=>b.onclick=()=>{
  albumReturn={...albumView};
  closeTask();atlasPanel.open(b.dataset.albumAtlas);
 });
 document.querySelectorAll('[data-album-delete]').forEach(b=>b.onclick=()=>{
  if(b.dataset.confirm!=='1'){b.dataset.confirm='1';b.textContent='确定删除？';return;}
  if(state.deleteFreeWork(b.dataset.albumDelete)){save();toast('这件自由创作已删除。','ok');openAlbum({open:null});}
 });
}
function openFree(){
 if(!state.freeUnlocked){toast('本站三单都交付过之后才能自由创作。','deny');return;}
 // 手上压着订单作品时不能开空白坯；压着自己的自由作品则可以（烧成了就换新泥，没烧成先做完）。
 if(state.hasClay&&!state.freeRun){toast('手上还有一件订单作品，先做完或到取泥台重来。','deny');return;}
 const done=state.hasClay&&!!state.kilnResult;
 const body='<div class="free-intro"><p>这里不接订单，也不评形状：领一块空白泥胚，塑成什么样、画成什么样都随你。</p><ul class="free-tips"><li><b>器型参考在塑形台选</b>塑形台和雕刻台里可以挑一件器型对着做，也可以一直做空白器。</li><li><b>不评形状 · 不计效率 · 不出硬币</b>上色台八色全开，画完就去窑炉。</li><li><b>烧成自动收进相册</b>并摆到本站展示柜第四层，只留最新三件。</li></ul></div>';
 taskShell('free',`${state.sceneInfo.name} · 自由创作`,'自由创作 · 空白泥胚','领一块空白泥胚，之后走正常流程：塑形 → 上色 → 进窑。器型参考在塑形台里挑。',body);
 const actions=Object.assign(document.createElement('div'),{className:'task-action-row'});
 actions.innerHTML=`<button class="secondary-button" id="free-back">${freeReturn==='supply'?'回到取泥台':'回到相册'}</button><button class="primary-button" id="free-take">${done?'再做一件 · 领取空白泥胚':'领取空白泥胚'} <span aria-hidden="true">→</span></button>`;
 $('task-footer').prepend(actions);
 $('free-back').onclick=()=>{const back=freeReturn;freeReturn=null;if(back==='supply')openSupply();else openAlbum(albumReturn||{});};
 $('free-take').onclick=()=>{
  syncClocks();
  if(state.hasClay&&state.freeRun)state.restart();
  if(!state.collectFree()){toast('现在还不能领：手上还有别的活。','deny');return;}
  state.learning.free.take=true;
  save();sound('clay');closeTask();
  toast('空白泥胚已领取：先去塑形台塑形（可挑器型参考），再上色、进窑。');
 };
}

function openCabinet(){
 const scene=state.scene,sign=state.signInfo(scene),mult=state.signMultiplier(scene),cab=state.cabinetOf(scene),open=state.cabinetOpenSlots(scene),
  max=state.cabinetMaxLevel(scene),cost=state.cabinetUpgradeCost(scene),slots=state.cabinetSlots(scene),
  archive=state.pieces.filter(p=>p.scene===scene),mine=archive.filter(p=>!p.sold),loose=mine.filter(p=>!cab.slots.includes(state.cabinetKey(p))),perTier=V12.cabinet.slotsPerTier,empty=slots.findIndex(v=>!v),
  shelfFreely=state.freeShelf(scene);
 const grid=Array.from({length:V12.cabinet.tiers*perTier},(_,i)=>{
  if(i>=open)return `<div class="cabinet-slot locked" aria-hidden="true"><small>第 ${Math.floor(i/perTier)+1} 层</small></div>`;
  const piece=slots[i];
  return piece?`<div class="cabinet-slot filled${piece.legacy&&!piece.practice?' legacy':''}"><button type="button" class="slot-clear" data-cabinet-clear="${i}" aria-label="把第 ${i+1} 格的作品取下"><img src="${pieceImage(piece,224)}" alt="${state.sceneInfo.name}作品"/><small>${piece.score.toFixed(1)}</small></button>${piece.legacy&&!piece.practice?`<button type="button" class="slot-repaint" data-cabinet-repaint="${piece.scene}:${piece.level}" title="旧版本只存了缩略图，重画一单同款就能替换它">旧作 · 重绘</button>`:''}</div>`
   :`<div class="cabinet-slot empty"><small>空格</small></div>`;
 }).join('');
 const skinOn=state.cabinetSkin(scene),sellable=mine.filter(piece=>state.saleQuote(piece)!==null);
 taskShell('cabinet',`场景 ${state.scene+1} / 4 · 本站展示柜`,`展示柜 Lv${cab.level} · ${open} 格`,
  `这台柜子只装本工坊的作品，新作品会自动入柜；题签档位决定最高能升到几层。`,
  `<div class="cabinet-panel"><div class="cabinet-quilt ${skinOn?'skinned':''}">${skinOn?`<img class="cabinet-skin" src="${decalImages[scene]}" alt="" aria-hidden="true"/>`:''}<div class="cabinet-grid" style="--cabinet-rows:${cab.level}">${grid}</div></div>
   <div class="cabinet-controls"><div class="cabinet-block"><span class="board-label">自由作品架 · 最新三件</span>${(shelfFreely.length?`<div class="cabinet-loose free-shelf">${shelfFreely.map(w=>`<button type="button" data-album-open="${w.id}" aria-label="查看这件自由创作"><img src="${pieceImage({thumb:w.thumb,scene:w.scene,variant:w.variant},144)}" alt=""/><small>${L((designById(w.form)||{}).name||{zh:'自由创作',en:'Free study'}).slice(0,10)}</small></button>`).join('')}</div>`:'')+`<small class="purchase-note">自由创作烧成后自动上架，只留最新三件；全部作品在相册里。</small>`}</div><div class="cabinet-block"><span class="board-label">还没摆出来的作品</span>${loose.length?`<div class="cabinet-loose">${loose.map(p=>`<button type="button" data-cabinet-place="${state.cabinetKey(p)}" ${empty<0?'disabled':''} aria-label="把 ${p.score.toFixed(1)} 分的作品摆进柜子"><img src="${pieceImage(p,144)}" alt=""/><small>${ratingLabel(pieceRarity(p))} · ${p.score.toFixed(1)}</small></button>`).join('')}</div>${empty<0?'<small class="purchase-note">柜子已经摆满，先取下一件腾出空格。</small>':''}`:`<small class="purchase-note">${mine.length?'本站作品都已经摆出来了。':archive.length?'本站作品均已售出，可在图鉴查看。':'还没有收录本站的作品：完成一单并通过评分就会自动收进来。'}</small>`}</div>
   <div class="cabinet-block"><span class="board-label">扩格与装扮</span><button type="button" class="secondary-button" id="cabinet-upgrade" ${cost===null||state.money<cost?'disabled':''}>${cost===null?`已达上限 Lv${max}（${sign?sign.name:'题签'}档位）`:`升到 Lv${cab.level+1} · ${cost} 币`}</button><button type="button" class="secondary-button" id="cabinet-skin" ${sign?'':'disabled'} aria-pressed="${skinOn}">${sign?(skinOn?'撤下纹样装扮':'铺上本站纹样装扮'):'签下本站题签后解锁装扮'}</button></div>
   ${sellable.length?'<div class="cabinet-block"><button type="button" class="secondary-button" id="cabinet-sell" aria-controls="cabinet-sale" aria-expanded="false">出售作品</button></div><section class="cabinet-sale" id="cabinet-sale" aria-label="出售作品" hidden></section>':''}
   <p class="purchase-note">本站离线收益 ×${mult.toFixed(1)} · ${sign?`题签：${sign.name}`:'未签题签'} · 剩余 ${state.money} 币</p></div></div>`,
  '<div class="task-action-row"><button class="secondary-button" id="album-open">作品相册</button><button class="primary-button" id="cabinet-done">回到工坊</button></div>');
 $('cabinet-done').onclick=closeTask;
 $('album-open').onclick=()=>openAlbum({open:null});
 document.querySelectorAll('[data-album-open]').forEach(b=>b.onclick=()=>openAlbum({open:b.dataset.albumOpen}));
 if(sellable.length)setupCabinetSale(sellable);
 $('cabinet-upgrade').onclick=()=>{syncClocks();if(state.upgradeCabinet()){save();updateUI();sound('coin');openCabinet();}};
 $('cabinet-skin').onclick=()=>{if(state.toggleCabinetSkin()!==false){save();updateUI();openCabinet();}};
 document.querySelectorAll('[data-cabinet-place]').forEach(b=>b.onclick=()=>{if(state.placeInCabinet(empty,b.dataset.cabinetPlace)){save();updateUI();openCabinet();}});
 document.querySelectorAll('[data-cabinet-clear]').forEach(b=>b.onclick=()=>{if(state.clearCabinetSlot(Number(b.dataset.cabinetClear))){save();updateUI();openCabinet();}});
 document.querySelectorAll('[data-cabinet-repaint]').forEach(b=>b.onclick=e=>{e.stopPropagation();const [s,l]=b.dataset.cabinetRepaint.split(':').map(Number);if(state.beginRepaint(s,l)){save();updateUI();closeTask();toast('按原样重画这一单，通过后会替换柜子里的旧作。','ok');}else toast(state.sceneComplete?'这件现在不能重绘，先回工坊看看。':'本站三单都做完之后才能重绘旧作。','deny');});
}
function setupCabinetSale(pieces){
 const entry=$('cabinet-sell'),section=$('cabinet-sale');
 const title=piece=>L((piece.practice?PRESETS[piece.level-1]:patternFor(piece.scene,piece.level)).name);
 const hide=()=>{
  section.hidden=true;section.replaceChildren();
  entry.setAttribute('aria-expanded','false');entry.focus();
 };
 entry.onclick=()=>{
  if(!section.hidden){hide();return;}
  section.innerHTML=`<h3>选择要出售的作品</h3><div class="cabinet-sale-list">${pieces.map((piece,index)=>
   `<button type="button" class="secondary-button" data-sale-index="${index}"><img src="${pieceImage(piece)}" alt=""><span><b>${title(piece)}</b><small>${state.saleQuote(piece)} 币</small>${piece.practice?'<small>非遗体验课</small>':''}</span></button>`
  ).join('')}</div><button type="button" id="cabinet-sale-cancel" class="secondary-button">取消</button>`;
  section.hidden=false;entry.setAttribute('aria-expanded','true');
  section.querySelector('[data-sale-index]').focus();
  $('cabinet-sale-cancel').onclick=hide;
  section.querySelectorAll('[data-sale-index]').forEach(button=>button.onclick=()=>{
   const piece=pieces[Number(button.dataset.saleIndex)],price=state.saleQuote(piece);
   if(price===null){hide();toast('这件作品已无法出售。','deny');return;}
   section.innerHTML=`<h3>确认出售作品</h3><figure class="cabinet-sale-preview"><img src="${pieceImage(piece)}" alt=""><figcaption><b>${title(piece)}</b><br><span>立即到账 ${price} 币</span></figcaption></figure>
    <p>售出后这件作品将停止产生离线收益，图鉴仍保留作品记录。</p>
    <div class="cabinet-sale-actions"><button type="button" class="secondary-button" id="cabinet-sale-cancel">取消</button><button type="button" class="primary-button" id="cabinet-sale-confirm">确认出售</button></div>`;
   const cancel=$('cabinet-sale-cancel');cancel.onclick=hide;cancel.focus();
   $('cabinet-sale-confirm').onclick=()=>{
    const coins=state.sellPiece(piece);
    if(coins===null)return;
    save();updateUI();sound('coin');openCabinet();
    ($('cabinet-sell')||$('cabinet-done')).focus();
    toast(`作品已售出 · 收到 ${coins} 币`,'ok');
   };
  });
 };
}
function ratingLabel(rarity){return rarity==='master'?'绝品':rarity==='fine'?'精品':'普通';}
// 数据文件里中英双份的字段（name/task/summary/source…）按当前语言取；纯字符串原样返回。
const L=text=>typeof text==='string'?text:(text&&(text[getLang()]||text.zh))||'';
const atlasPanel=createAtlasPanel({
 getState:()=>state,taskShell,closeTask,
 setPreview(preview){
  activeTask.preview?.dispose();
  activeTask.preview=preview;
 },
});
const openAtlas=atlasPanel.open;
function openSettlement(settlement){
 const hours=Math.floor(settlement.hours),mins=Math.round((settlement.hours-hours)*60);
 const rows=settlement.perScene.map(row=>`<span>${SCENES[row.scene].name} · ${row.count} 件 · 原始 ${row.raw} 币 × 题签 ×${row.multiplier.toFixed(1)} = ${row.coins} 币</span>`).join('');
 taskShell('settlement','离线结算',`柜里的瓷替你挣了 ${settlement.coins} 币`,`四站柜中共 ${settlement.count} 件 · 离线 ${hours} 小时 ${mins} 分`,
  `<div class="settlement-card"><div class="reward-table">${rows}</div><div class="earnings-banner"><span>原始累计</span><b>${settlement.raw} 币</b><span>${settlement.capped?'封顶后':'乘以题签倍率后'}</span><b>${settlement.coins} 币</b></div>${settlement.capped?`<p class="purchase-note">单次封顶 ${V12.offline.capCoins} 币，剩下的时间留到下次。</p>`:''}</div>`,
  '<div class="task-action-row"><button class="primary-button" id="collect-offline">收下 <span>→</span></button></div>');
 $('collect-offline').onclick=()=>{closeTask();sound('coin');updateUI();toast(`离线收益 +${settlement.coins} 币`);};
}

function openCityMap(){
 if(!started)return;
 taskShell('citymap','景德镇 · 四站游历图','你的瓷都足迹','本站三单全通后，地图站点数字变为勾。','<div id="city-map-content"></div>','游戏探索路线 · 当前关卡、硬币与瓷器进度自动保存');
 activeTask.cityMap=createCityMap($('city-map-content'),{state,onSelect:async index=>{if(!await prepareScene(index))return false;closeTask();toast('已抵达 '+PLACES[index].shortName);return true;},onContinue:()=>closeTask(),onReplay:()=>{closeTask();started=false;music.setScene(null);opening.show(true,'map');}});
 const mapRow=$('task-body').querySelector('.task-action-row');if(mapRow)$('task-footer').prepend(mapRow);
}

function requestNewGame(){
 taskShell('restart','重新开启旅程','从第一间工坊重新开始？','会清空本次旅程的关卡、硬币和四件藏品。', '<div class="task-action-row"><button class="secondary-button" id="cancel-new">取消</button><button class="primary-button" id="confirm-new">重新开始</button></div>');
 $('cancel-new').onclick=closeTask;$('confirm-new').onclick=()=>{state=new SculptureChallenge();started=true;closeOverlay($('welcome'));updateUI();music.setScene(null);opening.show(true);started=false;closeTask();};
}
function confetti(){for(let i=0;i<25;i++){const e=document.createElement('div');e.className='confetti';e.style.cssText=`left:60%;top:40%;background:${['#315fa9','#e1bc76','#d5a0ba'][i%3]};--dx:${Math.cos(i*2.4)*(100+i*7)}px;--dy:${140+Math.sin(i*7)*140}px;animation-delay:${i*.02}s`;$('app').append(e);setTimeout(()=>e.remove(),3000);}}
function stationMessage(id){return {clay:'领取完整瓷泥',wheel:'推压瓷泥，调整形状',carve:'用刻刀去除多余瓷泥',paint:'选择颜色，亲手绘制',kiln:state.kilnResult?'查看火候结果':state.kiln?'继续烧制瓷器':(touchUI()?'烧制瓷器 · 按住鼓风':'烧制瓷器 · 按住空格鼓风'),serve:state.canWork?'提交作品并评分':'购买贴画与制作成品',cabinet:'整理本站展示柜'}[id];}
function bindBrushSize(slider, editor) {
 bindRotatedRange(slider,()=>{
  editor.setRadius(slider.value);
  $('brush-size-value').textContent=slider.value;
 });
}

function bindRotatedRange(slider,onInput) {
 slider.oninput=onInput;
 let pointerId=null;
 const setFromPointer=event=>{
  const {x,w}=canvasPoint(slider,event.clientX,event.clientY);
  const min=Number(slider.min), max=Number(slider.max), step=Number(slider.step)||1;
  const fraction=Math.max(0,Math.min(1,(x-9)/(w-18)));
  slider.value=String(min+Math.round(fraction*(max-min)/step)*step);
  slider.oninput();
 };
 slider.onpointerdown=event=>{
  if(!isRotated()||!event.isPrimary||event.button!==0||pointerId!==null)return;
  event.preventDefault();
  slider.focus({preventScroll:true});
  slider.setPointerCapture(event.pointerId);
  pointerId=event.pointerId;
  setFromPointer(event);
 };
 slider.onpointermove=event=>{
  if(event.pointerId===pointerId&&isRotated())setFromPointer(event);
 };
 slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=event=>{
  if(event.pointerId===pointerId)pointerId=null;
 };
}

function openStation(id){if(activeTask||helpOpen||!started)return;const access=state.stationAccess(id);if(!access.allowed){guidance.deny(access);if(!touchUI()||!document.documentElement.hasAttribute('data-phone'))toast(access.reason,'deny');return;}sound();if(id==='cabinet'){openCabinet();return;}if(!state.canWork&&!(id==='clay'&&state.freeUnlocked)){openJourney();return;}({clay:openSupply,wheel:()=>openEditor('wheel'),carve:()=>openEditor('carve'),paint:()=>openEditor('paint'),glaze:()=>openEditor('glaze'),kiln:openKiln,serve:openReview,cabinet:openCabinet})[id]();}
window.addEventListener('keydown',e=>{
 const key=e.key.toLowerCase();
 // 灯箱等 <dialog> 打开时让浏览器自己处理 Esc，避免顺手把下层面板一起关掉。
 if(document.querySelector('dialog[open]'))return;
 if(changelogOpen){if(key==='escape'){e.preventDefault();hideChangelog();}return;}
 if(!started){if(key==='escape'){e.preventDefault();opening?.skip();}else if(key==='enter'&&$('welcome').dataset.openingStage==='map'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('start-button').click();}return;}
 // 相机模式独占键盘：WASD 会把镜头带走，所以除这几键外一律吃掉。
 if(camera.active){
  if(key==='escape'){e.preventDefault();camera.close();return;}
  if(key==='p'&&!e.repeat){e.preventDefault();camera.shoot();return;}
  if(key==='1'||key==='2'||key==='3'){e.preventDefault();camera.presetIndex(Number(key)-1);return;}
  return;
 }
 if(key==='/'&&!activeTask&&!helpOpen){e.preventDefault();if(!e.repeat)enterCamera();return;}
 if(key==='escape'){e.preventDefault();if(helpOpen)hideHelp();else if(activeTask)closeTask();return;}
 if(key===' '&&activeTask?.kind==='kiln'&&!helpOpen){e.preventDefault();if(e.repeat||document.hidden||!focused)return;changeStoke('space',true);return;}
 if(helpOpen||document.hidden||!focused)return;
 if(activeTask?.editor){if((e.metaKey||e.ctrlKey)&&key==='z'){e.preventDefault();e.shiftKey?activeTask.editor.redo():activeTask.editor.undo();return;}if(key==='['||key===']'){e.preventDefault();const slider=$('brush-size');slider.value=Math.max(Number(slider.min),Math.min(Number(slider.max),Number(slider.value)+(key===']'?1:-1)));slider.oninput();return;}return;}
 // 委托说明挡在面前时，F 不动：先收起说明，再顺手开门（E060）。
 if(activeTask?.kind==='brief'){if(key==='f'){e.preventDefault();if(e.repeat)return;closeTask();nearest=world.nearest();if(nearest)openStation(nearest.id);}return;}
 if(activeTask||helpOpen)return;
 if(e.target?.matches?.('input,textarea,[contenteditable=true]'))return;
 if(key==='f'){e.preventDefault();if(e.repeat)return;nearest=world.nearest();if(nearest){sound('click');openStation(nearest.id);}return;}
 if([' ','arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(key)){e.preventDefault();keys.add(key);}
});
window.addEventListener('keyup',e=>{const key=e.key.toLowerCase();keys.delete(key);if(key===' ')changeStoke('space',false);});
window.addEventListener('blur',()=>{syncClocks();releaseStoke();focused=false;keys.clear();activeTask?.editor?.finish();syncClocks();updateEfficiency();save();});
window.addEventListener('focus',()=>{syncClocks();focused=true;syncClocks();updateEfficiency();});
document.addEventListener('visibilitychange',()=>{syncClocks();previousTime=0;if(document.hidden){releaseStoke();keys.clear();activeTask?.editor?.finish();}syncClocks();updateEfficiency();save();});
window.addEventListener('beforeunload',()=>{syncClocks();save();});window.addEventListener('pagehide',()=>{syncClocks();save();});window.addEventListener('resize',()=>world.resize());
// 虚拟摇杆：输出 -1..1 的类比推力，交给 world.move 按模长缩放速度。
const stick={x:0,y:0};
const joystick=$('joystick'),joystickKnob=$('joystick-knob');
const JOY_TRAVEL=34;
let joyId=null;
function joyVector(e){
 const rect=joystick.getBoundingClientRect();
 const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
 let sx=e.clientX-cx,sy=e.clientY-cy;
 // 画面手动旋转 90° 后，屏幕坐标轴与画布坐标轴互换了
 if(isRotated()){const t=sx;sx=sy;sy=-t;}
 const len=Math.hypot(sx,sy);
 const limit=Math.min(rect.width,rect.height)/2-6;
 const k=len>limit?limit/len:1;
 stick.x=THREE_clamp(sx*k/JOY_TRAVEL,-1,1);stick.y=THREE_clamp(sy*k/JOY_TRAVEL,-1,1);
 joystickKnob.style.transform=`translate(${stick.x*JOY_TRAVEL}px,${stick.y*JOY_TRAVEL}px)`;
}
const THREE_clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function joyEnd(){joyId=null;stick.x=0;stick.y=0;joystickKnob.style.transform='translate(0,0)';}
if(joystick){
 joystick.onpointerdown=e=>{e.preventDefault();joyId=e.pointerId;try{joystick.setPointerCapture?.(e.pointerId);}catch{/* 某些容器/合成事件拿不到指针捕获，不影响拖动 */}joyVector(e);};
 joystick.onpointermove=e=>{if(joyId===null||e.pointerId!==joyId)return;e.preventDefault();joyVector(e);};
 joystick.onpointerup=joystick.onpointercancel=e=>{if(joyId!==null&&e.pointerId!==joyId)return;joyEnd();};
 joystick.onlostpointercapture=joyEnd;
}
// 输入方式：大屏走键盘，小屏/触屏走摇杆；旋屏按钮只在小屏出现。
const panelTapCooldown=createPanelTapCooldown();
const transitionButtons='#settings-button,#settings-done,#touch-interact,#close-task,#close-help,#help-done,#close-changelog,#changelog-done,#help-menu-guide,#task-help,#upgrades-button,#map-button,#changelog-button,#rotate-button,#brief-done,#view-brief,#keep-working,#confirm-review,#result-sell,#result-next,#save-editor,#supply-brief,#fresh-clay,#confirm-restart,#cancel-restart,#open-journey,#start-button,#start-selected,#skip-opening,#unfold-map,#fire-button,[data-changelog-open]';
function panelState(){return [activeTask,helpOpen,changelogOpen,started,traveling,isRotated(),state.kiln,$('welcome').dataset.openingStage];}
document.addEventListener('click',event=>{
 if(!touchUI()||!document.documentElement.hasAttribute('data-phone')||isRotated()||innerWidth>=innerHeight||event.detail===0)return;
 const button=event.target.closest?.(transitionButtons);
 if(!button||button.disabled)return;
 const now=performance.now();
 if(panelTapCooldown.blocked(now)){event.preventDefault();event.stopImmediatePropagation();return;}
 const before=panelState();
 setTimeout(()=>{
  if(panelState().some((value,index)=>value!==before[index]))panelTapCooldown.mark(now);
 },0);
},true);
function labelToolbar(id,text=toolbarLabels[id]){
 const button=$(id);if(!button)return;
 let label=button.querySelector('.toolbar-label');
 if(!label){label=document.createElement('span');label.classList.add('toolbar-label');button.append(label);}
 if(label.dataset.label!==text){label.dataset.label=text;label.textContent=text;}
 // 旧构建可能已经带了可见文案的 span：同文案的重复节点直接删掉，只留一个标签。
 button.querySelectorAll('span').forEach(span=>{if(span!==label&&span.textContent.trim()===text)span.remove();});
}
Object.keys(toolbarLabels).forEach(id=>labelToolbar(id));
function joystickOrientation(){
 return document.documentElement.dataset.orientation==='landscape'?'landscape':'portrait';
}
function syncJoystickSettings(){
 const orientation=joystickOrientation(), position=settings[orientation];
 $('app').dataset.joystickOrientation=orientation;
 $('app').style.setProperty('--joy-x',position.x+'%');
 $('app').style.setProperty('--joy-y',position.y+'%');
 if(activeTask?.kind==='settings'){
  const vertical=orientation==='portrait';
  $('joystick-settings').hidden=!touchUI();
  $('joystick-mode').textContent=document.documentElement.lang==='en'
   ?(vertical?'Portrait joystick':'Landscape joystick')
   :(vertical?'竖屏摇杆':'横屏摇杆');
  for(const axis of ['x','y']){
   $(`settings-${axis}`).value=position[axis];
   $(`settings-${axis}-value`).textContent=position[axis]+'%';
  }
 }
}
function refreshSettingsLabel(){
 const label=document.documentElement.lang==='en'?'Settings':'设置';
 const button=$('settings-button');
 button.title=label;button.setAttribute('aria-label',label);labelToolbar(button.id,label);
}
function openSettings(){
 const en=document.documentElement.lang==='en';
 const slider=(name,label,value)=>`<label class="settings-slider"><span>${label}</span><output id="settings-${name}-value" for="settings-${name}">${value}%</output><input type="range" id="settings-${name}" min="0" max="100" step="1" value="${value}"></label>`;
 taskShell('settings','',en?'Settings':'设置','',`
  <div class="settings-controls">
   ${slider('effects',en?'Sound effects':'音效音量',settings.effects)}
   ${!soundEnabled?`<p class="settings-muted">${en?'Sound is muted. Use the toolbar sound button to unmute.':'当前已静音，可在顶栏打开声音。'}</p>`:''}
   ${slider('music',en?'Background music':'背景音乐音量',settings.music)}
   <fieldset id="joystick-settings">
    <legend id="joystick-mode"></legend>
    <div class="joystick-position-preview" aria-hidden="true"><div><i></i></div></div>
    ${slider('x',en?'Horizontal (left to right)':'水平位置（左 → 右）',0)}
    ${slider('y',en?'Height (low to high)':'垂直位置（低 → 高）',0)}
    <button type="button" class="secondary-button" id="joystick-reset">${en?'Reset joystick position':'恢复摇杆默认位置'}</button>
   </fieldset>
  </div>`);
 $('task-footer').innerHTML=`<button type="button" class="primary-button" id="settings-done">${en?'Done':'完成'}</button>`;
 $('settings-done').onclick=closeTask;
 $('close-task').setAttribute('aria-label',en?'Close settings':'关闭设置');
 const persist=()=>writeStorage(SETTINGS_KEY,JSON.stringify(settings));
 for(const [name,audio] of [['effects',sfx],['music',music]]){
  const input=$(`settings-${name}`);
  bindRotatedRange(input,()=>{
   settings[name]=Number(input.value);
   audio.setVolume(settings[name]/100);
   $(`settings-${name}-value`).textContent=input.value+'%';
   persist();
  });
  if(name==='effects')input.onchange=()=>sound('tap');
 }
 for(const axis of ['x','y']){
  const input=$(`settings-${axis}`);
  bindRotatedRange(input,()=>{
   settings[joystickOrientation()][axis]=Number(input.value);
   syncJoystickSettings();
   persist();
  });
 }
 $('joystick-reset').onclick=()=>{
  const orientation=joystickOrientation();
  settings[orientation]=defaultJoystick(orientation);
  syncJoystickSettings();
  persist();
 };
 syncJoystickSettings();
}
$('settings-button').onclick=openSettings;
const sizeEditor=()=>{const body=$('task-body');if(activeTask?.kind!=='editor')return;const root=document.documentElement;if(body.clientHeight<(root.dataset.layout==='ls'?258:345))root.dataset.editorShort='';else delete root.dataset.editorShort;};
if(typeof ResizeObserver==='function')new ResizeObserver(sizeEditor).observe($('task-body'));
window.addEventListener('resize',sizeEditor);
const toolbar=document.querySelector('.topbar');
function measureToolbar(){
 if(toolbar.offsetHeight)document.documentElement.style.setProperty('--mt-toolbar-height',toolbar.offsetHeight+'px');
 const orders=document.querySelector('.commissions');
 if(orders.offsetHeight)document.documentElement.style.setProperty('--mt-orders-height',orders.offsetHeight+'px');
}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(measureToolbar);observer.observe(toolbar);observer.observe(document.querySelector('.commissions'));}
function syncInputMode(){
 inputMode=detectInputMode();
 document.documentElement.dataset.input=inputMode;
 $('app').dataset.input=inputMode;
 const rotationLabel=isRotated()?'切换竖屏':'切换横屏';
 $('rotate-button').setAttribute('aria-label',rotationLabel);$('rotate-button').title=rotationLabel;labelToolbar('rotate-button',isRotated()?'竖屏':'横屏');
 syncJoystickSettings();
 requestAnimationFrame(measureToolbar);
 $('world').setAttribute('aria-label',touchUI()?'3D 瓷器工坊，单指旋转，双指缩放与平移':'3D 瓷器工坊，WASD 移动，靠近工作台按 F 操作');
 for(const [id,scale] of [['zoom-out',1/1.2],['zoom-in',1.2]]) $(id).onclick=()=>{if(!$(id).disabled)world.zoomBy(scale);};
 if(inputMode!=='touch')joyEnd();
}
syncInputMode();
onLayoutChange(()=>requestAnimationFrame(()=>{syncJoystickSettings();measureToolbar();world.resize();}));
window.addEventListener('resize',()=>{syncInputMode();});
$('rotate-button').onclick=e=>{e.preventDefault();void toggleRotate();};
onRotateChange(rotated=>{
 joyEnd();
 syncInputMode();
 world.setDisplayRotation(rotated?90:0);
 // 旋屏后 #app 的尺寸来自 CSS 变量，需要等两帧布局稳定再重算绘制缓冲；
 // 再补一次 240ms 兜底，覆盖字体/图片回流导致的二次布局。
 const relayout=()=>{world.resize();};
 requestAnimationFrame(()=>{requestAnimationFrame(relayout);});
 setTimeout(relayout,240);
});
// 画布自身的尺寸变化（旋屏、面板开合、软键盘）也要重算，避免缓冲与布局不一致。
if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(()=>{world.resize();});ro.observe($('world'));}
$('touch-interact').onclick=()=>{if(!started||activeTask||helpOpen)return;nearest=world.nearest();if(nearest)openStation(nearest.id);};
function frame(ms){
 const t=ms/1000,elapsed=previousTime?Math.max(0,t-previousTime):0,dt=Math.min(.05,elapsed);previousTime=t;
 syncClocks();if(ms-lastClockSave>=1000){lastClockSave=ms;if(state.hasClay)save();updateEfficiency();}
 activeTask?.preview?.update?.(elapsed,state,!kilnRunning);activeTask?.upgrades?.update?.(elapsed);
 const mobile=touchUI()&&document.documentElement.hasAttribute('data-phone');
 const playing=started&&!traveling&&!world.loading&&!world.loadError&&!activeTask&&!helpOpen&&!document.hidden&&focused;world.setInteractionEnabled(playing);$('reset-view').disabled=$('zoom-in').disabled=$('zoom-out').disabled=!playing;let dx=playing?Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')):0;let dz=playing?Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup')):0;if(playing&&inputMode==='touch'){dx+=stick.x;dz+=stick.y;}dx=Math.max(-1,Math.min(1,dx));dz=Math.max(-1,Math.min(1,dz));
 const strideBefore=world.stride;world.move(dx,dz,dt);if(world.stride>strideBefore){world.followPlayer(dt);state.advanceTutorial('move');}sfx.walk(world.stride,world.stride>strideBefore,state.hasClay);sfx.firing(!!state.kiln&&kilnRunning);sfx.tick();nearest=world.nearest();$('world').dataset.player=JSON.stringify({x:world.player.group.position.x,z:world.player.group.position.z});$('app').dataset.task=activeTask?.kind||'';$('app').dataset.level=state.level+1;$('app').dataset.attempt=state.attempt;
 if(started&&!activeTask&&!helpOpen)world.update(dt,t,state,playing);
 for(const s of STATIONS){const p=world.project(s.x,s.labelY,s.z);labels[s.id].style.left=`${p.x}px`;labels[s.id].style.top=`${p.y}px`;labels[s.id].classList.toggle('near',playing&&nearest?.id===s.id);labels[s.id].classList.toggle('next',playing&&state.nextStation()===s.id);labels[s.id].classList.toggle('locked',playing&&!state.stationAccess(s.id).allowed);}
 $('kiln-small').textContent=state.kiln?`${Math.ceil(state.kiln.remaining)}s`:state.kilnResult?'✓':'';
 const interact=!mobile&&playing&&nearest;$('interaction').classList.toggle('hidden',!interact);
 if(interact){const access=state.stationAccess(nearest.id);$('interact-title').textContent=stationMessage(nearest.id);$('interact-sub').textContent=access.allowed?(touchUI()?'拖动左下摇杆靠近，点按右下「操作」':'按 F 开始操作'):'🔒 '+access.reason;}

 const step=state.tutorialStep;
 guidance.update(dt,{state,playing,nearest,moving:!!(dx||dz),started,mobile,tutorialStep:step?{title:step.title}:null,action:nearest?stationMessage(nearest.id):''});
 updateTutorial();updateKiln();requestAnimationFrame(frame);
}
let heroCarousel=null;
function mountHero(host){heroCarousel?.dispose();heroCarousel=host?createHeroCarousel(host):null;updateSoundButtons();refreshLang();}
opening=createOpening($('welcome'),{getState:()=>state,onStart:enterGame,onNewGame:()=>{started=true;requestNewGame();},onPorcelain:mountHero});
// 回到开场：先关掉所有面板，再让开场重新出现；不重置存档。
function returnToOpening(){closeTask();hideHelp();setMoreMenu(false);started=false;traveling=false;music.setScene(null);world.setInteractionEnabled(false);opening?.show(true);}
$('home-button').onclick=()=>returnToOpening();
// 容器返回键：先关面板，再回开场，最后才真的退出，避免一按就退出游戏。
const pushBack=()=>{try{history.pushState({terraBack:1},'');}catch{}};
pushBack();
window.addEventListener('popstate',()=>{
 if(moreOpen){setMoreMenu(false);pushBack();return;}
 if(!$('help-overlay').classList.contains('hidden')){hideHelp();pushBack();return;}
 if(activeTask){closeTask();pushBack();return;}
 if(started){returnToOpening();pushBack();}
});
document.addEventListener('click',e=>{if(e.target.closest('[data-lang-toggle]'))toggleLang();});
function refreshLang(){document.querySelectorAll('[data-lang-toggle]').forEach(b=>{b.textContent=langButtonLabel();if(b.id==='lang-toggle')labelToolbar(b.id);b.setAttribute('aria-label',document.documentElement.lang==='en'?'切换到中文':'Switch to English');});}
onLangChange(()=>{refreshLang();refreshSettingsLabel();if(activeTask?.kind==='atlas')atlasPanel.refresh();if(activeTask?.kind==='shop')activeTask.shop?.relocalize();});initI18n();refreshLang();refreshSettingsLabel();
if(import.meta.env.DEV)window.__terra={get state(){return state;},stations:STATIONS.map(s=>({id:s.id,x:s.x,z:s.z,w:s.w,d:s.d})),teleport:id=>{const s=STATIONS.find(v=>v.id===id);if(!s)return false;world.player.group.position.x=s.x;world.player.group.position.z=s.z+s.d/2+0.62;return true;},world,sfx,music,closeTask,showHelp,hideHelp,openStation,openKiln,openUpgrades,syncClocks,openJourney,openCityMap,setLang,toggleLang,enter:enterGame,openChangelog,toggleRotate:rot=>void toggleRotate(rot),coach:{enable:enableCoach,restart:()=>{enableCoach();tutorialKey='';updateTutorial();}},refresh:()=>updateUI()};
installPreviewRetry($('app'));updateUI();requestAnimationFrame(frame);maybeShowChangelog();
// 切后台/退出前把去抖中的存档落盘，容器里可能随时冻结页面
window.addEventListener('pagehide',flushStorage);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushStorage();});
// 站点数据服务写失败（限流/断网）：告诉玩家进度仍在本机，别以为丢档了
window.addEventListener('terra:storage-error',e=>toast((e.detail&&e.detail.message)||'存档同步失败，进度已保存在本机。','deny'));
}
boot();
