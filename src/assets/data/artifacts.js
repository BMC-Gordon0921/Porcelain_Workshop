// 首页与图鉴共用的文物模型，按工坊和订单顺序排列。
export const ARTIFACT_MODELS = {
  'guyao-qianlong-hexagonal-vase': {file: 'models/artifacts/guyao-qianlong-hexagonal-vase.glb', page: 'yingqing-name'},
  'guiguzi-photo-study': {file: 'models/artifacts/guiguzi-photo-study.glb', page: 'yuan-lotus'},
  'xiaohe-reproduction-study': {file: 'models/artifacts/xiaohe-reproduction-study.glb', page: 'egg-kiln'},
  'qianlong-flambe-double-ear-vase': {file: 'models/artifacts/qianlong-flambe-double-ear-vase.glb', page: 'cobalt-origin'},
  'kangxi-cloud-ear-vase': {file: 'models/artifacts/kangxi-cloud-ear-vase.glb', page: 'linglong'},
  'qianlong-celadon-garlic-vase': {file: 'models/artifacts/qianlong-celadon-garlic-vase.glb', page: 'form-lineage'},
  'yongle-connected-vessels': {file: 'models/artifacts/yongle-connected-vessels.glb', page: 'official-pattern'},
  'chenghua-duck-study': {file: 'models/artifacts/chenghua-duck-study.glb', page: 'sacrificial-red'},
  'hongwu-pomegranate-dish': {file: 'models/artifacts/hongwu-pomegranate-dish.glb', page: 'buried-rejects'},
  'paochai-plate-study': {file: 'models/artifacts/paochai-plate-study.glb', page: 'universe-factory'},
  'mingyue-qingfeng-pot-study': {file: 'models/artifacts/mingyue-qingfeng-pot-study.glb', page: 'zhushan-eight'},
  'mingyue-qingfeng-flower-cup': {file: 'models/artifacts/mingyue-qingfeng-flower-cup.glb', page: 'hand-vs-decal'}
};
export const ARTIFACT_ORDER = Object.keys(ARTIFACT_MODELS);
export function artifactImages(id){
  return {thumb: `models/artifacts/${id}-thumb.webp`, full: `models/artifacts/${id}-full.webp`};
}
const DISPLAY = {'paochai-plate-study': {tilt: 72}, 'hongwu-pomegranate-dish': {tilt: 65}};
export function artifactDisplay(id){
  return DISPLAY[id] || null;
}
const BLURBS = {
  'guyao-qianlong-hexagonal-vase': {"zh":"观察盘口下方的青花边饰、折肩和通孔双耳。相邻面延续相近的花头布局，模型以单张正面参考图重建六面，外底留素。","en":"Look for the flared rim, hollow handles, and blue borders that carry through the corners. The six panels repeat a pattern reconstructed from one reference photograph."},
  'guiguzi-photo-study': {"zh":"从颈部波涛纹转到肩部花卉，再沿腹部依次找车驾、人物和山石。器身根据仿件的多角度照片重建。","en":"Follow the waves on the neck and flowers on the shoulder, then rotate the jar to trace the chariot, figures, and landscape."},
  'xiaohe-reproduction-study': {"zh":"沿腹部环看萧何、韩信和船夫。模型以原器环拍重建主要人物和纹带，近足处有推定补绘。","en":"Rotate the vase to follow Xiao He, Han Xin, and the boatman. The main scene is reconstructed from footage of the original."},
  'qianlong-flambe-double-ear-vase': {"zh":"紫红底釉中有蓝色流痕，盘口较浅，折肩连接收束的长颈与鼓腹。背面釉流按主图推定。","en":"Blue glaze runs through a purple-red ground below the pale rim. The glaze flows on the back are reconstructed."},
  'kangxi-cloud-ear-vase': {"zh":"器身丰肩收腹，颈部有一道弦纹，两侧以凸起云饰打破光素轮廓。旋转时可观察天蓝釉在凸饰上的变化。","en":"A full shoulder narrows towards the foot. Raised cloud ornaments interrupt the otherwise smooth sky-blue glaze."},
  'qianlong-celadon-garlic-vase': {"zh":"蒜头形瓶口与瓜棱腹相呼应，颈部两侧饰卷耳。豆青釉随棱线转折显出层次，具体年款仍待核。","en":"The bulbous mouth echoes the fluted belly, with paired scroll handles joining the neck. The precise reign attribution remains open."},
  'yongle-connected-vessels': {"zh":"三壶与上部相连，上部有镂孔，转动模型可看清三个支撑点和弯臂。器物用途仍有不同解释。","en":"Three lower vessels join a perforated upper section. Rotate the model to see the supports and curved arms. Its use remains debated."},
  'chenghua-duck-study': {"zh":"留意鸭喙、羽翼、盖身分界与镂空台座。模型按故宫与景德镇两院复修件制成，未见一侧参照可见侧重建。","en":"Look for the beak, wings, lid seam, and pierced pedestal. The unseen side is reconstructed from the documented side."},
  'hongwu-pomegranate-dish': {"zh":"展柜照记录了盘心花纹、浅内壁和折沿分区。翻阅时可由盘心看向花口，背面细节仍待同件实物核对。","en":"Read the decoration from the centre to the lobed rim. The visible design follows a display photograph; the back is provisional."},
  'paochai-plate-study': {"zh":"赵惠民设计的系列首集。盘面人物与边框来自公开正面图，背面题记依据同发行版实例。","en":"The first plate in the series designed by Zhao Huimin. The front follows the published image and the reverse follows an example from the same edition."},
  'mingyue-qingfeng-pot-study': {"zh":"浅青白釉覆于梨形壶身，短弯流和环把相对，壶盖带独立盖钮。模型形制参照官方获奖配图。","en":"Pale glaze covers the pear-shaped body, with a short spout facing the loop handle. The model follows the official award photograph."},
  'mingyue-qingfeng-flower-cup': {"zh":"浅青白釉随花瓣形杯口起伏，杯身由花口向下收至圈足。参考图未展示外底，模型依据可见形制重建。","en":"The pale glaze follows the scalloped rim and the body narrows towards the foot. The reference photograph shows the visible profile."}
};
export function artifactBlurb(id, lang = 'zh') {
  const entry = BLURBS[id];
  return entry ? entry[lang] || entry.zh : '';
}
