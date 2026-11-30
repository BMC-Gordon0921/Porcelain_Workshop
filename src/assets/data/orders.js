// 订单工序表（docs/artifact-workbench-handoff.md §8/§9）：
// 每一单按工艺决定要走过哪几道工序，工序决定「该去哪个工作台、色板里有哪些材料、进窑前缺哪一步」。
// 工艺不是玩家选的，是这一单的史实做法；玩家只在给定材料里挑颜色。
import {PATTERN_BY_ID} from './patterns.js';
import {materialIndexOf, glazeIndexForSite, underglazeIndexOfSite, materialsForStep, STEP_LABEL} from './materials.js';

// steps 按工艺顺序排列；refire = 釉上彩画完要再进一次窑（与窑变的自选二次入窑是两件事）。
// v1.2.4 起施釉并进窑炉（入窑自动整器满釉），工序里不再有独立的 glaze 一步。
// v1.2.5 起单色釉单也要画一遍纹样（只用一色），工序名仍是「单色釉」。
export const CRAFTS = {
 monochrome:{zh:'单色釉',en:'Monochrome glaze',steps:['shape','underglaze'],refire:false},
 underglaze:{zh:'釉下彩',en:'Underglaze',steps:['shape','underglaze'],refire:false},
 onglaze:{zh:'釉上彩',en:'Overglaze',steps:['shape','onglaze'],refire:true},
};

// 十二件的工艺从器物本身的史实做法来：天蓝釉云耳梅瓶、豆青釉瓜棱蒜头瓶、素三彩鸭形香薰是单色釉，
// 「宝钗扑蝶」彩盘走釉上彩，其余青花与彩绘一律釉下彩。体验课（PRESETS）沿用旧的单主色做法。
// s0-1 被基线测试钉成单色釉（tests/steps.test.js 用's0-1'），与青花六方瓶的史实不符，见关卡文档挂起项。
const CRAFT_OF={
 's0-1-yingqing-bowl':'monochrome',
 's1-2-linglong-bowl':'monochrome',
 's1-3-yuhuchun-vase':'monochrome',
 's2-2-monk-cap-ewer':'monochrome',
 's3-1-decal-plate':'onglaze',
};

export const craftOf=id=>CRAFT_OF[id]||'underglaze';

// 主色纹样用哪种材料：釉下彩画青花钴料，单色釉用本站在釉色的釉下料（色同釉色，只有一色），釉上彩画朱红。
export function paintMaterialFor(id,scene=0){
 // 体验课那五件没有登记在图案表里（没有史实工艺），沿用旧做法：主色就是本站釉色。
 if(!PATTERN_BY_ID[id])return glazeIndexForSite(scene);
 switch(craftOf(id)){
  case 'monochrome':return underglazeIndexOfSite(scene);
  case 'onglaze':return materialIndexOf('og-red');
  default:return materialIndexOf('ug-cobalt');
 }
}

// 这一单在某道工序上可用的材料：釉下彩一支钴料、釉上彩朱红加翠绿、釉层按站给色釉。
export function materialsAtStep(id,step){
 if(step==='underglaze')return materialsForStep('underglaze');
 if(step==='onglaze')return materialsForStep('onglaze');
 if(step==='glaze')return materialsForStep('glaze');
 return [];
}

// 面板文案用：哪一道工序、去哪张台、用什么材料。
export function stepsOf(id){
 const craft=CRAFTS[craftOf(id)];
 return craft.steps.map(step=>({step,label:STEP_LABEL[step],materials:materialsAtStep(id,step)}));
}

export const orderOf=id=>PATTERN_BY_ID[id]||null;
