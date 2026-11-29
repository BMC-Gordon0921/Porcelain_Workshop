// 由 tools/level/compile_patterns.mjs 从 docs/patterns-1.2.1.json 生成，不要手改。
// 12 单纹样：每单一器形（color 1）+ 主色纹样（color 2），坐标 0-100、x 右 y 下，
// 全部落在泥团超椭圆 |x-50|^4/45^4 + |y-50|^4/45^4 <= 1 内。
export const PATTERNS = [
 {
  id: "s0-1-yingqing-bowl",
  pageId: "yingqing-name",
  scene: 0,
  level: 1,
  name: {zh: "影青刻花碗", en: "Qingbai Carved Bowl"},
  customer: {zh: "阿青", en: "Ah Qing"},
  species: "rabbit",
  task: {zh: "做一只敞口斜壁碗，刻出放射刀痕。", en: "Throw a wide-mouthed bowl and carve lines that fan out from the foot."},
  hint: {zh: "刀痕从足部向口沿散开。", en: "Let the cuts open outward toward the rim."},
  // 影青没有第二种颜色，刻痕本身就是纹样：四条放射刀痕从足部开到口沿，靠刀的密度而不是靠色块。
  strokes: [
   {"shape":"poly","points":[[10,36],[90,36],[86,44],[68,70],[68,76],[32,76],[32,70],[14,44]],"color":1},
   {"shape":"rect","x":14,"y":37.4,"w":72,"h":2.2,"color":2},
   {"shape":"poly","points":[[27,69],[30,69],[23,44],[20,44]],"color":2},
   {"shape":"poly","points":[[37,69],[40,69],[38,44],[35,44]],"color":2},
   {"shape":"poly","points":[[60,69],[63,69],[65,44],[62,44]],"color":2},
   {"shape":"poly","points":[[70,69],[73,69],[80,44],[77,44]],"color":2},
   {"shape":"rect","x":36,"y":72.6,"w":28,"h":2.2,"color":2}
  ]
 },
 {
  id: "s0-2-lotus-meiping",
  pageId: "yuan-lotus",
  scene: 0,
  level: 2,
  name: {zh: "青花缠枝莲纹梅瓶", en: "Blue-and-White Lotus Meiping"},
  customer: {zh: "莲婶", en: "Aunt Lian"},
  species: "bear",
  task: {zh: "做小口丰肩梅瓶，画满缠枝莲。", en: "Make a small-mouthed meiping and cover it with a lotus scroll."},
  hint: {zh: "藤蔓别断，花朵留白心。", en: "Keep the vine unbroken; leave the flower hearts white."},
  // 缠枝莲压成两条反向弧线加三朵花：藤蔓上下回环不断气，花心留白当作莲蓬。
  strokes: [
   {"shape":"poly","points":[[44,12],[56,12],[56,20],[64,24],[82,34],[78,44],[68,58],[63,72],[65,80],[35,80],[37,72],[32,58],[22,44],[18,34],[36,24],[44,20]],"color":1},
   {"shape":"rect","x":22,"y":33.5,"w":56,"h":2.6,"color":2},
   {"shape":"rect","x":36,"y":77,"w":28,"h":2.2,"color":2},
   {"shape":"arc","cx":50,"cy":58,"r":16,"from":200,"to":340,"thickness":2.4,"color":2},
   {"shape":"arc","cx":50,"cy":60,"r":9,"from":20,"to":160,"thickness":2.4,"color":2},
   {"shape":"dots","cx":50,"cy":52,"radius":3.4,"count":3,"spread":26,"color":2},
   {"shape":"dots","cx":50,"cy":52,"radius":1.5,"count":3,"spread":26,"color":1}
  ]
 },
 {
  id: "s0-3-huozhao-shard",
  pageId: "egg-kiln",
  scene: 0,
  level: 3,
  name: {zh: "火照瓷片", en: "Kiln Test Shard"},
  customer: {zh: "火生", en: "Huo Sheng"},
  species: "cat",
  task: {zh: "做圆角方瓷片，画四道火痕。", en: "Make a rounded square shard and band it with four fire marks."},
  hint: {zh: "四道横带，孔留在最上一道。", en: "Four bands; keep the hole in the top one."},
  // 全作唯一的非回转器：小方片加四道火痕，孔是白点——两色下「留白即穿孔」。
  strokes: [
   {"shape":"poly","points":[[31,19],[69,19],[76,26],[76,70],[69,77],[31,77],[24,70],[24,26]],"color":1},
   {"shape":"rect","x":28,"y":26,"w":44,"h":5.5,"color":2},
   {"shape":"rect","x":26,"y":38,"w":48,"h":6,"color":2},
   {"shape":"rect","x":27,"y":52,"w":46,"h":6,"color":2},
   {"shape":"rect","x":30,"y":66,"w":40,"h":5,"color":2},
   {"shape":"ellipse","cx":50,"cy":28.7,"rx":3.2,"ry":1.6,"color":1}
  ]
 },
 {
  id: "s1-1-figure-jar",
  pageId: "cobalt-origin",
  scene: 1,
  level: 1,
  name: {zh: "青花人物纹罐", en: "Blue-and-White Figure Jar"},
  customer: {zh: "远舟", en: "Yuan Zhou"},
  species: "rabbit",
  task: {zh: "做直口鼓腹罐，画一个正面人影。", en: "Make a straight-mouthed jar and paint a single frontal figure."},
  hint: {zh: "人物居中，衣袍是一整块。", en: "Centre the figure; the robe is one solid block."},
  // 元青花人物只剩一个正面剪影：头、袍、两只袖各一块，脸和手全部省略，因为 112 像素画不出五官。
  strokes: [
   {"shape":"poly","points":[[42,20],[58,20],[58,27],[68,31],[82,44],[82,56],[74,70],[64,78],[36,78],[26,70],[18,56],[18,44],[32,31],[42,27]],"color":1},
   {"shape":"rect","x":32,"y":34,"w":36,"h":2.6,"color":2},
   {"shape":"ellipse","cx":50,"cy":44.5,"rx":3.8,"ry":3.8,"color":2},
   {"shape":"poly","points":[[44,51],[56,51],[62,73],[38,73]],"color":2},
   {"shape":"poly","points":[[44,52],[47,53],[41,64],[38,62]],"color":2},
   {"shape":"poly","points":[[56,52],[53,53],[59,64],[62,62]],"color":2},
   {"shape":"rect","x":38,"y":75,"w":24,"h":2.4,"color":2}
  ]
 },
 {
  id: "s1-2-linglong-bowl",
  pageId: "linglong",
  scene: 1,
  level: 2,
  name: {zh: "青花玲珑碗", en: "Blue-and-White Linglong Bowl"},
  customer: {zh: "小瓷", en: "Xiao Ci"},
  species: "bear",
  task: {zh: "做玲珑碗，蓝带里留出一排米粒孔。", en: "Make a linglong bowl and leave a row of rice-grain holes in its blue band."},
  hint: {zh: "蓝带要平，米粒排成两行。", en: "Keep the band level; set the grains in two rows."},
  // 玲珑的米通孔反过来画：蓝带里排两行白点，白点越整齐，越像填过釉的孔。
  strokes: [
   {"shape":"poly","points":[[18,30],[82,30],[84,36],[88,48],[80,62],[70,72],[62,76],[38,76],[30,72],[20,62],[12,48],[16,36]],"color":1},
   {"shape":"rect","x":20,"y":31.5,"w":60,"h":3.2,"color":2},
   {"shape":"rect","x":24,"y":43,"w":52,"h":11,"color":2},
   {"shape":"dots","cx":50,"cy":46.5,"radius":1.9,"count":7,"spread":42,"color":1},
   {"shape":"dots","cx":50,"cy":51,"radius":1.9,"count":6,"spread":37,"color":1},
   {"shape":"rect","x":40,"y":72.6,"w":20,"h":2.4,"color":2}
  ]
 },
 {
  id: "s1-3-yuhuchun-vase",
  pageId: "form-lineage",
  scene: 1,
  level: 3,
  name: {zh: "青花玉壶春瓶", en: "Blue-and-White Yuhuchun Vase"},
  customer: {zh: "青禾", en: "Qing He"},
  species: "cat",
  task: {zh: "做撇口细颈瓶，画三道弦纹。", en: "Make a flared-mouth vase with a slender neck and three bowstring lines."},
  hint: {zh: "颈部最细，腹部最垂。", en: "Thinnest at the neck, heaviest at the belly."},
  // 玉壶春靠撇口、细颈、垂腹、小圈足四个转折认形；三道弦纹只做定位，不抢轮廓。
  strokes: [
   {"shape":"poly","points":[[34,10],[66,10],[62,16],[56,22],[56,32],[68,40],[76,50],[74,60],[64,72],[56,84],[54,88],[46,88],[44,84],[36,72],[26,60],[24,50],[32,40],[44,32],[44,22],[38,16]],"color":1},
   {"shape":"rect","x":44,"y":26,"w":12,"h":2.2,"color":2},
   {"shape":"rect","x":32,"y":42,"w":36,"h":2.2,"color":2},
   {"shape":"rect","x":44,"y":76,"w":12,"h":2.2,"color":2},
   {"shape":"ellipse","cx":50,"cy":56,"rx":7.5,"ry":7.5,"color":2},
   {"shape":"ellipse","cx":50,"cy":56,"rx":3.2,"ry":3.2,"color":1}
  ]
 },
 {
  id: "s2-1-official-bowl",
  pageId: "official-pattern",
  scene: 2,
  level: 1,
  name: {zh: "官样缠枝莲纹碗", en: "Imperial Lotus Bowl"},
  customer: {zh: "官保", en: "Guan Bao"},
  species: "rabbit",
  task: {zh: "做官样碗，画双圈边饰与莲纹带。", en: "Make an official bowl with a double rim line and a lotus band."},
  hint: {zh: "两道口沿线，中间一排如意。", en: "Two rim lines; a row of ruyi heads between the bands."},
  // 官样的核心是可重复：两道等距口沿线、三枚等距如意头，任何一笔都不许抖。
  strokes: [
   {"shape":"poly","points":[[14,26],[86,26],[84,38],[80,62],[78,70],[66,70],[66,78],[34,78],[34,70],[22,70],[20,62],[16,38]],"color":1},
   {"shape":"rect","x":17,"y":27.5,"w":66,"h":2,"color":2},
   {"shape":"rect","x":19,"y":31,"w":62,"h":2,"color":2},
   {"shape":"rect","x":24,"y":46,"w":52,"h":13,"color":2},
   {"shape":"poly","points":[[30,46],[38,46],[34,54]],"color":1},
   {"shape":"poly","points":[[46,46],[54,46],[50,54]],"color":1},
   {"shape":"poly","points":[[62,46],[70,46],[66,54]],"color":1},
   {"shape":"rect","x":38,"y":72,"w":24,"h":2.4,"color":2}
  ]
 },
 {
  id: "s2-2-monk-cap-ewer",
  pageId: "sacrificial-red",
  scene: 2,
  level: 2,
  name: {zh: "祭红僧帽壶", en: "Sacrificial-Red Monk's-Cap Ewer"},
  customer: {zh: "朱先生", en: "Mr. Zhu"},
  species: "bear",
  task: {zh: "做僧帽口壶，通体只上一色。", en: "Make a monk's-cap ewer and glaze it in one colour, edge to edge."},
  hint: {zh: "通体钴蓝，一点白都不留。", en: "Cobalt all over; leave no white at all."},
  // 僧帽口是全器唯一特征：帽檐、折角、束颈三段合成一个轮廓，通体钴蓝，形状即纹样。
  strokes: [
   {"shape":"ellipse","cx":50,"cy":58,"rx":30,"ry":24,"color":2},
   {"shape":"ellipse","cx":50,"cy":44,"rx":23,"ry":11,"color":2},
   {"shape":"poly","points":[[46,9],[54,9],[68,16],[78,18],[78,24],[56,26],[56,38],[44,38],[44,26],[22,24],[22,18],[32,16]],"color":2},
   {"shape":"poly","points":[[30,78],[70,78],[74,86],[26,86]],"color":2}
  ]
 },
 {
  id: "s2-3-restored-vat",
  pageId: "buried-rejects",
  scene: 2,
  level: 3,
  name: {zh: "修复的青花大缸", en: "Restored Blue-and-White Vat"},
  customer: {zh: "补丁", en: "Patch"},
  species: "cat",
  task: {zh: "做大缸，画出裂纹和三枚锔钉。", en: "Make a big vat and mark its crack with three mending staples."},
  hint: {zh: "裂纹细而折，锔钉横跨其上。", en: "A thin zigzag crack; the staples cross it."},
  // 修复痕迹就是纹样：一条细折裂纹配三枚横跨的锔钉，白地越空，补丁越显眼。
  strokes: [
   {"shape":"poly","points":[[10,20],[90,20],[90,26],[86,46],[78,66],[70,80],[66,86],[34,86],[30,80],[22,66],[14,46],[10,26]],"color":1},
   {"shape":"rect","x":12,"y":22,"w":76,"h":4.5,"color":2},
   {"shape":"poly","points":[[49,30],[51,30],[53,42],[50,52],[52,62],[50,72],[52,82],[50,82],[48,72],[50,62],[48,52],[51,42]],"color":2},
   {"shape":"rect","x":43,"y":38,"w":14,"h":2.4,"color":2},
   {"shape":"rect","x":44,"y":56,"w":12,"h":2.4,"color":2},
   {"shape":"rect","x":43,"y":74,"w":14,"h":2.4,"color":2},
   {"shape":"rect","x":38,"y":80,"w":24,"h":2.4,"color":2}
  ]
 },
 {
  id: "s3-1-decal-plate",
  pageId: "universe-factory",
  scene: 3,
  level: 1,
  name: {zh: "贴花日用瓷盘", en: "Decal Domestic Plate"},
  customer: {zh: "厂花", en: "Chang Hua"},
  species: "rabbit",
  task: {zh: "做一只平底盘，画规整的同心圈。", en: "Make a flat plate and print it with even concentric rings."},
  hint: {zh: "盘面是正圆，圈线等距。", en: "A true circle; space the rings evenly."},
  // 全作唯一的俯视构图：厂瓷盘的机器感就是正圆加等距同心圈，没有一点手抖的余地。
  // 釉上彩单直接写材料号（7=釉上朱红、8=釉上翠绿）：这些色只在第一次烧成后画，targetPixel 原样保留。
  strokes: [
   {"shape":"ellipse","cx":50,"cy":50,"rx":39,"ry":39,"color":1},
   {"shape":"ring","cx":50,"cy":50,"r":34,"thickness":2.6,"color":7},
   {"shape":"ring","cx":50,"cy":50,"r":27.5,"thickness":2,"color":8},
   {"shape":"ring","cx":50,"cy":50,"r":12,"thickness":1.8,"color":7},
   {"shape":"ellipse","cx":50,"cy":50,"rx":6,"ry":6,"color":8},
   {"shape":"ellipse","cx":50,"cy":50,"rx":2.6,"ry":2.6,"color":1}
  ]
 },
 {
  id: "s3-2-bird-flower-vase",
  pageId: "zhushan-eight",
  scene: 3,
  level: 2,
  name: {zh: "粉彩花鸟瓶", en: "Famille-Rose Bird-and-Flower Vase"},
  customer: {zh: "月山", en: "Yue Shan"},
  species: "bear",
  task: {zh: "做直筒撇口瓶，画花枝与一只鸟。", en: "Make a trumpet-mouthed cylinder vase with a branch, blossoms and a bird."},
  hint: {zh: "花在左，鸟在右上。", en: "Flowers left, bird high on the right."},
  // 花鸟构图左右不对称，但器形轮廓严格对称——推泥只能对称走，纹样可以偏心。
  // 釉上彩单：枝、鸟、口沿与足线用 7（朱红），三朵花与叶用 8（翠绿），都画在烧成的釉面上。
  strokes: [
   {"shape":"poly","points":[[34,14],[66,14],[62,20],[60,26],[70,32],[70,70],[66,78],[66,86],[34,86],[34,78],[30,70],[30,32],[40,26],[38,20]],"color":1},
   {"shape":"rect","x":38,"y":15.5,"w":24,"h":2.2,"color":7},
   {"shape":"arc","cx":56,"cy":62,"r":18,"from":195,"to":275,"thickness":2.8,"color":8},
   {"shape":"poly","points":[[50,33],[54,32],[57,34],[63,34],[66,35],[64,39],[58,40],[55,43],[52,42],[54,38],[49,37]],"color":7},
   {"shape":"dots","cx":42,"cy":50,"radius":3.2,"count":3,"spread":14,"color":8},
   {"shape":"dots","cx":42,"cy":50,"radius":1.2,"count":3,"spread":14,"color":1},
   {"shape":"ellipse","cx":62,"cy":56,"rx":5,"ry":3,"color":8},
   {"shape":"rect","x":40,"y":80,"w":20,"h":2.4,"color":7}
  ]
 },
 {
  id: "s3-3-lidded-jar",
  pageId: "hand-vs-decal",
  scene: 3,
  level: 3,
  name: {zh: "手绘青花盖罐", en: "Hand-Painted Lidded Jar"},
  customer: {zh: "林间", en: "Lin Jian"},
  species: "cat",
  task: {zh: "做带盖罐，左半手绘、右半贴花。", en: "Make a lidded jar: hand-painted on the left, decal-neat on the right."},
  hint: {zh: "左边歪一点，右边齐一点。", en: "Let the left wobble; keep the right exact."},
  // 一只罐上并存两种工艺：左边三团大小不一的点，右边一圈一线分毫不差，中间不画分界线。
  strokes: [
   {"shape":"poly","points":[[46,10],[54,10],[56,16],[66,19],[76,23],[78,27],[74,31],[80,44],[80,58],[70,74],[64,82],[64,86],[36,86],[36,82],[30,74],[20,58],[20,44],[26,31],[22,27],[24,23],[34,19],[44,16]],"color":1},
   {"shape":"rect","x":28,"y":33,"w":44,"h":2.6,"color":2},
   {"shape":"ellipse","cx":34,"cy":46,"rx":3.6,"ry":3.6,"color":2},
   {"shape":"ellipse","cx":39,"cy":57,"rx":2.6,"ry":2.6,"color":2},
   {"shape":"ellipse","cx":33,"cy":66,"rx":3,"ry":3,"color":2},
   {"shape":"ring","cx":64,"cy":50,"r":6.5,"thickness":2.2,"color":2},
   {"shape":"rect","x":54,"y":64,"w":22,"h":2,"color":2},
   {"shape":"rect","x":38,"y":82,"w":24,"h":2.2,"color":2}
  ]
 }
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));
export const patternFor = (scene, level) => PATTERNS.find((p) => p.scene === scene && p.level === level) ?? null;
export const patternsOfScene = (scene) => PATTERNS.filter((p) => p.scene === scene);
