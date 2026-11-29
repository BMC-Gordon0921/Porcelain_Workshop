import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SIZE,PRESETS,CAMPAIGN_PRESETS,createTarget,suppliedClay,columnMask,slimMask,pushClay,compareSculpture} from '../src/sculpture.js';
import {V12} from '../src/assets/data/v12.js';

const bounds=(pixels,row)=>{let left=0,right=SIZE-1;while(left<SIZE&&!pixels[row*SIZE+left])left++;while(right>=left&&!pixels[row*SIZE+right])right--;return {left,right};};
const rowsUsed=pixels=>{const rows=[];for(let y=0;y<SIZE;y++){const b=bounds(pixels,y);if(b.right>=b.left)rows.push(y);}return rows;};
const count=pixels=>pixels.reduce((n,v)=>n+(v?1:0),0);
// 刻刀只能减泥：推完之后把多余的削掉，形状分的上限就是「推出来的泥 ∩ 目标」。
const carveCeiling=(pixels,target)=>{
 const keep=pixels.map((v,i)=>v&&target[i]?1:0);
 const inter=count(keep),union=count(keep.map((v,i)=>v||target[i]?1:0));
 return union?inter/union*100:0;
};
// 玩家的推泥脚本：逐行把还差的那条边往外推，半径范围内的行会被一起带过去。
function pushToTarget(clay,target,limit=40){
 const pixels=clay.slice();let strokes=0;
 for(let pass=0;pass<40&&strokes<limit;pass++){
  let changed=false;
  for(let y=0;y<SIZE&&strokes<limit;y++){
   const t=bounds(target,y),c=bounds(pixels,y);
   if(t.right<t.left||c.right<c.left)continue;
   const moves=[];
   if(c.left>t.left)moves.push({x:c.left+.5,delta:t.left-c.left});
   if(c.right<t.right)moves.push({x:c.right+.5,delta:t.right-c.right});
   for(const m of moves){
    if(strokes>=limit)break;
    const d=Math.max(-28,Math.min(28,m.delta));
    if(pushClay(pixels,m.x,y+.5,m.x+d,y+.5,V12.handRadius.max,null,{target,symmetric:false,level:1})){strokes++;changed=true;}
   }
  }
  if(!changed)break;
 }
 return {pixels,strokes};
}

test('three clay levels: Lv1 is a rounded column, Lv2/Lv3 narrow each row by ratio',()=>{
 for(const p of PRESETS){
  const target=createTarget(p.id),column=columnMask(target,V12.clayRatios[0]);
  let minLeft=SIZE,maxRight=-1,top=SIZE,bottom=0;
  for(let y=0;y<SIZE;y++){const b=bounds(target,y);if(b.right<b.left)continue;minLeft=Math.min(minLeft,b.left);maxRight=Math.max(maxRight,b.right);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  assert.ok(column.every(v=>v===0||v===1),p.id);
  // 柱形：中间各行等宽，等于目标最大宽 × 0.5（取偶数宽，保证关于画布中轴镜像对称）
  const widths=rowsUsed(column).map(y=>{const b=bounds(column,y);return b.right-b.left+1;});
  const widest=Math.max(...widths);
  assert.equal(widest%2,0,`${p.id} 柱宽要为偶数才能对称`);
  assert.ok(Math.abs(widest-Math.round((maxRight-minLeft+1)*V12.clayRatios[0]))<=2,`${p.id} 柱宽 ${widest}`);
  for(const y of rowsUsed(column)){const b=bounds(column,y);assert.equal(b.left+b.right,SIZE-1,`${p.id} 第 ${y} 行没对齐中轴`);}
  // 四角倒圆：首行比中间窄
  assert.ok(widths[0]<widest-2,`${p.id} 首行要收角`);
  for(const level of [2,3]){
   const slim=slimMask(target,V12.clayRatios[level-1]);
   for(let y=top;y<=bottom;y++){
    const t=bounds(target,y),s=bounds(slim,y);
    if(t.right<t.left){assert.ok(s.right<s.left,`${p.id} 目标空行不该有泥`);continue;}
    const wanted=Math.max(5,Math.round((t.right-t.left+1)*V12.clayRatios[level-1]));
    assert.ok(Math.abs((s.right-s.left+1)-wanted)<=1,`${p.id} Lv${level} 第 ${y} 行宽 ${s.right-s.left+1} 期望 ${wanted}`);
   }
  }
 }
});

test('every clay level covers all target rows so pushing has something to grab',()=>{
 for(const p of PRESETS){
  const target=createTarget(p.id);
  for(const level of [1,2,3]){
   const rows=rowsUsed(suppliedClay(target,level));
   for(const y of rowsUsed(target))assert.ok(rows.includes(y),`${p.id} Lv${level} 缺第 ${y} 行`);
  }
 }
});

test('carving alone cannot pass: shape ceiling stays under the 76 score line',()=>{
 for(const p of PRESETS){
  const target=createTarget(p.id);
  for(const level of [1,2,3]){
   const clay=suppliedClay(target,level),ceiling=carveCeiling(clay,target),total=ceiling*.65+88*.35;
   assert.ok(total<=76,`${p.id} Lv${level} 只刻刀总分 ${total.toFixed(1)} 太高`);
  }
 }
});

test('pushing is required: no clay level starts close enough to finish with the knife',()=>{
 for(const p of CAMPAIGN_PRESETS){
  const target=createTarget(p.id);
  for(const level of [1,2,3])assert.ok(compareSculpture(suppliedClay(target,level),target).shape<70,`${p.id} Lv${level} 一开始就够近`);
 }
});

test('pushing plus carving passes within 40 strokes at any clay level',()=>{
 for(const p of CAMPAIGN_PRESETS){
  const target=createTarget(p.id);
  for(const level of [1,2,3]){
   const start=suppliedClay(target,level),{pixels,strokes}=pushToTarget(start,target);
   const before=compareSculpture(start,target).shape,after=compareSculpture(pixels,target).shape;
   assert.ok(after>before+4,`${p.id} Lv${level} 推泥只把形状从 ${before.toFixed(1)} 推到 ${after.toFixed(1)}`);
   const ceiling=carveCeiling(pixels,target),total=ceiling*.65+88*.35;
   assert.ok(total>=80,`${p.id} Lv${level} 推 ${strokes} 笔再刻只有 ${total.toFixed(1)} 分`);
  }
 }
});
