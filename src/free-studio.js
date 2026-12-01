// 自由创作的画板适配器（v1.3.1）。
// attachEditor 只认一小组成员：piece.pixels、target、edits、begin/stroke/finish、undo/redo。
// 这里把「草稿像素 + 本会话撤销栈」包成同样的形状，订单那套状态机一行都不用动。
import {SIZE,applyBrush,freeBlank} from './sculpture.js';

// v1.3.2 起自由创作开放全部彩料：瓷白 + 釉下青花/朱砂/翠绿 + 四站釉色彩料（赭石/影青/朱砂/藕荷）。
export const FREE_COLORS=[1,6,7,8,9,10,11,12];

export function createFreeEditor(draft,{limit=60}={}){
 const pixels=draft.pixels;
 // 器形之外不能落笔：gate 就是空白坯里「器内 = 1」的那份掩模。
 const gate=freeBlank(draft.form);
 const undo=[],redo=[];
 let base=null;
 const snapshot=()=>Uint8Array.from(pixels);
 const changed=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return true;return false;};
 const editor={
  piece:{pixels,glaze:null},
  target:null,
  kilnResult:null,
  get edits(){return undo.length;},
  stationLevel:station=>station==='paint'?3:1,
  beginStroke(){base=snapshot();},
  stroke(x0,y0,x1,y1,radius,_tool,color){return applyBrush(pixels,x0,y0,x1,y1,radius,'paint',color,gate);},
  paintShape(){return false;},
  finishStroke(){
   if(!base)return false;
   const before=base;base=null;
   if(!changed(before,pixels))return false;
   undo.push(before);
   if(undo.length>limit)undo.shift();
   redo.length=0;
   return true;
  },
  undo(){
   const prev=undo.pop();
   if(!prev)return false;
   redo.push(snapshot());
   pixels.set(prev);
   return true;
  },
  redo(){
   const next=redo.pop();
   if(!next)return false;
   undo.push(snapshot());
   pixels.set(next);
   return true;
  },
 };
 return editor;
}
