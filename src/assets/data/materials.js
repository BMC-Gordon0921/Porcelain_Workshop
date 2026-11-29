// 材料登记表（docs/artifact-workbench-handoff.md §1）：数组下标就是像素里存的材料号。
// 0 = 器外 / 无瓷；其余条目只能往末尾追加，绝不重排既有下标，否则旧存档整件变色。
// 色名与色值只来自已批准的地点数据，不许在这里现填猜测值。
import {PLACES} from '../../places.js';

const GLAZE_EN={guyao:'Ochre glaze',museum:'Qingbai glaze',imperial:'Cinnabar glaze',taoxichuan:'Lotus-pink glaze'};

export const MATERIALS=[
 null,
 {id:'body-white',step:'body',name:{zh:'瓷白',en:'Porcelain white'},hex:'#f2efe5'},
 ...PLACES.map(place=>({id:`glaze-${place.id}`,step:'glaze',site:place.id,name:{zh:place.glaze,en:GLAZE_EN[place.id]||place.glaze},hex:place.color})),
];

export const MATERIAL_BY_ID=Object.fromEntries(MATERIALS.flatMap((m,i)=>m?[[m.id,{...m,index:i}]]:[]));
export const materialIndexOf=id=>MATERIAL_BY_ID[id]?.index??-1;
export const BODY_WHITE=materialIndexOf('body-white');
// 釉料 = 主色纹样用的那几号材料；窑变显示槽不算材料，见 sculpture.js 的 VARIANT_SLOT。
export const isGlaze=value=>Number.isInteger(value)&&value>=2&&value<MATERIALS.length;
// 站点釉色：scene 与 PLACES 同序，也接受地点 id。
export function glazeIndexForSite(sceneOrId){
 const site=typeof sceneOrId==='string'?sceneOrId:PLACES[Number.isSafeInteger(sceneOrId)?sceneOrId:0]?.id;
 return materialIndexOf(`glaze-${site}`);
}
export const materialName=(index,lang='zh')=>MATERIALS[index]?MATERIALS[index].name[lang==='en'?'en':'zh']:'';
export const materialHex=index=>MATERIALS[index]?.hex||'';
// 色板 = 这一单目标里真正出现的材料：任一目标色号都必然可选，也不会冒出用不上的颜色。
export function paletteForTarget(target){
 const seen=new Set();
 for(const v of target||[])if(v)seen.add(v);
 return [...seen].sort((a,b)=>a-b).map(index=>({index,id:MATERIALS[index].id,name:MATERIALS[index].name,hex:MATERIALS[index].hex}));
}
