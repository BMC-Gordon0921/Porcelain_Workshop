// A small, deterministic relief canvas: 0 is empty, 1–5 are actual clay/paint colors.
export const SIZE = 112;
import {SCENES, ORDERS_PER_SCENE, rewardForScore} from './campaign.js';
import {freshTutorial,completedTutorial,tutorialInfo,nextTutorialStep,tutorialAllows} from './tutorial.js';
import {WORKBENCH_IDS,UPGRADE_COSTS,freshWorkshopLevels,restoreWorkshopLevels,FIRE_DURATION,FIRE_HEAT_RATE,FIRE_COOL_RATE,FIRE_START_HEAT,fireBand,fireGrade,fireRatio,fireSeed,createFireDrift,orderIncome,EFFICIENCY_LIMIT_MS} from './workshop.js';
import {V12} from './assets/data/v12.js';
import {PATTERN_BY_ID,patternFor,patternsOfScene} from './assets/data/patterns.js';
import {MATERIALS,glazeIndexForSite,isGlaze} from './assets/data/materials.js';
import {offlineSettlement} from './gallery.js';
import {pendingRewards} from './rewards.js';
export const THUMB_SIZE = V12.showcase.thumb;
export const THUMB_LEN = THUMB_SIZE * THUMB_SIZE;
export const PASS_SCORE = 80;
// Firing is one continuous, twelve-second stoking beat: hold to heat, release to
// cool, and bank as much time as possible inside the drifting good/perfect band.
export const KILN_SECONDS = FIRE_DURATION;
export const KILN_GRADES = {
 perfect:{id:'perfect',label:'完美',multiplier:1.25},
 good:{id:'good',label:'成功',multiplier:1.1},
 plain:{id:'plain',label:'一般',multiplier:1},
};
// 调色板由材料登记表派生：换个地方作坊，本站釉色的材料号不会变，旧作品也不会跟着改色。
export const PALETTE = MATERIALS.map(m=>m?m.hex:null);
export const COLOR_NAMES = MATERIALS.map(m=>m?m.name.zh:'');
// 展示层窑变槽：只活在 displayPixels 返回的色板里，不写进 pixels，也不进存档。
export const VARIANT_SLOT = PALETTE.length;
// 窑变釉色卡（v1.2 §5.1）：只用于展示层重绘。
export const KILN_HEX = {瓷白:'#f2efe5',影青:'#cfe3e0',钴蓝:'#315fa9',霁蓝:'#2b4a8c',祭红:'#8f2b26',郎窑红:'#a8322b',茶叶末:'#7a7440',窑变紫:'#6b4a86'};
const zoneHit=(zone,y)=>zone==='rim'?y<SIZE*0.38:zone==='body'?y>=SIZE*0.42:true;
const hash32=(i,seed)=>{let h=(i^seed)>>>0;h=Math.imul(h^(h>>>15),2246822519)>>>0;h=Math.imul(h^(h>>>13),3266489917)>>>0;return ((h^(h>>>16))>>>0)/4294967296;};
// 展示层另存：pixels 一个字节不动，按 variant 另生成一份渲染用像素与调色板（不落存档）。
// 窑变只改「釉料那几号材料」在这一次渲染里指向的颜色，落在 VARIANT_SLOT，永不与材料号撞车。
export function displayPixels(pixels, variant){
 const glaze=variant&&KILN_HEX[variant.glaze]?variant.glaze:null;
 if(!glaze)return {pixels,colors:null};
 const strength=Math.max(0,Math.min(1,Number(variant.strength)||0)),seed=(Number(variant.seed)||1)>>>0,zone=variant.zone||'body',out=pixels.slice();
 for(let i=0;i<out.length;i++){
  if(!isGlaze(out[i]))continue;
  if(!zoneHit(zone,(i/SIZE)|0))continue;
  if(strength<1&&hash32(i,seed)>strength)continue;
  out[i]=VARIANT_SLOT;
 }
 const colors=[...PALETTE];colors[VARIANT_SLOT]=KILN_HEX[glaze];
 return {pixels:out,colors};
}
export const PRESETS = [
 {id:'band-pot',name:'一抹水纹罐',customer:'Mabel',species:'rabbit',task:'把瓷泥做成圆润的罐子，在中间画一条宽宽的主色横带，其余保持白色。',hint:'横带保持平整，上下留出白色。'},
 {id:'tall-pot',name:'双环弦纹瓶',customer:'Bramble',species:'bear',task:'做一个细高、短颈的白瓷瓶，在瓶身画两条宽主色横带。',hint:'两条横带中间留出清楚的白色间隔。'},
 {id:'dot-jar',name:'三点苔痕坛',customer:'Clover',species:'cat',task:'做一个宽肚瓷坛，在白色瓶身的中间画三个大主色圆点。',hint:'用中等画笔，分别画出三个圆点。'},
 {id:'rim-pot',name:'沿口瓷罐',customer:'Juniper',species:'bear',task:'把罐口做宽、底部收窄，再沿顶部画一圈宽主色边。',hint:'只需要在宽罐口上画一条厚实的主色边。'},
 {id:'moon-jar',name:'双带月光罐',customer:'Hazel',species:'rabbit',task:'做一个短颈的圆形月光罐，在瓶身画两条宽的竖向主色带。',hint:'两条主色带中间留出一条白色区域。'}
];
export const DESIGNS = Object.fromEntries(PRESETS.map(p=>[p.id,p]));
export const CAMPAIGN_PRESETS = PRESETS.slice(0,ORDERS_PER_SCENE);
const ellipse=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
const rect=(x,y,l,t,r,b)=>x>=l&&x<=r&&y>=t&&y<=b;
function poly(x,y,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;}return inside;}
// 关卡纹样（docs/patterns-1.2.1.json 编译而来）按笔划叠加求像素：后画的盖前面的，
// 因此 3–10 条笔划就能拼出「器形 + 主色纹样」。形状只认 poly/rect/ellipse/ring/arc/dots。
function angleOf(x,y,cx,cy){const a=Math.atan2(y-cy,x-cx)*180/Math.PI;return a<0?a+360:a;}
export function strokeHit(s,x,y){
 switch(s.shape){
  case 'poly':return poly(x,y,s.points);
  case 'rect':return x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h;
  case 'ellipse':return ((x-s.cx)/s.rx)**2+((y-s.cy)/s.ry)**2<=1;
  case 'ring':{
   const r=Math.hypot(x-s.cx,y-s.cy);
   // thickness 是环带宽度（关卡纹样用），inner 是旧写法（内半径）。
   if(s.thickness!=null)return Math.abs(r-s.r)<=(s.thickness/2);
   return r<=s.r&&r>=(s.inner??0);
  }
  case 'arc':{
   const r=Math.hypot(x-s.cx,y-s.cy),half=(s.thickness??2)/2;
   if(r>s.r+half||r<s.r-half)return false;
   const a=angleOf(x,y,s.cx,s.cy),from=((s.from%360)+360)%360,to=((s.to%360)+360)%360;
   return from<=to?a>=from&&a<=to:a>=from||a<=to;
  }
  case 'dots':{
   if(s.points)return s.points.some(([cx,cy])=>Math.hypot(x-cx,y-cy)<=(s.radius??3));
   // 关卡纹样写法：以 cx 居中、count 个点横向铺开，总跨度 spread。
   const n=Math.max(1,s.count??1),gap=n>1?(s.spread??0)/(n-1):0,left=(s.cx??50)-gap*(n-1)/2,cy=s.cy??50;
   for(let i=0;i<n;i++)if(Math.hypot(x-left-gap*i,y-cy)<=(s.radius??3))return true;
   return false;
  }
  default:return false;
 }
}
export function strokePixel(strokes,x,y){
 let color=0;
 for(const s of strokes)if(strokeHit(s,x,y))color=s.color;
 return color;
}
export function targetPixel(id,x,y,glaze=glazeIndexForSite(PATTERN_BY_ID[id]?.scene??0)){
 let shape=false,color=1;
 const pattern=PATTERN_BY_ID[id];
 if(pattern){const v=strokePixel(pattern.strokes,x,y);return v===2?glaze:v;}
 if(id==='band-pot'){
  const r=y<31?14:y<53?14+15*Math.sin((y-31)/22*Math.PI/2):29*Math.sqrt(Math.max(0,1-((y-53)/43)**2));
  shape=y>=19&&y<=84&&Math.abs(x-50)<=r;if(y>=54&&y<=66)color=2;
 }else if(id==='tall-pot'){
  const r=y<29?12:y<43?12+(y-29)*.65:y<76?21.1:21.1-(y-76)*.2;
  shape=y>=12&&y<=88&&Math.abs(x-50)<=r;if((y>=46&&y<=56)||(y>=69&&y<=79))color=2;
 }else if(id==='dot-jar'){
  shape=poly(x,y,[[29,23],[71,23],[80,36],[80,76],[70,85],[30,85],[20,76],[20,36]]);
  if(ellipse(x,y,33,55,6,6)||ellipse(x,y,50,55,6,6)||ellipse(x,y,67,55,6,6))color=2;
 }else if(id==='rim-pot'){
  shape=poly(x,y,[[18,24],[82,24],[82,37],[76,37],[68,85],[32,85],[24,37],[18,37]]);
  if(y<=37)color=2;
 }else if(id==='moon-jar'){
  shape=ellipse(x,y,50,56,31,31)||rect(x,y,39,18,61,36);
  if(y>=38&&y<=77&&((x>=33&&x<=43)||(x>=57&&x<=67)))color=2;
 }
 return shape?(color===2?glaze:color):0;
}
export function createTarget(id,scene=null){if(!DESIGNS[id]&&!PATTERN_BY_ID[id])throw new Error('Unknown sculpture preset');const glaze=glazeIndexForSite(scene??(PATTERN_BY_ID[id]?.scene??0)),pixels=new Uint8Array(SIZE*SIZE);for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)pixels[y*SIZE+x]=targetPixel(id,(x+.5)/SIZE*100,(y+.5)/SIZE*100,glaze);return pixels;}
export function makeBlank(){
 const pixels=new Uint8Array(SIZE*SIZE);
 // The same full lump is supplied for every design. It contains no target geometry.
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const nx=Math.abs((x+.5-SIZE/2)/(SIZE*.455)),ny=Math.abs((y+.5-SIZE/2)/(SIZE*.445));
  if(nx**4+ny**4<=1)pixels[y*SIZE+x]=1;
 }
 return pixels;
}
export const STATION_TOOLS={wheel:'push',carve:'cut',paint:'paint'};
function rowBounds(pixels,row,horizontal=true){
 const at=a=>horizontal?pixels[row*SIZE+a]:pixels[a*SIZE+row];
 let left=0,right=SIZE-1;while(left<SIZE&&!at(left))left++;while(right>=left&&!at(right))right--;
 return {left,right};
}
export function suppliedClay(target,level=1){
 if(!target)return makeBlank();
 const index=Math.max(1,Math.min(V12.clayRatios.length,level|0))-1;
 return index===0?columnMask(target,V12.clayRatios[0]):slimMask(target,V12.clayRatios[index]);
}
// 目标占用的行范围：三级泥形的纵向必须覆盖它，否则推泥会直接跳过这些空行。
function rowSpan(pixels){
 const empty=y=>{const b=rowBounds(pixels,y);return b.right<b.left;};
 let top=0,bottom=SIZE-1;while(top<SIZE&&empty(top))top++;while(bottom>top&&empty(bottom))bottom--;
 return {top,bottom};
}
// Lv1：竖长泥柱。整段同宽（目标最大宽 × ratio）、高覆盖目标全部行、四角倒圆。
export function columnMask(target,ratio){
 const {top,bottom}=rowSpan(target),result=new Uint8Array(SIZE*SIZE);
 if(top>SIZE-1||bottom<top)return result;
 let minLeft=SIZE,maxRight=-1;
 for(let y=top;y<=bottom;y++){const b=rowBounds(target,y);if(b.right<b.left)continue;minLeft=Math.min(minLeft,b.left);maxRight=Math.max(maxRight,b.right);}
 if(maxRight<0)return result;
 // 柱形要落在画布竖直中轴上并取偶数宽：镜像轴是 x ↔ SIZE-1-x，只有 left+right=SIZE-1 的行才严格对称。
 const width=Math.max(4,Math.round((maxRight-minLeft+1)*ratio/2)*2);
 const left=(SIZE-width)/2,right=left+width-1;
 const half=width/2,r=Math.max(0,Math.min(V12.clayCornerRadius,half-1));
 for(let y=top;y<=bottom;y++){
  const dy=Math.min(y-top,bottom-y),inset=dy>=r?0:Math.round(r-Math.sqrt(Math.max(0,r*r-(r-dy)*(r-dy))));
  for(let x=left+inset;x<=right-inset;x++)result[y*SIZE+x]=1;
 }
 return result;
}
// Lv2/Lv3：瘦器形。逐行按目标该行宽度 × ratio 收细，行范围与中线不变。
export function slimMask(target,ratio){
 const {top,bottom}=rowSpan(target),result=new Uint8Array(SIZE*SIZE);
 for(let y=top;y<=bottom;y++){
  const b=rowBounds(target,y);if(b.right<b.left)continue;
  const narrowed=Math.max(5,Math.round((b.right-b.left+1)*ratio));
  const left=Math.round((b.left+b.right+1)/2-narrowed/2);
  for(let x=left;x<left+narrowed;x++)if(x>=0&&x<SIZE)result[y*SIZE+x]=1;
 }
 return result;
}
export function protectedCut(pixels,before,target,level){
 if(level<2)return;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x;if(!target[i]||!before[i]||pixels[i])continue;
  const interior=x>0&&y>0&&x<SIZE-1&&y<SIZE-1&&target[i-1]&&target[i+1]&&target[i-SIZE]&&target[i+SIZE];
  if(level===3||interior)pixels[i]=before[i];
 }
}
export const pixelsEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
// 手掌半径上下限统一读配置，取泥台的滑块和推泥判定不能各写一套数字。
const handRadius=v=>Math.max(V12.handRadius.min,Math.min(V12.handRadius.max,v));
// Pick an exterior edge once, independently of the eventual drag direction.
export function clayEdge(pixels,x,y,radius=18,tolerance=0,axis=null){
 if(!Number.isFinite(x+y+radius))return null;
 radius=handRadius(radius)+tolerance;let best=null,distance=radius;
 for(const horizontal of axis===null?[true,false]:[axis]){
  const cross=horizontal?y:x;
  const index=(a,b)=>horizontal?b*SIZE+a:a*SIZE+b;
  for(let row=Math.max(0,Math.floor(cross-radius));row<Math.min(SIZE,Math.ceil(cross+radius));row++){
   let left=0,right=SIZE-1;while(left<SIZE&&!pixels[index(left,row)])left++;while(right>left&&!pixels[index(right,row)])right--;
   if(right-left<5)continue;
   for(const fromLeft of [true,false]){
    const along=(fromLeft?left:right)+.5,px=horizontal?along:row+.5,py=horizontal?row+.5:along,d=Math.hypot(px-x,py-y);
    if(d<distance){distance=d;best={x:px,y:py,horizontal,fromLeft};}
   }
  }
 }
 return best;
}
export function pushClay(pixels,x0,y0,x1,y1,radius=18,grab=undefined,options={}){
 if(!Number.isFinite(x0+y0+x1+y1+radius))return false;
 radius=handRadius(radius);
 const dx=x1-x0,dy=y1-y0;if(Math.hypot(dx,dy)<.3)return false;
 // 抓取方向跟随主拖动方向：抓到水平边就只认水平拖动，抓到竖直边只认垂直拖动。
 const wantsHorizontal=Math.abs(dx)>=Math.abs(dy);
 if(grab&&grab.horizontal!==wantsHorizontal)grab=null;
 // 任意位置都能起笔：先按拖动轴找近边，深按在瓷泥内部时放宽搜索，只移动手下那一带。
 grab=grab||clayEdge(pixels,x0,y0,radius,10,wantsHorizontal)||clayEdge(pixels,x0,y0,radius,90,wantsHorizontal);
 if(!grab)return false;
 const {horizontal,fromLeft}=grab,along=horizontal?grab.x:grab.y,cross=horizontal?grab.y:grab.x,rawDelta=horizontal?dx:dy,delta=options.target?Math.max(-28,Math.min(28,rawDelta)):rawDelta,before=pixels.slice();let changed=false;
 const index=(a,b)=>horizontal?b*SIZE+a:a*SIZE+b;
 // Compress/stretch whole bands of clay under a broad hand. Paint moves with the clay.
 const rows=[];for(let row=Math.max(0,Math.floor(cross-radius));row<Math.min(SIZE,Math.ceil(cross+radius));row++){rows.push(row);if(options.symmetric&&!horizontal&&SIZE-1-row!==row)rows.push(SIZE-1-row);}
 for(const row of rows){
  let left=0,right=SIZE-1;while(left<SIZE&&!before[index(left,row)])left++;while(right>left&&!before[index(right,row)])right--;
  if(right-left<5)continue;const edge=fromLeft?left:right;if(Math.abs(along-edge)>radius)continue;
  const own=Math.abs(row+.5-cross);const d=(options.symmetric&&!horizontal?Math.min(own,Math.abs(SIZE-1-row+.5-cross)):own)/radius;if(d>=1)continue;const influence=(1+Math.cos(d*Math.PI))/2;
  let shift=delta*influence;
  if(options.target&&Math.abs(delta)>=.75){const target=rowBounds(options.target,row,horizontal),wanted=fromLeft?target.left:target.right,proposed=edge+shift,level=options.level||1;if(target.right>=target.left&&Math.abs(wanted-proposed)<=level)shift+=(wanted-proposed)*[.25,.4,.55][level-1];}
  let newLeft=fromLeft?Math.max(0,Math.min(right-5,Math.round(left+shift))):left;
  let newRight=fromLeft?right:Math.min(SIZE-1,Math.max(left+5,Math.round(right+shift)));
  // 对称推泥的结果必须严格镜像：只按 delta 平移另一条边，窄行（如 Lv1 泥柱）会因最小宽度钳制而歪掉。
  if(options.symmetric&&horizontal){
   const half=3;
   if(fromLeft){const mirrorRight=SIZE-1-newLeft;if(mirrorRight-newLeft>=half*2){newRight=mirrorRight;}else{newLeft=Math.floor((SIZE-half*2)/2);newRight=newLeft+half*2-1;}}
   else{const mirrorLeft=SIZE-1-newRight;if(newRight-mirrorLeft>=half*2){newLeft=mirrorLeft;}else{newRight=SIZE-1-Math.floor((SIZE-half*2)/2);newLeft=newRight-half*2+1;}}
  }
  for(let a=Math.min(left,newLeft);a<=Math.max(right,newRight);a++)pixels[index(a,row)]=0;
  for(let a=newLeft;a<=newRight;a++){const src=Math.round(left+(a-newLeft)/(newRight-newLeft)*(right-left));pixels[index(a,row)]=before[index(src,row)];}
 }
 for(let i=0;i<pixels.length;i++)if(pixels[i]!==before[i]){changed=true;break;}return changed;
}
export function applyBrush(pixels,x0,y0,x1,y1,radius,tool,color=2){
 if(!Number.isFinite(x0+y0+x1+y1+radius)||radius<=0)return false;
 const left=Math.max(0,Math.floor(Math.min(x0,x1)-radius)),right=Math.min(SIZE-1,Math.ceil(Math.max(x0,x1)+radius));
 const top=Math.max(0,Math.floor(Math.min(y0,y1)-radius)),bottom=Math.min(SIZE-1,Math.ceil(Math.max(y0,y1)+radius));
 const vx=x1-x0,vy=y1-y0,length=vx*vx+vy*vy;let changed=false;
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const t=length?Math.max(0,Math.min(1,((x+.5-x0)*vx+(y+.5-y0)*vy)/length)):0;
  if((x+.5-(x0+t*vx))**2+(y+.5-(y0+t*vy))**2>radius*radius)continue;
  const i=y*SIZE+x,old=pixels[i],next=tool==='cut'?0:tool==='add'?(old||1):old?color:0;
  if(next!==old){pixels[i]=next;changed=true;}
 }
 return changed;
}
export function compareSculpture(actual,target){
 let intersection=0,union=0,missing=0,excess=0;
 const expected=new Uint32Array(PALETTE.length),predicted=new Uint32Array(PALETTE.length),correct=new Uint32Array(PALETTE.length);
 for(let i=0;i<target.length;i++){const a=actual[i]||0,b=target[i];if(a||b)union++;if(a&&b)intersection++;if(a&&!b)excess++;if(b&&!a)missing++;if(b)expected[b]++;if(a)predicted[a]++;if(a===b&&b)correct[b]++;}
 const shape=union?intersection/union*100:0;
 let paint=0,classes=0;for(let c=1;c<PALETTE.length;c++)if(expected[c]||predicted[c]){paint+=(2*correct[c]/(expected[c]+predicted[c]))*100;classes++;}
 paint=classes?paint/classes:0;
 const raw=shape*.65+paint*.35;
 // Floor the displayed tenth so a failing 79.99 cannot look like a passing 80.
 return {score:Math.floor(raw*10+1e-8)/10,shape:Math.floor(shape*10+1e-8)/10,paint:Math.floor(paint*10+1e-8)/10,passed:raw+1e-9>=PASS_SCORE,missing,excess};
}
// v1.2 新字段全部可选：任何一项不合法只回落到缺省值，绝不把整份存档判死。
const signTier=v=>Number.isSafeInteger(v)&&v>=0&&v<=3?v:null;
const restoredVariant=v=>v&&typeof v==='object'&&typeof v.glaze==='string'?{glaze:v.glaze,seed:Number.isFinite(v.seed)?v.seed:0,strength:Number.isFinite(v.strength)?Math.max(0,Math.min(1,v.strength)):0,zone:typeof v.zone==='string'?v.zone:'body',rarity:['common','fine','master'].includes(v.rarity)?v.rarity:'common'}:null;
// 题签档位：已开站的站至少算买过一档，旧档（没有 gallery 或写成全 0）都能兜底，且从不降档。
function restoreGallery(value,collection){
 const owned=scene=>Array.isArray(collection)&&collection.some(item=>item.scene===scene);
 return Array.from({length:4},(_,i)=>Math.max(signTier(value?.[i])??0,owned(i)?1:0));
}
// 28×28 缩略图：4×4 块取占多数的材料（材料号直接存，取色时查登记表）。存档只存这张小图。
function thumbOf(pixels){
 const step=SIZE/THUMB_SIZE,out=new Array(THUMB_LEN).fill(0),counts=new Uint16Array(MATERIALS.length);
 for(let ty=0;ty<THUMB_SIZE;ty++)for(let tx=0;tx<THUMB_SIZE;tx++){
  counts.fill(0);let best=0,bestCount=0;
  for(let y=ty*step;y<(ty+1)*step;y++)for(let x=tx*step;x<(tx+1)*step;x++){const v=pixels[y*SIZE+x];if(v)counts[v]++;}
  for(let v=1;v<counts.length;v++)if(counts[v]>bestCount){best=v;bestCount=counts[v];}
  out[ty*THUMB_SIZE+tx]=best;
 }
 return out;
}
function restorePieces(value,legacy=false){
 const kept=new Map();
 for(const p of Array.isArray(value)?value:[]){
  if(!p||!Number.isSafeInteger(p.scene)||p.scene<0||p.scene>3||!Number.isSafeInteger(p.level)||p.level<1||p.level>5)continue;
  if(!Number.isFinite(p.score)||p.score<0||p.score>100)continue;
  if(!Array.isArray(p.thumb)||p.thumb.length!==THUMB_LEN||!p.thumb.every(v=>Number.isSafeInteger(v)&&v>=0&&v<MATERIALS.length))continue;
  const key=`${p.scene}:${p.level}`,glaze=glazeIndexForSite(p.scene);
  const thumb=legacy&&glaze!==2?p.thumb.map(v=>v===2?glaze:v):p.thumb.slice();kept.delete(key);
  const part=v=>Number.isFinite(v)&&v>=0&&v<=100?v:null;
  kept.set(key,{scene:p.scene,level:p.level,score:p.score,shape:part(p.shape),paint:part(p.paint),thumb,at:Number.isFinite(p.at)&&p.at>=0?p.at:0,variant:restoredVariant(p.variant)});
 }
 return [...kept.values()].slice(-V12.showcase.pieceLimit);
}
// 已领奖励 id：只认非空字符串，去重，封顶 32 条（远大于现有 4 条，留足将来扩展）。
function restoreClaimed(value){
 const ids=(Array.isArray(value)?value:[]).filter(id=>typeof id==='string'&&id.length>0&&id.length<=48);
 return [...new Set(ids)].slice(-32);
}
// v1.2.1 展示柜：4 区各自独立，槽位存 `${scene}:${level}` 的件 key；坏字段只丢该格。
// 上限由题签档位决定，存档里多出来的等级也压回去，避免旧档/改档越权。
const SLOT_COUNT=V12.cabinet.tiers*V12.cabinet.slotsPerTier;
function restoreCabinet(value,gallery){
 const list=Array.isArray(value)?value:[];
 return Array.from({length:4},(_,scene)=>{
  const raw=list[scene]&&typeof list[scene]==='object'?list[scene]:null;
  const maxLevel=Math.min(V12.cabinet.tiers,Math.max(V12.cabinet.baseLevel,signTier(gallery?.[scene])??0));
  const level=Math.max(V12.cabinet.baseLevel,Math.min(maxLevel,Number.isSafeInteger(raw?.level)?raw.level:V12.cabinet.baseLevel));
  const open=level*V12.cabinet.slotsPerTier,slots=Array(SLOT_COUNT).fill(null);
  const seen=new Set();
  for(let i=0;i<open;i++){
   const key=raw?.slots?.[i];
   if(typeof key!=='string'||seen.has(key))continue;
   const [s,l]=key.split(':').map(Number);
   if(s!==scene||!Number.isSafeInteger(l)||l<1||l>ORDERS_PER_SCENE)continue;
   seen.add(key);slots[i]=key;
  }
  return {level,slots};
 });
}
function restoreCabinetSkins(value){return Array.from({length:4},(_,i)=>value?.[i]===true);}
export class SculptureChallenge {
 constructor({tutorial=true}={}){this.tutorial=tutorial?freshTutorial():completedTutorial();this.scene=0;this.phase='levels';this.level=0;this.attempt=1;this.money=0;this.delivered=0;this.submissions=0;this.results=[];this.collection=[];this.workshopLevels=freshWorkshopLevels();this.shelf=[0,0,0,0];this.clock={lastAt:Date.now()};this.gallery=[0,0,0,0];this.pieces=[];this.claimed=[];this.lastRewards=[];this.kiln=null;this.cabinet=Array.from({length:4},()=>({level:V12.cabinet.baseLevel,slots:Array(SLOT_COUNT).fill(null)}));this.cabinetSkins=[false,false,false,false];this.revision=0;this.newPiece();}
 get tutorialStep(){return tutorialInfo(this.tutorial);}
 advanceTutorial(action){this.tutorial=nextTutorialStep(this.tutorial,action);}
 // 从菜单重看教学：手上还没有作品就回到第 1 步；已经有瓷泥/造型/彩绘/烧成，就从对应的下一步开始，
 // 否则为了看第一步得先重做（甚至重领瓷泥），会把进行中的作品冲掉。
 restartTutorial(){const step=!this.hasClay?'move':!this.hasShape?'wheel':!this.hasPaint?'paint':this.fired?'serve':'kiln';this.tutorial={status:'active',step};return this.tutorialStep;}
 allowsStation(station){return tutorialAllows(this.tutorial,station);}
 // 只用鼠标的玩家没有 WASD：给一个可点入口，跳过「先走动」直接去取泥台。
 skipWalkthrough(){
  if(this.tutorial?.status!=='active'||this.tutorial.step!=='move')return false;
  this.tutorial={status:'active',step:'clay'};return true;
 }
 stationLevel(id){return this.workshopLevels[this.scene][id]||1;}
 upgradeStation(id,expectedLevel=this.stationLevel(id)){
  if(!WORKBENCH_IDS.includes(id)||this.stationLevel(id)!==expectedLevel||expectedLevel>=3)return false;
  const cost=UPGRADE_COSTS[expectedLevel];if(this.money<cost)return false;
  this.finishStroke();this.money-=cost;this.workshopLevels[this.scene][id]++;return true;
 }
 advanceEfficiency(ms){if(this.hasClay&&this.canWork&&this.efficiency.eligible&&Number.isFinite(ms)&&ms>0)this.efficiency.elapsedMs+=ms;}
 get completed(){return new Set(this.collection.map(item=>item.scene)).size===SCENES.length;}
 get journeyCompleted(){return this.completed;}
 get startedJourney(){return !!this.journeyStarted||this.hasClay||this.submissions>0||this.money>0||this.collection.length>0;}
 isCollected(scene=this.scene){return this.collection.some(item=>item.scene===scene);}
 // v1.2.1 通行证不再是题签：去过的世界随时可回；没去过的世界只要当前这站的图鉴解锁到 2/3 就放行。
 atlasPages(scene=this.scene){return new Set(this.pieces.filter(p=>p.scene===scene&&p.level<=ORDERS_PER_SCENE).map(p=>p.level)).size;}
 worldUnlocked(scene=this.scene){return this.atlasPages(scene)>=V12.worldGate.atlasPagesRequired;}
 visited(scene){return scene===this.scene||this.firstScene===scene||!!this.sceneProgress?.[scene];}
 canSelectScene(scene){return Number.isInteger(scene)&&scene>=0&&scene<SCENES.length&&(!this.startedJourney||scene===this.scene||this.isCollected(scene)||this.visited(scene)||this.worldUnlocked(this.scene));}
 // 题签三档：一站只收一次钱，兼作开站门票与该站离线收益倍率（v1.2 取代 400 币贴画）。
 signTier(scene=this.scene){return this.gallery?.[scene]||0;}
 signInfo(scene=this.scene){const tier=this.signTier(scene);return tier?V12.signTiers[tier-1]:null;}
 signMultiplier(scene=this.scene){return this.signInfo(scene)?.mult||1;}
 signPrice(tier){const info=V12.signTiers[tier-1];return info?info.price:null;}
 sceneRequirements(){return {orders:this.scenePassed,total:ORDERS_PER_SCENE,atlas:this.atlasPages(),atlasRequired:V12.worldGate.atlasPagesRequired,purchased:['decal','crafted','complete'].includes(this.phase)||this.isCollected(),applied:this.isCollected(),missingCoins:Math.max(0,V12.signTiers[0].price-this.money),signTier:this.signTier()};}
 // ---- v1.2.1 展示柜：每区独立，题签档位决定该区最大等级，升级另付币 ----
 cabinetOf(scene=this.scene){return this.cabinet?.[scene]||{level:V12.cabinet.baseLevel,slots:Array(SLOT_COUNT).fill(null)};}
 cabinetMaxLevel(scene=this.scene){return Math.min(V12.cabinet.tiers,Math.max(V12.cabinet.baseLevel,this.signTier(scene)));}
 cabinetOpenSlots(scene=this.scene){return this.cabinetOf(scene).level*V12.cabinet.slotsPerTier;}
 cabinetUpgradeCost(scene=this.scene){const level=this.cabinetOf(scene).level;return level>=this.cabinetMaxLevel(scene)?null:V12.cabinet.upgradeCost[level]??null;}
 upgradeCabinet(scene=this.scene){const cost=this.cabinetUpgradeCost(scene);if(cost===null||this.money<cost)return false;this.money-=cost;this.cabinet[scene].level+=1;this.revision++;return true;}
 cabinetKey(piece){return `${piece.scene}:${piece.level}`;}
 cabinetSlots(scene=this.scene){const slots=this.cabinetOf(scene).slots;return Array.from({length:this.cabinetOpenSlots(scene)},(_,i)=>slots[i]?this.pieces.find(p=>p.scene===scene&&this.cabinetKey(p)===slots[i])||null:null);}
 placeInCabinet(index,key,scene=this.scene){
  const slots=this.cabinetOf(scene).slots;
  if(!Number.isInteger(index)||index<0||index>=this.cabinetOpenSlots(scene))return false;
  if(!this.pieces.some(p=>p.scene===scene&&this.cabinetKey(p)===key))return false;
  const at=slots.indexOf(key);if(at>=0)slots[at]=null;
  slots[index]=key;this.revision++;return true;
 }
 clearCabinetSlot(index,scene=this.scene){const slots=this.cabinetOf(scene).slots;if(!Number.isInteger(index)||index<0||index>=this.cabinetOpenSlots(scene)||!slots[index])return false;slots[index]=null;this.revision++;return true;}
 autoPlaceInCabinet(piece){
  const scene=piece.scene,slots=this.cabinetOf(scene).slots,key=this.cabinetKey(piece),open=this.cabinetOpenSlots(scene);
  const at=slots.indexOf(key);
  if(at>=0&&at<open)return;
  if(at>=0)slots[at]=null;
  let free=0;for(let i=0;i<open;i++)if(!slots[i]){free=i;break;}
  slots[free]=key;
 }
 // 题签一买就解锁该区展示柜的纹样装扮，但默认不应用，玩家自己挑。
 cabinetSkin(scene=this.scene){return this.signTier(scene)>0&&this.cabinetSkins?.[scene]===true;}
 toggleCabinetSkin(scene=this.scene){if(this.signTier(scene)<1)return false;const next=!this.cabinetSkin(scene);this.cabinetSkins[scene]=next;this.revision++;return next;}
 selectScene(scene){
  if(!this.canSelectScene(scene))return false;
  if(!this.startedJourney){this.journeyStarted=true;this.firstScene=scene;this.scene=scene;return true;}
  if(scene===this.scene)return true;
  this.finishStroke();this.sceneProgress??=Array(4).fill(null);this.sceneProgress[this.scene]=this.sceneSnapshot();
  this.scene=scene;const saved=this.sceneProgress[scene];
  if(saved)this.restoreSceneSnapshot(saved);else{this.phase=this.isCollected()?'crafted':'levels';this.level=0;this.attempt=1;this.newPiece();}
  this.activeStation=null;this.setStoking(false);return true;
 }
 stationAccess(id){
  const deny=(reason,next,kind)=>({allowed:false,reason,next,kind});
  // 展示柜随时可看：装的是本站自己的作品，不占三单进度，也不需要瓷泥。
  if(id==='cabinet')return {allowed:true,reason:'整理本站展示柜',next:'cabinet'};
  if(!WORKBENCH_IDS.includes(id))return deny('请选择一个工作台。',null);
  if(!this.canWork)return {allowed:true,reason:'查看本站进度',next:null};
  if(!this.allowsStation(id))return deny(this.tutorialStep.copy,this.nextStation(),'tutorial');
  if(id==='clay')return {allowed:true,reason:'领取瓷泥',next:id};
  if(!this.hasClay)return deny('请先到取泥台领取瓷泥。','clay');
  if(['wheel','carve','paint'].includes(id)){
   const lock=this.stationLock(id);
   if(lock==='fired')return deny('作品已烧成，请前往交付台。','serve');
   if(lock==='painted')return deny('作品已上色；重新塑形需领取新瓷泥。','clay');
   if(lock==='shape')return deny('请先到塑形台完成制胚。','wheel');
  }
  if(['kiln','serve'].includes(id)){
   if(!this.hasShape)return deny('请先到塑形台完成制胚。','wheel');
   if(!this.hasPaint)return deny('请先到彩绘台完成上色。','paint');
   if(id==='serve'&&!this.kilnResult)return deny('请先到窑炉完成烧制。','kiln');
  }
  return {allowed:true,reason:'按 F 开始操作',next:id};
 }
 get sceneInfo(){return SCENES[this.scene];}
 get sceneResults(){return this.results.filter(r=>r.scene===this.scene&&r.level<=ORDERS_PER_SCENE);}
 get scenePassed(){return this.sceneResults.length;}
 // 集章：某站三单全通过才盖一枚（v1.2 起不再看贴画）。
 stamps(scene){return this.results.filter(r=>r.scene===scene&&r.level<=ORDERS_PER_SCENE).length;}
 get sceneComplete(){return this.scenePassed===ORDERS_PER_SCENE;}
 get canWork(){return this.phase==='levels'||this.phase==='practice';}
 get canSubmit(){return this.canWork&&this.hasClay&&!!this.kilnResult&&this.allowsStation('serve');}
 get canPurchase(){return this.phase==='ready'&&this.sceneComplete&&this.money>=V12.signTiers[0].price;}
 get preset(){return this.phase==='practice'?PRESETS[this.level]:patternFor(this.scene,this.level+1)||PRESETS[this.level];}
 get hasPaint(){return this.piece.pixels.some(v=>isGlaze(v));}
 get hasShape(){return this.shapeEdits>0;}
 get stageIndex(){return this.kilnResult?3:this.hasPaint?2:this.hasShape?1:0;}
 get orders(){return this.phase==='levels'?patternsOfScene(this.scene).filter(p=>p.level>this.level).map((p,i)=>({id:this.scene*ORDERS_PER_SCENE+this.level+i+1,design:p.id})):this.phase==='practice'?[{id:SCENES.length*ORDERS_PER_SCENE+this.submissions+1,design:this.preset.id}]:[];}
 newPiece(){this.target=createTarget(this.preset.id,this.scene);this.piece={design:this.preset.id,stage:'sculpting',pixels:suppliedClay(this.target,this.stationLevel('clay')),revision:++this.revision};this.undoStack=[];this.redoStack=[];this.pendingStroke=null;this.edits=0;this.shapeEdits=0;this.hasClay=false;this.activeStation=null;this.fired=false;this.kiln=null;this.kilnResult=null;this._fireDrift=null;this.efficiency={elapsedMs:0,limitMs:EFFICIENCY_LIMIT_MS,eligible:false};}
 collectClay(){if(!this.canWork||!this.allowsStation('clay'))return false;this.newPiece();this.hasClay=true;this.efficiency.eligible=true;if(this.tutorialStep)this.tutorial={status:'active',step:'wheel'};return true;}
 stationLock(station){
  if(!this.canWork||!STATION_TOOLS[station])return null;
  if(!this.allowsStation(station))return 'tutorial';
  if(!this.hasClay)return 'clay';
  if(this.kilnResult)return station==='paint'?null:'fired';
  if(this.hasPaint&&(station==='wheel'||station==='carve'))return 'painted';
  if(station==='paint'&&!this.hasShape)return 'shape';
  return null;
 }
 startStation(station){if(!this.hasClay||!STATION_TOOLS[station]||!this.canWork||this.stationLock(station))return false;this.finishStroke();this.activeStation=station;return true;}
 endStation(){this.finishStroke();this.activeStation=null;}
 beginStroke(){
  if(!this.hasClay||!this.activeStation)return false;this.finishStroke();
  this.pendingStroke={pixels:this.piece.pixels.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits,kiln:this.kiln,kilnResult:this.kilnResult};return true;
 }
 finishStroke(){
  const before=this.pendingStroke;if(!before)return false;this.pendingStroke=null;
  if(pixelsEqual(before.pixels,this.piece.pixels)){this.edits=before.edits;this.kiln=before.kiln;this.kilnResult=before.kilnResult;this.fired=!!this.kilnResult;return false;}
  this.undoStack.push({pixels:before.pixels,station:before.station,edits:before.edits,shapeEdits:before.shapeEdits});if(this.undoStack.length>50)this.undoStack.shift();this.redoStack=[];this.advanceTutorial(before.station);return true;
 }
 invalidateFiring(){this.kiln=null;this.kilnResult=null;this.fired=false;}
 stroke(x0,y0,x1,y1,radius,tool,color,base=null,grab=undefined,options={}){
  if(!this.hasClay||STATION_TOOLS[this.activeStation]!==tool)return false;
  if(this.fired&&tool!=='paint')return false;
  if(tool==='paint'&&!this.hasShape)return false;
  const previous=this.piece.pixels.slice();if(tool==='push'&&base)this.piece.pixels=base.slice();
  if(tool==='paint'&&options.line&&base&&this.stationLevel('paint')>=2)this.piece.pixels=base.slice();
  if(tool==='push')pushClay(this.piece.pixels,x0,y0,x1,y1,radius,grab,{target:this.target,level:this.stationLevel('wheel'),symmetric:options.symmetric!==false});
  else {
   const before=this.piece.pixels.slice();applyBrush(this.piece.pixels,x0,y0,x1,y1,radius,tool,color);
   if(tool==='cut'&&options.protect!==false)protectedCut(this.piece.pixels,before,this.target,this.stationLevel('carve'));
   if(tool==='paint'&&options.mirror&&this.stationLevel('paint')===3)applyBrush(this.piece.pixels,SIZE-x0,y0,SIZE-x1,y1,radius,tool,color);
  }
  const changed=!pixelsEqual(previous,this.piece.pixels);
  if(changed){
   this.piece.revision=++this.revision;this.edits++;
   if(tool==='paint')this.piece.stage=this.fired?'fired':'painted';
   else{this.shapeEdits++;this.piece.stage=this.hasPaint?'painted':'shaped';this.invalidateFiring();}
  }return changed;
 }
 undo(){
  this.finishStroke();const last=this.undoStack.at(-1);if(!last||last.station!==this.activeStation||this.fired&&last.station!=='paint')return false;
  this.redoStack.push({pixels:this.piece.pixels.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits});
  const entry=this.undoStack.pop();this.piece.pixels=entry.pixels;this.piece.revision=++this.revision;this.edits=entry.edits;this.shapeEdits=entry.shapeEdits;
  if(last.station!=='paint')this.invalidateFiring();this.piece.stage=this.fired?'fired':this.hasPaint?'painted':this.hasShape?'shaped':'sculpting';return true;
 }
 redo(){
  this.finishStroke();const last=this.redoStack.at(-1);if(!last||last.station!==this.activeStation||this.fired&&last.station!=='paint')return false;
  this.undoStack.push({pixels:this.piece.pixels.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits});
  const entry=this.redoStack.pop();this.piece.pixels=entry.pixels;this.piece.revision=++this.revision;this.edits=entry.edits;this.shapeEdits=entry.shapeEdits;
  if(last.station!=='paint')this.invalidateFiring();this.piece.stage=this.fired?'fired':this.hasPaint?'painted':this.hasShape?'shaped':'sculpting';return true;
 }
 restart(){if(!this.canWork)return false;this.attempt++;this.newPiece();if(this.tutorialStep)this.tutorial={status:'active',step:'clay'};return true;}
 nextStation(){if(!this.canWork)return null;if(this.tutorialStep)return this.tutorial.step==='move'?'clay':this.tutorial.step;if(!this.hasClay)return 'clay';if(!this.hasShape)return 'wheel';if(!this.hasPaint)return 'paint';if(!this.kilnResult)return 'kiln';return 'serve';}
 fire(pace='normal',options={}){
  this.finishStroke();
  const second=!!options.second;
  if(this.kiln||!this.hasClay||!this.canWork||!this.hasShape||!this.hasPaint||!this.allowsStation('kiln'))return false;
  if(second? !this.canRefire(): !!this.kilnResult)return false;
  const level=this.stationLevel('kiln'),seed=fireSeed();this._fireDrift=createFireDrift(seed);
  this.kiln={pace:pace==='fast'?'fast':'normal',design:this.preset.id,revision:this.piece.revision,pixels:this.piece.pixels.slice(),duration:FIRE_DURATION,remaining:FIRE_DURATION,heat:FIRE_START_HEAT,center:.6,stoking:false,seed,bands:fireBand(level,second?V12.kiln.bandFactor:1),seconds:{perfect:0,good:0,fair:0},upgradeBonus:(level-1)*.1,second,glaze:second?options.glaze||null:null,zone:second?options.zone||'middle':'middle',previous:second?this.kilnResult:null};
  return true;
 }
 // 每件最多烧两次：第一次入窑照常计入奖励，第二次只为窑变，分数一点不改。
 canRefire(){return !!this.kilnResult&&!this.kiln&&this.canWork&&(this.kilnResult.firings||1)<V12.kiln.maxFirings;}
 kilnProgress(){if(this.kilnResult)return this.kilnResult.progress;const k=this.kiln;return k?k.heat:0;}
 setStoking(value){const k=this.kiln;if(!k)return false;k.stoking=!!value;return k.stoking;}
 tick(dt){
  if(!this.kiln||!Number.isFinite(dt)||dt<=0)return;
  const step=1/120;let left=Math.min(dt,this.kiln.remaining);
  while(this.kiln&&left>1e-9){
   const k=this.kiln,h=Math.min(left,step);left-=h;k.remaining=Math.max(0,k.remaining-h);
   k.heat=Math.min(1,Math.max(0,k.heat+(k.stoking?FIRE_HEAT_RATE:-FIRE_COOL_RATE)*h*(k.pace==='normal'?.7:1)));
   const drift=this._fireDrift||(this._fireDrift=createFireDrift(k.seed));
   k.center=drift(k.duration-k.remaining);
   const d=Math.abs(k.heat-k.center);
   if(d<=k.bands.perfect)k.seconds.perfect+=h;else if(d<=k.bands.good)k.seconds.good+=h;else k.seconds.fair+=h;
   if(k.remaining<=1e-9)this.finishFiring();
  }
 }
 finishFiring(){
  const k=this.kiln;if(!k)return;
  const seconds={perfect:+k.seconds.perfect.toFixed(4),good:+k.seconds.good.toFixed(4),fair:+k.seconds.fair.toFixed(4)};
  const grade=fireGrade(seconds),ratio=fireRatio(seconds);
  const firings=(k.previous?.firings||0)+1;
  this.kilnResult={grade,multiplier:Number((KILN_GRADES[grade].multiplier+k.upgradeBonus).toFixed(2)),duration:k.duration,seconds,ratio:Number(ratio.toFixed(3)),progress:k.heat,center:k.center,zones:{...k.bands},seed:k.seed,firings,variant:k.second?this.rollKilnVariant({ratio,seed:k.seed,glaze:k.glaze,zone:k.zone,previous:k.previous}):null};
  this.kiln=null;this.fired=true;this.piece.stage='fired';this._fireDrift=null;this.advanceTutorial('kiln');
 }
 // 窑变抽取（§5.2）：火候比例 × 釉料成功率决定成败；失败回退第一次的颜色（作品不毁、分数不动）。
 rollKilnVariant({ratio=0,seed=1,glaze=null,zone='middle',previous=null}={}){
  const info=V12.kiln.glazes.find(g=>g.id===glaze)||V12.kiln.glazes[0];
  const zoneInfo=V12.kiln.zones.find(z=>z.id===zone)||V12.kiln.zones[1];
  const chance=Math.min(.95,info.success*(.5+Math.max(0,Math.min(1,ratio))));
  const roll=hash32(seed^0x5f3a,seed);
  if(roll>chance)return previous?.variant?{...previous.variant,failed:true}:null;
  const pick=info.colors[Math.max(0,Math.min(2,1+zoneInfo.bias))]||info.colors[1];
  const gate=hash32(seed^0x1b7c,seed);
  const rarity=gate<V12.kiln.rarity.master*(.5+ratio)?'master':gate<V12.kiln.rarity.fine*(.6+ratio)?'fine':'common';
  return {glaze:pick,seed,strength:Number((.45+.55*Math.max(0,Math.min(1,ratio))).toFixed(2)),zone:zoneInfo.bias<0?'rim':zoneInfo.bias>0?'all':'body',rarity,failed:false};
 }
 submit(){
  if(!this.canWork||!this.hasClay)return {valid:false,passed:false,complete:this.completed,earned:0};
  this.finishStroke();if(!this.canSubmit)return {valid:false,passed:false,earned:0,reason:'firing-required'};
  this.advanceTutorial('serve');
  const practice=this.phase==='practice';
  const result={valid:true,...compareSculpture(this.piece.pixels,this.target),scene:this.scene,practice,level:this.level+1,attempt:this.attempt,design:this.preset.id,pixels:this.piece.pixels.slice(),target:this.target.slice()};
  const grade=KILN_GRADES[this.kilnResult.grade];
  result.kiln={...this.kilnResult,label:grade.label,multiplier:this.kilnResult.multiplier??grade.multiplier};
  result.baseEarned=rewardForScore(result.score);result.serveMultiplier=1+(this.stationLevel('serve')-1)*.1;
  if(!practice&&this.sceneResults.some(r=>r.level===result.level))return {valid:false,earned:0};
  Object.assign(result,orderIncome(result.baseEarned,{kiln:result.kiln.multiplier,serve:result.serveMultiplier,passed:result.passed,...this.efficiency,firstPass:!practice&&result.passed}));
  this.money+=result.earned;
  this.submissions++;
  if(result.passed)this.shelf[this.scene]=Math.min(9,(this.shelf[this.scene]||0)+1);
  if(practice){this.phase=this.isCollected()?'crafted':'ready';this.level=ORDERS_PER_SCENE-1;this.attempt=1;this.newPiece();}
  else if(result.passed){
   this.delivered++;
   this.recordPiece(result);
   this.results.push({scene:this.scene,level:result.level,score:result.score,earned:result.earned,baseEarned:result.baseEarned,kiln:result.kiln,serveMultiplier:result.serveMultiplier,regularEarned:result.regularEarned,serveBonus:result.serveBonus,efficiency:result.efficiency,efficiencyBonus:result.efficiencyBonus,firstPassBonus:result.firstPassBonus});
   if(this.level===ORDERS_PER_SCENE-1)this.phase='ready';
   else this.level++;
   this.attempt=1;this.newPiece();
  }else this.restart();
  return result;
 }
 // 展示柜收录：通过的一单收一件（体验课不算），同 scene:level 留最新，最多 12 件。
 recordPiece(result){
  if(!result?.passed||result.practice)return null;
  const piece={scene:result.scene,level:result.level,score:result.score,shape:Number.isFinite(result.shape)?result.shape:null,paint:Number.isFinite(result.paint)?result.paint:null,thumb:thumbOf(result.pixels),at:Date.now(),variant:restoredVariant(result.kiln?.variant)};
  this.pieces=this.pieces.filter(p=>!(p.scene===piece.scene&&p.level===piece.level));
  this.pieces.push(piece);
  if(this.pieces.length>V12.showcase.pieceLimit)this.pieces=this.pieces.slice(-V12.showcase.pieceLimit);
  this.autoPlaceInCabinet(piece);
  return piece;
 }
 // 领取未领的一次性奖励（目前是「集齐某站 3 页图鉴」）：金币到账，返回本次发放的列表。
 // 道具接口已留好（reward.items），v1.2 恒为空，将来接道具只改 rewards.js 与这里的落库。
 claimRewards(){
  const list=pendingRewards({pieces:this.pieces,claimed:this.claimed});
  if(!list.length)return [];
  for(const reward of list){
   this.claimed.push(reward.id);
   if(reward.coins>0)this.money+=reward.coins;
  }
  this.revision++;
  this.lastRewards=list;
  return list;
 }
 // 存档/退出时记一次在线时间，离线收益从这一刻起算。
 markSeen(now=Date.now()){this.clock={lastAt:now};}
 // 打开游戏结算离线收益：钱到账、时钟归位、返回结算数据（不足门槛返回 null）。
 collectOffline(now=Date.now()){
  const settlement=offlineSettlement({pieces:this.pieces,multipliers:this.gallery.map((_,i)=>this.signMultiplier(i)),lastAt:this.clock?.lastAt||0,now});
  this.markSeen(now);
  if(settlement){this.money+=settlement.coins;this.revision++;}
  return settlement;
 }
 beginPractice(level=0){
  if(!['ready','crafted','complete'].includes(this.phase)||!this.sceneComplete||!Number.isInteger(level)||level<0||level>=PRESETS.length)return false;
  this.phase='practice';this.level=level;this.attempt=1;this.newPiece();return true;
 }
 // 买题签：tier 1/2/3 = 签条/配盖/锦盒。买完即开站（phase 仍走原来的 decal，存档结构与旧档一致）。
 buyDecal(tier=1){
  const index=Math.max(1,Math.min(V12.signTiers.length,Math.trunc(tier)||1)),price=this.signPrice(index);
  if(!this.canPurchase||this.isCollected()||price===null||this.money<price)return false;
  this.money-=price;this.gallery[this.scene]=index;this.phase='decal';this.newPiece();return true;
 }
 // 已签档位可补差价升档：签条 200 → 配盖 350 补 150，配盖 → 锦盒 500 补 150。
 signUpgradeCost(tier, scene=this.scene){
  const index=Math.max(1,Math.min(V12.signTiers.length,Math.trunc(tier)||1)),owned=this.signTier(scene);
  if(!owned||index<=owned)return null;
  const diff=this.signPrice(index)-this.signPrice(owned);
  return diff>0?diff:null;
 }
 upgradeSign(tier, scene=this.scene){
  if(scene!==this.scene)return false;
  const cost=this.signUpgradeCost(tier,scene);
  if(cost===null||this.money<cost)return false;
  this.money-=cost;this.gallery[scene]=Math.max(1,Math.min(V12.signTiers.length,Math.trunc(tier)||1));this.revision++;return true;
 }
 applyDecal(){
  if(this.phase!=='decal'||this.isCollected())return false;
  this.collection.push({scene:this.scene,id:this.sceneInfo.id,product:this.sceneInfo.product});
  this.phase='crafted';return true;
 }
 nextScene(){
  if(this.phase!=='crafted')return false;
  if(this.completed){this.phase='complete';return true;}
  return this.selectScene(SCENES.findIndex((_,i)=>!this.isCollected(i)));
 }
 sceneSnapshot(){return {phase:this.phase,level:this.level,attempt:this.attempt,pixels:Array.from(this.piece.pixels),hasClay:this.hasClay,fired:this.fired,kilnResult:structuredClone(this.kilnResult),kiln:this.kiln?{...structuredClone(this.kiln),pixels:Array.from(this.kiln.pixels),stoking:false}:null,edits:this.edits,shapeEdits:this.shapeEdits,stage:this.piece.stage,efficiency:{...this.efficiency}};}
 restoreSceneSnapshot(data){
  this.phase=data.phase;this.level=data.level;this.attempt=data.attempt||1;this.newPiece();
  this.piece.pixels=Uint8Array.from(data.pixels);this.hasClay=!!data.hasClay&&this.canWork;this.fired=!!data.fired&&this.hasClay;
  this.edits=data.edits||0;this.shapeEdits=data.shapeEdits||0;this.piece.stage=data.stage||'sculpting';
  this.kilnResult=this.fired?structuredClone(data.kilnResult):null;
  this.efficiency=data.efficiency?{...data.efficiency}:{elapsedMs:0,limitMs:EFFICIENCY_LIMIT_MS,eligible:false};
  if(data.kiln&&this.hasClay&&!this.fired){this.kiln={...structuredClone(data.kiln),pace:data.kiln.pace==='normal'?'normal':'fast',pixels:this.piece.pixels.slice(),stoking:false};this._fireDrift=createFireDrift(this.kiln.seed);}
 }
 serialize(){const snapshot=this.sceneSnapshot(),progress=[...(this.sceneProgress||Array(4).fill(null))];progress[this.scene]=snapshot;return {version:10,...snapshot,journeyStarted:this.startedJourney,firstScene:this.firstScene??(this.startedJourney?this.scene:null),sceneProgress:progress,tutorial:{...this.tutorial},workshopLevels:this.workshopLevels,scene:this.scene,collection:this.collection,money:this.money,delivered:this.delivered,submissions:this.submissions,results:this.results,shelf:this.shelf,clock:{lastAt:this.clock?.lastAt||0},gallery:this.gallery,pieces:this.pieces,claimed:this.claimed,cabinet:this.cabinet.map(c=>({level:c.level,slots:[...c.slots]})),cabinetSkins:[...this.cabinetSkins]};}
 static restoreV9(data){
  const fresh=()=>new SculptureChallenge(),integer=v=>Number.isSafeInteger(v)&&v>=0;
  const validSnapshot=s=>s&&['levels','ready','practice','decal','crafted','complete'].includes(s.phase)&&integer(s.level)&&s.level<PRESETS.length&&Array.isArray(s.pixels)&&s.pixels.length===SIZE*SIZE&&s.pixels.every(p=>integer(p)&&p<PALETTE.length)&&(!s.kiln||(s.hasClay&&!s.fired&&s.kiln.duration===FIRE_DURATION&&Number.isFinite(s.kiln.remaining)&&s.kiln.remaining>0&&s.kiln.remaining<=FIRE_DURATION&&Number.isFinite(s.kiln.heat)&&s.kiln.heat>=0&&s.kiln.heat<=1&&integer(s.kiln.seed)&&['good','perfect'].every(k=>Number.isFinite(s.kiln.bands?.[k])&&s.kiln.bands[k]>0)&&['perfect','good','fair'].every(k=>Number.isFinite(s.kiln.seconds?.[k])&&s.kiln.seconds[k]>=0)));
  if(!integer(data.scene)||data.scene>=4||!integer(data.money)||!Array.isArray(data.sceneProgress)||data.sceneProgress.length!==4||!data.sceneProgress.every(s=>s===null||validSnapshot(s))||!validSnapshot(data.sceneProgress[data.scene]))return fresh();
  const c=fresh();c.scene=data.scene;c.money=data.money;c.submissions=integer(data.submissions)?data.submissions:0;
  c.results=(Array.isArray(data.results)?data.results:[]).filter(r=>r&&integer(r.scene)&&r.scene<4&&integer(r.level)&&r.level>=1&&r.level<=5&&Number.isFinite(r.score)&&r.score>=PASS_SCORE&&r.score<=100);
  if(new Set(c.results.map(r=>`${r.scene}:${r.level}`)).size!==c.results.length)return fresh();
  c.results=structuredClone(c.results);c.delivered=c.results.filter(r=>r.level<=ORDERS_PER_SCENE).length;
  c.collection=(Array.isArray(data.collection)?data.collection:[]).filter(item=>item&&integer(item.scene)&&SCENES[item.scene]?.id===item.id).map(item=>({scene:item.scene,id:item.id,product:SCENES[item.scene].product}));
  if(new Set(c.collection.map(v=>v.scene)).size!==c.collection.length)return fresh();
  for(let scene=0;scene<4;scene++){
   const count=c.results.filter(r=>r.scene===scene&&r.level<=ORDERS_PER_SCENE).length,s=data.sceneProgress[scene],collected=c.isCollected(scene);
   if(collected&&count!==ORDERS_PER_SCENE)return fresh();
   if(s&&(s.phase==='levels'?(s.level!==count||count>=ORDERS_PER_SCENE||collected):(count<ORDERS_PER_SCENE||(['crafted','complete'].includes(s.phase)&&!collected))))return fresh();
  }
  c.workshopLevels=restoreWorkshopLevels(data.workshopLevels);c.shelf=Array.from({length:4},(_,i)=>Math.min(9,integer(data.shelf?.[i])?data.shelf[i]:0));
  c.clock={lastAt:Number.isFinite(data.clock?.lastAt)&&data.clock.lastAt>=0?data.clock.lastAt:0};
  c.gallery=restoreGallery(data.gallery,c.collection);
  c.pieces=restorePieces(data.pieces,data.version<10);
  c.claimed=restoreClaimed(data.claimed);
  c.cabinet=restoreCabinet(data.cabinet,c.gallery);
  c.cabinetSkins=restoreCabinetSkins(data.cabinetSkins);
  // v9 及更早只有「主色」2 号一个釉位，换站改色。按各站自己的材料号重映射，旧件不再串色。
  // 旧档没有 cabinet 字段：把已有作品补摆进可开槽位（已摆好的是空操作）。
  c.pieces.forEach(p=>c.autoPlaceInCabinet(p));
  c.sceneProgress=structuredClone(data.sceneProgress);
  if(data.version<10)for(let scene=0;scene<4;scene++){
   const snap=c.sceneProgress?.[scene],glaze=glazeIndexForSite(scene);
   if(snap&&snap.pixels&&glaze!==2)snap.pixels=Array.from(snap.pixels,v=>v===2?glaze:v);
  }
  c.restoreSceneSnapshot(c.sceneProgress[c.scene]);
  c.journeyStarted=!!data.journeyStarted;c.firstScene=integer(data.firstScene)&&data.firstScene<4?data.firstScene:c.scene;
  c.tutorial=completedTutorial();
  if(c.submissions===0&&c.scene===c.firstScene&&c.level===0&&c.phase==='levels'&&tutorialInfo(data.tutorial)){
   c.tutorial={...data.tutorial};if(!c.hasClay&&c.tutorial.step!=='move')c.tutorial.step='clay';
   if(c.tutorial.step==='serve'&&!c.kilnResult)c.tutorial.step='kiln';
  }
  return c;
 }
 static restore(data){
  if(data?.version===9||data?.version===10)return this.restoreV9(data);
  const c=new SculptureChallenge();
  if(!data||![4,5,6,7,8].includes(data.version)||!Number.isInteger(data.level)||data.level<0||data.level>=PRESETS.length||!Array.isArray(data.pixels)||data.pixels.length!==SIZE*SIZE||data.pixels.some(p=>!Number.isInteger(p)||p<0||p>=PALETTE.length))return c;
  const integer=(v,fallback=0)=>Number.isSafeInteger(v)&&v>=0?v:fallback;
  const old=data.version===4;
  c.scene=old?0:integer(data.scene,0);
  c.phase=old?(data.completed?'ready':'levels'):data.phase;
  if(c.scene>=SCENES.length||!['levels','ready','practice','decal','crafted','complete'].includes(c.phase))return new SculptureChallenge();
  c.level=data.level;c.attempt=Math.max(1,integer(data.attempt,1));c.money=integer(data.money);c.submissions=integer(data.submissions,data.delivered||0);
  c.results=(Array.isArray(data.results)?data.results:[]).filter(r=>r&&Number.isInteger(r.level)&&r.level>=1&&r.level<=5&&Number.isFinite(r.score)&&r.score>=PASS_SCORE&&r.score<=100&&(old||(Number.isInteger(r.scene)&&r.scene>=0&&r.scene<=c.scene))).map(r=>({scene:old?0:r.scene,level:r.level,score:r.score,earned:integer(r.earned,rewardForScore(r.score)),baseEarned:integer(r.baseEarned,rewardForScore(r.score)),kiln:KILN_GRADES[r.kiln?.grade]?{...r.kiln}:null}));
  c.delivered=c.results.filter(r=>r.level<=ORDERS_PER_SCENE).length;
  c.collection=old?[]:(Array.isArray(data.collection)?data.collection:[]).filter((item,i)=>item&&item.scene===i&&SCENES[i]?.id===item.id).map(item=>({scene:item.scene,id:SCENES[item.scene].id,product:SCENES[item.scene].product}));
  const expectedCollection=c.scene+(['crafted','complete'].includes(c.phase)?1:0);
  const unique=new Set(c.results.map(r=>`${r.scene}:${r.level}`));
  if(unique.size!==c.results.length||c.collection.length!==expectedCollection||(c.phase==='complete'&&c.scene!==3))return new SculptureChallenge();
  const legacy=data.version<8,required=legacy?PRESETS.length:ORDERS_PER_SCENE;
  for(let scene=0;scene<c.scene;scene++){
   const levels=new Set(c.results.filter(r=>r.scene===scene).map(r=>r.level));
   if(!Array.from({length:required},(_,i)=>i+1).every(level=>levels.has(level)))return new SculptureChallenge();
  }
  const current=c.results.filter(r=>r.scene===c.scene),count=legacy?current.length:c.scenePassed;
  if(c.phase==='levels'?(count!==c.level||current.some(r=>r.level>c.level)||(!legacy&&c.level>=ORDERS_PER_SCENE)):count<required)return new SculptureChallenge();
  if(legacy&&c.phase==='levels'&&c.sceneComplete)c.phase=data.hasClay?'practice':'ready';
  if(!c.canWork)c.level=ORDERS_PER_SCENE-1;
  c.newPiece();{const glaze=glazeIndexForSite(c.scene);c.piece.pixels=Uint8Array.from(data.pixels).map(v=>v===2?glaze:v);}c.hasClay=c.canWork&&!!data.hasClay;c.fired=c.hasClay&&!!data.fired;c.edits=integer(data.edits);
  c.shapeEdits=Math.max(integer(data.shapeEdits),c.edits>0?1:0);
  c.piece.stage=c.fired?'fired':c.hasPaint?'painted':c.shapeEdits>0?'shaped':'sculpting';
  const savedGrade=data.kilnResult?.grade||data.kilnGrade,grade=Object.hasOwn(KILN_GRADES,savedGrade)?savedGrade:'plain';
  if(c.fired){
   const k=data.kilnResult,s=k?.seconds,seconds=s&&['perfect','good','fair'].every(key=>Number.isFinite(s[key])&&s[key]>=0)?{perfect:s.perfect,good:s.good,fair:s.fair}:null;
   const progress=Number.isFinite(k?.progress)?Math.max(0,Math.min(1,k.progress)):1;
   const multiplier=Number.isFinite(k?.multiplier)&&k.multiplier>=1&&k.multiplier<=1.45?k.multiplier:KILN_GRADES[grade].multiplier;
   c.kilnResult=seconds&&seconds.perfect+seconds.good+seconds.fair>0
    ?{grade,progress,multiplier,duration:Number.isFinite(k.duration)&&k.duration>0?k.duration:FIRE_DURATION,seconds,ratio:Number.isFinite(k.ratio)?Math.max(0,Math.min(1,k.ratio)):fireRatio(seconds),zones:{good:Number.isFinite(k.zones?.good)?k.zones.good:fireBand(1).good,perfect:Number.isFinite(k.zones?.perfect)?k.zones.perfect:fireBand(1).perfect},center:Number.isFinite(k.center)?Math.max(.4,Math.min(.8,k.center)):fireBand(1).center,seed:integer(k.seed)}
    :{grade,progress,multiplier,legacy:true};
  }
  if(data.version>=6){c.workshopLevels=restoreWorkshopLevels(data.workshopLevels);const e=data.efficiency;if(c.hasClay&&e?.eligible===true&&Number.isFinite(e.elapsedMs)&&e.elapsedMs>=0)c.efficiency={elapsedMs:e.elapsedMs,limitMs:EFFICIENCY_LIMIT_MS,eligible:true};
   c.results=c.results.map(r=>{const source=(data.results||[]).find(v=>v.scene===r.scene&&v.level===r.level)||{};return {...r,regularEarned:integer(source.regularEarned,r.earned),serveBonus:integer(source.serveBonus),serveMultiplier:[1,1.1,1.2].includes(source.serveMultiplier)?source.serveMultiplier:1,efficiency:source.efficiency&&Number.isFinite(source.efficiency.elapsedMs)&&source.efficiency.elapsedMs>=0?{elapsedMs:source.efficiency.elapsedMs,limitMs:EFFICIENCY_LIMIT_MS,eligible:!!source.efficiency.eligible,qualified:!!source.efficiency.qualified}:null,efficiencyBonus:integer(source.efficiencyBonus),firstPassBonus:integer(source.firstPassBonus)};});}
  const savedShelf=Array.isArray(data.shelf)?data.shelf.map(v=>Math.min(9,integer(v))):null;
  c.shelf=data.version>=7&&savedShelf&&savedShelf.length===4?savedShelf:Array.from({length:4},(_,i)=>Math.min(9,c.results.filter(r=>r.scene===i).length));
  c.tutorial=completedTutorial();
  if(data.version===8&&c.scene===0&&c.level===0&&c.phase==='levels'&&c.submissions===0){
   const saved=tutorialInfo(data.tutorial);
   if(saved){
    c.tutorial={status:'active',step:saved.id};
    if(!c.hasClay&&saved.id!=='move')c.tutorial.step='clay';
    else if(c.hasClay&&['move','clay'].includes(saved.id))c.tutorial.step='wheel';
    if(c.tutorial.step==='serve'&&!c.kilnResult)c.tutorial.step='kiln';
   }else if(data.tutorial?.status!=='complete')c.tutorial=c.hasClay?{status:'active',step:'wheel'}:freshTutorial();
  }
  c.journeyStarted=true;c.firstScene=0;c.sceneProgress=Array(4).fill(null);
  return c;
 }
}
