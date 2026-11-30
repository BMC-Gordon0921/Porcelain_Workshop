// ── 作品相册 / 自由创作（v1.3.1）─────────────────────────────────────────
// 相册是既有作品的另一种看法：订单、体验课、自由创作三种来源都从 state.albumEntries() 拿，
// 这里只管显示与改名，不改动交付、评分、图鉴收录那条主链。
const ALBUM_SCOPES=[['scene','本站'],['all','全部工坊']];
const ALBUM_FILTERS=[['all','全部'],['free','自由创作']];
const FREE_COLORS=[1,6,7,8];
let albumView={scope:'scene',filter:'all',open:null};
let albumReturn=null,freeEditor=null,freePendingForm=null;
function albumDate(at){return at?new Date(at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}):'未记录';}
function albumTitle(entry){return entry.name||L(entry.title)||'未命名';}
function albumStatus(entry){return entry.kind==='free'?'自由创作':entry.sold?'已售出':entry.displayed?'已陈列':'未陈列';}
function albumEntriesNow(){
 const scene=albumView.scope==='scene'?state.scene:null;
 return state.albumEntries({scene,filter:albumView.filter});
}
function albumDetail(entry){
 const page=entry.kind==='order'?ATLAS_PAGES.find(p=>p.scene===entry.scene&&p.level===entry.level):null;
 return `<div class="album-detail">
  <label class="album-field"><span>作品名</span><input type="text" maxlength="20" value="${entry.name.replace(/"/g,'&quot;')}" placeholder="${L(entry.title)}" data-album-name="${entry.key}"/></label>
  <label class="album-field"><span>心得</span><textarea maxlength="120" rows="2" placeholder="想写点什么？" data-album-note="${entry.key}">${entry.note}</textarea></label>
  <div class="album-detail-actions">
   <button type="button" class="secondary-button" data-album-save="${entry.key}">保存资料</button>
   ${page?`<button type="button" class="secondary-button" data-album-atlas="${page.id}">查看对应文物</button>`:''}
   ${entry.kind==='free'?`<button type="button" class="secondary-button" data-album-delete="${entry.key}">删除这件</button>`:''}
   <small>留空即回到默认为止：最多 20 字，心得 120 字。</small>
  </div></div>`;
}
function albumRow(entry){
 const open=albumView.open===entry.key,title=albumTitle(entry),score=entry.kind==='free'?'':`${entry.score.toFixed(1)} 分`;
 return `<article class="album-row${open?' open':''}">
  <button type="button" class="album-thumb" data-album-open="${entry.key}" aria-label="展开 ${title} 的资料"><img src="${pieceImage({thumb:entry.thumb,variant:entry.variant,legacy:false},112)}" alt=""/></button>
  <div class="album-meta"><strong>${title}</strong><small>${L(SCENES[entry.scene].place)} · ${albumDate(entry.at)}${score?' · '+score:''} · ${albumStatus(entry)}</small></div>
  <button type="button" class="album-expand" data-album-open="${entry.key}" aria-expanded="${open}">${open?'收起':'资料'}</button>
  ${open?albumDetail(entry):''}
 </article>`;
}
function openAlbum(patch={}){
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
 $('album-free').onclick=()=>{albumReturn={...albumView};openFree();};
 document.querySelectorAll('[data-album-scope]').forEach(b=>b.onclick=()=>openAlbum({scope:b.dataset.albumScope,open:null}));
 document.querySelectorAll('[data-album-filter]').forEach(b=>b.onclick=()=>openAlbum({filter:b.dataset.albumFilter,open:null}));
 document.querySelectorAll('[data-album-open]').forEach(b=>b.onclick=()=>openAlbum({open:albumView.open===b.dataset.albumOpen?null:b.dataset.albumOpen}));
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
 const forms=state.freeForms(),draft=state.freeDraft;
 const form=draft?forms.find(f=>f.id===draft.form):null;
 if(!draft&&!freePendingForm&&forms.length)state.beginFree(forms[0].id);
 const active=state.freeDraft;
 taskShell('free',`${state.sceneInfo.name} · 自由创作`,'自由创作 · 空白坯',
  '选一个你交付过的器型，从空白坯开始画自己的纹样。松手就会自动保存，随时可以回来接着画。',
  `<div class="free-panel">
   <div class="free-forms">${forms.map(f=>`<button type="button" class="free-form${active&&active.form===f.id?' on':''}" data-free-form="${f.id}" aria-pressed="${!!active&&active.form===f.id}">${L(f.name)}</button>`).join('')}</div>
   <div class="free-stage"><canvas id="free-canvas" width="336" height="336" aria-label="自由创作画板"></canvas></div>
   <div class="free-tools">
    <div class="free-colors">${FREE_COLORS.map(v=>`<button type="button" class="free-color${v===(state.freeColor||6)?' on':''}" data-free-color="${v}" style="--swatch:${PALETTE[v]}" aria-label="${COLOR_NAMES[v]||'颜色'}"></button>`).join('')}</div>
    <label class="free-size"><span>笔刷</span><input type="range" id="free-size" min="1" max="14" value="${state.freeSize||5}"/></label>
    <button type="button" class="secondary-button" id="free-undo">撤销</button>
    <button type="button" class="secondary-button" id="free-redo">重做</button>
   </div>
   ${freePendingForm&&(!active||active.form!==freePendingForm)?`<p class="purchase-note">换器型要先放弃手上这张草稿：再点一次「${L((forms.find(f=>f.id===freePendingForm)||{}).name||'')}」就会换成新的一张。</p>`:''}
  </div>`,
  '<div class="task-action-row"><button class="secondary-button" id="free-back">回到相册</button><button class="secondary-button" id="free-discard">放弃草稿</button><button class="primary-button" id="free-finish">完成并入册</button></div>');
 const paint=()=>{if(!state.freeDraft)return;freeEditor=createFreeEditor(state.freeDraft);
  attachEditor($('free-canvas'),freeEditor,{mode:'paint',defaultColor:state.freeColor||6,onChange:()=>{},onFinish:()=>{state.saveFreeDraft(freeEditor.piece.pixels);save();},onHint:()=>{},defaults:{guides:false,line:false,bar:true}});
 };
 paint();
 document.querySelectorAll('[data-free-form]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.freeForm,current=state.freeDraft;
  if(current&&current.form!==id&&freePendingForm!==id){freePendingForm=id;openFree();toast('再点一次就会放弃当前草稿、换成新器型。','warn');return;}
  if(!state.beginFree(id,{force:true})){toast('这个器型还没解锁：做过一单同款才能自由画。','deny');return;}
  freePendingForm=null;save();openFree();
 });
 document.querySelectorAll('[data-free-color]').forEach(b=>b.onclick=()=>{state.freeColor=Number(b.dataset.freeColor);document.querySelectorAll('.free-color').forEach(el=>el.classList.toggle('on',el===b));});
 $('free-size').oninput=e=>{state.freeSize=Number(e.target.value);};
 $('free-undo').onclick=()=>{if(freeEditor?.undo()){state.saveFreeDraft(freeEditor.piece.pixels);save();}};
 $('free-redo').onclick=()=>{if(freeEditor?.redo()){state.saveFreeDraft(freeEditor.piece.pixels);save();}};
 $('free-back').onclick=()=>{openAlbum(albumReturn||{});};
 $('free-discard').onclick=()=>{if($('free-discard').dataset.confirm!=='1'){$('free-discard').dataset.confirm='1';$('free-discard').textContent='确定放弃？';return;}state.discardFree();save();toast('草稿已放弃。','ok');openAlbum(albumReturn||{});};
 $('free-finish').onclick=()=>{
  if(!state.freeDraft||!freeEditor)return;
  state.saveFreeDraft(freeEditor.piece.pixels);
  const work=state.finishFree();
  if(!work){toast('这张草稿已经入册过了。','deny');return;}
  save();sound('coin');toast('已入册：可以去相册改名、写心得。','ok');openAlbum({filter:'all',open:work.id});
 };
}
