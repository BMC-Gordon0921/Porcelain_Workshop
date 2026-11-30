// 上色台的绘画工具（v1.2.9）。
// tier 是「需要上色台几级」：简单形状一级台就送，复杂形状与印花要升级。
// 动作型（轨迹）与形状型（一次拖拽出一整笔）分开：形状型松手才落笔，中间只画预览线。
export const PAINT_TOOLS = [
 {id: 'brush', tier: 1, kind: 'free', zh: '画笔', en: 'Brush'},
 {id: 'line', tier: 1, kind: 'line', zh: '直线', en: 'Line'},
 {id: 'rect', tier: 1, kind: 'rect', zh: '矩形', en: 'Rectangle'},
 {id: 'ellipse', tier: 1, kind: 'ellipse', zh: '椭圆', en: 'Circle / ellipse'},
 {id: 'poly', tier: 2, kind: 'poly', zh: '多边形', en: 'Polygon', sides: 6},
 {id: 'ring', tier: 2, kind: 'ring', zh: '圆环', en: 'Ring', thickness: 3},
 {id: 'stamp', tier: 2, kind: 'stamp', zh: '印花', en: 'Stamp', motif: 'petal'},
 {id: 'mirror', tier: 3, kind: 'modifier', zh: '镜像', en: 'Mirror'},
 {id: 'repeat', tier: 3, kind: 'modifier', zh: '环绕', en: 'Repeat', count: 6},
];

export const paintTool = id => PAINT_TOOLS.find(tool => tool.id === id) ?? PAINT_TOOLS[0];
export const paintToolTier = id => paintTool(id).tier;
export const paintToolActive = (id, level) => paintToolTier(id) <= level;
export const paintToolLabel = (id, lang = 'zh') => paintTool(id)[lang];

// 印花图章：单位方框（-1..1）里的轮廓，落笔时按拖拽半径缩放。
export const STAMP_MOTIFS = {
 petal: [[0, -1], [.5, -.42], [.34, .42], [0, .64], [-.34, .42], [-.5, -.42]],
 cloud: [[-.9, 0], [-.56, -.48], [-.16, -.3], [.08, -.62], [.56, -.36], [.82, 0], [.56, .36], [.08, .3], [-.2, .48], [-.6, .34]],
 diamond: [[0, -1], [.62, 0], [0, 1], [-.62, 0]],
};
export const STAMP_IDS = Object.keys(STAMP_MOTIFS);
export const stampLabel = (id, lang = 'zh') => ({petal: {zh: '花瓣', en: 'Petal'}, cloud: {zh: '云纹', en: 'Cloud'}, diamond: {zh: '菱形', en: 'Diamond'}}[id] ?? {zh: id, en: id})[lang];
