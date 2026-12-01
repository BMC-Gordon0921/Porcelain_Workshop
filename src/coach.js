// 新手教练卡：全游戏唯一的引导出口。
// 内容跟随真实教学状态机（move→clay→wheel→carve→kiln→serve），
// 玩家在世界里时停在左下角；打开对应工作台面板时收成面板顶部的一条提示，做完一步自动换下一步。
// 只做表现层：不改状态机、不改评分、不加依赖。
import {TUTORIAL_STEPS} from './tutorial.js';
import {readStorage, writeStorage} from './platform/storage.js';

const OFF_KEY = 'terra-coach-off';

// 每一步在哪个面板里教学、高亮哪个控件、属于哪个工位。
export const COACH_PANEL = {clay: 'supply', wheel: 'editor', carve: 'editor', paint: 'editor', kiln: 'kiln', serve: 'review'};
export const COACH_FOCUS = {clay: '#fresh-clay', wheel: '.sculpt-canvas-wrap', carve: '.sculpt-canvas-wrap', paint: '.paint-colors', kiln: '#fire-button', serve: '#confirm-review'};
export const COACH_PLACE = {move: '岛上', clay: '取泥台', wheel: '塑形台', carve: '雕刻台', paint: '上色台', kiln: '窑炉', serve: '交付台'};
export const COACH_GOAL = {
  move: '走两步，靠近取泥台',
  clay: '走到取泥台，按 F 领取瓷泥',
  wheel: '在画布上沿边缘拖动一次',
  carve: '在画布上刻掉一小块多余瓷泥',
  paint: '选一个颜色，在器身上画一笔',
  kiln: '开始烧制，按住鼓风让指针留在带内',
  serve: '打开交付台，提交评分',
};
export const COACH_GOAL_TOUCH = {
  move: '拖动左下摇杆走两步',
  clay: '走到取泥台，点「操作」领取瓷泥',
  wheel: '点「操作」打开塑形台，在画布上沿边缘拖一次',
  carve: '点「操作」打开雕刻台，刻掉一小块多余瓷泥',
  paint: '点「操作」打开上色台，上色后即可去窑炉',
  kiln: '点「操作」打开窑炉，开始烧制并按住鼓风',
  serve: '点「操作」打开交付台，提交评分',
};

// 面板已经打开时，「现在做」不再让人走去工作台，直接指面板里的下一步动作。
const COACH_GOAL_PANEL = {
  clay: '点下方「领取完整瓷泥」',
  wheel: '在画布上沿边缘拖动一次',
  carve: '在画布上刻掉一小块多余瓷泥',
  paint: '选一个颜色，在器身上画一笔',
  kiln: '点「开始烧制」，按住鼓风让指针留在带内',
  serve: '点「提交评分」',
};

export const COACH_STEPS = TUTORIAL_STEPS.map((step, i) => ({
  ...step, index: i, total: TUTORIAL_STEPS.length, place: COACH_PLACE[step.id] || '', goal: COACH_GOAL[step.id] || '',
}));

export function coachStep(id) { return COACH_STEPS.find((s) => s.id === id) || null; }
// 面板里教的是"正在做的这一步"：上釉时状态机已经跳到窑炉，提示条仍应停在 glaze，
// 否则第一笔之后教学就从屏幕上消失了。
export function panelStep(panel, station, step) {
  if (!step) return null;
  if (panel === 'editor' && ['wheel', 'carve', 'paint'].includes(station)) return coachStep(station);
  return coachStep(step.id);
}
export function coachEnabled() { try { return readStorage(OFF_KEY) !== '1'; } catch { return true; } }
export function enableCoach() { try { writeStorage(OFF_KEY, '0'); } catch {} }
export function disableCoach() { try { writeStorage(OFF_KEY, '1'); } catch {} }
// 世界卡片和面板提示共用同一套内容：窄屏用 touchCopy。
const copyOf = (step, touch) => (touch && step.touchCopy) || step.copy;
const goalOf = (step, touch) => (touch && COACH_GOAL_TOUCH[step.id]) || step.goal;
const panelGoalOf = (step) => COACH_GOAL_PANEL[step.id] || step.goal;

let card = null;
let strip = null;
let focusEl = null;
let skipHandler = null;
let beginHandler = null;

function host() {
  if (card) return card;
  card = document.getElementById('first-workshop-hint');
  if (!card) { card = document.createElement('div'); card.id = 'first-workshop-hint'; document.getElementById('app').append(card); }
  card.classList.add('coach-card');
  card.setAttribute('role', 'status');
  return card;
}

function rail(step) {
  return '<ol class="coach-rail" aria-hidden="true">' + COACH_STEPS.map((s) => '<li class="' + (s.index < step.index ? 'done' : s.index === step.index ? 'now' : 'todo') + '"></li>').join('') + '</ol>';
}

function paintCard(step, touch) {
  const el = host();
  el.hidden = false;
  document.body.classList.add('coach-on');
  delete el.dataset.learning;
  el.dataset.step = step.id;
  // 不用键盘的玩家：第一步不逼他按 WASD，给一个能点的开始入口。
  const begin = step.id === 'move' && !touch ? '<button type="button" class="coach-begin primary-button">直接开始 · 去取泥台</button>' : '';
  el.innerHTML = '<div class="coach-top"><span class="coach-count">第 ' + String(step.index + 1).padStart(2, '0') + ' / ' + String(step.total).padStart(2, '0') + ' 步</span>'
    + '<span class="coach-place">' + step.place + '</span>'
    + '<button type="button" class="coach-skip">跳过教学</button></div>'
    + rail(step)
    + '<h3 class="coach-title">' + step.title + '</h3>'
    + '<p class="coach-copy">' + copyOf(step, touch) + '</p>'
    + '<p class="coach-goal"><span>现在做</span>' + goalOf(step, touch) + '</p>'
    + begin;
  el.querySelector('.coach-skip').onclick = () => { disableCoach(); hideCoach(); if (skipHandler) skipHandler(); };
  const beginButton = el.querySelector('.coach-begin');
  if (beginButton) beginButton.onclick = () => { if (beginHandler) beginHandler(); };
  clearStrip();
}

function paintStrip(step, touch) {
  const body = document.querySelector('#task-body');
  if (!body) { paintCard(step, touch); return; }
  hideCard();
  if (!strip || !strip.isConnected) {
    strip = document.createElement('div');
    strip.className = 'coach-strip';
  }
  strip.dataset.step = step.id;
  strip.innerHTML = '<span class="coach-strip-count">' + String(step.index + 1) + ' / ' + step.total + '</span>'
    + '<div class="coach-strip-text"><b>' + step.title + '</b><span>' + panelGoalOf(step) + '</span></div>'
    + '<button type="button" class="coach-strip-skip">跳过</button>';
  strip.querySelector('.coach-strip-skip').onclick = () => { disableCoach(); hideCoach(); };
  const first = body.firstElementChild;
  if (first !== strip) body.insertBefore(strip, first || null);
}

function markFocus(step, panel) {
  if (focusEl) { focusEl.classList.remove('coach-focus'); focusEl = null; }
  if (!panel || !COACH_FOCUS[step.id]) return;
  const target = document.querySelector(COACH_FOCUS[step.id]);
  if (target && target.offsetParent !== null) { target.classList.add('coach-focus'); focusEl = target; }
}
function clearStrip() {
  clearLearningFocus();
  if (strip) { strip.remove(); strip = null; }
  if (focusEl) { focusEl.classList.remove('coach-focus'); focusEl = null; }
}
function hideCard() { if (card) card.hidden = true; document.body.classList.remove('coach-on'); }

// panel：当前打开的面板 kind（activeTask.kind），没有面板传 null。
export function renderCoach({step, panel = null, touch = false, onSkip = null, onBegin = null} = {}) {
  skipHandler = onSkip;
  beginHandler = onBegin;
  const meta = step ? coachStep(step.id) : null;
  if (!meta || !coachEnabled()) { hideCoach(); clearStrip(); if (focusEl) { focusEl.classList.remove('coach-focus'); focusEl = null; } return; }
  if (panel && COACH_PANEL[meta.id] !== panel) { hideCoach(); clearStrip(); if (focusEl) { focusEl.classList.remove('coach-focus'); focusEl = null; } return; }
  if (panel) { paintStrip(meta, touch); markFocus(meta, panel); }
  else { paintCard(meta, touch); markFocus(meta, null); }
}

export function hideCoach() {
  hideCard();
  clearStrip();
}

// The extra hints share the same card, strip and target treatment as the walkthrough.
const LEARNING_COPY = {
 take: [{zh:'从空白坯开始',en:'Start with blank clay'}, {zh:'领一块空白泥胚，去塑形台做你自己的器型。',en:'Take blank clay to the shaping station and make your own form.'}],
 form: [{zh:'挑一条参考线',en:'Choose an outline'}, {zh:'塑形后仍可切换参考线，泥胚会保留。也可以选「空白」自己塑。',en:'Switch outlines even after shaping. Your clay stays intact, and Blank lets you shape freely.'}],
 paint: [{zh:'自由配色',en:'Choose your colors'}, {zh:'色板上的彩料都可用。保留一笔有效上色，就可以进窑。',en:'Use any color in the palette. One painted mark is enough to fire your work.'}],
 freeAlbum: [{zh:'作品已自动入册',en:'Your work is in the album'}, {zh:'打开作品相册查看，也可在本站展示柜第四层找到它。',en:'Find it in the album or on the fourth shelf of this workshop’s showcase.'}],
 tools: [{zh:'撤销与重做',en:'Undo and redo'}, {zh:'用左箭头撤销上一笔，右箭头重做。上色后即可入窑。',en:'Use the left arrow to undo and the right arrow to redo. Paint before firing.'}],
 atlas: [{zh:'看看原器',en:'Meet the original'}, {zh:'打开瓷器图鉴，选一件已解锁的器物，读它的故事卡。',en:'Open the atlas and choose an unlocked object to read its story.'}],
 story: [{zh:'看器物，试工艺',en:'Look closely, then try it'}, {zh:'故事卡讲器型、纹样和工艺，还会给你一个回工坊就能试的做法。',en:'Learn about its shape, decoration and craft, then try a technique in the workshop.'}],
 album: [{zh:'看看自己的作品',en:'See your own work'}, {zh:'作品相册可查看大图，打开资料可改名和写心得。',en:'Enlarge a work in the album, or open its details to rename it and add notes.'}],
};
let learningFocus = [];
function clearLearningFocus() {
 for (const target of learningFocus) target.classList.remove('coach-focus');
 learningFocus = [];
}

export function renderLearningCoach({hint, targets, panel, L, onOpen, onAction}) {
 hideCoach();
 const [title, copy] = LEARNING_COPY[hint.id].map(L);
 const open = onOpen ? '<button type="button" class="coach-strip-skip" data-learning-open>' +
  L(hint.id==='atlas'?{zh:'打开图鉴',en:'Open atlas'}:{zh:'打开相册',en:'Open album'}) + '</button>' : '';
 const actions = '<span class="coach-learning-actions">'+open+'<button type="button" class="coach-strip-skip" data-learning-skip>' +
  L({zh:'跳过',en:'Skip'}) + '</button><button type="button" class="coach-strip-skip" data-learning-ok>' +
  L({zh:'知道了',en:'Got it'}) + '</button></span>';
 const el = panel ? document.createElement('div') : host();
 el.dataset.learning = hint.id;
 if (panel) {
  el.className = 'coach-strip coach-learning';
  strip = el;
  document.getElementById('task-body').prepend(el);
  el.innerHTML = '<div class="coach-strip-text" role="status"><b>'+title+'</b><span>'+copy+'</span></div>'+actions;
 } else {
  el.hidden = false;
  el.innerHTML = '<h3 class="coach-title">'+title+'</h3><p class="coach-copy">'+copy+'</p>'+actions;
 }
 learningFocus = targets;
 for(const target of targets)target.classList.add('coach-focus');
 el.querySelector('[data-learning-skip]').onclick=()=>onAction(true);
 el.querySelector('[data-learning-ok]').onclick=()=>onAction(false);
 if(onOpen)el.querySelector('[data-learning-open]').onclick=()=>{onOpen();onAction(false);};
}
