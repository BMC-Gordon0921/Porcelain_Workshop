import {artPixels, SIZE, THUMB_SIZE} from './sculpture.js';
import {thumbnail} from './sculpture-view.js';

// 28×28 缩略图还原成 112×112，直接复用现有画法。
function thumbPixels(thumb){const out=new Array(SIZE*SIZE).fill(0),step=SIZE/THUMB_SIZE;for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)out[y*SIZE+x]=thumb[Math.floor(y/step)*THUMB_SIZE+Math.floor(x/step)]||0;return out;}
// 展示柜与图鉴的缩略图走窑变展示层：像素不变，只在渲染时换色。
export function pieceImage(piece,size=128,{smooth}={}){return thumbnail(artPixels(thumbPixels(piece.thumb)),size,{background:false,variant:piece.variant,smooth:smooth===undefined?!piece.legacy:smooth});}
