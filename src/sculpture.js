// A small, deterministic relief canvas: 0 is empty, 1–5 are actual clay/paint colors.
export const SIZE = 112;
import {SCENES, ORDERS_PER_SCENE, orderBaseValue, rewardForScore} from './campaign.js';
import {restoreLearning,finishFreeLearning} from './learning.js';
import {freshTutorial,completedTutorial,tutorialInfo,nextTutorialStep,tutorialAllows} from './tutorial.js';
import {WORKBENCH_IDS,UPGRADE_COSTS,freshWorkshopLevels,restoreWorkshopLevels,FIRE_DURATION,FIRE_HEAT_RATE,FIRE_COOL_RATE,FIRE_START_HEAT,fireBand,fireGrade,fireRatio,fireSeed,createFireDrift,orderIncome,EFFICIENCY_LIMIT_MS,efficiencyLimitFor} from './workshop.js';
import {V12} from './assets/data/v12.js';
import {PATTERN_BY_ID,patternFor,patternsOfScene} from './assets/data/patterns.js';
import {efficiencyLimitMs} from './assets/data/difficulty.js';
import {MATERIALS,glazeIndexForSite,materialStep,isGlaze} from './assets/data/materials.js';
import {craftOf,CRAFTS,paintMaterialFor} from './assets/data/orders.js';
import {paintToolTier,STAMP_MOTIFS} from './assets/data/paint-tools.js';
import {offlineSettlement} from './gallery.js';
import {pendingRewards} from './rewards.js';
import {activeShopItem,shopItem,shopRound,shopStock,shopTier,freshShopState,restoreShopState,shopRefreshCost} from './assets/data/shop.js';
export const THUMB_SIZE = V12.showcase.thumb;
export const THUMB_LEN = THUMB_SIZE * THUMB_SIZE;
export const PASS_SCORE = 80;
// 工序完成阈值：釉层覆盖 90% 才算施过釉。
export const GLAZE_COVERAGE = .9;
// 整器浸釉的档位差：一档只挂到器身上，口沿与圈足留一线白（真实工序也要擦圈足），二档起连边一起挂满。
// 留白按器形包围盒的上下各 DIP_RIM_ROWS 行算，器形太矮（不足 12 行）就不留，免得一档永远浇不上釉。
// 只留 1 行是有意的：釉层要盖住九成才算施过釉，留宽了短器形会掉到 90% 以下，一档变成「永远施不好」。
export const DIP_RIM_ROWS = 1;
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
// 窑变（v1.2.9）：像素一律不动，釉膜/流光/开片由 drawSculpture 的 variant 参数现画。
// 这里只留调色用的窑变色卡（展示层专用）。
export const KILN_HEX = {瓷白:'#f2efe5',影青:'#cfe3e0',钴蓝:'#315fa9',霁蓝:'#2b4a8c',祭红:'#8f2b26',郎窑红:'#a8322b',茶叶末:'#7a7440',窑变紫:'#6b4a86'};
// 窑变掷骰用：把窑号与种子混成 0–1 的确定性随机数（同一件作品重开游戏结果不变）。
const hash32=(i,seed)=>{let h=(i^seed)>>>0;h=Math.imul(h^(h>>>15),2246822519)>>>0;h=Math.imul(h^(h>>>13),3266489917)>>>0;return ((h^(h>>>16))>>>0)/4294967296;};
// 展示柜/图鉴里的缩略图只认「玩家自己画的彩色」：站釉色像素（老存档里单色釉单用站釉当颜料）
// 一律还原成瓷白，和成品预览保持一致。
export function artPixels(pixels){return pixels.map(v=>isGlaze(v)?1:v);}
// 缩略图存档格式：112×112 全量数组每件几十 KB，RLE 成 "值x长度,…" 后通常 1–2 KB。
// 老档（28×28 数字数组）在 restoreThumb 里最近邻放大，作品一件不丢。
export function packArt(values){let out="",run=0,prev=-1;for(const v of values){if(v===prev){run++;continue;}if(run)out+=`${prev}x${run},`;prev=v;run=1;}return run?out+`${prev}x${run}`:"";}
export function unpackArt(text,len){const out=new Array(len).fill(0);let at=0;for(const part of String(text).split(",")){if(!part)continue;const [v,n]=part.split("x").map(Number);if(!Number.isInteger(v)||v<0||!Number.isSafeInteger(n)||n<=0||at+n>len)return null;for(let k=0;k<n;k++)out[at++]=v;}return at===len?out:null;}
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
// 目标里的「彩绘主色」按这一单的工艺来：釉下彩是钴料、釉上彩是朱红、单色釉就是本站釉色。
// 体验课没有登记工艺，主色仍是本站釉色（见 orders.js paintMaterialFor）。
export function targetPixel(id,x,y,paint=paintMaterialFor(id,PATTERN_BY_ID[id]?.scene??0)){
 let shape=false,color=1;
 const pattern=PATTERN_BY_ID[id];
 if(pattern){const v=strokePixel(pattern.strokes,x,y);return v===2?paint:v;}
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
 return shape?(color===2?paint:color):0;
}
export function createTarget(id,scene=null){if(!DESIGNS[id]&&!PATTERN_BY_ID[id])throw new Error('Unknown sculpture preset');const paint=paintMaterialFor(id,scene??(PATTERN_BY_ID[id]?.scene??0)),pixels=new Uint8Array(SIZE*SIZE);for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)pixels[y*SIZE+x]=targetPixel(id,(x+.5)/SIZE*100,(y+.5)/SIZE*100,paint);return pixels;}
export function makeBlank(){
 const pixels=new Uint8Array(SIZE*SIZE);
 // The same full lump is supplied for every design. It contains no target geometry.
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const nx=Math.abs((x+.5-SIZE/2)/(SIZE*.455)),ny=Math.abs((y+.5-SIZE/2)/(SIZE*.445));
  if(nx**4+ny**4<=1)pixels[y*SIZE+x]=1;
 }
 return pixels;
}
// 自由创作的空白坯：器形之内一律瓷白，器形之外留空（v1.3.1）。
export function freeBlank(form){
 const target=createTarget(form),pixels=new Uint8Array(SIZE*SIZE);
 for(let i=0;i<target.length;i++)pixels[i]=target[i]>0?1:0;
 return pixels;
}
export const STATION_TOOLS={wheel:'push',carve:'cut',paint:'paint',glaze:'glaze'};
// 施釉不写 pixels（釉层是独立掩模），但成品图、结算图、展示柜瓷牌都要看到釉色：
// 瓷白像素按同位置的釉料着色，已上彩的像素保持颜料色。
export function glazedPixels(pixels,glaze){
 if(!glaze)return pixels.slice();
 const out=pixels.slice();
 for(let i=0;i<out.length;i++)if(out[i]===1&&glaze[i])out[i]=glaze[i];
 return out;
}
function rowBounds(pixels,row,horizontal=true){
 const at=a=>horizontal?pixels[row*SIZE+a]:pixels[a*SIZE+row];
 let left=0,right=SIZE-1;while(left<SIZE&&!at(left))left++;while(right>=left&&!at(right))right--;
 return {left,right};
}
// 自由创作不选器型时给的起始泥团：一团圆泥，没有参考轮廓，全靠自己推。
export function blankClay(){
 const out=new Uint8Array(SIZE*SIZE),cx=(SIZE-1)/2,cy=(SIZE-1)/2,r=SIZE*.31;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const nx=(x-cx)/r,ny=(y-cy)/r;
  if(nx*nx+ny*ny<=1)out[y*SIZE+x]=1;
 }
 return out;
}
export function suppliedClay(target,level=1,boost=0){
 if(!target)return makeBlank();
 const index=Math.max(1,Math.min(V12.clayRatios.length,level|0))-1;
 if(boost)return slimMask(target,V12.clayRatios[index]+boost);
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
// gate：只在「有器形」的像素上下笔（施釉用）；tool==='glaze' 是覆盖式写入，不看旧值。
export function applyBrush(pixels,x0,y0,x1,y1,radius,tool,color=2,gate=null){
 if(!Number.isFinite(x0+y0+x1+y1+radius)||radius<=0)return false;
 const left=Math.max(0,Math.floor(Math.min(x0,x1)-radius)),right=Math.min(SIZE-1,Math.ceil(Math.max(x0,x1)+radius));
 const top=Math.max(0,Math.floor(Math.min(y0,y1)-radius)),bottom=Math.min(SIZE-1,Math.ceil(Math.max(y0,y1)+radius));
 const vx=x1-x0,vy=y1-y0,length=vx*vx+vy*vy;let changed=false;
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const t=length?Math.max(0,Math.min(1,((x+.5-x0)*vx+(y+.5-y0)*vy)/length)):0;
  if((x+.5-(x0+t*vx))**2+(y+.5-(y0+t*vy))**2>radius*radius)continue;
  const i=y*SIZE+x;if(gate&&!gate[i])continue;
  const old=pixels[i],next=tool==='glaze'?color:tool==='cut'?0:tool==='add'?(old||1):old?color:0;
  if(next!==old){pixels[i]=next;changed=true;}
 }
 return changed;
}
// options.glaze：釉层掩模，只用来算结算卡里的「釉层」读数，不参与总分（1.2.5 起釉层是隐形后台）。
export function compareSculpture(actual,target,options={}){
 let intersection=0,union=0,missing=0,excess=0;
 const expected=new Uint32Array(PALETTE.length),predicted=new Uint32Array(PALETTE.length),correct=new Uint32Array(PALETTE.length);
 for(let i=0;i<target.length;i++){const a=actual[i]||0,b=target[i];if(a||b)union++;if(a&&b)intersection++;if(a&&!b)excess++;if(b&&!a)missing++;if(b)expected[b]++;if(a)predicted[a]++;if(a===b&&b)correct[b]++;}
 const shape=union?intersection/union*100:0;
 let paint=0,classes=0;for(let c=1;c<PALETTE.length;c++){if(expected[c]||predicted[c]){paint+=(2*correct[c]/(expected[c]+predicted[c]))*100;classes++;}}
 paint=classes?paint/classes:0;
 const raw=shape*.65+paint*.35;
 // Floor the displayed tenth so a failing 79.99 cannot look like a passing 80.
 const round=value=>Math.floor(value*10+1e-8)/10;
 // 逐工序细分（结算卡用）：复用同一份 expected/predicted/correct，按材料所属工序各算一个召回。
 // 形制分就是轮廓 IoU；釉下彩/釉上彩只看各自那道工序的材料；釉层覆盖得从釉层掩模算，推不出来。
 const layers={shape:round(shape),underglaze:null,glaze:null,onglaze:null};
 for(const step of ['underglaze','onglaze']){
  let sum=0,count=0;
  for(let c=1;c<PALETTE.length;c++){
   if(materialStep(c)!==step)continue;
   if(!expected[c]&&!predicted[c])continue;
   sum+=(2*correct[c]/(expected[c]+predicted[c]))*100;count++;
  }
  layers[step]=count?round(sum/count):null;
 }
 if(options.glaze&&options.glaze.length===actual.length){
  let shapePixels=0,covered=0;
  // 釉层只挂在瓷白器形上（彩绘处本来就没釉），分母与 glazeCoverage() 保持同一口径。
  for(let i=0;i<actual.length;i++)if(actual[i]===1){shapePixels++;if(options.glaze[i])covered++;}
  layers.glaze=shapePixels?round(covered/shapePixels*100):0;
 }
 return {score:round(raw),shape:round(shape),paint:round(paint),passed:raw+1e-9>=PASS_SCORE,missing,excess,layers};
}
// 釉层掩模进存档用「值x长度」游程压缩，例如 "0x40;3x120"。坏数据一律回落全 0，绝不连累整份存档。
export function packMask(mask){
 const parts=[];let i=0;
 while(i<mask.length){let j=i+1;while(j<mask.length&&mask[j]===mask[i])j++;parts.push(`${mask[i]}x${j-i}`);i=j;}
 return parts.join(';');
}
export function unpackMask(text,length){
 const out=new Uint8Array(length);
 if(typeof text!=='string')return out;
 let at=0;
 for(const part of text.split(';')){
  const m=/^(\d{1,3})x(\d{1,7})$/.exec(part);
  if(!m)return new Uint8Array(length);
  const value=Number(m[1]),run=Number(m[2]);
  if(value>=PALETTE.length||run<1||at+run>length)return new Uint8Array(length);
  out.fill(value,at,at+run);at+=run;
 }
 return at===length?out:new Uint8Array(length);
}
// v1.2 新字段全部可选：任何一项不合法只回落到缺省值，绝不把整份存档判死。
const signTier=v=>Number.isSafeInteger(v)&&v>=0&&v<=3?v:null;
const restoredVariant=v=>v&&typeof v==='object'&&typeof v.glaze==='string'?{glaze:v.glaze,seed:Number.isFinite(v.seed)?v.seed:0,strength:Number.isFinite(v.strength)?Math.max(0,Math.min(1,v.strength)):0,zone:typeof v.zone==='string'?v.zone:'body',rarity:['common','fine','master'].includes(v.rarity)?v.rarity:'common',...(v.failed===true?{failed:true}:{})}:null;
function restoreCollectionEntry({scene,signedAt}){
 const {id,product}=SCENES[scene];
 return Number.isSafeInteger(signedAt)&&signedAt>0&&signedAt<=8640000000000000?{scene,id,product,signedAt}:{scene,id,product};
}
// 已落签或已付款的旧档至少拥有签条。
function restoreGallery(value,collection,progress=[]){
 const owned=scene=>progress[scene]?.phase==='decal'||collection.some(item=>item.scene===scene);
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
// 老档只有 28×28 的小图：最近邻放大到 112，和之后的作品同一个尺寸。
const LEGACY_THUMB_SIZE = 28;
function restoreThumb(raw){
 const ok=v=>Number.isSafeInteger(v)&&v>=0&&v<MATERIALS.length;
 if(typeof raw==="string"){const out=unpackArt(raw,THUMB_LEN);return out&&out.every(ok)?out:null;}
 if(!Array.isArray(raw))return null;
 if(raw.length===THUMB_LEN)return raw.every(ok)?raw.slice():null;
 if(raw.length!==LEGACY_THUMB_SIZE*LEGACY_THUMB_SIZE||!raw.every(ok))return null;
 const step=SIZE/LEGACY_THUMB_SIZE,out=new Array(THUMB_LEN).fill(0);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)out[y*SIZE+x]=raw[Math.floor(y/step)*LEGACY_THUMB_SIZE+Math.floor(x/step)];
 return out;
}
function restorePieces(value,legacy=false){
 const kept=new Map();
 for(const p of Array.isArray(value)?value:[]){
  if(!p||!Number.isSafeInteger(p.scene)||p.scene<0||p.scene>3||!Number.isSafeInteger(p.level)||p.level<1||p.level>5)continue;
  if(!Number.isFinite(p.score)||p.score<0||p.score>100)continue;
  const restored=restoreThumb(p.thumb);if(!restored)continue;
  const practice=p.practice===true,key=pieceKey(p.scene,p.level,practice),glaze=glazeIndexForSite(p.scene);
  const thumb=legacy&&glaze!==2?restored.map(v=>v===2?glaze:v):restored;kept.delete(key);
  const part=v=>Number.isFinite(v)&&v>=0&&v<=100?v:null;
  // 老档只存了 28×28 小图：标成旧作，柜子里给「重绘」入口（笔触已经找不回来了）。
  const piece={scene:p.scene,level:p.level,score:p.score,shape:part(p.shape),paint:part(p.paint),thumb,at:Number.isFinite(p.at)&&p.at>=0?p.at:0,variant:restoredVariant(p.variant)};
  if(practice)piece.practice=true;
  if(Number.isSafeInteger(p.price)&&p.price>0)piece.price=p.price;
  if(p.sold===true)piece.sold=true;
  if(typeof p.name==='string'&&p.name.trim())piece.name=p.name.trim().slice(0,20);
  if(typeof p.note==='string'&&p.note.trim())piece.note=p.note.trim().slice(0,120);
  if(Array.isArray(p.thumb)&&p.thumb.length===LEGACY_THUMB_SIZE*LEGACY_THUMB_SIZE)piece.legacy=true;
  kept.set(key,piece);
 }
 const pieces=[...kept.values()];
 return [...pieces.filter(piece=>!piece.practice).slice(-V12.showcase.pieceLimit),...pieces.filter(piece=>piece.practice)];
}
// 已领奖励 id：只认非空字符串，去重，封顶 32 条（远大于现有 4 条，留足将来扩展）。
function restoreClaimed(value){
 const ids=(Array.isArray(value)?value:[]).filter(id=>typeof id==='string'&&id.length>0&&id.length<=48);
 return [...new Set(ids)].slice(-32);
}
// v1.2.1 展示柜：4 区各自独立，槽位存 `${scene}:${level}` 的件 key；坏字段只丢该格。
// 上限由题签档位决定，存档里多出来的等级也压回去，避免旧档/改档越权。
const SLOT_COUNT=V12.cabinet.tiers*V12.cabinet.slotsPerTier;
// 自由作品架（v1.3.3）：展示柜第四层，只放最新三件自由作品，和订单格子互不相干。
export const FREE_SHELF_SLOTS=3;
const pieceKey=(scene,level,practice=false)=>scene+(practice?':practice:':':')+level;
// 相册里自由创作的作品只存了 design id，回查器型名用这个（订单纹样与体验课纹样都在内）。
export const designById=id=>PATTERN_BY_ID[id]||DESIGNS[id]||null;
function restoreFreeRun(run){
 if(!run||!Number.isSafeInteger(run.scene)||run.scene<0||run.scene>=SCENES.length)return null;
 const form=run.form??null;
 if(form!==null&&(typeof form!=='string'||!designById(form)))return null;
 return {scene:run.scene,form,workId:typeof run.workId==='string'?run.workId:null};
}
// v1.3.3 自由创作：手上那一件（run）+ 成品（works）+ 展示柜第四层的三格（shelf）；
// 坏记录逐条丢，缺字段按空读入。老档（1.3.1/1.3.2）只有 works，shelf 为空表，成品一件不丢。
function restoreFree(value){
 const out={run:null,works:[],shelf:{}};
 if(!value||typeof value!=='object')return out;
 const validScene=v=>Number.isSafeInteger(v)&&v>=0&&v<SCENES.length;
 out.run=restoreFreeRun(value.run);
 const worksById=new Map();
 const shelf=value.shelf;
 if(shelf&&typeof shelf==='object')for(let scene=0;scene<SCENES.length;scene++){
  const list=shelf[scene];
  if(!Array.isArray(list))continue;
  out.shelf[scene]=[...new Set(list.filter(id=>typeof id==='string'))];
 }
 for(const work of Array.isArray(value.works)?value.works:[]){
  if(!work||!validScene(work.scene))continue;
  const form=typeof work.form==='string'&&designById(work.form)?work.form:null;
  if(work.form&&!form)continue;
  const thumb=typeof work.thumb==='string'?unpackArt(work.thumb,THUMB_LEN):null;
  if(!thumb)continue;
  const id=typeof work.id==='string'&&work.id?work.id:'free-legacy-'+worksById.size;
  const entry={id,scene:work.scene,form,at:Number.isFinite(work.at)?work.at:0,thumb,variant:restoredVariant(work.variant),name:typeof work.name==='string'&&work.name!=='null'?work.name.slice(0,20):'',note:typeof work.note==='string'?work.note.slice(0,120):''};
  const previous=worksById.get(id);
  if(!previous||entry.at>=previous.at)worksById.set(id,entry);
 }
 out.works=[...worksById.values()];
 for(const scene of Object.keys(out.shelf)){
  out.shelf[scene]=out.shelf[scene].filter(id=>worksById.get(id)?.scene===Number(scene)).slice(0,FREE_SHELF_SLOTS);
 }
 return out;
}
function restoreCabinet(value,gallery){
 const list=Array.isArray(value)?value:[];
 return Array.from({length:4},(_,scene)=>{
  const raw=list[scene]&&typeof list[scene]==='object'?list[scene]:null;
  // v1.2.12：只服从数据表上限，不再按题签档位夹回去 —— 玩家花钱买到的等级不能被读档吃掉。
  const level=Math.max(V12.cabinet.baseLevel,Math.min(V12.cabinet.tiers,Number.isSafeInteger(raw?.level)?raw.level:V12.cabinet.baseLevel));
  const slots=Array(SLOT_COUNT).fill(null);
  const seen=new Set();
  // 槽位全量读回：等级万一被调低，摆着的作品也不该消失。
  for(let i=0;i<SLOT_COUNT;i++){
   const key=raw?.slots?.[i];
   if(typeof key!=='string'||seen.has(key))continue;
   const [site,type,lesson]=key.split(':');
   const practice=type==='practice',level=Number(practice?lesson:type);
   if(!Number.isInteger(level)||level<1||level>(practice?PRESETS.length:ORDERS_PER_SCENE)||
    key!==pieceKey(scene,level,practice)||Number(site)!==scene)continue;
   seen.add(key);slots[i]=key;
  }
  return {level,slots};
 });
}
function restoreCabinetSkins(value){return Array.from({length:4},(_,i)=>value?.[i]===true);}
// 几何工具的命中函数：拖拽的起止点定出一个规整形状，返回 (x,y)=>boolean。
// 与关卡纹样共用 ellipse/rect/poly，所以画出来的边和参考轮廓是同一种栅格化。
export function shapeHit(tool,from,to,options={}){
 const x0=Math.min(from.x,to.x),x1=Math.max(from.x,to.x),y0=Math.min(from.y,to.y),y1=Math.max(from.y,to.y);
 const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)/2,ry=(y1-y0)/2;
 if(tool==='line'){
  // 直线要认起止点的有符号方向：min/max 出来的包围盒差值恒为非负，往左上/左下拖会被翻成
  // 右下，方向只剩 90°（v1.2.14 修）。中点用 (from+to)/2，两个方向算出来是同一个点。
  const r=options.radius||2.5,lx=(from.x+to.x)/2,ly=(from.y+to.y)/2;
  const ddx=to.x-from.x,ddy=to.y-from.y,ll=ddx*ddx+ddy*ddy;
  return (x,y)=>{
   let t=ll?((x-lx)*ddx+(y-ly)*ddy)/ll:0;t=Math.max(-.5,Math.min(.5,t));
   const px=lx+ddx*t,py=ly+ddy*t;
   return (x-px)**2+(y-py)**2<=r*r;
  };
 }
 if(tool==='rect')return (x,y)=>rect(x,y,Math.round(x0),Math.round(y0),Math.round(x1),Math.round(y1));
 if(tool==='ellipse')return (x,y)=>rx<.5&&ry<.5?false:ellipse(x,y,cx,cy,Math.max(rx,.5),Math.max(ry,.5));
 if(tool==='poly'||tool==='stamp'){
  const sides=options.sides||6,pts=[];
  if(tool==='stamp'){
   const motif=STAMP_MOTIFS[options.motif]||STAMP_MOTIFS.petal,r=Math.max(rx,ry,1);
   for(const [mx,my] of motif)pts.push([cx+mx*r,cy+my*r]);
  }else{
   const r=Math.max(rx,ry,1);
   for(let i=0;i<sides;i++){const a=-Math.PI/2+Math.PI*2*i/sides;pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}
  }
  return (x,y)=>poly(x,y,pts);
 }
 if(tool==='ring'){
  const r=Math.max(rx,ry),half=Math.max(.5,(options.thickness||3)/2);
  return (x,y)=>Math.abs(Math.hypot(x-cx,y-cy)-r)<=half;
 }
 return null;
}
export function applyPaintShape(pixels,tool,from,to,{color,mirror,repeat,level,...shapeOptions}){
 if(color<1||!MATERIALS[color]||paintToolTier(tool)>level)return false;
 const hit=shapeHit(tool,from,to,shapeOptions);
 if(!hit)return false;
 const center=(SIZE-1)/2,angles=[];
 const count=level>=3?Math.max(0,Math.min(12,Math.round(repeat)||0)):0;
 for(let k=1;k<count;k++)angles.push(Math.PI*2*k/count);
 let changed=false;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x;
  if(!pixels[i]||pixels[i]===color)continue;
  let on=hit(x,y)||(mirror&&level>=3&&hit(SIZE-1-x,y));
  if(!on)for(const a of angles){
   const dx=x-center,dy=y-center;
   if(hit(Math.round(center+dx*Math.cos(a)-dy*Math.sin(a)),Math.round(center+dx*Math.sin(a)+dy*Math.cos(a)))){on=true;break;}
  }
  if(on){pixels[i]=color;changed=true;}
 }
 return changed;
}

export class SculptureChallenge {
 constructor({tutorial=true}={}){this.tutorial=tutorial?freshTutorial():completedTutorial();this.learning=restoreLearning();this.scene=0;this.phase='levels';this.level=0;this.attempt=1;this.money=0;this.delivered=0;this.submissions=0;this.results=[];this.collection=[];this.free={run:null,works:[],shelf:{}};this.workshopLevels=freshWorkshopLevels();this.shelf=[0,0,0,0];this.clock={lastAt:Date.now()};this.gallery=[0,0,0,0];this.pieces=[];this.repaint=null;this.experience=false;this.claimed=[];this.lastRewards=[];this.kiln=null;this.cabinet=Array.from({length:4},()=>({level:V12.cabinet.baseLevel,slots:Array(SLOT_COUNT).fill(null)}));this.cabinetSkins=[false,false,false,false];this.redeemed=[];this.shop=freshShopState();this.clayBonus=0;this.tickets={upgrade:0,sign:0};this.revision=0;this.newPiece();}
 get tutorialStep(){return tutorialInfo(this.tutorial);}
 advanceTutorial(action){this.tutorial=nextTutorialStep(this.tutorial,action);}
 syncPaintTutorial(){
  if(this.tutorial.status!=='active'||!this.hasClay||this.kiln||this.kilnResult)return;
  if(this.tutorial.step==='paint'&&this.hasShape&&this.hasPaint)this.advanceTutorial('paint');
  else if(this.tutorial.step==='kiln'&&!this.hasPaint)this.tutorial={status:'active',step:'paint'};
 }
 // 重看教学：手上还没有作品就回到第 1 步；已经有瓷泥/造型/工序进度，就从对应的下一步开始。
 restartTutorial(){
  const pending=!this.hasClay?'move':!this.hasShape?'wheel':this.pendingStep;
  const step=pending==='underglaze'||pending==='onglaze'?'paint':pending||(this.fired?'serve':'kiln');
  this.tutorial={status:'active',step};return this.tutorialStep;
 }
 allowsStation(station){return tutorialAllows(this.tutorial,station);}
 // 只用鼠标的玩家没有 WASD：给一个可点入口，跳过「先走动」直接去取泥台。
 skipWalkthrough(){
  if(this.tutorial?.status!=='active'||this.tutorial.step!=='move')return false;
  this.tutorial={status:'active',step:'clay'};return true;
 }
 stationLevel(id){return this.workshopLevels[this.scene][id]||1;}
 upgradeStation(id,expectedLevel=this.stationLevel(id)){
  if(!WORKBENCH_IDS.includes(id)||this.stationLevel(id)!==expectedLevel||expectedLevel>=3)return false;
  const cost=UPGRADE_COSTS[expectedLevel];
  // 升级券优先：有券就免单，没券才扣钱（券由兑换码发，见 applyRedeem）。
  const ticket=(this.tickets?.upgrade||0)>0;
  if(!ticket&&this.money<cost)return false;
  this.finishStroke();if(ticket)this.tickets.upgrade--;else this.money-=cost;
  this.workshopLevels[this.scene][id]++;return true;
 }
 buyShopItem(id, expectedRound, now=Date.now()){
  const {round,offers}=shopStock(this.shop,now);
  const offer=offers.find(entry=>entry.id===id);
  if(expectedRound!==round||!offer||offer.sold||offer.owned||this.money<offer.pay)return false;
  if(this.shop.round!==round){this.shop.round=round;this.shop.sold=[];}
  this.money-=offer.pay;
  for(const item of offer.contents)this.shop[item.family]=item.tier;
  this.shop.sold.push(id);
  return true;
 }
 // 花铜钱跳过这一轮的等待：推进轮次、清售罄、记一次刷新。
 refreshShop(now=Date.now()){
  const {count,cost}=shopRefreshCost(this.shop,now);
  if(this.money<cost)return false;
  const {round}=shopStock(this.shop,now);
  this.money-=cost;
  this.shop.round=round+1;
  this.shop.sold=[];
  this.shop.refreshBase=shopRound(now);
  this.shop.refreshes=count+1;
  this.shop.openedAt=now;
  return true;
 }
 advanceEfficiency(ms){if(this.hasClay&&this.canWork&&this.efficiency.eligible&&Number.isFinite(ms)&&ms>0)this.efficiency.elapsedMs+=ms;}
 get completed(){return new Set(this.collection.map(item=>item.scene)).size===SCENES.length;}
 get journeyCompleted(){return this.completed;}
 get startedJourney(){return !!this.journeyStarted||this.hasClay||this.submissions>0||this.money>0||this.collection.length>0;}
 isCollected(scene=this.scene){return this.collection.some(item=>item.scene===scene);}
 // v1.2.4 通行证：只放行「下一个没去过的世界」，而且必须先让所有已解锁的站各自集满 2/3 页图鉴。
 // 回访已解锁的站永远免费；反复往返不会推进解锁（sceneProgress 只在真正离开那一站时写入），
 // 所以「来回刷已有进度」既不加页也不解锁。
 atlasPages(scene=this.scene){return new Set(this.pieces.filter(p=>p.scene===scene&&!p.practice&&p.level<=ORDERS_PER_SCENE).map(p=>p.level)).size;}
 worldUnlocked(scene=this.scene){return this.atlasPages(scene)>=V12.worldGate.atlasPagesRequired;}
 visited(scene){return scene===this.scene||this.firstScene===scene||!!this.sceneProgress?.[scene];}
 isUnlockedScene(scene){return Number.isInteger(scene)&&scene>=0&&scene<SCENES.length&&(this.visited(scene)||this.isCollected(scene));}
 // 已解锁但图鉴还差页的站：这张表非空，下一站就不放行。
 gateShortfall(){return SCENES.map((_,i)=>i).filter(i=>this.isUnlockedScene(i)&&!this.worldUnlocked(i));}
 nextLockedScene(){const at=SCENES.findIndex((_,i)=>!this.isUnlockedScene(i));return at<0?null:at;}
 canSelectScene(scene){
  if(!Number.isInteger(scene)||scene<0||scene>=SCENES.length)return false;
  if(!this.startedJourney)return true;
  if(scene===this.scene||this.isUnlockedScene(scene))return true;
  return scene===this.nextLockedScene()&&this.gateShortfall().length===0;
 }
 // 题签三档：一站只收一次钱，兼作开站门票与该站离线收益倍率（v1.2 取代 400 币贴画）。
 signTier(scene=this.scene){return this.gallery?.[scene]||0;}
 signInfo(scene=this.scene){const tier=this.signTier(scene);return tier?V12.signTiers[tier-1]:null;}
 signMultiplier(scene=this.scene){return this.signInfo(scene)?.mult||1;}
 signPrice(tier){const info=V12.signTiers[tier-1];return info?info.price:null;}
 sceneRequirements(){return {orders:this.scenePassed,total:ORDERS_PER_SCENE,atlas:this.atlasPages(),atlasRequired:V12.worldGate.atlasPagesRequired,purchased:this.signTier()>0,applied:this.isCollected(),missingCoins:Math.max(0,V12.signTiers[0].price-this.money),signTier:this.signTier()};}
 // ---- v1.2.1 展示柜：每区独立，题签档位决定该区最大等级，升级另付币 ----
 cabinetOf(scene=this.scene){return this.cabinet?.[scene]||{level:V12.cabinet.baseLevel,slots:Array(SLOT_COUNT).fill(null)};}
 cabinetMaxLevel(scene=this.scene){return Math.min(V12.cabinet.tiers,Math.max(V12.cabinet.baseLevel,this.signTier(scene)));}
 cabinetOpenSlots(scene=this.scene){return this.cabinetOf(scene).level*V12.cabinet.slotsPerTier;}
 cabinetUpgradeCost(scene=this.scene){const level=this.cabinetOf(scene).level;return level>=this.cabinetMaxLevel(scene)?null:V12.cabinet.upgradeCost[level]??null;}
 upgradeCabinet(scene=this.scene){const cost=this.cabinetUpgradeCost(scene);if(cost===null||this.money<cost)return false;this.money-=cost;this.cabinet[scene].level+=1;this.revision++;return true;}
 cabinetKey(piece){return pieceKey(piece.scene,piece.level,piece.practice);}
 cabinetSlots(scene=this.scene){const slots=this.cabinetOf(scene).slots;return Array.from({length:this.cabinetOpenSlots(scene)},(_,i)=>slots[i]?this.pieces.find(p=>p.scene===scene&&!p.sold&&this.cabinetKey(p)===slots[i])||null:null);}
 placeInCabinet(index,key,scene=this.scene){
  const slots=this.cabinetOf(scene).slots;
  if(!Number.isInteger(index)||index<0||index>=this.cabinetOpenSlots(scene))return false;
  if(!this.pieces.some(p=>p.scene===scene&&!p.sold&&this.cabinetKey(p)===key))return false;
  const at=slots.indexOf(key);if(at>=0)slots[at]=null;
  slots[index]=key;this.revision++;return true;
 }
 clearCabinetSlot(index,scene=this.scene){const slots=this.cabinetOf(scene).slots;if(!Number.isInteger(index)||index<0||index>=this.cabinetOpenSlots(scene)||!slots[index])return false;slots[index]=null;this.revision++;return true;}
 autoPlaceInCabinet(piece){
  const scene=piece.scene,slots=this.cabinetOf(scene).slots,key=this.cabinetKey(piece),open=this.cabinetOpenSlots(scene);
  const at=slots.indexOf(key);
  if(piece.sold){
   for(let i=0;i<slots.length;i++)if(slots[i]===key)slots[i]=null;
   return;
  }
  if(at>=0&&at<open)return;
  if(at>=0)slots[at]=null;
  const free=slots.findIndex((slot,i)=>i<open&&!slot);
  if(free>=0)slots[free]=key;
 }
 saleQuote(piece){
  if(!piece||piece.scene!==this.scene||piece.sold||!(piece.practice?PRESETS[piece.level-1]:patternFor(piece.scene,piece.level))||
    !Number.isFinite(piece.score)||piece.score<PASS_SCORE||!this.pieces.includes(piece))return null;
  if(piece.price!==undefined)return piece.price;
  // Earlier saves already paid the full commission on submission.
  const kilnPremium=!!piece.variant&&!piece.variant.failed;
  return Math.round(rewardForScore(piece.score)*.5*(kilnPremium?1.3:1));
 }
 sellPiece(piece){
  const coins=this.saleQuote(piece);
  if(coins===null)return null;
  piece.sold=true;
  const slots=this.cabinetOf(piece.scene).slots,key=this.cabinetKey(piece);
  for(let i=0;i<slots.length;i++)if(slots[i]===key)slots[i]=null;
  this.money+=coins;
  this.revision++;
  return coins;
 }
 // 题签一买就解锁该区展示柜的纹样装扮，但默认不应用，玩家自己挑。
 cabinetSkin(scene=this.scene){return this.signTier(scene)>0&&this.cabinetSkins?.[scene]===true;}
 toggleCabinetSkin(scene=this.scene){if(this.signTier(scene)<1)return false;const next=!this.cabinetSkin(scene);this.cabinetSkins[scene]=next;this.revision++;return next;}
 // 兑换码（v1.2.4 第 7 项）：码表在 public/redeem-codes.json，开发直接改文件，这里只认 type/amount。
 applyRedeem(code,rewards){
  const key=String(code||'').trim().toUpperCase();
  if(!key||!Array.isArray(rewards)||!rewards.length)return {ok:false,reason:'兑换码无效。'};
  if((this.redeemed||[]).includes(key))return {ok:false,reason:'这个兑换码已经用过了。'};
  const granted=[];
  for(const reward of rewards){
   const n=Math.max(1,Math.min(99999,Math.round(Number(reward?.amount)||1)));
   switch(reward?.type){
    case 'coins':this.money+=n;granted.push(n+' 硬币');break;
    case 'upgrade-ticket':this.tickets.upgrade+=n;granted.push('工作台升级券 ×'+n);break;
    case 'sign-ticket':this.tickets.sign+=n;granted.push('题签券 ×'+n);break;
    case 'cabinet-skin':{
     const slot=this.cabinetSkins.indexOf(false);
     if(slot<0){this.money+=200;granted.push('展示柜皮肤（已集齐，折 200 硬币）');}
     else{this.cabinetSkins[slot]=true;granted.push(SCENES[slot].name+' 展示柜皮肤');}
     break;
    }
    default:break;
   }
  }
  if(!granted.length)return {ok:false,reason:'这个兑换码没有可发的东西。'};
  this.redeemed.push(key);this.advanceEfficiency(0);return {ok:true,granted,key};
 }
 selectScene(scene){
  if(!this.canSelectScene(scene))return false;
  if(!this.startedJourney){this.journeyStarted=true;this.firstScene=scene;this.scene=scene;return true;}
  if(scene===this.scene)return true;
  this.finishStroke();this.sceneProgress??=Array(4).fill(null);this.sceneProgress[this.scene]=this.sceneSnapshot();
  this.scene=scene;this.free.run=null;const saved=this.sceneProgress[scene];
  if(saved){
   this.experience=PRESETS.some(p=>p.id===saved.choice);
   this.restoreSceneSnapshot(saved);
  }else{
   this.repaint=null;this.choice=null;this.experience=false;
   this.phase=this.isCollected()?'crafted':'levels';this.level=0;this.attempt=1;this.newPiece();
  }
  this.activeStation=null;this.setStoking(false);return true;
 }
 stationAccess(id){
  const deny=(reason,next,kind)=>({allowed:false,reason,next,kind});
  // 展示柜随时可看：装的是本站自己的作品，不占三单进度，也不需要瓷泥。
  if(id==='cabinet')return {allowed:true,reason:'整理本站展示柜',next:'cabinet'};
  if(!WORKBENCH_IDS.includes(id))return deny('请选择一个工作台。',null);
  if(!this.canWork&&!(id==='clay'&&this.freeUnlocked))return {allowed:true,reason:'查看本站进度',next:null};
  if(!this.allowsStation(id))return deny(this.tutorialStep.copy,this.nextStation(),'tutorial');
  if(id==='clay')return {allowed:true,reason:'领取瓷泥',next:id};
  if(!this.hasClay)return deny('请先到取泥台领取瓷泥。','clay');
  // v1.2.4 施釉并进窑炉：不再有施釉台，入窑时自动按本单釉料整器满釉。
  if(['wheel','carve','paint'].includes(id)){
   const lock=this.stationLock(id);
   if(lock==='fired')return this.free.run?deny('作品已烧成，已收进相册与展示柜。','cabinet'):deny('作品已烧成，请前往交付台。','serve');
   if(lock==='firing')return deny('作品正在烧制，请返回窑炉。','kiln');
   if(lock==='shape')return deny('请先到塑形台完成制胚。','wheel');
  }
  if(id==='serve'&&this.free.run)return deny('这件是自由创作：烧成后自动收进相册与展示柜。',this.nextStation());
  if(['kiln','serve'].includes(id)){
   if(!this.hasShape)return deny('请先到塑形台完成制胚。','wheel');
   // 提示指向真正缺的那一步，不再笼统地说「先彩绘」。
   const missing=this.pendingStep;
   if(missing==='underglaze')return deny('请先到上色台完成上色。','paint');
   if(id==='serve'&&(this.kiln||!this.kilnResult))return deny('请先到窑炉完成烧制。','kiln');
  }
  return {allowed:true,reason:'按 F 开始操作',next:id};
 }
 get sceneInfo(){return SCENES[this.scene];}
 get sceneResults(){return this.results.filter(r=>r.scene===this.scene&&r.level<=ORDERS_PER_SCENE);}
 get scenePassed(){return this.sceneResults.length;}
 // 集章：某站三单全通过才盖一枚（v1.2 起不再看贴画）。
 stamps(scene){return this.results.filter(r=>r.scene===scene&&r.level<=ORDERS_PER_SCENE).length;}
 hasCompletedScene(scene=this.scene){return this.stamps(scene)>=ORDERS_PER_SCENE;}
 get sceneComplete(){return this.hasCompletedScene();}
 get hasPassedOrder(){return this.results.some(r=>r.level>=1&&r.level<=ORDERS_PER_SCENE);}
 get canWork(){return !!this.free.run||!!this.choice&&['ready','decal'].includes(this.phase)||this.phase==='levels'||this.phase==='practice'||this.phase==='crafted'||this.phase==='complete';}
  get canSubmit(){return this.canWork&&this.hasClay&&!!this.kilnResult&&!this.kiln&&!this.free.run&&this.allowsStation('serve');}
  // 窑炉面板唯一的按钮真源：界面只读这个，别再自己拼三态文案（v1.2.4 修掉「点了没反应」）。
  // kind: firing 烧制中 / fire 可首烧 / blocked 差工序 / done 已烧成可走（v1.2.6 起没有复烧）
  // kind: firing 烧制中 / fire 可首烧 / blocked 差工序 / done 已烧成可走（v1.2.6 起没有复烧）
 get kilnAction(){
  if(this.kiln)return {kind:'firing',label:'烧制中…',enabled:false,reason:''};
  if(!this.hasClay)return {kind:'blocked',label:'开始烧制',enabled:false,reason:'请先到取泥台领取瓷泥。'};
  if(!this.hasShape)return {kind:'blocked',label:'开始烧制',enabled:false,reason:'请先到塑形台完成制胚。'};
  if(!this.kilnResult){
   const missing=this.pendingPreFire;
    if(missing)return {kind:'blocked',label:'开始烧制',enabled:false,reason:missing==='underglaze'?'请先到上色台完成上色。':'还有装饰工序没做完。'};
   return {kind:'fire',label:'开始烧制',enabled:true,reason:''};
  }
  return {kind:'done',label:'完成 · 返回工坊',enabled:true,reason:''};
 }
 canPurchaseSign(tier=1){
  const price=this.signPrice(tier);
  return !this.signTier()&&!this.isCollected()&&price!==null&&((this.tickets?.sign||0)>0||this.money>=price);
 }
 get canPurchase(){return this.canPurchaseSign();}
 get canApplyDecal(){return this.signTier()>0&&!this.isCollected()&&this.worldUnlocked();}
 get canChoosePractice(){return this.sceneComplete&&['ready','decal','crafted','complete'].includes(this.phase);}
 get signedAt(){return this.collection.find(item=>item.scene===this.scene)?.signedAt??null;}
 finishedOrdersPhase(){return this.isCollected()?'crafted':this.signTier()>0?'decal':'ready';}
 get preset(){if(this.free.run){const form=designById(this.free.run.form);if(form)return form;}const chosen=this.choice&&(patternsOfScene(this.scene).find(p=>p.id===this.choice)||PRESETS.find(p=>p.id===this.choice));if(chosen)return chosen;if(this.repaint)return patternFor(this.scene,this.repaint.level)||PRESETS[this.level];return this.phase==='practice'||this.experience?PRESETS[this.level]||PRESETS[0]:patternFor(this.scene,this.level+1)||PRESETS[this.level];}
 // 这一件对应的第几单：玩家可能挑了别的单，不能只看 this.level。
 get orderLevel(){
  const chosen=this.choice&&patternsOfScene(this.scene).find(p=>p.id===this.choice);
  if(chosen)return chosen.level;
  const lesson=PRESETS.findIndex(p=>p.id===this.choice);
  return lesson>=0?lesson+1:this.level+1;
 }
 // —— 工序（handoff §8/§9）：这一单按工艺决定走哪几道工序，完成判定只从 stepDone 进 ——
 get craft(){return craftOf(this.preset.id);}
 // 自由创作没有订单配方：只有塑形一步，上色是自由画、不参与任何判定。
 get steps(){return this.free.run?['shape','underglaze']:CRAFTS[this.craft].steps;}
 // 这一单的彩绘主色：釉下彩钴料、釉上彩朱红、单色釉与体验课是本站釉色（见 orders.js）。
 get paintMaterial(){return paintMaterialFor(this.preset.id,this.scene);}
 get painted(){return this.piece.pixels.some(v=>materialStep(v)==='underglaze'||materialStep(v)==='onglaze');}
 get hasShape(){return this.shapeEdits>0;}
 // 釉层覆盖率 = 已施釉的器形像素 / 器形像素。
 glazeCoverage(){
  let glazed=0,shape=0;const p=this.piece.pixels,g=this.piece.glaze;
  for(let i=0;i<p.length;i++)if(p[i]){shape++;if(g[i])glazed++;}
  return shape?glazed/shape:0;
 }
 get hasGlaze(){return this.glazeCoverage()>=GLAZE_COVERAGE;}
 get committedPaintPixels(){return this.pendingStroke?.station==='paint'?this.pendingStroke.pixels:this.piece.pixels;}
 get hasAppliedPaint(){return this.committedPaintPixels.some(v=>v>1&&MATERIALS[v]);}
 get paintCoverage(){
  let expected=0,hit=0;
  const pixels=this.committedPaintPixels;
  for(let i=0;i<this.target.length;i++){
   if(this.target[i]<=1)continue;
   expected++;
   if(pixels[i]>1&&MATERIALS[pixels[i]])hit++;
  }
  return expected?hit/expected:0;
 }
 stepDone(step){
  if(this.kilnResult)return true;
  if(step==='shape')return this.hasShape;
  if(step==='glaze')return this.hasGlaze;
  return (step==='underglaze'||step==='onglaze')&&this.steps.includes(step)&&this.hasAppliedPaint;
 }
 stepColors(step){
  return new Set(this.target.filter(v=>materialStep(v)===step||(step==='underglaze'&&v===this.paintMaterial)));
 }
 get pendingStep(){return this.steps.find(step=>!this.stepDone(step))||null;}
 // 入窑前要过的工序：v1.2.6 起四类单都是 shape + underglaze，没有烧成后才画的工序了。
 get preFireSteps(){return this.steps;}
 get pendingPreFire(){return this.preFireSteps.find(step=>!this.stepDone(step))||null;}
 get preFireReady(){return !this.pendingPreFire;}
 // 旧名字保留：入窑前的彩绘工序都画好了（1.2.5 起单色釉单也要画一遍，四类单都不再恒真）。
 get hasPaint(){return this.preFireSteps.filter(step=>step==='underglaze'||step==='onglaze').every(step=>this.stepDone(step));}
 get stageIndex(){return this.kilnResult?3:this.hasPaint?2:this.hasShape?1:0;}
 get orders(){return this.phase==='levels'?patternsOfScene(this.scene).filter(p=>p.level>this.level).map((p,i)=>({id:this.scene*ORDERS_PER_SCENE+this.level+i+1,design:p.id})):this.phase==='practice'?[{id:SCENES.length*ORDERS_PER_SCENE+this.submissions+1,design:this.preset.id}]:[];}
 newPiece(){
  const freeRun=this.free.run,freeForm=freeRun&&freeRun.form?designById(freeRun.form):null;const design=freeForm||this.preset;
  // 自由创作：参考层只留轮廓（塑形参考线），没选器型就是一块空白泥——做成什么由玩家决定，也不评形状。
  this.target=freeRun?(freeForm?freeBlank(freeForm.id):new Uint8Array(SIZE*SIZE)):createTarget(design.id,this.scene);
  const clayLevel=this.stationLevel('clay'),clayBoost=this.clayBonus;this.clayBonus=0;
  this.legacyPaintTarget=false;this.piece={design:freeRun?(freeForm?freeForm.id:'free-blank'):design.id,stage:'sculpting',pixels:freeRun&&!freeForm?blankClay():suppliedClay(this.target,clayLevel,clayBoost),glaze:new Uint8Array(SIZE*SIZE),revision:++this.revision};this.undoStack=[];this.redoStack=[];this.pendingStroke=null;this.edits=0;this.shapeEdits=0;this.hasClay=false;this.activeStation=null;this.fired=false;this.kiln=null;this.kilnResult=null;this._fireDrift=null;this.efficiency={elapsedMs:0,limitMs:design?efficiencyLimitMs(design.id):efficiencyLimitMs(''),eligible:false};}
 // 通关后的取泥台：非遗体验课 + 本场景全部订单，任选一张。
 get dailyLesson(){return PRESETS[Math.min(this.scenePassed,ORDERS_PER_SCENE-1)]||PRESETS[0];}
 orderOptions(){
  const passed=new Set(this.sceneResults.map(r=>r.level));
  const option=(preset,lesson,level)=>({
   lesson,level,design:preset.id,name:preset.name,
   minutes:Math.round(efficiencyLimitMs(preset.id)/60000),passed:!lesson&&passed.has(level),
   locked:!lesson&&level>this.scenePassed+1,
  });
  return [...PRESETS.map((p,i)=>option(p,true,i+1)),...patternsOfScene(this.scene).map(p=>option(p,false,p.level))];
 }
 designForClay(choice=null){
  if(choice){
   if(choice.lesson===true)return this.dailyLesson.id;
   if(typeof choice.lesson==='string')return PRESETS.find(p=>p.id===choice.lesson)?.id??null;
   const level=Number(choice.level);
   if(!Number.isInteger(level)||level>this.scenePassed+1)return null;
   return patternFor(this.scene,level)?.id??null;
  }
  if(this.repaint)return patternFor(this.scene,this.repaint.level)?.id||null;
  if(this.phase==='practice')return (PRESETS[this.level]||PRESETS[0]).id;
  if(this.choice&&!this.free.run)return this.choice;
  if(!this.sceneComplete)return this.tutorialStep?(PRESETS[this.level]||PRESETS[0]).id:(patternFor(this.scene,this.level+1)||PRESETS[0]).id;
  return this.choice||(this.completed?(patternFor(this.scene,this.level+1)||PRESETS[0]).id:null);
 }
 collectClay(choice=null){
  if((!this.canWork&&!(choice&&this.sceneComplete))||!this.allowsStation('clay')||this.kiln)return false;
  const design=this.designForClay(choice);
  if(!design)return false;
  if(choice&&this.sceneComplete&&this.phase==='practice'){this.repaint=null;this.phase=this.finishedOrdersPhase();}
  this.choice=design;this.experience=!patternsOfScene(this.scene).some(p=>p.id===design);
  this.free.run=null; // 领了订单泥，自由创作那件就结束了
  const clay=activeShopItem(this.shop,'clay');
  if(clay){this.clayBonus=clay.clayBoost;this.shop.clay=0;}
  this.newPiece();this.hasClay=true;this.efficiency.eligible=true;
  if(this.tutorialStep)this.tutorial={status:'active',step:'wheel'};
  return true;
 }
 stationLock(station){
  if(!this.canWork||!STATION_TOOLS[station])return null;
  if(!this.allowsStation(station))return 'tutorial';
  if(!this.hasClay)return 'clay';
  // 烧成即定稿：出窑的这件已经定格，只能去交付台（v1.2.6 没有二次上色，也没有复烧）。
  if(this.kilnResult)return 'fired';
  if(this.kiln)return 'firing';
  if(station==='paint'&&!this.hasShape)return 'shape';
  return null;
 }
 startStation(station){if(!this.hasClay||!STATION_TOOLS[station]||!this.canWork||this.stationLock(station))return false;this.finishStroke();this.activeStation=station;return true;}
 endStation(){this.finishStroke();this.activeStation=null;}
 beginStroke(){
  if(!this.hasClay||!this.activeStation||this.kiln||this.kilnResult)return false;this.finishStroke();
  this.pendingStroke={pixels:this.piece.pixels.slice(),glaze:this.piece.glaze.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits,kiln:this.kiln,kilnResult:this.kilnResult};return true;
 }
 finishStroke(){
  const before=this.pendingStroke;if(!before)return false;this.pendingStroke=null;
  // 釉层也参与「这一步有没有改动」：只刷釉不改 pixels 的一笔同样要能撤销。
  if(pixelsEqual(before.pixels,this.piece.pixels)&&pixelsEqual(before.glaze,this.piece.glaze)){this.edits=before.edits;this.kiln=before.kiln;this.kilnResult=before.kilnResult;this.fired=!!this.kilnResult;return false;}
  this.undoStack.push({pixels:before.pixels,glaze:before.glaze,station:before.station,edits:before.edits,shapeEdits:before.shapeEdits});if(this.undoStack.length>50)this.undoStack.shift();this.redoStack=[];if(before.station!=='paint')this.advanceTutorial(before.station);this.syncPaintTutorial();return true;
 }
 invalidateFiring(){this.kiln=null;this.kilnResult=null;this.fired=false;}
 stroke(x0,y0,x1,y1,radius,tool,color,base=null,grab=undefined,options={}){
  if(!this.hasClay||STATION_TOOLS[this.activeStation]!==tool)return false;
  if(this.fired||this.kiln)return false;
  if(tool==='paint'&&(color<1||!MATERIALS[color]))return false;
  if((tool==='paint'||tool==='glaze')&&!this.hasShape)return false;
  const previous=this.piece.pixels.slice(),previousGlaze=this.piece.glaze.slice();
  if(tool==='push'&&base)this.piece.pixels=base.slice();
  if(tool==='paint'&&options.line&&base&&this.stationLevel('paint')>=2)this.piece.pixels=base.slice();
  if(tool==='glaze')applyBrush(this.piece.glaze,x0,y0,x1,y1,radius,'glaze',color,this.piece.pixels);
  else if(tool==='push')pushClay(this.piece.pixels,x0,y0,x1,y1,radius,grab,{target:this.target,level:this.stationLevel('wheel'),symmetric:options.symmetric!==false});
  else {
   const before=this.piece.pixels.slice();applyBrush(this.piece.pixels,x0,y0,x1,y1,radius,tool,color);
   if(tool==='cut'&&options.protect!==false)protectedCut(this.piece.pixels,before,this.target,this.stationLevel('carve'));
   if(tool==='paint'&&options.mirror&&this.stationLevel('paint')===3)applyBrush(this.piece.pixels,SIZE-x0,y0,SIZE-x1,y1,radius,tool,color);
  }
  // 本版取舍：器形被切掉/推走的像素，同位置的釉层直接清零 —— 不做釉层位移跟随，
  // 因为器形一旦被改，釉层本来也得重上，跟上位移只是好看。
  if(tool!=='glaze')this.clipGlaze();
  const changed=!pixelsEqual(previous,this.piece.pixels)||!pixelsEqual(previousGlaze,this.piece.glaze);
  if(changed){
   this.piece.revision=++this.revision;this.edits++;
   if(tool==='paint')this.piece.stage=this.piece.pixels.some(v=>v>1)?'painted':'shaped';
   else if(tool==='glaze')this.piece.stage=this.fired?'fired':this.painted?'painted':'shaped';
   else{this.shapeEdits++;this.piece.stage=this.painted?'painted':'shaped';this.invalidateFiring();}
  }return changed;
 }
 // 预览和提交都用同一个栅格化函数。
 paintShape(tool, from, to, options = {}) {
  if(!this.hasClay||this.fired||this.kiln||!this.hasShape||this.activeStation!=='paint')return false;
  if(!this.beginStroke())return false;
  if(applyPaintShape(this.piece.pixels,tool,from,to,{color:this.paintMaterial,...options,level:this.stationLevel('paint')})){
   this.piece.revision=++this.revision;this.edits++;
   this.piece.stage=this.piece.pixels.some(v=>v>1)?'painted':'shaped';
  }
  return this.finishStroke();
 }
 // 器形没了的地方，釉层一并抹掉（釉挂在器坯上，器坯不在就没有釉）。
 clipGlaze(){
  const p=this.piece.pixels,g=this.piece.glaze;let changed=false;
  for(let i=0;i<g.length;i++)if(g[i]&&!p[i]){g[i]=0;changed=true;}
  return changed;
 }
 // 整器浸釉：入窑时自动调用（v1.2.4 起施釉并进窑炉，玩家没有独立的施釉工位）。
 // ponytail: 只在入窑这一刻上釉，保留 dipGlaze 的手工路径供旧存档与测试；真要「玩家自己控制留边」再把工位加回来。
 autoGlaze(){
  if(!this.hasShape)return false;
  if(this.hasGlaze)return true;
  const color=glazeIndexForSite(this.scene),g=this.piece.glaze,p=this.piece.pixels;let changed=false;
  for(let i=0;i<g.length;i++)if(p[i]&&g[i]!==color){g[i]=color;changed=true;}
  if(changed){this.piece.revision=++this.revision;this.piece.stage=this.fired?'fired':this.painted?'painted':'shaped';}
  return this.hasGlaze;
 }
 // 整器浸釉：施釉台一档效果，一键把器形整体挂上当前釉色（真实做法也是整器浸进去）。
 // 一档手工浸釉挂不满口沿与圈足（圈足还得擦干净才不粘窑板）：按器形包围盒上下各留 DIP_RIM_ROWS 行；
 // 二档起托具稳、釉浆转得匀，整器连边一起挂满。器形太矮就不留，免得一档永远浇不上釉。
 dipGlaze(color=glazeIndexForSite(this.scene)){
  if(!this.hasClay||!this.hasShape||!this.activeStation||STATION_TOOLS[this.activeStation]!=='glaze')return false;
  if(!this.beginStroke())return false;
  const g=this.piece.glaze,p=this.piece.pixels;let changed=false;
  const full=this.stationLevel('glaze')>=2;
  let top=-1,bottom=-1;
  if(!full){
   for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(p[y*SIZE+x]){if(top<0)top=y;bottom=y;}
   if(bottom-top<12)top=-1;
  }
  for(let i=0;i<g.length;i++){
   if(!p[i]||g[i]===color)continue;
   if(top>=0){const y=(i/SIZE)|0;if(y<top+DIP_RIM_ROWS||y>bottom-DIP_RIM_ROWS)continue;}
   g[i]=color;changed=true;
  }
  if(changed){this.piece.revision=++this.revision;this.edits++;}
  return this.finishStroke();
 }
 undo(){
  this.finishStroke();const last=this.undoStack.at(-1);if(!last||last.station!==this.activeStation||(this.fired||this.kiln))return false;
  this.redoStack.push({pixels:this.piece.pixels.slice(),glaze:this.piece.glaze.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits});
  const entry=this.undoStack.pop();this.piece.pixels=entry.pixels;if(entry.glaze)this.piece.glaze=entry.glaze;this.piece.revision=++this.revision;this.edits=entry.edits;this.shapeEdits=entry.shapeEdits;
  if(last.station!=='paint'&&last.station!=='glaze')this.invalidateFiring();this.piece.stage=this.fired?'fired':this.painted?'painted':this.hasShape?'shaped':'sculpting';this.syncPaintTutorial();return true;
 }
 redo(){
  this.finishStroke();const last=this.redoStack.at(-1);if(!last||last.station!==this.activeStation||(this.fired||this.kiln))return false;
  this.undoStack.push({pixels:this.piece.pixels.slice(),glaze:this.piece.glaze.slice(),station:this.activeStation,edits:this.edits,shapeEdits:this.shapeEdits});
  const entry=this.redoStack.pop();this.piece.pixels=entry.pixels;if(entry.glaze)this.piece.glaze=entry.glaze;this.piece.revision=++this.revision;this.edits=entry.edits;this.shapeEdits=entry.shapeEdits;
  if(last.station!=='paint'&&last.station!=='glaze')this.invalidateFiring();this.piece.stage=this.fired?'fired':this.painted?'painted':this.hasShape?'shaped':'sculpting';this.syncPaintTutorial();return true;
 }
 restart(){if(!this.canWork)return false;this.attempt++;this.experience=this.choice&&!this.free.run?PRESETS.some(p=>p.id===this.choice):!!this.tutorialStep;this.free.run=null;this.newPiece();if(this.tutorialStep)this.tutorial={status:'active',step:'clay'};return true;}
 nextStation(){
  if(!this.canWork)return null;
  if(this.tutorialStep)return this.tutorial.step==='move'?'clay':this.tutorial.step;
  if(!this.hasClay)return 'clay';
  // 工序：形制 → 上色 → 窑火 → 交付（v1.2.6 起只有这一条路）。
  const pending=this.pendingStep;
  if(pending==='shape')return 'wheel';
  if(pending==='underglaze')return 'paint';
  if(this.kiln||!this.kilnResult)return 'kiln';
  return this.free.run?'cabinet':'serve';
 }
 fire(pace='normal',options={}){
  this.finishStroke();
  const second=!!options.second;
  if(this.kiln||!this.hasClay||!this.canWork||!this.hasShape||!this.preFireReady||!this.allowsStation('kiln'))return false;
  // 走凭证的复烧要单独记账：这张凭证换来的时间不算进效率计时。
  const natural=this.naturalRefire(),voucher=second&&!natural&&this.kilnResult?activeShopItem(this.shop,'refire'):null;
  if(second? !(natural||voucher): !!this.kilnResult)return false;
  // 施釉并入窑炉（v1.2.4）：首烧前自动按本单釉料整器满釉，玩家不用再跑一趟施釉台。
  if(!second&&!this.autoGlaze())return false;
  const level=this.stationLevel('kiln'),seed=fireSeed();this._fireDrift=createFireDrift(seed);
  // 加急窑位只加快下一窑的首烧（复烧本来就是追加的一次窑变）。
  const rush=second?null:activeShopItem(this.shop,'rush');
  const wind=second?null:activeShopItem(this.shop,'kiln');
  const duration=FIRE_DURATION*(rush?.durationFactor??1);
  const bandFactor=second?V12.kiln.bandFactor*(voucher?.bandFactor??1):(wind?.bandFactor??1);
  this.kiln={pace:pace==='fast'?'fast':'normal',design:this.preset.id,revision:this.piece.revision,pixels:this.piece.pixels.slice(),duration,remaining:duration,heat:FIRE_START_HEAT,center:.6,stoking:false,seed,bands:fireBand(level,bandFactor),seconds:{perfect:0,good:0,fair:0},upgradeBonus:(level-1)*.1,second,glaze:second?options.glaze||null:null,zone:second?options.zone||'middle':'middle',previous:second?this.kilnResult:null};
  if(wind)this.shop.kiln=0;
  if(rush)this.shop.rush=0;
  if(voucher){this.shop.refire=0;this.efficiency.rebateMs=(this.efficiency.rebateMs||0)+Math.round(duration*1000);}
  return true;
 }
  // 每件最多烧两次：第二次只为窑变，分数一点不改（v1.2.6 起没有工艺复烧了）。
  naturalRefire(){return !!this.kilnResult&&!this.kiln&&this.canWork&&!this.kilnResult.refired&&(this.kilnResult.firings||1)<V12.kiln.maxFirings;}
  // 重烧凭证把这道门槛临时放宽一次：已经复烧过、或者烧到上限，也能再入窑一次。
  canRefire(){return this.naturalRefire()||(shopTier(this.shop,'refire')>0&&!!this.kilnResult&&!this.kiln&&this.canWork);}
 // 运行中的这一窑优先：复烧时 kilnResult 还留着首烧的旧值，先看 kiln 才不会有卡死的指针。
 kilnProgress(){const k=this.kiln;return k?k.heat:this.kilnResult?this.kilnResult.progress:0;}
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
  const refired=!!k.previous;
  // progress 存的是收窑时的末态窑温（烧完通常落回 0），不是 0–1 进度；要进度读 kilnProgress()。
  const firstFiring=k.previous?.firstFiring??k.previous;
  this.kilnResult={grade,firstFiring,multiplier:Number((KILN_GRADES[grade].multiplier+k.upgradeBonus).toFixed(2)),duration:k.duration,seconds,ratio:Number(ratio.toFixed(3)),progress:k.heat,center:k.center,zones:{...k.bands},seed:k.seed,firings,refired,variant:k.second?this.rollKilnVariant({ratio,seed:k.seed,glaze:k.glaze,zone:k.zone,previous:k.previous}):null};
  this.kiln=null;this.fired=true;this.piece.stage='fired';this._fireDrift=null;this.advanceTutorial('kiln');
  // 自由创作烧成即收工：不进交付台，直接入册 + 上架。
  if(this.free.run)this.recordFreeWork();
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
  this.finishStroke();if(!this.canSubmit)return {valid:false,passed:false,earned:0,reason:this.free.run?'free-run':'firing-required'};
  const duringTutorial=this.experience===true;
  this.advanceTutorial('serve');
  const practice=this.phase==='practice'||duringTutorial,lesson=practice&&!this.repaint;
  const orderLevel=this.orderLevel;
  // 1.3.0：通关后再做一张已经通过的单＝额外制作：不进柜子、不计进度、不发首通，其余照常结算。
  const extra=!practice&&this.sceneResults.some(r=>r.level===orderLevel);
  // v1.2.5 起单色釉单也要上色，彩绘照常计分（不再有「只看形制」的免评口径）。
  const result={valid:true,...compareSculpture(this.piece.pixels,this.target,{glaze:this.piece.glaze}),scene:this.scene,practice,extra,level:orderLevel,attempt:this.attempt,design:this.preset.id,pixels:glazedPixels(this.piece.pixels,this.piece.glaze),target:this.target.slice()};
  const latest=this.kilnResult;
  const first=latest.firstFiring??latest;
  const grade=KILN_GRADES[first.grade];
  result.kiln={...first,variant:latest.variant,firings:latest.firings,refired:latest.refired,label:grade.label,multiplier:first.multiplier??grade.multiplier};
  result.refire=latest.firstFiring?{grade:latest.grade,label:KILN_GRADES[latest.grade].label,multiplier:latest.multiplier}:null;
  result.baseEarned=orderBaseValue(result.score,{lesson});result.serveMultiplier=1+(this.stationLevel('serve')-1)*.1;
  if(!practice&&!extra&&this.sceneResults.some(r=>r.level===result.level))return {valid:false,earned:0};
  // 重烧凭证买下的那一窑时间不计效率（只冲凭证那一窑，正常复烧照旧算时间，否则凭证和白送没区别）。
  if(this.efficiency.rebateMs){this.efficiency.elapsedMs=Math.max(0,this.efficiency.elapsedMs-this.efficiency.rebateMs);this.efficiency.rebateMs=0;}
  Object.assign(result,orderIncome(result.baseEarned,{kiln:result.kiln.multiplier,refire:result.refire?.multiplier,serve:result.serveMultiplier,passed:result.passed,...this.efficiency,firstPass:!practice&&!extra&&result.passed}));
  // 加急报价：只放宽「通过后的收益」，不通过不消耗，所以放在 orderIncome 之后、结算之前。
  const quote=result.passed?activeShopItem(this.shop,'quote'):null;
  if(quote){result.shopBonus=Math.round(result.earned*(quote.incomeFactor-1));result.earned+=result.shopBonus;this.shop.quote=0;}
  if(result.passed){
   if(extra)this.money+=result.earned;
   else{
    result.kilnSaleBonus=result.kiln.variant&&!result.kiln.variant.failed?Math.round(result.earned*.3):0;
    result.price=result.earned+result.kilnSaleBonus;
    result.recorded=this.recordPiece({...result,practice:lesson});
   }
  }else this.money+=result.earned;
  this.submissions++;
  if(result.passed&&!extra)this.shelf[this.scene]=Math.min(9,(this.shelf[this.scene]||0)+1);
  if(practice){
   this.experience=false;
   this.repaint=null;
   this.choice=null;
   this.phase=this.sceneComplete?this.finishedOrdersPhase():'levels';
   this.level=Math.min(this.scenePassed,ORDERS_PER_SCENE-1);
   this.attempt=1;this.newPiece();
  }
  else if(result.passed&&!extra){
   this.delivered++;
   this.results.push({scene:this.scene,level:result.level,score:result.score,earned:result.earned,baseEarned:result.baseEarned,kiln:result.kiln,refire:result.refire,refireBonus:result.refireBonus,serveMultiplier:result.serveMultiplier,regularEarned:result.regularEarned,serveBonus:result.serveBonus,efficiency:result.efficiency,efficiencyBonus:result.efficiencyBonus,firstPassBonus:result.firstPassBonus});
   if(this.level===ORDERS_PER_SCENE-1)this.phase=this.finishedOrdersPhase();
   else this.level++;
   this.attempt=1;this.choice=null;this.newPiece();
  }
  else if(result.passed){this.attempt=1;this.choice=null;this.newPiece();}
  else this.restart();
  return result;
 }
 // 展示柜收录：通过的一单收一件（体验课不算），同 scene:level 留最新，最多 12 件。
 recordPiece(result){
  if(!result?.passed||result.practice&&PRESETS[result.level-1]?.id!==result.design)return null;
  const piece={scene:result.scene,level:result.level,score:result.score,shape:Number.isFinite(result.shape)?result.shape:null,paint:Number.isFinite(result.paint)?result.paint:null,thumb:thumbOf(result.pixels),at:Date.now(),variant:restoredVariant(result.kiln?.variant)};
  if(result.practice)piece.practice=true;
  if(result.price>0)piece.price=result.price;
  const key=this.cabinetKey(piece);
  this.pieces=this.pieces.filter(p=>this.cabinetKey(p)!==key);
  this.pieces.push(piece);

  this.autoPlaceInCabinet(piece);
  return piece;
 }
 // ── 作品相册 / 自由创作（v1.3.3）───────────────────────────────────────
  // 器型范围：全部非遗体验课器型 + 本站全部文物器型（v1.3.3 修订，不再按世界累加）。
  freeForms(){
   const seen=new Set(),out=[];
   for(const design of [...PRESETS,...patternsOfScene(this.scene)]){
    if(seen.has(design.id))continue;
    seen.add(design.id);out.push(design);
   }
   return out;
  }
  get freeUnlocked(){return this.sceneComplete&&this.freeForms().length>0;}
 get freeRun(){return this.free.run;}
 get freeWorks(){return this.free.works;}
 // 展示柜第四层：本站在架的三件自由作品（最新的排前面）。
 freeShelf(scene=this.scene){return (this.free.shelf[scene]||[]).map(id=>this.freeWork(id)).filter(Boolean);}
 // 领取空白泥胚：之后就是正常流程（塑形 → 上色 → 烧制），但不排订单、不计进度与效率、不评形状。
 collectFree(form=null){
  if(!this.freeUnlocked||!this.allowsStation('clay'))return false;
  const pattern=form?this.freeForms().find(p=>p.id===form):null;
  if(form&&!pattern)return false;
  // 手上有活就不换：上一件自由创作已经烧成（已入册上架）的，直接收走换新的。
  if(this.hasClay&&!(this.free.run&&this.kilnResult))return false;
  this.repaint=null;
  if(this.phase==='practice')this.phase=this.finishedOrdersPhase();
  this.choice=pattern?pattern.id:null;this.experience=false;
  // 取泥台只给一块空白泥：器型参考留到塑形台再选（也可以一直空白）。
  this.free.run={scene:this.scene,form:pattern?pattern.id:null,workId:null};
  this.newPiece();this.hasClay=true;
  // 自由创作不计入效率：计时器不跑，也不进 +20% 判定。
  this.efficiency.eligible=false;
  this.revision++;
  return true;
 }
 // 塑形前可以换初坯；动过泥之后，换参考只改叠加轮廓。
 setFreeForm(formId){
  const run=this.free.run;
  if(!run||!this.hasClay||this.kiln||this.kilnResult)return false;
  if(formId&&!this.freeForms().some(f=>f.id===formId))return false;
  run.form=formId||null;this.choice=run.form;
  if(this.hasShape){
   this.target=run.form?freeBlank(run.form):new Uint8Array(SIZE*SIZE);
  }else{
   this.newPiece();this.hasClay=true;this.efficiency.eligible=false;
  }
  this.revision++;
  return true;
 }
 get freeForm(){return this.free.run?this.free.run.form||null:null;}
 // 烧成后自动入册 + 自动上架（只留最新三件在架，全部留在相册里）。
 // 窑变复烧只更新同一件（换釉面观感），不再记第二件。
 recordFreeWork(){
  const run=this.free.run;if(!run)return null;
  const thumb=thumbOf(this.piece.pixels);
  const variant=this.kilnResult?.variant?restoredVariant(this.kilnResult.variant):null;
  if(!run.workId&&this.kilnResult?.refired){
   // 旧档复烧没有工件 ID。用同工坊、同器型和相同胎体定位最近的首烧记录。
   const previous=this.free.works.slice().reverse().find(work=>work.scene===run.scene&&work.form===run.form&&pixelsEqual(work.thumb,thumb));
   if(previous)run.workId=previous.id;
  }
  if(run.workId){
   const known=this.freeWork(run.workId);
   if(known){known.thumb=thumb;known.variant=variant;this.revision++;return known;}
   return null;
  }
  const work={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),scene:run.scene,form:run.form||null,at:Date.now(),thumb,variant,name:'',note:''};
  this.free.works.push(work);
  finishFreeLearning(this.learning);
  run.workId=work.id;
  const shelf=this.free.shelf[run.scene]||[];
  this.free.shelf[run.scene]=[work.id,...shelf.filter(id=>id!==work.id)].slice(0,FREE_SHELF_SLOTS);
  this.revision++;
  return work;
 }
 freeWork(id){return (this.free.works||[]).find(w=>w.id===id)||null;}
 deleteFreeWork(id){
  const before=this.free.works.length;
  this.free.works=this.free.works.filter(w=>w.id!==id);
  if(this.free.works.length===before)return false;
  for(const scene of Object.keys(this.free.shelf))this.free.shelf[scene]=this.free.shelf[scene].filter(key=>key!==id);
  this.revision++;return true;
 }
 // 相册投影：订单、体验课、自由创作三种来源统一成一条记录，界面只管显示。
 albumEntries({scene=null,filter='all'}={}){
  const out=[];
  for(const piece of this.pieces){
   if(scene!==null&&piece.scene!==scene)continue;
   const pattern=piece.practice?PRESETS[piece.level-1]||null:patternFor(piece.scene,piece.level);
   out.push({
    kind:piece.practice?'lesson':'order',
    key:this.cabinetKey(piece),
    scene:piece.scene,
    level:piece.level,
    title:pattern?pattern.name:{zh:'未知器物',en:'Unknown piece'},
    at:piece.at||0,
    thumb:piece.thumb,
    score:piece.score,
    variant:piece.variant||null,
    sold:!!piece.sold,
    displayed:this.cabinetOf(piece.scene).slots.includes(this.cabinetKey(piece)),
    name:piece.name||'',
    note:piece.note||'',
   });
  }
  for(const work of this.free.works||[]){
   if(scene!==null&&work.scene!==scene)continue;
   out.push({
    kind:'free',key:work.id,scene:work.scene,level:null,
    title:{zh:'自由创作',en:'Free study'},
    at:work.at||0,thumb:work.thumb,score:null,variant:work.variant||null,sold:false,
    displayed:(this.free.shelf[work.scene]||[]).includes(work.id),
    name:work.name||'',note:work.note||'',
   });
  }
  out.sort((a,b)=>b.at-a.at);
  return filter==='free'?out.filter(entry=>entry.kind==='free'):out;
 }
 // 改名与心得：订单/体验课记在件上，自由创作记在自由作品上。空串回到默认名。
 setEntryMeta(key,{name='',note=''}={}){
  const clip=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
  for(const piece of this.pieces){
   if(this.cabinetKey(piece)!==key)continue;
   piece.name=clip(name,20);piece.note=clip(note,120);
   this.revision++;return piece;
  }
  const work=this.freeWork(key);
  if(!work)return null;
  work.name=clip(name,20);work.note=clip(note,120);
  this.revision++;return work;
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
  const settlement=offlineSettlement({pieces:SCENES.flatMap((_,scene)=>this.cabinetSlots(scene).filter(Boolean)),multipliers:this.gallery.map((_,i)=>this.signMultiplier(i)),lastAt:this.clock?.lastAt||0,now});
  this.markSeen(now);
  if(settlement){this.money+=settlement.coins;this.revision++;}
  return settlement;
 }
 // 重绘老作品：旧档只存了 28×28 小图，笔触找不回来，所以按原单重画一遍，通过后替换柜子里那件。
 beginRepaint(scene,level){
  if(scene!==this.scene||!this.canChoosePractice)return false;
  if(!Number.isInteger(level)||!patternFor(this.scene,level))return false;
  this.repaint={scene,level};this.choice=null;this.phase='practice';this.level=level-1;this.attempt=1;this.newPiece();return true;
 }
 beginPractice(level=0){
  if(!this.canChoosePractice||!Number.isInteger(level)||level<0||level>=PRESETS.length)return false;
  this.repaint=null;this.choice=null;this.phase='practice';this.level=level;this.attempt=1;this.newPiece();return true;
 }
 // 购签保留正在制作的作品。落签由图鉴页数单独决定。
 buyDecal(tier=1){
  const index=Math.max(1,Math.min(V12.signTiers.length,Math.trunc(tier)||1)),price=this.signPrice(index);
  const ticket=(this.tickets?.sign||0)>0;
  if(!this.canPurchaseSign(index))return false;
  if(ticket)this.tickets.sign--;else this.money-=price;
  this.gallery[this.scene]=index;if(this.phase==='ready')this.phase='decal';this.revision++;return true;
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
  if(!this.canApplyDecal)return false;
  this.collection.push({scene:this.scene,id:this.sceneInfo.id,product:this.sceneInfo.product,signedAt:Date.now()});
  if(this.phase==='ready'||this.phase==='decal')this.phase='crafted';
  return true;
 }
 nextScene(){
  if(!this.isCollected()||this.phase==='complete')return false;
  if(this.completed){if(this.phase!=='crafted')return false;this.phase='complete';return true;}
  return this.selectScene(SCENES.findIndex((_,i)=>!this.isCollected(i)));
 }
 sceneSnapshot(){return {freeRun:this.free.run?{...this.free.run}:null,repaintLevel:this.repaint?.level??null,choice:this.choice||null,legacyPaintTarget:this.legacyPaintTarget,phase:this.phase,level:this.level,attempt:this.attempt,pixels:Array.from(this.piece.pixels),glaze:packMask(this.piece.glaze),hasClay:this.hasClay,fired:this.fired,kilnResult:structuredClone(this.kilnResult),kiln:this.kiln?{...structuredClone(this.kiln),pixels:Array.from(this.kiln.pixels),stoking:false}:null,edits:this.edits,shapeEdits:this.shapeEdits,stage:this.piece.stage,efficiency:{...this.efficiency}};}
 restoreSceneSnapshot(data){
  this.phase=data.phase;this.level=data.level;this.attempt=data.attempt||1;this.choice=typeof data.choice==='string'?data.choice:null;
  const run=Object.hasOwn(data,'freeRun')?restoreFreeRun(data.freeRun):this.free.run;
  this.free.run=run?.scene===this.scene?run:null;
  const replay=data.repaintLevel;
  this.repaint=this.phase==='practice'&&replay===this.level+1&&patternFor(this.scene,replay)?{scene:this.scene,level:replay}:null;
  this.newPiece();
  this.piece.pixels=Uint8Array.from(data.pixels);this.piece.glaze=unpackMask(data.glaze,SIZE*SIZE);this.hasClay=!!data.hasClay&&this.canWork;this.fired=!!data.fired&&this.hasClay;
  this.edits=data.edits||0;this.shapeEdits=data.shapeEdits||0;this.piece.stage=data.stage||'sculpting';
  this.kilnResult=this.fired?structuredClone(data.kilnResult):null;
  this.efficiency=data.efficiency?{elapsedMs:data.efficiency.elapsedMs||0,limitMs:efficiencyLimitMs(this.preset.id),eligible:!!data.efficiency.eligible,rebateMs:Number.isFinite(data.efficiency.rebateMs)?Math.max(0,data.efficiency.rebateMs):0}:{elapsedMs:0,limitMs:efficiencyLimitMs(this.preset.id),eligible:false};
  if(data.kiln&&this.hasClay&&(!this.fired||data.kiln.second&&this.kilnResult)){this.kiln={...structuredClone(data.kiln),pace:data.kiln.pace==='normal'?'normal':'fast',pixels:this.piece.pixels.slice(),stoking:false};this._fireDrift=createFireDrift(this.kiln.seed);}
  if(!this.free.run&&(this.kiln||this.kilnResult)&&this.preset.id==='s3-1-decal-plate'){
   const primary=this.paintMaterial;
   const pixels=this.piece.pixels;
   const legacy=data.legacyPaintTarget??(pixels.includes(primary)&&!pixels.some(v=>v>1&&v!==primary));
   if(legacy){
    this.legacyPaintTarget=true;
    this.target=this.target.map(v=>v>1?primary:v);
   }
  }
 }
 serialize(){const snapshot=this.sceneSnapshot(),progress=[...(this.sceneProgress||Array(4).fill(null))];progress[this.scene]=snapshot;return {version:11,...snapshot,journeyStarted:this.startedJourney,firstScene:this.firstScene??(this.startedJourney?this.scene:null),sceneProgress:progress,tutorial:{...this.tutorial},learning:structuredClone(this.learning),experience:this.experience===true,workshopLevels:this.workshopLevels,scene:this.scene,collection:this.collection,money:this.money,delivered:this.delivered,submissions:this.submissions,results:this.results,shelf:this.shelf,clock:{lastAt:this.clock?.lastAt||0},gallery:this.gallery,pieces:this.pieces.map(p=>({...p,thumb:packArt(p.thumb)})),claimed:this.claimed,cabinet:this.cabinet.map(c=>({level:c.level,slots:[...c.slots]})),cabinetSkins:[...this.cabinetSkins],redeemed:[...this.redeemed],shop:{...this.shop,sold:[...this.shop.sold]},tickets:{...this.tickets},free:{run:this.free.run?{scene:this.free.run.scene,form:this.free.run.form||null,workId:this.free.run.workId||null}:null,shelf:{...this.free.shelf},works:this.free.works.map(w=>({...w,thumb:packArt(w.thumb)}))}};}
 static restoreV9(data){
  const fresh=()=>new SculptureChallenge(),integer=v=>Number.isSafeInteger(v)&&v>=0;
  const durations=[FIRE_DURATION,...[1,2,3].map(tier=>FIRE_DURATION*shopItem('rush',tier).durationFactor)];
  const validSnapshot=s=>s&&['levels','ready','practice','decal','crafted','complete'].includes(s.phase)&&integer(s.level)&&s.level<PRESETS.length&&Array.isArray(s.pixels)&&s.pixels.length===SIZE*SIZE&&s.pixels.every(p=>integer(p)&&p<PALETTE.length)&&(!s.kiln||(s.hasClay&&(!s.fired||s.kiln.second===true&&s.kiln.previous&&s.kilnResult)&&durations.includes(s.kiln.duration)&&Number.isFinite(s.kiln.remaining)&&s.kiln.remaining>0&&s.kiln.remaining<=s.kiln.duration&&Number.isFinite(s.kiln.heat)&&s.kiln.heat>=0&&s.kiln.heat<=1&&integer(s.kiln.seed)&&['good','perfect'].every(k=>Number.isFinite(s.kiln.bands?.[k])&&s.kiln.bands[k]>0)&&['perfect','good','fair'].every(k=>Number.isFinite(s.kiln.seconds?.[k])&&s.kiln.seconds[k]>=0)));
  if(!integer(data.scene)||data.scene>=4||!integer(data.money)||!Array.isArray(data.sceneProgress)||data.sceneProgress.length!==4||!data.sceneProgress.every(s=>s===null||validSnapshot(s))||!validSnapshot(data.sceneProgress[data.scene]))return fresh();
  const c=fresh();c.experience=data.experience===true;c.scene=data.scene;c.money=data.money;c.submissions=integer(data.submissions)?data.submissions:0;
  c.results=(Array.isArray(data.results)?data.results:[]).filter(r=>r&&integer(r.scene)&&r.scene<4&&integer(r.level)&&r.level>=1&&r.level<=5&&Number.isFinite(r.score)&&r.score>=PASS_SCORE&&r.score<=100);
  if(new Set(c.results.map(r=>`${r.scene}:${r.level}`)).size!==c.results.length)return fresh();
  c.learning=restoreLearning(data.learning,{alreadyPassed:c.hasPassedOrder});
  c.results=structuredClone(c.results);c.delivered=c.results.filter(r=>r.level<=ORDERS_PER_SCENE).length;
  c.collection=(Array.isArray(data.collection)?data.collection:[]).filter(item=>item&&integer(item.scene)&&SCENES[item.scene]?.id===item.id).map(restoreCollectionEntry);
  if(new Set(c.collection.map(v=>v.scene)).size!==c.collection.length)return fresh();
  for(let scene=0;scene<4;scene++){
   const count=c.results.filter(r=>r.scene===scene&&r.level<=ORDERS_PER_SCENE).length,s=data.sceneProgress[scene],collected=c.isCollected(scene);
   if(collected&&count<V12.worldGate.atlasPagesRequired)return fresh();
   if(s&&(s.phase==='levels'?(s.level!==count||count>=ORDERS_PER_SCENE):(count<ORDERS_PER_SCENE||(['crafted','complete'].includes(s.phase)&&!collected))))return fresh();
  }
  c.workshopLevels=restoreWorkshopLevels(data.workshopLevels);c.shelf=Array.from({length:4},(_,i)=>Math.min(9,integer(data.shelf?.[i])?data.shelf[i]:0));
  c.clock={lastAt:Number.isFinite(data.clock?.lastAt)&&data.clock.lastAt>=0?data.clock.lastAt:0};
  c.gallery=restoreGallery(data.gallery,c.collection,data.sceneProgress);
  c.pieces=restorePieces(data.pieces,data.version<10);
  c.claimed=restoreClaimed(data.claimed);
  c.cabinet=restoreCabinet(data.cabinet,c.gallery);
  c.cabinetSkins=restoreCabinetSkins(data.cabinetSkins);
  c.redeemed=Array.isArray(data.redeemed)?data.redeemed.filter(v=>typeof v==='string'):[];
  c.tickets={upgrade:integer(data.tickets?.upgrade)?data.tickets.upgrade:0,sign:integer(data.tickets?.sign)?data.tickets.sign:0};
  c.shop=restoreShopState(data.shop);
  c.free=restoreFree(data.free);
  // v9 及更早只有「主色」2 号一个釉位，换站改色。按各站自己的材料号重映射，旧件不再串色。
  // 旧档没有 cabinet 字段：把已有作品补摆进可开槽位（已摆好的是空操作）。
  c.cabinet.forEach((cabinet,scene)=>{
   const held=c.pieces.filter(piece=>piece.scene===scene&&!piece.sold);
   const keys=new Set(held.map(piece=>c.cabinetKey(piece)));
   cabinet.slots=cabinet.slots.map(key=>keys.has(key)?key:null);
   if(!Array.isArray(data.cabinet?.[scene]?.slots))held.forEach(piece=>c.autoPlaceInCabinet(piece));
  });
  c.sceneProgress=structuredClone(data.sceneProgress);
  if(data.version<10)for(let scene=0;scene<4;scene++){
   const snap=c.sceneProgress?.[scene],glaze=glazeIndexForSite(scene);
   if(snap&&snap.pixels&&glaze!==2)snap.pixels=Array.from(snap.pixels,v=>v===2?glaze:v);
  }
  // v11 才有釉层。旧档里已经烧成/画过彩的作品当作「已施过本站釉」补齐，否则玩家会卡在缺釉那一步。
  if(data.version<11)for(let scene=0;scene<4;scene++){
   const snap=c.sceneProgress?.[scene];
   if(!snap||typeof snap.glaze==='string'||!Array.isArray(snap.pixels))continue;
   if(!snap.fired&&snap.stage!=='painted'&&snap.stage!=='fired')continue;
   const mask=new Uint8Array(SIZE*SIZE),color=glazeIndexForSite(scene);
   for(let i=0;i<mask.length;i++)if(snap.pixels[i])mask[i]=color;
   snap.glaze=packMask(mask);
  }
  c.restoreSceneSnapshot(c.sceneProgress[c.scene]);
  c.journeyStarted=!!data.journeyStarted;c.firstScene=integer(data.firstScene)&&data.firstScene<4?data.firstScene:c.scene;
  c.tutorial=completedTutorial();
  if(c.submissions===0&&c.scene===c.firstScene&&c.level===0&&c.phase==='levels'&&tutorialInfo(data.tutorial)){
   c.tutorial={...data.tutorial};if(!c.hasClay&&c.tutorial.step!=='move')c.tutorial.step='clay';
   if(c.tutorial.step==='serve'&&!c.kilnResult)c.tutorial.step='kiln';
  }
  c.syncPaintTutorial();
  return c;
 }
 static restore(data){
  if(data?.version===9||data?.version===10||data?.version===11)return this.restoreV9(data);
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
  c.collection=old?[]:(Array.isArray(data.collection)?data.collection:[]).filter((item,i)=>item&&item.scene===i&&SCENES[i]?.id===item.id).map(restoreCollectionEntry);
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
  c.gallery=restoreGallery(data.gallery,c.collection);
  if(c.phase==='decal')c.gallery[c.scene]=Math.max(1,c.gallery[c.scene]);
  if(!c.canWork)c.level=ORDERS_PER_SCENE-1;
  c.newPiece();{const glaze=glazeIndexForSite(c.scene);c.piece.pixels=Uint8Array.from(data.pixels).map(v=>v===2?glaze:v);}c.hasClay=c.canWork&&!!data.hasClay;c.fired=c.hasClay&&!!data.fired;c.edits=integer(data.edits);
  c.shapeEdits=Math.max(integer(data.shapeEdits),c.edits>0?1:0);
  c.piece.stage=c.fired?'fired':c.painted?'painted':c.shapeEdits>0?'shaped':'sculpting';
  // v4–v8 存档没有釉层：已经烧成的旧件当作「已施过本站釉」，不然恢复出来会卡在缺釉。
  if(c.fired){const color=glazeIndexForSite(c.scene);for(let i=0;i<c.piece.glaze.length;i++)if(c.piece.pixels[i])c.piece.glaze[i]=color;}
  const savedGrade=data.kilnResult?.grade||data.kilnGrade,grade=Object.hasOwn(KILN_GRADES,savedGrade)?savedGrade:'plain';
  if(c.fired){
   const k=data.kilnResult,s=k?.seconds,seconds=s&&['perfect','good','fair'].every(key=>Number.isFinite(s[key])&&s[key]>=0)?{perfect:s.perfect,good:s.good,fair:s.fair}:null;
   const progress=Number.isFinite(k?.progress)?Math.max(0,Math.min(1,k.progress)):1;
   const multiplier=Number.isFinite(k?.multiplier)&&k.multiplier>=1&&k.multiplier<=1.45?k.multiplier:KILN_GRADES[grade].multiplier;
   c.kilnResult=seconds&&seconds.perfect+seconds.good+seconds.fair>0
    ?{grade,progress,multiplier,duration:Number.isFinite(k.duration)&&k.duration>0?k.duration:FIRE_DURATION,seconds,ratio:Number.isFinite(k.ratio)?Math.max(0,Math.min(1,k.ratio)):fireRatio(seconds),zones:{good:Number.isFinite(k.zones?.good)?k.zones.good:fireBand(1).good,perfect:Number.isFinite(k.zones?.perfect)?k.zones.perfect:fireBand(1).perfect},center:Number.isFinite(k.center)?Math.max(.4,Math.min(.8,k.center)):fireBand(1).center,seed:integer(k.seed)}
    :{grade,progress,multiplier,legacy:true};
  }
  if(data.version>=6){c.workshopLevels=restoreWorkshopLevels(data.workshopLevels);const e=data.efficiency;if(c.hasClay&&e?.eligible===true&&Number.isFinite(e.elapsedMs)&&e.elapsedMs>=0)c.efficiency={elapsedMs:e.elapsedMs,limitMs:efficiencyLimitMs(c.preset.id),eligible:true,rebateMs:Number.isFinite(e.rebateMs)&&e.rebateMs>0?e.rebateMs:0};
   c.results=c.results.map(r=>{const source=(data.results||[]).find(v=>v.scene===r.scene&&v.level===r.level)||{};return {...r,regularEarned:integer(source.regularEarned,r.earned),serveBonus:integer(source.serveBonus),serveMultiplier:[1,1.1,1.2].includes(source.serveMultiplier)?source.serveMultiplier:1,efficiency:source.efficiency&&Number.isFinite(source.efficiency.elapsedMs)&&source.efficiency.elapsedMs>=0?{elapsedMs:source.efficiency.elapsedMs,limitMs:efficiencyLimitMs((patternFor(r.scene,r.level+1)||{}).id),eligible:!!source.efficiency.eligible,qualified:!!source.efficiency.qualified}:null,efficiencyBonus:integer(source.efficiencyBonus),firstPassBonus:integer(source.firstPassBonus)};});}
  c.learning=restoreLearning(data.learning,{alreadyPassed:c.hasPassedOrder});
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
  c.syncPaintTutorial();
  return c;
 }
}
