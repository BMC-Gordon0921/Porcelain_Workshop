export function restoreLearning(value, {alreadyPassed = false} = {}) {
 const flags = (value, keys) => Object.fromEntries(keys.map(key => [key, value?.[key] === true]));
 const novice = flags(value?.novice, ['tools', 'atlas', 'story', 'album', 'skipped']);
 const free = flags(value?.free, ['unlocked', 'take', 'form', 'paint', 'fired', 'album', 'skipped']);
 if (!value?.novice && alreadyPassed) novice.skipped = true;
 return {novice, free};
}

export function finishFreeLearning(learning) {
 if (!learning.free.skipped) learning.free.fired = true;
}

export function learningHint(state, {panel, station, noviceEnabled = true} = {}) {
 const {novice, free} = state.learning;
 const editing = panel === 'editor';
 const glossary = {id:'story', section:'novice', target:'.atlas-story'};
 if (state.freeRun && !state.kilnResult && !state.kiln && !free.skipped && !free.fired && editing) {
  if (!free.form && (station === 'wheel' || station === 'carve')) return {id:'form', section:'free', target:'.free-forms'};
  if (!free.paint && station === 'paint') return {id:'paint', section:'free', target:'.paint-colors'};
 }
 if (!free.skipped && !free.fired && panel === 'free' && !free.take) return {id:'take', section:'free', target:'#free-take'};
 if (noviceEnabled && !novice.skipped && state.tutorialStep && editing && !novice.tools && !state.freeRun) {
  return {id:'tools', section:'novice', target:'#undo-stroke, #redo-stroke'};
 }
 if (noviceEnabled && !novice.skipped && state.hasPassedOrder) {
  if (panel === 'atlas') return !novice.story ? glossary : null;
  if (panel === 'album' && !novice.album && !free.fired) return {id:'album', section:'novice', target:'[data-album-open]'};
 }
 if (panel) return null;
 if (!free.skipped && !free.unlocked && state.freeUnlocked) return {id:'unlocked', section:'free'};
 if (!free.skipped && free.fired && !free.album) return {id:'freeAlbum', section:'free', target:'#view-album'};
 if (noviceEnabled && !novice.skipped && state.hasPassedOrder) {
  if (!novice.atlas) return {id:'atlas', section:'novice', target:'#view-atlas'};
  if (!novice.album) return {id:'album', section:'novice', target:'#view-album'};
 }
 return null;
}
