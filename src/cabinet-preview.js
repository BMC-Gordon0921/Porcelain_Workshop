// 题签台的本站展示柜预览：签条 / 配盖 / 锦盒 三档分别对应柜子 1 / 2 / 3 层。
// 只读展示，不改状态；面板关闭时必须 dispose（仓库里不养常驻 renderer）。
import * as THREE from 'three';
import {canvasPoint,canvasSize} from './platform/canvas-metrics.js';
import {createRenderer} from './platform/renderer.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createCabinetModel} from './workbench-model.js';

export function createCabinetPreview(canvas,{scene=0,level=1,skin=true,animate=true}={}){
 const renderer=createRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;
 const view=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.1,20);camera.position.set(1.55,1.45,3.35);camera.lookAt(0,.95,0);
 const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.04);view.environment=environment.texture;view.environmentIntensity=.62;room.dispose();pmrem.dispose();
 view.add(new THREE.HemisphereLight(0xf7faff,0x9a8f7c,.9));const key=new THREE.DirectionalLight(0xffffff,1.9);key.position.set(-3,5,4);view.add(key);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshStandardMaterial({color:0xe8e2d4,roughness:.9}));floor.rotation.x=-Math.PI/2;view.add(floor);
 const pivot=new THREE.Group();view.add(pivot);
 let cabinet=createCabinetModel({level,scene});pivot.add(cabinet.group);
 let skinOn=skin;cabinet.update(0,{level,slots:[],skin:skinOn,scene});
 let raf=0,disposed=false,drag=null,yaw=-.26,last=0,sway=0,manuallyRotated=false;
 const resize=()=>{const {w,h}=canvasSize(canvas);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function render(ms=0){if(disposed)return;const dt=Math.min(.05,(ms-last)/1000);last=ms;if(!drag&&!manuallyRotated&&animate){sway+=dt;yaw=-.26+Math.sin(sway*.5)*.16;}pivot.rotation.y=yaw;renderer.render(view,camera);if(animate)raf=requestAnimationFrame(render);}
 const down=e=>{
  if(e.button!==0||drag)return;
  drag={id:e.pointerId,last:canvasPoint(canvas,e.clientX,e.clientY).x};canvas.setPointerCapture(e.pointerId);
 };
 const move=e=>{
  if(drag?.id!==e.pointerId)return;
  const x=canvasPoint(canvas,e.clientX,e.clientY).x,delta=x-drag.last;
  if(delta){yaw+=delta*.01;manuallyRotated=true;}
  drag.last=x;if(!animate)render();
 };
 const up=e=>{if(drag?.id===e.pointerId)drag=null;};
 const pointerHandlers=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['lostpointercapture',up]];
 for(const [event,fn] of pointerHandlers)canvas.addEventListener(event,fn);
 const placeRatio=()=>{const size=new THREE.Vector3();new THREE.Box3().setFromObject(cabinet.group).getSize(size);camera.position.set(1.55,size.y*.75,size.y*1.75);camera.lookAt(0,size.y*.5,0);camera.updateProjectionMatrix();};
 placeRatio();render();
 return {
  setState({level:next=level,skin:nextSkin=skinOn}={}){
   level=next;skinOn=nextSkin;cabinet.update(0,{level,slots:[],skin:skinOn,scene});if(!animate)render();
  },
  dispose(){
   disposed=true;cancelAnimationFrame(raf);observer.disconnect();
   for(const [event,fn] of pointerHandlers)canvas.removeEventListener(event,fn);
   pivot.remove(cabinet.group);cabinet.dispose();floor.geometry.dispose();floor.material.dispose();environment.dispose();renderer.dispose();renderer.forceContextLoss();
  }
 };
}
