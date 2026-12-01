// 材料登记表（docs/artifact-workbench-handoff.md §1）：数组下标就是像素里存的材料号。
// 0 = 器外 / 无瓷；其余条目只能往末尾追加，绝不重排既有下标，否则旧存档整件变色。
// 色名与色值只来自已批准的地点数据，不许在这里现填猜测值。
import {PLACES} from '../../places.js';

const GLAZE_EN={guyao:'Ochre glaze',museum:'Qingbai glaze',imperial:'Cinnabar glaze',taoxichuan:'Lotus-pink glaze'};

// 工序（handoff §9）：一次烧成前先上色再施釉。v1.2.6 起只有「上色」一道彩绘工序，釉上彩作为工艺名只留在图鉴里。
export const STEPS=['body','underglaze','glaze','onglaze'];
export const STEP_LABEL={
 body:{zh:'瓷胎',en:'Body'},
 underglaze:{zh:'釉下彩',en:'Underglaze'},
 glaze:{zh:'釉层',en:'Glaze'},
 onglaze:{zh:'釉上彩',en:'Overglaze'},
};
export const MATERIALS=[
 null,
 {id:'body-white',step:'body',name:{zh:'瓷白',en:'Porcelain white'},hex:'#f2efe5'},
 ...PLACES.map(place=>({id:`glaze-${place.id}`,step:'glaze',site:place.id,name:{zh:place.glaze,en:GLAZE_EN[place.id]||place.glaze},hex:place.color})),
 // 釉下彩：青花钴料，烧前画在瓷胎上，罩透明釉后一次烧成。
 {id:'ug-cobalt',step:'underglaze',name:{zh:'釉下青花',en:'Underglaze cobalt'},hex:'#26548c'},
 // 朱红与翠绿：斗彩/粉彩的两支主色，v1.2.6 起和其它色料一样在上色台上一次画完，不再有二次入窑。
 {id:'og-red',step:'underglaze',name:{zh:'朱砂彩料',en:'Cinnabar pigment'},hex:'#ad3a2c'},
 {id:'og-green',step:'underglaze',name:{zh:'翠绿彩料',en:'Jade-green pigment'},hex:'#3f6b52'},
 // 单色釉单（v1.2.5 起也要画一遍）：一支本站在釉色的釉下彩。色值同本站釉色，
 // 所以单色釉成品仍是一个颜色；记在釉下彩工序上，工序判定才认这一笔。追加在末尾，既有下标不动。
 ...PLACES.map(place=>({id:`ug-${place.id}`,step:'underglaze',site:place.id,name:{zh:`${place.glaze}彩料`,en:`Underglaze, ${GLAZE_EN[place.id]||place.glaze}`},hex:place.color})),
];
// 透明釉：不是颜料，是「这一格已经施过釉」的状态；显示成瓷白，但记录在釉层里。
export const CLEAR_GLAZE={id:'clear-glaze',step:'glaze',transparent:true,name:{zh:'透明釉',en:'Clear glaze'},hex:'#f2efe5'};

export const MATERIAL_BY_ID=Object.fromEntries(MATERIALS.flatMap((m,i)=>m?[[m.id,{...m,index:i}]]:[]));
export const materialIndexOf=id=>MATERIAL_BY_ID[id]?.index??-1;
export const BODY_WHITE=materialIndexOf('body-white');
// 釉料 = 本站在釉层用的色釉；窑变显示槽不算材料，见 sculpture.js 的 VARIANT_SLOT。
export const isGlaze=value=>Number.isInteger(value)&&value>=2&&value<MATERIALS.length&&MATERIALS[value].step==='glaze';
export const materialStep=value=>MATERIALS[value]?.step||null;
export const isStep=(value,step)=>materialStep(value)===step;
// 某一道工序上全站可用的材料（釉下彩/釉上彩目前各一支，色釉按站各一支）。
export const materialsForStep=step=>MATERIALS.flatMap((m,i)=>m&&m.step===step?[{...m,index:i}]:[]);
// 站点釉色：scene 与 PLACES 同序，也接受地点 id。
export function glazeIndexForSite(sceneOrId){
 const site=typeof sceneOrId==='string'?sceneOrId:PLACES[Number.isSafeInteger(sceneOrId)?sceneOrId:0]?.id;
 return materialIndexOf(`glaze-${site}`);
}
// 单色釉单的釉下彩色：色值同本站釉色（见上面的 ug-<site> 条目）。
export const underglazeIndexOfSite=sceneOrId=>{
 const site=typeof sceneOrId==='string'?sceneOrId:PLACES[Number.isSafeInteger(sceneOrId)?sceneOrId:0]?.id;
 return materialIndexOf(`ug-${site}`);
};
export const materialName=(index,lang='zh')=>MATERIALS[index]?MATERIALS[index].name[lang==='en'?'en':'zh']:'';
// 自由创作的色板（v1.3.3）：全部彩料 + 瓷白。和订单无关，上色台全开。
export const FREE_COLORS=[1,6,7,8,9,10,11,12];
export const materialHex=index=>MATERIALS[index]?.hex||'';
// 色板 = 这一单目标里真正出现的材料：任一目标色号都必然可选，也不会冒出用不上的颜色。
export function paletteForTarget(target){
 const seen=new Set();
 for(const v of target||[])if(v)seen.add(v);
 return [...seen].sort((a,b)=>a-b).map(index=>({index,id:MATERIALS[index].id,name:MATERIALS[index].name,hex:MATERIALS[index].hex}));
}
