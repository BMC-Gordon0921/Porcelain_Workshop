import {ATLAS_PAGES, pageView, unlockedCount} from './atlas.js';
import {ATLAS_STORIES} from './assets/data/atlas-stories.js';
import {artifactBlurb, artifactImages} from './assets/data/artifacts.js';
import {canViewArtifact3D, createArtifactViewer} from './artifact-viewer.js';
import {SCENES} from './campaign.js';
import {getLang} from './i18n.js';
import {pieceImage} from './piece-image.js';
import {publicAsset} from './public-assets.js';

const $=id=>document.getElementById(id);
const L=text=>typeof text==='string'?text:(text&&(text[getLang()]||text.zh))||'';
const atlasHero=page=>page.artifacts[page.hero||0];

export function createAtlasPanel({getState,taskShell,closeTask,setPreview}){
  let atlasFocus=null;
  function openAtlas(pageId=null){
    atlasFocus=pageId&&ATLAS_PAGES.some(p=>p.id===pageId)?{id:pageId,read:true}:null;
    taskShell('atlas','','瓷器图鉴',`${unlockedCount(getState().pieces)} / ${ATLAS_PAGES.length} 页已收录`,'<div id="atlas-content"></div>','<div class="task-action-row"><button class="primary-button" id="atlas-done">回到图鉴</button></div>');
    renderAtlas();
  }
  function renderAtlas({preserveScroll=false}={}){
    const host=$('atlas-content'),page=atlasFocus&&ATLAS_PAGES.find(p=>p.id===atlasFocus.id);
    const reading=page&&atlasFocus.read&&pageView(page,getState().pieces).unlocked;
    setPreview(null);
    host.innerHTML=!page?atlasWallMarkup():reading?atlasReadMarkup(page):atlasShowcaseMarkup(page);
    const stage=host.querySelector('[data-artifact-view]');
    if(stage){const viewer=createArtifactViewer(stage,{id:stage.dataset.artifactView});if(viewer)setPreview(viewer);else{stage.parentElement.querySelector('.atlas-view-hint')?.remove();stage.replaceWith(atlasArtifactImage(page));}}
    if(!preserveScroll)host.closest('.task-panel').scrollTop=0;
    for(const el of host.querySelectorAll('[data-atlas-open]'))el.onclick=()=>{atlasFocus={id:el.dataset.atlasOpen,read:false};renderAtlas();host.querySelector('[data-atlas-back]').focus({preventScroll:true});};
    const back=host.querySelector('[data-atlas-back]');
    if(back)back.onclick=()=>{
      atlasFocus=reading?{id:page.id,read:false}:null;
      renderAtlas();
      const destination=reading?host.querySelector('[data-atlas-read]'):host.querySelector(`[data-atlas-open="${page.id}"]`);
      if(!reading&&destination)destination.closest('details').open=true;
      destination?.focus({preventScroll:true});
    };
    const read=host.querySelector('[data-atlas-read]');
    if(read)read.onclick=()=>{atlasFocus={id:page.id,read:true};renderAtlas();host.querySelector('[data-atlas-back]').focus({preventScroll:true});};
    // 底部按钮跟着层级走：卡片墙才是出口，抽屉与详情页只退回图鉴。
    const done=$('atlas-done');
    if(done){done.textContent=page?'回到图鉴':'回到工坊';done.onclick=page?()=>{atlasFocus=null;renderAtlas();}:closeTask;}
  }
  function atlasWallMarkup(){
    const state=getState();
    return `<p class="atlas-note">按工坊分四个抽屉。收录过对应的单子才翻开，集齐一站 3 页可领 120 币一次性奖励。</p><div class="atlas-drawers">${SCENES.map((scene,i)=>{
      const pages=ATLAS_PAGES.filter(p=>p.scene===i);
      const got=pages.filter(p=>pageView(p,state.pieces).unlocked).length;
      return `<details class="atlas-drawer"${i===state.scene?' open':''}><summary><span class="atlas-drawer-name">0${i+1} · ${scene.name}</span><span class="terra-chip">${got} / ${pages.length} 页</span></summary><div class="atlas-cards">${pages.map(page=>{
        const view=pageView(page,state.pieces),hero=atlasHero(page);
        return `<button type="button" class="atlas-card ${view.unlocked?'':'locked'}" data-atlas-open="${page.id}" aria-label="${L(hero.name)}${view.unlocked?'':` · 收录这一单后可翻页`}"><img class="atlas-card-art" src="${publicAsset(artifactImages(hero.model).thumb)}" alt="" loading="lazy"/><b>${L(hero.name)}</b><span class="terra-chip">${scene.name}</span>${view.unlocked?'':'<span class="atlas-card-lock" aria-hidden="true">待收录</span>'}</button>`;
      }).join('')}</div></details>`;
    }).join('')}</div>`;
  }
  function atlasArtifactImage(page){
    const hero=atlasHero(page);
    const img=document.createElement('img');img.src=publicAsset(artifactImages(hero.model).full);img.alt=L(hero.name);
    return img;
  }
  function atlasShowcaseMarkup(page){
    const view=pageView(page,getState().pieces),hero=atlasHero(page);
    const stage=canViewArtifact3D()
      ?`<canvas class="atlas-showcase-canvas" data-artifact-view="${hero.model}" aria-label="${L(hero.name)}，拖动旋转"></canvas><span class="atlas-view-hint">拖动旋转</span>`
      :`<img src="${publicAsset(artifactImages(hero.model).full)}" alt="${L(hero.name)}"/>`;
    const mine=view.unlocked
      ?`<div class="atlas-mine"><figure><img src="${pieceImage(view.piece,224)}" alt="你的这件"/></figure><dl>${[['形状',view.diff.shape],['上色',view.diff.paint],['得分',view.diff.score]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v===null||v===undefined?'—':v}</dd></div>`).join('')}</dl><span class="terra-chip">${view.piece.sold?'已售出':'你的这件'}</span></div><p class="atlas-mine-blurb">${artifactBlurb(hero.model,getLang())}</p><button type="button" class="primary-button atlas-read-entry" data-atlas-read>了解详情 <span aria-hidden="true">→</span></button>`
      :`<p class="atlas-mine-blurb">收录这一单后可翻页。</p>`;
    return `<button type="button" class="atlas-back" data-atlas-back><span aria-hidden="true">←</span> 全部图鉴</button><article class="atlas-showcase"><figure class="atlas-showcase-art">${stage}</figure><div class="atlas-showcase-info"><span class="terra-chip">${SCENES[page.scene].name}</span><h3>${L(hero.name)}</h3><small>${L(hero.dynasty)} · ${L(hero.collection)}</small>${mine}</div></article>`;
  }
  function atlasReadMarkup(page){
    const hero=atlasHero(page);
    const stage=canViewArtifact3D()
      ?`<canvas class="atlas-read-canvas" data-artifact-view="${hero.model}" aria-label="${L(hero.name)}，拖动旋转"></canvas><span class="atlas-view-hint">拖动旋转</span>`
      :`<img src="${publicAsset(artifactImages(hero.model).full)}" alt="${L(hero.name)}"/>`;
    const story=ATLAS_STORIES[page.id];
    const storyCopy=story?L(story.observe).split('\n\n').map(paragraph=>`<p>${paragraph}</p>`).join(''):'';
    const source=(s={})=>{const label=L(s)||'馆藏说明';return `<li>${s.url?`<a href="${s.url}" target="_blank" rel="noreferrer noopener">${label}</a>`:`<span>${label}</span> <small>未附在线页面</small>`}${s.verifiedAt?` <small>核对于 ${s.verifiedAt}</small>`:''}</li>`;};
    return `<button type="button" class="atlas-back" data-atlas-back><span aria-hidden="true">←</span> 返回</button><article class="atlas-read"><figure>${stage}</figure><h3>${L(hero.name)}</h3><p class="atlas-read-meta">${L(hero.dynasty)} · ${L(hero.collection)}</p>${story?`<section class="atlas-term atlas-story" aria-labelledby="atlas-story-heading"><h4 id="atlas-story-heading">${L({zh:'看器物，试工艺',en:'Look closely, then try it'})}</h4>${storyCopy}<p><strong>${L({zh:'在工坊试试',en:'Try it in the workshop'})}</strong> ${L(story.tryInWorkshop)}</p></section>`:''}<p class="atlas-read-summary">${L(hero.summary)}</p><section class="atlas-term"><b>工艺词条 · ${L(page.term)}</b><p>${L(page.termText)}</p></section><footer class="atlas-read-sources"><b>来源</b><ul>${source(hero.source)}${story?.source&&story.source.url!==hero.source?.url?source(story.source):''}</ul></footer></article>`;
  }

  return {open:openAtlas,refresh:()=>renderAtlas({preserveScroll:true})};
}
