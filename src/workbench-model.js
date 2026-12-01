import {canvasSize} from './platform/canvas-metrics.js';
import * as THREE from 'three';
import {createRenderer} from './platform/renderer.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as geometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {createKilnModel} from './kiln-view.js';
import {disposeSceneTree} from './scene-environment.js';
import {decalCanvas} from './decals.js';
import {woodTexture, clothTexture} from './cabinet-textures.js';
import {PALETTE, THUMB_SIZE, artPixels} from './sculpture.js';
import {V12} from './assets/data/v12.js';

const mergeGeometries=Reflect.get(geometryUtils,'mergeGeometries')??Reflect.get(geometryUtils,'mergeBufferGeometries');

// 展示柜：1.30 × 0.52 × 1.92 m 的木质四层柜，正面朝 +Z，底面贴地。
// 柜体与框料是木纹材质（CanvasTexture 程序化木纹），四层板铺本站纹样布（四站各一套布纹），
// 都贴在网格上——不是背景图。上三层每层 3 格摆订单作品；第四层是自由作品架（v1.3.3），
// 摆最新三件自由创作，格子互不相干。摆进来的作品用 28×28 缩略图做成小瓷牌立在格子里。
// 题签解锁的纹样装扮贴在背板上，默认关——玩家在面板里自己挑。
const CABINET={w:1.3,d:.52,h:1.92,board:.032,base:.14,crown:.06,frame:.04,frameD:.02,shelfY:[.16,.56,.96,1.36],colX:[-.42,0,.42]};
const ORDER_ANCHORS=CABINET.shelfY.length-1; // 上三层 = 订单格，最后一层留给自由作品
const WOOD_REPEAT=1.6; // 木纹每米重复次数，让不同大小的板件纹理密度一致
function plaqueTexture(thumb){
 const art=artPixels(thumb);const canvas=document.createElement('canvas');canvas.width=canvas.height=THUMB_SIZE;
 const ctx=canvas.getContext('2d');
 for(let y=0;y<THUMB_SIZE;y++)for(let x=0;x<THUMB_SIZE;x++){
  const v=art[y*THUMB_SIZE+x];if(!v)continue;ctx.fillStyle=PALETTE[v]||'#f2efe5';ctx.fillRect(x,y,1,1);
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;
 return texture;
}
export function createCabinetModel({level=V12.cabinet.baseLevel,scene=0}={}){ const group=new THREE.Group();group.name='workbench-cabinet';
 const {w,d,h,board,base,crown,frame,frameD,shelfY,colX}=CABINET;
 const topIn=h-crown,innerTop=topIn-.026;              // 冠线底面 / 柜内净高上沿
 let woodMap=woodTexture(),clothMap=clothTexture(scene),clothScene=scene;
 const wood=new THREE.MeshStandardMaterial({map:woodMap,roughness:.58});
 const cloth=new THREE.MeshStandardMaterial({map:clothMap,roughness:.92});
 const inner=new THREE.MeshStandardMaterial({color:0x9e8d7a,roughness:.7});
 const groove=new THREE.MeshStandardMaterial({color:0x1e1712,roughness:.9});
 // uvScale 为 0 表示不缩放 UV（布面按一整块画，铺满板面）；否则按米缩放，木纹密度一致
 const geo=(gw,gh,gd,x,y,z,uvScale=0)=>{const g=new RoundedBoxGeometry(gw,gh,gd,1,.004);
  if(uvScale){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*gw*uvScale,uv.getY(i)*gh*uvScale);}
  g.translate(x,y,z);return g;};
 const woodGeos=[],clothGeos=[],innerGeos=[],grooveGeos=[];
 woodGeos.push(geo(w-.08,.10,d-.08,0,.05,0,WOOD_REPEAT));                       // 踢脚（内收，落地阴影缝）
 woodGeos.push(geo(w,base-.10,d,0,.10+(base-.10)/2,0,WOOD_REPEAT));             // 底板
 for(const s of [-1,1])woodGeos.push(geo(board,topIn-base,d,s*(w/2-board/2),base+(topIn-base)/2,0,WOOD_REPEAT)); // 两侧板
 woodGeos.push(geo(w,.026,d,0,innerTop+.013,0,WOOD_REPEAT));                    // 顶板
 woodGeos.push(geo(w+.06,crown,d+.04,0,h-crown/2,0,WOOD_REPEAT));               // 冠线
 woodGeos.push(geo(w+.02,.018,d+.008,0,topIn-.009,0,WOOD_REPEAT));              // 冠下束腰线
 for(const y of shelfY)clothGeos.push(geo(w-board*2,.024,d-.05,0,y,.015));     // 四层板铺布
 const spanH=shelfY[3]-shelfY[0]-.024;
 for(const s of [-1,1])innerGeos.push(geo(.018,spanH,d-.07,s*w/6,(shelfY[0]+shelfY[2])/2,.005,WOOD_REPEAT)); // 立隔板
 // 前框料：两根立梃 + 四根横档；玻璃槽贴着框料内侧，是深色凹槽细条（正面朝 +Z）
 const stileH=topIn-.018-base-.012,railW=w-frame*2,rails=[innerTop-.015,...shelfY];
 for(const s of [-1,1])woodGeos.push(geo(frame,stileH,frameD,s*(w/2-frame/2),base+.012+stileH/2,d/2-frameD/2,WOOD_REPEAT));
 for(const z of rails)woodGeos.push(geo(railW,.030,frameD,0,z,d/2-frameD/2,WOOD_REPEAT));
 const gx=w/2-frame-.004,gy=d/2-frameD-.004;
 for(const s of [-1,1])grooveGeos.push(geo(.008,stileH,.014,s*gx,base+.012+stileH/2,gy));
 for(const z of rails)grooveGeos.push(geo(railW,.008,.014,0,z,gy));
 // 同材质的零件合并成一个网格：柜体只留 4 个 draw call（木/布/内衬/玻璃槽）
 const merge=(geos,material)=>{if(!geos.length)return null;const merged=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());
  const mesh=new THREE.Mesh(merged,material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;};
 merge(woodGeos,wood);merge(clothGeos,cloth);merge(innerGeos,inner);merge(grooveGeos,groove);
 const back=new THREE.Mesh(geo(w-board*2,innerTop-base-.02,.012,0,base+(innerTop-base-.02)/2,-(d/2-.006)),inner.clone()); // 背板（装扮换它的贴图）
 back.castShadow=back.receiveShadow=true;group.add(back);
 const anchors=shelfY.flatMap(y=>colX.map(x=>({x,y:y+.024,z:-.03})));
 const plaques=[];let plaqueKey=null,skinOn=null,skinScene=-1,skinTexture=null;
 const makePlaque=(piece,index)=>{
  const at=anchors[index];if(!at||!piece?.thumb)return;
  const {x,y,z}=at;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.19,.19),new THREE.MeshBasicMaterial({map:plaqueTexture(piece.thumb),transparent:true}));
  face.position.set(x,y+.1,z+.09);face.castShadow=false;group.add(face);plaques.push(face);
  const stand=new THREE.Mesh(new RoundedBoxGeometry(.22,.018,.1,2,.006),inner);
  stand.position.set(x,y+.01,z+.05);stand.castShadow=stand.receiveShadow=true;group.add(stand);plaques.push(stand);
 };
 function rebuild(slots,free){
  const key=slots.map(p=>p?`${p.scene}:${p.level}`:'').join('|')+'#'+(free||[]).map(w=>w?w.id:'').join('|');
  if(key===plaqueKey)return;plaqueKey=key;
  for(const m of plaques){group.remove(m);m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}
  plaques.length=0;
  slots.forEach((piece,i)=>{makePlaque(piece,i);});
  // 第四层是自由作品架：最新三件，按架的格位从左到右
  (free||[]).forEach((work,i)=>{makePlaque(work,ORDER_ANCHORS*colX.length+i);});
 }
 function update(dt,{level:current=level,slots=[],free=[],skin=false,scene:currentScene=scene}={}){
  const open=Math.max(V12.cabinet.baseLevel,Math.min(V12.cabinet.tiers,current))*V12.cabinet.slotsPerTier;
  rebuild(slots.slice(0,open),free.slice(0,colX.length));
  if(clothScene!==currentScene){ // 换站：层板布纹跟着本站色系重画
   clothScene=currentScene;
   const next=clothTexture(currentScene);cloth.map=next;cloth.needsUpdate=true;
   clothMap.dispose();clothMap=next;
  }
  if(skinOn!==!!skin||(skin&&skinScene!==currentScene)){
   skinOn=!!skin;skinScene=currentScene;
   if(skinOn){
    skinTexture?.dispose();
    skinTexture=new THREE.CanvasTexture(decalCanvas(currentScene));skinTexture.colorSpace=THREE.SRGBColorSpace;
    back.material.map=skinTexture;back.material.color.set(0xffffff);
   }else{back.material.map=null;back.material.color.set(0x9e8d7a);}
   back.material.needsUpdate=true;
  }
  group.userData.level=current;
 }
 update(0,{level,scene});
 return {group,update,dispose(){skinTexture?.dispose();plaques.forEach(m=>{m.geometry.dispose();m.material.map?.dispose();m.material.dispose();});disposeSceneTree(group);}};
}

export function createWorkbenchModel({id,level=1,scene=0}){
 if(id==='kiln')return createKilnModel();
 if(id==='cabinet')return createCabinetModel({level,scene});
 const group=new THREE.Group();group.name=`workbench-${id}`;
 const rounded=new RoundedBoxGeometry(1,1,1,2,.055),materials=new Map();
 const mat=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.75,metalness:color===0xc3a15e?.3:0}));return materials.get(color);};
 const put=(geometry,color,x,y,z,sx=1,sy=1,sz=1,parent=group)=>{const m=new THREE.Mesh(geometry,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=true;parent.add(m);return m;};
 const box=(x,y,z,w,h,d,color=0x92724f,parent)=>put(rounded,color,x,y,z,w,h,d,parent);
 const cyl=(x,y,z,r,h,color,parent)=>put(new THREE.CylinderGeometry(r,r,h,20),color,x,y,z,1,1,1,parent);
 const vase=(x,y,z,s=.4,parent=group)=>{const points=[[.2,0],[.3,.1],[.4,.4],[.22,.7],[.16,.85],[.2,.9]].map(p=>new THREE.Vector2(...p));return put(new THREE.LatheGeometry(points,20),0xe7debd,x,y,z,s,s,s,parent);};
 const tiers=[new THREE.Group(),new THREE.Group()];tiers.forEach(g=>group.add(g));
 const width=id==='serve'?1.2:id==='wheel'?1.8:2.2,depth=id==='serve'?3:1.4;
 box(0,1.2,0,width,.2,depth,0xb39a71);for(const x of [-1,1])for(const z of [-1,1])box(x*(width/2-.15),.58,z*(depth/2-.14),.16,1.16,.16,0x657e70);
 box(0,.35,0,width-.15,.12,depth-.12,0x92724f);
 let turntable=null;
 if(id==='clay'){
  for(const x of [-.5,.5]){box(x,1.37,0,.85,.16,1,0x8a6746);for(let i=0;i<4;i++)put(new THREE.SphereGeometry(.2,12,8),0xe4d9c1,x+(i%2-.5)*.35,1.57,(Math.floor(i/2)-.5)*.35,1,.7,1);}
  for(const x of [-.48,.48]){box(x,1.66,-.38,.86,.6,.1,0x80937c,tiers[0]);box(x,1.64,0,.08,.45,1,0xc3a15e,tiers[0]);}
  box(0,1.34,.38,1.6,.08,.5,0xe0c793,tiers[1]);for(const x of [-.52,.52]){box(x,2.02,-.25,.83,.1,.6,0x587d79,tiers[1]);cyl(x,2.09,-.25,.08,.06,0xc3a15e,tiers[1]);}
 }else if(id==='wheel'){
  box(0,.74,0,1.35,.88,1.15,0x78938a);cyl(0,1.36,0,.65,.1,0x8b9990);turntable=new THREE.Group();turntable.position.y=1.43;group.add(turntable);vase(0,0,0,.65,turntable);
  box(0,.2,.66,.6,.12,.3,0x485f58);box(0,.61,0,1.5,.13,1.26,0xc3a15e,tiers[0]);
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2;box(Math.cos(a)*.6,1.425,Math.sin(a)*.6,.035,.015,.08,0xe8d5ac,tiers[0]);}
  for(const x of [-.76,.76]){box(x,1.55,-.45,.09,.85,.1,0x52665c,tiers[1]);box(x*.5,1.92,-.45,.76,.08,.1,0xc3a15e,tiers[1]);}
  cyl(.73,.65,.25,.19,.65,0xc3a15e,tiers[1]);
 }else if(id==='carve'){
  box(-.15,1.34,0,1.25,.08,1,0x8a997b);vase(-.45,1.4,0,.55);
  for(let i=0;i<4;i++){box(.48+i*.13,1.38,.05,.05,.05,.5,0x775239);}
  for(const x of [-.8,.35]){box(x,1.5,0,.16,.24,.85,0x66796b,tiers[0]);cyl(x,1.68,.35,.07,.12,0xc3a15e,tiers[0]);}
  box(.75,1.59,-.43,.4,.5,.17,0x775239,tiers[0]);
  for(const x of [-.8,.35])box(x,1.97,-.4,.09,.72,.1,0xc3a15e,tiers[1]);box(-.22,2.29,-.4,1.25,.09,.1,0xc3a15e,tiers[1]);box(0,1.05,.55,1.65,.19,.45,0x8d7555,tiers[1]);
 }else if(id==='paint'){
  box(-.35,1.34,0,1.2,.08,1.08,0xe3d5b2);vase(-.35,1.4,0,.65);
  for(let i=0;i<3;i++){cyl(.65,1.41,-.42+i*.4,.14,.2,[0x315fa9,0xaf8058,0x93a184][i]);}
  for(const y of [1.65,1.98]){box(.45,y,-.51,1.1,.08,.3,0x658579,tiers[0]);for(let i=0;i<4;i++)cyl(.05+i*.27,y+.11,-.51,.09,.16,[0x315fa9,0xb27468,0xd3b571,0x658c73][i],tiers[0]);}
  box(-.78,1.41,.28,.07,.06,.7,0xc3a15e,tiers[0]);
  for(const x of [-.87,.25])box(x,1.85,0,.06,.92,.06,0xc3a15e,tiers[1]);box(-.31,2.3,0,1.18,.06,.06,0xc3a15e,tiers[1]);cyl(.7,1.46,.4,.23,.06,0xe7d3ac,tiers[1]);
 }else if(id==='serve'){
  box(0,.78,0,1.1,.85,2.85,0x819481);box(0,1.35,0,.9,.05,1.05,0xf0dfbb);box(0,1.5,-1,.6,.25,.5,0x4f6d5c);vase(0,1.4,1,.25);
  box(0,1.46,.5,.97,.16,.65,0xc3a15e,tiers[0]);for(const z of [-.75,.8])box(0,.55,z,.83,.4,.65,0xd5ba85,tiers[0]);
  for(const z of [-1.33,1.33])box(0,2,z,.09,1.42,.09,0xc3a15e,tiers[1]);box(0,2.69,0,1.18,.11,2.85,0x526f67,tiers[1]);box(.03,2.46,0,.13,.36,1.25,0xc3a15e,tiers[1]);for(const z of [-.9,.9])vase(0,1.4,z,.45,tiers[1]);
 }
 function update(dt,{level:current=level,reduced=false}={}){tiers.forEach((g,i)=>g.visible=current>i+1);if(turntable&&!reduced)turntable.rotation.y+=dt*.55;group.userData.level=current;}
 update(0);return {group,update,dispose(){disposeSceneTree(group);}};
}

export function createWorkbenchPreview(canvas){
 const renderer=createRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,50);camera.position.set(6,5.2,10);camera.lookAt(0,1.2,0);scene.add(new THREE.HemisphereLight(0xfff5df,0x687a72,3));const light=new THREE.DirectionalLight(0xffe4b8,3);light.position.set(-3,7,6);scene.add(light);
 let models=[],current=1,disposed=false;
 function draw(){const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;renderer.setScissorTest(true);models.forEach((model,i)=>{models.forEach(m=>m.group.visible=m===model);renderer.setViewport(i*width/2,0,width/2,height);renderer.setScissor(i*width/2,0,width/2,height);renderer.render(scene,camera);});renderer.setScissorTest(false);}
 function resize(){const {w,h}=canvasSize(canvas);renderer.setSize(w,h,false);camera.aspect=Math.max(1,w/2)/Math.max(1,h);const distance=Math.max(1,1/camera.aspect);camera.position.set(3.4*distance,1.2+3.1*distance,5*distance);camera.lookAt(0,1.2,0);camera.updateProjectionMatrix();draw();}
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 function show(id,level){models.forEach(m=>{scene.remove(m.group);m.dispose();});current=level;models=[level,Math.min(3,level+1)].map(level=>{const model=createWorkbenchModel({id,level});model.group.rotation.y=-.25;model.update(0,{level,reduced:true});scene.add(model.group);return model;});canvas.dataset.workbench=id;canvas.dataset.level=String(level);resize();}
 return {show,update(dt){if(disposed||document.hidden)return;models.forEach((m,i)=>m.update(Math.min(.05,dt),{level:i?Math.min(3,current+1):current,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}));draw();},dispose(){if(disposed)return;disposed=true;observer.disconnect();models.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();}};
}
