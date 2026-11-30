import {canvasPoint,containedCanvasPoint} from './platform/canvas-metrics.js';
import {SIZE,PALETTE,KILN_HEX,clayEdge,shapeHit} from './sculpture.js';
import {V12} from './assets/data/v12.js';
// 画布上的颜色一律从 art-direction.css 的令牌读取，避免在 JS 里再抄一份调色板。
let toneCache=null;
function tones(){
  const css=getComputedStyle(document.documentElement),v=(n,f)=>css.getPropertyValue(n).trim()||f;
  // 坯板底色随站点主题变，所以缓存要带上站点色做键。
  const key=v('--xz-station','');
  if(toneCache&&toneCache.key===key)return toneCache;
  return toneCache={key,paper0:v('--xz-paper-0','#fdf9f0'),paper2:v('--xz-paper-2','#ece2ca'),board0:v('--xz-clay-0','#f2ead9'),board1:v('--xz-clay-1','#e2d5bb'),ink:v('--xz-ink','#20262c'),zhu:v('--xz-zhu','#ad3a2c'),qing1:v('--xz-qing-1','#26548c')};
}
// 目标轮廓之外的区域压一层墨色遮罩：看得出「这块不在单子里」，也不会和纸底混成一片。
let scrimCache=null,scrimSource=null;
function outsideScrim(target){
  if(scrimCache&&scrimSource===target)return scrimCache;
  const c=document.createElement('canvas');c.width=c.height=SIZE;
  const ctx=c.getContext('2d'),img=ctx.createImageData(SIZE,SIZE),n=parseInt(tones().ink.slice(1),16);
  for(let i=0;i<SIZE*SIZE;i++){if(target[i])continue;const o=i*4;img.data[o]=n>>16;img.data[o+1]=(n>>8)&255;img.data[o+2]=n&255;img.data[o+3]=88;}
  ctx.putImageData(img,0,0);scrimSource=target;scrimCache=c;return c;
}
// 每帧都新建 canvas + ImageData 会在慢速拖动时掉帧，两个槽位复用（0=彩色层，1=投影层）。
let scratch=null;const scratchSlots=()=>scratch||(scratch=[0,1].map(()=>{const c=document.createElement('canvas');c.width=c.height=SIZE;return {c,img:c.getContext('2d').createImageData(SIZE,SIZE)};}));
// v1.2.6：釉色一律不上器身 —— 釉层只是后台掩模（开窑成色/倍率用），画面上永远是瓷白 + 彩绘。
// 之前这里把「瓷白 + 同位置有釉」换成釉料颜色，铜红釉整器变红，同色系的彩绘就看不见了。
function layer(pixels,flatColor,slot=0,colors=null){const {c,img}=scratchSlots()[slot],ctx=c.getContext('2d');img.data.fill(0);for(let i=0;i<pixels.length;i++){const v=pixels[i];if(!v)continue;const look=v;const color=flatColor||(colors?colors[look]:PALETTE[look]);if(!color)continue;const n=parseInt(color.slice(1),16);img.data[i*4]=n>>16;img.data[i*4+1]=(n>>8)&255;img.data[i*4+2]=n&255;img.data[i*4+3]=255;}ctx.putImageData(img,0,0);return c;}
// 施釉台三档「釉面更匀净」不是文案：挂过釉的地方压两层柔光，釉面看起来更像玻璃。
// 只留在挂过釉的像素上（destination-in 一次合掉），不缓存 —— 釉层是就地改写的 Uint8Array，缓存键不可靠。
function sheenLayer(glaze){
 const c=document.createElement('canvas');c.width=c.height=SIZE;const ctx=c.getContext('2d');
 const g1=ctx.createRadialGradient(SIZE*.34,SIZE*.26,1,SIZE*.34,SIZE*.26,SIZE*.44);
 g1.addColorStop(0,'rgba(255,255,255,.6)');g1.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=g1;ctx.fillRect(0,0,SIZE,SIZE);
 const g2=ctx.createRadialGradient(SIZE*.7,SIZE*.76,1,SIZE*.7,SIZE*.76,SIZE*.3);
 g2.addColorStop(0,'rgba(255,255,255,.34)');g2.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=g2;ctx.fillRect(0,0,SIZE,SIZE);
 const mask=document.createElement('canvas');mask.width=mask.height=SIZE;const mctx=mask.getContext('2d'),img=mctx.createImageData(SIZE,SIZE);
 for(let i=0;i<glaze.length;i++){if(!glaze[i])continue;const o=i*4;img.data[o]=255;img.data[o+1]=255;img.data[o+2]=255;img.data[o+3]=255;}
 mctx.putImageData(img,0,0);
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';
 return c;
}
// 窑变（v1.2.9）：颜色一律不动，只在器身上叠一层窑变釉的釉膜、流光与开片。
// 旧做法是把釉料像素按 seed 随机重染成窑变色，玩家的彩绘被打成麻点，缩略图完全认不出。
// 开片与流光都按 seed 确定性生成；按像素数组缓存（同一件作品只在存档读入时换一次数组）。
const variantCache=new WeakMap();
function variantLayer(pixels,variant){
 const key=`${variant.glaze}|${variant.seed}|${variant.strength}|${variant.zone}`;
 const hit=variantCache.get(pixels);
 if(hit&&hit.key===key)return hit.canvas;
 const c=document.createElement('canvas');c.width=c.height=SIZE;const ctx=c.getContext('2d');
 const tint=KILN_HEX[variant.glaze]||'#cfe3e0',strength=Math.max(.4,Math.min(1,Number(variant.strength)||.6)),seed=(Number(variant.seed)||1)>>>0;
 const rand=i=>{let h=(i^seed)>>>0;h=Math.imul(h^(h>>>15),2246822519)>>>0;h=Math.imul(h^(h>>>13),3266489917)>>>0;return ((h^(h>>>16))>>>0)/4294967296;};
 // 窑变只叠「釉」不叠「画」：釉膜是半透明的窑变色，下面玩家画的彩绘照样一眼能认。
 // 三层从下往上：釉膜（整体偏色）→ 流釉（竖向淌痕）→ 流光与开片（高光与裂纹）。
 ctx.globalAlpha=.3*strength;ctx.fillStyle=tint;ctx.fillRect(0,0,SIZE,SIZE);
 ctx.globalAlpha=1;
 // 流釉：从口沿往下淌的几道釉痕，长短疏密由 seed 决定，越靠近器身下部越淡。
 ctx.lineCap='round';
 for(let i=0;i<14;i++){
  const x=SIZE*(.12+rand(i*5)*.76),top=SIZE*(.18+rand(i*5+1)*.3),len=SIZE*(.18+rand(i*5+2)*.4),wide=.9+rand(i*5+3)*1.7;
  const g=ctx.createLinearGradient(0,top,0,top+len);
  g.addColorStop(0,`rgba(255,255,255,${.2*strength})`);
  g.addColorStop(.35,`rgba(255,255,255,${.1*strength})`);
  g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.strokeStyle=g;ctx.lineWidth=wide*2.4;ctx.beginPath();
  ctx.moveTo(x,top);ctx.quadraticCurveTo(x+wide*6,top+len*.6,x+(rand(i+31)-.5)*5,top+len);ctx.stroke();
  ctx.strokeStyle=`rgba(0,0,0,${.05*strength})`;ctx.lineWidth=wide;
  ctx.beginPath();ctx.moveTo(x+wide,top);ctx.quadraticCurveTo(x+wide*7,top+len*.62,x+wide+(rand(i+41)-.5)*5,top+len*.96);ctx.stroke();
 }
 // 流光：两道斜向柔光，窑变越强越亮
 const glow=(cx,cy,r,a)=>{const g=ctx.createRadialGradient(cx,cy,1,cx,cy,r);g.addColorStop(0,`rgba(255,255,255,${a*strength})`);g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,SIZE,SIZE);};
 glow(SIZE*.32,SIZE*.24,SIZE*.42,.62);glow(SIZE*.68,SIZE*.74,SIZE*.3,.38);
 // 开片：细如发丝的裂纹网，走向由 seed 决定（先压一层暗线再叠亮线，浅色釉上也看得见）
 for(const [style,width,alpha,span] of [['rgba(58,40,26,1)',.7,.16,26],['rgba(255,255,255,1)',.8,.62,22]]){
  ctx.strokeStyle=style;ctx.globalAlpha=alpha*strength;ctx.lineWidth=width;
  for(let i=0;i<span;i++){
   const x0=rand(i*3)*SIZE,y0=rand(i*3+1)*SIZE,len=5+rand(i*3+2)*15;
   ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(x0+len*.6,y0-len*.35,x0+len,y0+(rand(i+71)-.5)*6);ctx.stroke();
  }
 }
 ctx.globalAlpha=1;
 // 只留在器身上：器形以外一丝都不沾
 const mask=document.createElement('canvas');mask.width=mask.height=SIZE;const mctx=mask.getContext('2d'),img=mctx.createImageData(SIZE,SIZE);
 for(let i=0;i<pixels.length;i++){if(!pixels[i])continue;const o=i*4;img.data[o]=255;img.data[o+1]=255;img.data[o+2]=255;img.data[o+3]=255;}
 mctx.putImageData(img,0,0);
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';
 variantCache.set(pixels,{key,canvas:c});return c;
}
export function drawSculpture(canvas,pixels,{cursor=null,grid=false,target=null,line=null,background=true,view=null,colors=null,glaze=null,glazeLevel=0,variant=null,smooth=false}={}){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
 const t=tones();
 // 放大镜式视野：先把绘制坐标缩放/平移到视口，后面所有绘制仍按「整张画布 = 112 模型px」写。
 const z=view?.z>1?view.z:1;
 if(z>1)ctx.setTransform(z,0,0,z,-view.x*(w/SIZE)*z,-view.y*(h/SIZE)*z);
 // 参考图要透出卡片底色，不铺坯板底。
 if(background){const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,t.board0);bg.addColorStop(1,t.board1);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);}
 if(grid){ctx.strokeStyle='#aa977315';ctx.lineWidth=1;for(let i=0;i<=16;i++){const p=i*w/16;ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,h);ctx.moveTo(0,p);ctx.lineTo(w,p);ctx.stroke();}}
 ctx.imageSmoothingEnabled=!!smooth;
 const depth=layer(pixels,t.ink,1);ctx.save();ctx.globalAlpha=.3;ctx.shadowColor=t.ink;ctx.shadowBlur=w*.03;ctx.shadowOffsetY=w*.018;ctx.drawImage(depth,w*.009,w*.013,w,h);ctx.restore();ctx.drawImage(layer(pixels,null,0,colors),0,0,w,h);
 // 窑变只加釉面：釉膜 + 流光 + 开片，像素本身一个不动（v1.2.9）。
 if(variant&&!variant.failed){ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(variantLayer(pixels,variant),0,0,w,h);ctx.restore();}
 // 三档起才有釉面柔光：一档是哑光生釉，二档匀了，三档才有这层反光。
 if(glaze&&glazeLevel>=3){ctx.save();ctx.globalAlpha=.5;ctx.imageSmoothingEnabled=true;ctx.drawImage(sheenLayer(glaze),0,0,w,h);ctx.restore();}
 if(target){ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(outsideScrim(target),0,0,w,h);ctx.restore();}
 if(target){
  const sx=w/SIZE,sy=h/SIZE;
  // 目标差分：多出来的瓷泥填暖色、还缺的填冷色，不必再对照一张小图。
  const diff=ctx.createImageData(SIZE,SIZE);
  for(let i=0;i<SIZE*SIZE;i++){const a=pixels[i]?1:0,b=target[i]?1:0;if(a===b)continue;const n=parseInt((a?tones().zhu:tones().qing1).slice(1),16),o=i*4;diff.data[o]=n>>16;diff.data[o+1]=(n>>8)&255;diff.data[o+2]=n&255;diff.data[o+3]=a?150:130;}
  const diffCanvas=document.createElement('canvas');diffCanvas.width=diffCanvas.height=SIZE;diffCanvas.getContext('2d').putImageData(diff,0,0);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(diffCanvas,0,0,w,h);ctx.restore();
  ctx.save();ctx.strokeStyle=tones().qing1;ctx.lineWidth=2.4;ctx.beginPath();let top=SIZE,bottom=0;
  const has=(x,y)=>x>=0&&x<SIZE&&y>=0&&y<SIZE&&target[y*SIZE+x];
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(has(x,y)){top=Math.min(top,y);bottom=Math.max(bottom,y+1);if(!has(x-1,y)){ctx.moveTo(x*sx,y*sy);ctx.lineTo(x*sx,(y+1)*sy);}if(!has(x+1,y)){ctx.moveTo((x+1)*sx,y*sy);ctx.lineTo((x+1)*sx,(y+1)*sy);}if(!has(x,y-1)){ctx.moveTo(x*sx,y*sy);ctx.lineTo((x+1)*sx,y*sy);}if(!has(x,y+1)){ctx.moveTo(x*sx,(y+1)*sy);ctx.lineTo((x+1)*sx,(y+1)*sy);}}
  ctx.stroke();ctx.strokeStyle='#315f9b70';ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);for(const y of [top,bottom]){ctx.moveTo(0,y*sy);ctx.lineTo(w,y*sy);}ctx.stroke();ctx.restore();
 }
 if(line){ctx.save();ctx.strokeStyle='#315fa980';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(line.from.x/SIZE*w,line.from.y/SIZE*h);ctx.lineTo(line.to.x/SIZE*w,line.to.y/SIZE*h);ctx.stroke();ctx.restore();}
 if(cursor){
  ctx.save();ctx.strokeStyle=cursor.tool==='cut'?tones().zhu:cursor.tool==='push'?(cursor.edge?tones().qing1:tones().qing1):cursor.color||tones().zhu;ctx.lineWidth=2;ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=3;
  const x=cursor.x/SIZE*w,y=cursor.y/SIZE*h;
  ctx.beginPath();ctx.arc(x,y,cursor.radius/SIZE*w,0,Math.PI*2);ctx.stroke();
  if(cursor.edge){const edge=cursor.edge,ex=edge.x/SIZE*w,ey=edge.y/SIZE*h;ctx.fillStyle=tones().qing1;ctx.beginPath();ctx.arc(ex,ey,5,0,Math.PI*2);ctx.fill();ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([]);ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText(edge.horizontal?'↔':'↕',x,y+8);}
  else {ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();}
  ctx.restore();
 }
 if(z>1)ctx.setTransform(1,0,0,1,0,0);
}
export function thumbnail(pixels,size=224,options={}){const c=document.createElement('canvas');c.width=c.height=size;drawSculpture(c,pixels,options);return c.toDataURL('image/png');}
export function loupeSample(x,y,w,h){
 const size=Math.min(w,h)/3;
 return {size,left:x-size/2,top:y-size/2};
}
export function attachEditor(canvas,challenge,{mode='cut',defaultColor=2,loupe=null,zoomChip=null,onChange=()=>{},onFinish=()=>{},onHint=()=>{},canInteract=()=>true,defaults={}}={}){
 const tool=mode;let shape=null;let color=Number.isFinite(defaultColor)?defaultColor:2,radius=mode==='push'?V12.handRadius.default:mode==='paint'||mode==='glaze'?5:4,dragging=false,last=null,origin=null,strokeBase=null,cursor=null,grab=null,pointerId=null,touchStroke=false,panning=null,rafId=0,target=null,eased=null;
 // 参考线默认开：没有参考轮廓时上色只能凭记忆，E028 的上色分就是这样掉下去的。
 const options={guides:true,symmetric:true,protect:false,line:false,mirror:false,...defaults};
 // 视野：z 是放大倍率，(x,y) 是视口左上角在模型坐标（0–112）里的位置。滚轮放大、右键平移。
 const view={z:1,x:0,y:0},ZOOM_MAX=3;
 const clampView=()=>{const span=SIZE-SIZE/view.z;view.x=Math.max(0,Math.min(span,view.x));view.y=Math.max(0,Math.min(span,view.y));};
 const sample=e=>containedCanvasPoint(canvasPoint(canvas,e.clientX,e.clientY),SIZE,SIZE);
 const syncChip=()=>{if(!zoomChip)return;zoomChip.textContent=view.z>1?`${view.z.toFixed(1)}× · 复位`:'1.0× · 滚轮放大';zoomChip.dataset.zoomed=view.z>1?'':'off';};
 const pos=e=>{const {x,y}=sample(e);const mx=view.x+x/view.z,my=view.y+y/view.z;return {x:Math.max(0,Math.min(SIZE,mx)),y:Math.max(0,Math.min(SIZE,my)),inside:mx>=0&&mx<=SIZE&&my>=0&&my<=SIZE};};
 const loupeCtx=loupe?.getContext('2d');
 function renderLoupe(){
  if(!loupeCtx)return;
  if(!touchStroke||!cursor){delete loupe.dataset.visible;return;}
  const {size,left,top}=loupeSample((cursor.x-view.x)*view.z/SIZE*canvas.width,(cursor.y-view.y)*view.z/SIZE*canvas.height,canvas.width,canvas.height);
  loupeCtx.fillStyle=tones().paper0;loupeCtx.fillRect(0,0,loupe.width,loupe.height);
  loupeCtx.imageSmoothingEnabled=false;loupeCtx.drawImage(canvas,left,top,size,size,0,0,loupe.width,loupe.height);
  loupe.dataset.visible='';
 }
 function resetView(){view.z=1;view.x=0;view.y=0;syncChip();render();}
 function render(){drawSculpture(canvas,challenge.piece.pixels,{cursor,grid:true,target:options.guides?challenge.target:null,line:dragging&&(options.line||shape)?{from:origin,to:last}:null,view,glaze:challenge.piece.glaze,glazeLevel:challenge.stationLevel('glaze'),variant:challenge.kilnResult?.variant});canvas.dataset.edits=String(challenge.edits);canvas.dataset.guides=String(options.guides);canvas.dataset.zoom=view.z.toFixed(2);canvas.dataset.view=view.x.toFixed(1)+','+view.y.toFixed(1);canvas.dataset.glazeLevel=String(challenge.stationLevel('glaze'));renderLoupe();}
 // 指针事件比显示器刷新快得多，全部合并到一帧里重绘，慢速拖动不再一顿一顿。
 const queue=()=>{if(!rafId)rafId=requestAnimationFrame(()=>{rafId=0;render();});};
 // 推压时手下的泥按缓动追指针：微调不再一格一格跳，松手前对齐到真实位置。
 function step(){rafId=0;if(!dragging||tool!=='push'||!target)return;const k=.4,nx=eased.x+(target.x-eased.x)*k,ny=eased.y+(target.y-eased.y)*k,settled=Math.hypot(target.x-nx,target.y-ny)<.08;eased=settled?{x:target.x,y:target.y}:{x:nx,y:ny};apply(eased);hover(eased);render();if(dragging&&!settled)rafId=requestAnimationFrame(step);}
 function apply(p){const from=tool==='push'||options.line?origin:last;if(challenge.stroke(from.x,from.y,p.x,p.y,radius,tool,color,(tool==='push'||options.line)?strokeBase:null,grab,options))onChange();last=p;}
 function hover(p){const edge=tool==='push'?(dragging?grab:clayEdge(challenge.piece.pixels,p.x,p.y,radius,5)):null;cursor={...p,radius,tool,edge,color:tool==='paint'||tool==='glaze'?PALETTE[color]:null};if(tool==='push')onHint(edge?(edge.horizontal?'左右拖动，推拉这一侧的轮廓':'上下拖动，推拉这一段的轮廓'):'按住拖动，推开或收拢瓷泥');}
 canvas.addEventListener('pointerdown',e=>{if(!canInteract())return;if(e.button===2&&view.z>1){e.preventDefault();panning={id:e.pointerId,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};canvas.setPointerCapture(e.pointerId);return;}if(e.button!==0||!e.isPrimary||pointerId!==null)return;e.preventDefault();last=pos(e);if(!last.inside)return;grab=tool==='push'?clayEdge(challenge.piece.pixels,last.x,last.y,radius,10):null;pointerId=e.pointerId;touchStroke=e.pointerType==='touch';canvas.setPointerCapture(pointerId);dragging=true;origin={...last};eased={...last};target=null;strokeBase=challenge.piece.pixels.slice();if(shape){hover(last);render();return;}challenge.beginStroke();if(tool!=='push')apply(last);hover(last);render();});
 const previewShape=point=>{
   if(!shape||!strokeBase||!origin)return;
   challenge.piece.pixels.set(strokeBase);
   const hit=shapeHit(shape,origin,point,{color,radius,mirror:options.mirror,repeat:options.repeat});
   if(!hit)return;
   const pixels=challenge.piece.pixels;
   for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const i=y*SIZE+x;if(!pixels[i])continue;if(hit(x,y)||(options.mirror&&hit(SIZE-1-x,y)))pixels[i]=color;}
  };
 canvas.addEventListener('pointermove',e=>{if(panning&&e.pointerId===panning.id){const a=canvasPoint(canvas,panning.x,panning.y),b=canvasPoint(canvas,e.clientX,e.clientY),k=SIZE/(b.w||1)/view.z;view.x=panning.vx-(b.x-a.x)*k;view.y=panning.vy-(b.y-a.y)*k;clampView();queue();return;}if(!canInteract()||(pointerId!==null&&e.pointerId!==pointerId))return;const p=pos(e);if(dragging){if(tool==='push'){target=p;if(eased===null)eased={...p};if(!rafId)rafId=requestAnimationFrame(step);return;}if(shape){last=p;previewShape(p);hover(p);queue();return;}apply(p);}if(p.inside||dragging)hover(p);else cursor=null;queue();});
 const finish=event=>{if(panning&&(!event||event.pointerId===panning.id)){if(canvas.hasPointerCapture(panning.id))canvas.releasePointerCapture(panning.id);panning=null;if(pointerId===null)return;}if(pointerId===null||(event&&event.pointerId!==pointerId))return;const id=pointerId,hadStroke=dragging,endPoint=last;cancelAnimationFrame(rafId);rafId=0;if(hadStroke&&tool==='push'&&target)apply(target);pointerId=null;dragging=false;last=null;target=null;eased=null;touchStroke=false;if(hadStroke){if(shape&&strokeBase)challenge.piece.pixels.set(strokeBase);if(shape){if(challenge.paintShape(shape,origin,endPoint??origin,{color,radius,mirror:options.mirror,repeat:options.repeat}))onChange();}else challenge.finishStroke();}if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);if(hadStroke)onFinish();render();};
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('lostpointercapture',finish);canvas.addEventListener('pointerleave',()=>{if(!dragging&&!panning){cursor=null;render();}});
 canvas.addEventListener('wheel',e=>{if(!canInteract())return;e.preventDefault();const {x,y}=sample(e),mx=view.x+x/view.z,my=view.y+y/view.z;view.z=Math.max(1,Math.min(ZOOM_MAX,view.z*Math.exp(-e.deltaY*.0018)));view.x=mx-x/view.z;view.y=my-y/view.z;clampView();syncChip();queue();},{passive:false});
 canvas.addEventListener('contextmenu',e=>{if(view.z>1)e.preventDefault();});
 if(zoomChip){zoomChip.onclick=resetView;syncChip();}
 render();return {render,resetView,view,setRepeat(count){finish();options.repeat=Math.max(0,Math.round(Number(count)||0));render();},setShape(value){finish();shape=value||null;cursor=null;render();},setOption(name,value){finish();if(Object.hasOwn(options,name))options[name]=!!value;render();},setColor(value){finish();color=Number(value);},setRadius(value){finish();radius=Number(value);if(cursor)hover(cursor);render();},undo(){finish();challenge.undo();render();onFinish();},redo(){finish();challenge.redo();render();onFinish();},finish};
}
