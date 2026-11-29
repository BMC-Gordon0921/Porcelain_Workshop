// 由 tools/level/compile_patterns.mjs 从 docs/patterns-1.2.4.json 生成，不要手改。
// 12 单纹样：每单一器形（color 1）+ 主色纹样（color 2），坐标 0-100、x 右 y 下，
// 全部落在泥团超椭圆 |x-50|^4/45^4 + |y-50|^4/45^4 <= 1 内。
// difficulty 1-5 见 docs/关卡设计-1.2.4.md 的 A-F 判据实测表。
export const PATTERNS = [
 {
  id: "s0-1-yingqing-bowl",
  pageId: "yingqing-name",
  scene: 0,
  level: 1,
  difficulty: 2,
  name: {zh: "六方贯耳瓶", en: "Hexagonal Vase with Tubular Handles"},
  customer: {zh: "阿嵩", en: "Ah Song"},
  species: "rabbit",
  task: {zh: "照图做出六方瓶身与两只贯耳，腹上留一道缠枝莲带。", en: "Shape the hexagonal body and its two tubular handles, then leave one coiling-lotus band across the belly."},
  hint: {zh: "六个面要挺直，缠枝只走腹上一圈。", en: "Keep the six facets straight; the lotus scroll runs as a single ring on the belly."},
  // 乾隆六方贯耳瓶（仿）。单色釉单：只看形制，不需上色，命中 F（同站工艺对立）。6 笔；纹样带 ≥3 单位无细带（不含 B）；腹带与颈带之间没有封闭白区（不含 C）；主色占比约 24%（不含 D）。
  strokes: [
   {"shape":"poly","points":[[38,10],[62,10],[64,22],[76,32],[78,58],[70,80],[30,80],[22,58],[24,32],[36,22]],"color":1},
   {"shape":"rect","x":30,"y":12,"w":6,"h":16,"color":1},
   {"shape":"rect","x":64,"y":12,"w":6,"h":16,"color":1},
   {"shape":"rect","x":26,"y":44,"w":48,"h":16,"color":2},
   {"shape":"poly","points":[[20,52],[30,46],[40,54],[50,46],[60,54],[70,46],[80,52],[80,58],[70,52],[60,60],[50,52],[40,60],[30,52],[20,58]],"color":1},
   {"shape":"rect","x":36,"y":22,"w":28,"h":3,"color":2}
  ]
 },
 {
  id: "s0-2-lotus-meiping",
  pageId: "yuan-lotus",
  scene: 0,
  level: 2,
  difficulty: 3,
  name: {zh: "缠枝牡丹罐", en: "Peony Scroll Jar"},
  customer: {zh: "阿柳", en: "Ah Liu"},
  species: "cat",
  task: {zh: "做一只丰肩鼓腹罐，腹上画满缠枝牡丹，只留一朵白花。", en: "Throw a full-shouldered jar, fill the belly with a peony scroll, and leave one flower unpainted."},
  hint: {zh: "缠枝从罐腹两端绕进来，白花留在正中间。", en: "Let the scroll enter from both sides of the belly and keep the white flower at its centre."},
  // 元青花缠枝罐。釉下彩单，命中 F+A：12 笔，腹带一条 52×20 的主纹区，白缠枝横贯腹带、两头露到罐身，因此不留封闭白区（不含 C）；主色占比约 48.5%（不含 D）；镜像一致率 100%（不含 E）。
  strokes: [
   {"shape":"poly","points":[[38,10],[62,10],[64,18],[76,26],[80,44],[76,58],[70,76],[30,76],[24,58],[20,44],[24,26],[36,18]],"color":1},
   {"shape":"rect","x":36,"y":9,"w":28,"h":3,"color":2},
   {"shape":"rect","x":37,"y":14,"w":26,"h":4,"color":2},
   {"shape":"arc","cx":42,"cy":30,"r":9,"from":180,"to":360,"thickness":4,"color":2},
   {"shape":"arc","cx":58,"cy":30,"r":9,"from":180,"to":360,"thickness":4,"color":2},
   {"shape":"rect","x":24,"y":38,"w":52,"h":20,"color":2},
   {"shape":"poly","points":[[22,46],[29,40],[36,46],[43,40],[50,46],[57,40],[64,46],[71,40],[78,46],[78,54],[71,48],[64,54],[57,48],[50,54],[43,48],[36,54],[29,48],[22,54]],"color":1},
   {"shape":"ellipse","cx":34,"cy":68,"rx":5,"ry":8,"color":2},
   {"shape":"ellipse","cx":44,"cy":68,"rx":5,"ry":8,"color":2},
   {"shape":"ellipse","cx":56,"cy":68,"rx":5,"ry":8,"color":2},
   {"shape":"ellipse","cx":66,"cy":68,"rx":5,"ry":8,"color":2},
   {"shape":"rect","x":29,"y":73,"w":42,"h":3,"color":2}
  ]
 },
 {
  id: "s0-3-huozhao-shard",
  pageId: "egg-kiln",
  scene: 0,
  level: 3,
  difficulty: 4,
  name: {zh: "缠枝梅纹梅瓶", en: "Plum Scroll Meiping"},
  customer: {zh: "申生", en: "Shen Sheng"},
  species: "bear",
  task: {zh: "做一只梅瓶，肩上一条、腹上一条青花带，腹带中间让出一朵白花。", en: "Throw a meiping, paint one blue band on the shoulder and one across the belly, and keep a white flower in the middle of the belly band."},
  hint: {zh: "小口丰肩，白花整朵落在青花里，别让花瓣碰到边缘。", en: "Narrow mouth, full shoulder; the whole white flower must sit inside the blue, clear of the band edge."},
  // 元青花萧何追韩信梅瓶（仿）。釉下彩单，命中 F+A+C：12 笔；腹带里整朵白花被主色完全包围（封闭 C），玩家必须留白而不是画花。主色占比约 50%（不含 D），纹样带 ≥3 单位（不含 B），镜像一致率 100%（不含 E）。
  strokes: [
   {"shape":"poly","points":[[42,8],[58,8],[60,14],[76,28],[78,42],[74,56],[66,64],[70,80],[30,80],[34,64],[26,56],[22,42],[24,28],[40,14]],"color":1},
   {"shape":"rect","x":40,"y":7,"w":20,"h":3,"color":2},
   {"shape":"rect","x":25,"y":30,"w":50,"h":4,"color":2},
   {"shape":"rect","x":23,"y":38,"w":54,"h":20,"color":2},
   {"shape":"poly","points":[[50,39],[55,45],[61,46],[56,50],[57,56],[50,52],[43,56],[44,50],[39,46],[45,45]],"color":1},
   {"shape":"poly","points":[[20,44],[28,40],[30,48],[22,52]],"color":1},
   {"shape":"poly","points":[[80,44],[72,40],[70,48],[78,52]],"color":1},
   {"shape":"ellipse","cx":34,"cy":70,"rx":5,"ry":7,"color":2},
   {"shape":"ellipse","cx":44,"cy":70,"rx":5,"ry":7,"color":2},
   {"shape":"ellipse","cx":56,"cy":70,"rx":5,"ry":7,"color":2},
   {"shape":"ellipse","cx":66,"cy":70,"rx":5,"ry":7,"color":2},
   {"shape":"rect","x":29,"y":77,"w":42,"h":3,"color":2}
  ]
 },
 {
  id: "s1-1-figure-jar",
  pageId: "cobalt-origin",
  scene: 1,
  level: 1,
  difficulty: 2,
  name: {zh: "窑变双耳瓶", en: "Flambé Double-handled Vase"},
  customer: {zh: "窑花", en: "Yao Hua"},
  species: "cat",
  task: {zh: "做一只双耳瓶，肩上起一道、腹上两道釉痕，身筒要挺。", en: "Shape a two-handled vase with one streak at the shoulder and two across the belly, and keep the body upright."},
  hint: {zh: "这一单要上色：釉痕是一道道横走的，别画成竖条。", en: "This one gets painted: the streaks run across, not up and down."},
  // 乾隆窑变花釉双耳瓶。釉下彩单（基线测试钉死：本站第一单的目标必须带钴料），只命中 F（同站工艺对立）：本区另有两只单色釉器，玩家要先分辨这一单要不要上色。7 笔（不含 A）；各带 ≥3 单位（不含 B）；无封闭白区（不含 C）；主色占比约 8%（不含 D）；左右对称（不含 E）。
  strokes: [
   {"shape":"poly","points":[[30,10],[70,10],[60,20],[74,34],[76,50],[68,70],[66,78],[34,78],[32,70],[24,50],[26,34],[40,20]],"color":1},
   {"shape":"rect","x":18,"y":32,"w":8,"h":16,"color":1},
   {"shape":"rect","x":74,"y":32,"w":8,"h":16,"color":1},
   {"shape":"rect","x":42,"y":24,"w":16,"h":3,"color":2},
   {"shape":"rect","x":30,"y":40,"w":40,"h":3,"color":2},
   {"shape":"rect","x":32,"y":60,"w":36,"h":3,"color":2},
   {"shape":"arc","cx":50,"cy":52,"r":16,"from":30,"to":150,"thickness":6,"color":2}
  ]
 },
 {
  id: "s1-2-linglong-bowl",
  pageId: "linglong",
  scene: 1,
  level: 2,
  difficulty: 3,
  name: {zh: "天青云耳瓶", en: "Sky-blue Cloud-ear Vase"},
  customer: {zh: "季白", en: "Ji Bai"},
  species: "rabbit",
  task: {zh: "做一只云耳梅瓶，整器裹一道天青釉，只留口沿、足底与两道白弦纹。", en: "Shape the cloud-ear meiping, wrap it in one sky-blue mantle, and leave only the rim, the foot and two white lines bare."},
  hint: {zh: "釉面是一整片，白弦纹要横贯过去，两边都露到釉外。", en: "The glaze is one continuous field; each white line must run right across and reach the bare clay at both ends."},
  // 康熙天蓝釉云耳梅瓶。单色釉单，命中 F+D：7 笔（不含 A）；整器釉色覆盖约 95%（主色占比 ≥60%，D）；两道白弦纹横贯整器、两端露到釉外，故无封闭白区（不含 C）；各带 ≥3 单位（不含 B）；左右对称（不含 E）。
  strokes: [
   {"shape":"poly","points":[[40,8],[60,8],[62,18],[72,30],[76,44],[72,58],[64,66],[60,78],[40,78],[36,66],[28,58],[24,44],[28,30],[38,18]],"color":2},
   {"shape":"poly","points":[[18,36],[26,32],[28,42],[20,46]],"color":1},
   {"shape":"poly","points":[[82,36],[74,32],[72,42],[80,46]],"color":1},
   {"shape":"rect","x":39,"y":8,"w":22,"h":3,"color":1},
   {"shape":"rect","x":39,"y":75,"w":22,"h":3,"color":1},
   {"shape":"rect","x":20,"y":46,"w":60,"h":3,"color":1},
   {"shape":"rect","x":20,"y":58,"w":60,"h":3,"color":1}
  ]
 },
 {
  id: "s1-3-yuhuchun-vase",
  pageId: "form-lineage",
  scene: 1,
  level: 3,
  difficulty: 4,
  name: {zh: "瓜棱蒜头瓶", en: "Melon-ribbed Garlic Vase"},
  customer: {zh: "陆青", en: "Lu Qing"},
  species: "bear",
  task: {zh: "做一只蒜头瓶，四条白棱从蒜头顶一路贯到足底。", en: "Shape the garlic-head vase and run four white ribs from the head all the way down to the foot."},
  hint: {zh: "棱是白泥，不是线：宽窄要一致，顶到底不断，两头都露在釉外。", en: "The ribs are bare clay, not drawn lines: even width, unbroken top to bottom, both ends out in the open."},
  // 乾隆豆青釉瓜棱双耳蒜头瓶。单色釉单，命中 F+A+D：9 笔（A）；整器釉色覆盖约 70%（D）；四条白棱从腹部一路贯到足底、下端露在釉外，无封闭白区（不含 C）；棱宽 3 单位（不含 B）；镜像一致率 100%（不含 E）。
  strokes: [
   {"shape":"poly","points":[[40,8],[60,8],[66,14],[60,18],[58,24],[74,34],[78,52],[70,72],[68,78],[32,78],[30,72],[22,52],[26,34],[42,24],[40,18],[34,14]],"color":2},
   {"shape":"ellipse","cx":50,"cy":13,"rx":11,"ry":6,"color":2},
   {"shape":"rect","x":18,"y":40,"w":8,"h":12,"color":1},
   {"shape":"rect","x":74,"y":40,"w":8,"h":12,"color":1},
   {"shape":"rect","x":32,"y":30,"w":3,"h":48,"color":1},
   {"shape":"rect","x":44,"y":30,"w":3,"h":48,"color":1},
   {"shape":"rect","x":53,"y":30,"w":3,"h":48,"color":1},
   {"shape":"rect","x":65,"y":30,"w":3,"h":48,"color":1},
   {"shape":"rect","x":20,"y":50,"w":60,"h":3,"color":1}
  ]
 },
 {
  id: "s2-1-official-bowl",
  pageId: "official-pattern",
  scene: 2,
  level: 1,
  difficulty: 3,
  name: {zh: "三壶连通器", en: "Three-Pot Joined Vessel"},
  customer: {zh: "陶官", en: "Officer Tao"},
  species: "cat",
  task: {zh: "做一只三壶连通器：中瓶左右各接一只小壶，提梁下要留出通口。", en: "Build a three-pot vessel: a central vase joined to a small pot on each side, with a window left under each handle."},
  hint: {zh: "提梁与连接管之间的那块空，别用泥填了。", en: "Do not fill the void between each handle and its connecting tube."},
  // 永乐白釉锥花三壶连通器。釉下彩单（钴料只落在两只提梁上），命中 F+C：左右各一个被提梁、连接管、小壶与中瓶四面围合的空腔（封闭 C），是三壶连通器的说服力所在。7 笔（不含 A）；各带 ≥4 单位（不含 B）；主色占比约 3%（不含 D）——这一单的难点在「别把通口填了」，不在上色。
  strokes: [
   {"shape":"poly","points":[[42,10],[58,10],[60,20],[72,30],[74,52],[66,66],[34,66],[26,52],[28,30],[40,20]],"color":1},
   {"shape":"poly","points":[[12,24],[22,24],[22,58],[12,58],[7,44]],"color":1},
   {"shape":"poly","points":[[88,24],[78,24],[78,58],[88,58],[93,44]],"color":1},
   {"shape":"rect","x":22,"y":46,"w":6,"h":6,"color":1},
   {"shape":"rect","x":72,"y":46,"w":6,"h":6,"color":1},
   {"shape":"rect","x":22,"y":30,"w":8,"h":6,"color":2},
   {"shape":"rect","x":70,"y":30,"w":8,"h":6,"color":2}
  ]
 },
 {
  id: "s2-2-monk-cap-ewer",
  pageId: "sacrificial-red",
  scene: 2,
  level: 2,
  difficulty: 4,
  name: {zh: "鸭形香薰", en: "Duck-shaped Censer"},
  customer: {zh: "阿鹂", en: "Ah Li"},
  species: "rabbit",
  task: {zh: "做一只鸭形香薰：背上有盖，盖上穿孔，双翼左右对称。", en: "Shape a duck censer: a lidded back, a pierced hole in the lid, and two matching wings."},
  hint: {zh: "孔要刻透、四周留泥；两只翅膀一样大。", en: "Pierce the hole clean through with clay all around it, and keep the two wings identical."},
  // 成化素三彩鸭形香薰。单色釉单，命中 F+A+C：9 笔；炉盖上的穿孔是被泥体完全包围的空孔（C）。两只翼与花口、尾羽都关于中线对称（不含 E）；主色占比约 25%（不含 D）；各带 ≥3 单位（不含 B）。
  strokes: [
   {"shape":"poly","points":[[18,50],[22,42],[30,36],[38,30],[44,26],[50,30],[58,34],[68,38],[78,44],[84,40],[88,48],[80,54],[70,58],[62,72],[34,72],[26,58]],"color":1},
   {"shape":"poly","points":[[18,50],[10,46],[8,52],[16,54]],"color":1},
   {"shape":"ellipse","cx":38,"cy":48,"rx":12,"ry":7,"color":2},
   {"shape":"ellipse","cx":62,"cy":48,"rx":12,"ry":7,"color":2},
   {"shape":"poly","points":[[12,70],[88,70],[84,80],[16,80]],"color":1},
   {"shape":"poly","points":[[40,34],[46,26],[56,26],[62,34]],"color":1},
   {"shape":"rect","x":46,"y":28,"w":8,"h":5,"color":0},
   {"shape":"ellipse","cx":50,"cy":76,"rx":6,"ry":4,"color":2},
   {"shape":"ellipse","cx":50,"cy":42,"rx":4,"ry":3,"color":2}
  ]
 },
 {
  id: "s2-3-restored-vat",
  pageId: "buried-rejects",
  scene: 2,
  level: 3,
  difficulty: 5,
  name: {zh: "石榴纹花口盘", en: "Pomegranate Foliate Dish"},
  customer: {zh: "石生", en: "Shi Sheng"},
  species: "cat",
  task: {zh: "俯看做一只花口折沿盘：外圈宽折沿，内里石榴花，花心留三粒白籽。", en: "Looking down, throw a foliate dish: a wide rim, a pomegranate flower inside, and three white seeds left in its heart."},
  hint: {zh: "两道细弦纹只有两单位宽；籽是白泥，不能画成点。", en: "The two fine rings are only two units wide, and the seeds are bare clay, not painted dots."},
  // 洪武青花石榴花纹花口折沿盘（俯视）。釉下彩单，命中 F+A+B+C：12 笔；两道 thickness=2 的细弦纹（B）；花心三粒白籽与花瓣间白隙被主色围住（C）；折沿 8 单位、主色占比约 59%（不含 D）；镜像一致率 100%（不含 E）。
  strokes: [
   {"shape":"poly","points":[[90,50],[75.5,75.5],[50,90],[24.5,75.5],[10,50],[24.5,24.5],[50,10],[75.5,24.5]],"color":1},
   {"shape":"ring","cx":50,"cy":50,"r":36,"thickness":8,"color":2},
   {"shape":"ring","cx":50,"cy":50,"r":27,"thickness":2,"color":2},
   {"shape":"ring","cx":50,"cy":50,"r":21,"thickness":2,"color":2},
   {"shape":"ellipse","cx":50,"cy":50,"rx":6,"ry":6,"color":2},
   {"shape":"ellipse","cx":62,"cy":50,"rx":4,"ry":6,"color":2},
   {"shape":"ellipse","cx":56,"cy":60.4,"rx":4,"ry":6,"color":2},
   {"shape":"ellipse","cx":44,"cy":60.4,"rx":4,"ry":6,"color":2},
   {"shape":"ellipse","cx":38,"cy":50,"rx":4,"ry":6,"color":2},
   {"shape":"ellipse","cx":44,"cy":39.6,"rx":4,"ry":6,"color":2},
   {"shape":"ellipse","cx":56,"cy":39.6,"rx":4,"ry":6,"color":2},
   {"shape":"dots","cx":50,"cy":50,"radius":2,"count":3,"spread":5,"color":1}
  ]
 },
 {
  id: "s3-1-decal-plate",
  pageId: "universe-factory",
  scene: 3,
  level: 1,
  difficulty: 3,
  name: {zh: "宝钗扑蝶彩盘", en: "Baochai Butterfly Plate"},
  customer: {zh: "顾四", en: "Gu Si"},
  species: "bear",
  task: {zh: "俯看做一只彩盘：左边画宝钗扑蝶，右边点两只翠蝶，碟心的白留给瓷胎。", en: "Looking down, paint a plate: Baochai and her fan on the left, two green butterflies on the right, and the middle left as bare porcelain."},
  hint: {zh: "人物用朱红，蝴蝶翅膀用翠绿——两种釉上彩各归各位。", en: "Red for the figure, green for the wings — each overglaze enamel keeps to its own part."},
  // 「红楼十二金钗」宝钗扑蝶彩盘（俯视）。釉上彩单：目标只用瓷白 1 + 朱红 7 + 翠绿 8（1.2.1 的三色档在此改成按史实双彩）。命中 F+E：人物与团扇在左、双蝶在右，颜色左右一致率明显低于 95%（构图不对称）。7 笔（不含 A）；无封闭白区（不含 C）；主色占比约 35%（不含 D）。
  strokes: [
   {"shape":"poly","points":[[90,50],[75.5,75.5],[50,90],[24.5,75.5],[10,50],[24.5,24.5],[50,10],[75.5,24.5]],"color":1},
   {"shape":"arc","cx":50,"cy":50,"r":36,"from":195,"to":345,"thickness":6,"color":7},
   {"shape":"poly","points":[[26,26],[34,24],[38,30],[36,38],[42,46],[40,58],[28,58],[26,46],[30,38],[28,30]],"color":7},
   {"shape":"ellipse","cx":22,"cy":36,"rx":7,"ry":7,"color":7},
   {"shape":"ellipse","cx":64,"cy":30,"rx":6,"ry":10,"color":8},
   {"shape":"ellipse","cx":76,"cy":30,"rx":6,"ry":10,"color":8},
   {"shape":"rect","x":68,"y":22,"w":4,"h":16,"color":7}
  ]
 },
 {
  id: "s3-2-bird-flower-vase",
  pageId: "zhushan-eight",
  scene: 3,
  level: 2,
  difficulty: 4,
  name: {zh: "明月青风壶", en: "Moon and Bamboo Pot"},
  customer: {zh: "月娘", en: "Yue Niang"},
  species: "rabbit",
  task: {zh: "做一只梨形壶：左描一轮明月，右写几笔青竹，把上要留一个把孔。", en: "Shape a pear-shaped pot: a full moon on the left, a few strokes of bamboo on the right, and an open space inside the handle."},
  hint: {zh: "把手两头都要接在壶身上，把孔才是真的孔。", en: "Both ends of the handle must land on the body, or the space inside it is not a real hole."},
  // 「明月青风」梨形壶。釉下彩单，命中 F+C+E：7 笔；把手的弧两端落回壶身，把孔被壶身与把手围合成封闭空腔（C）；月左竹右，颜色左右一致率低于 95%（E）。7 笔（不含 A）；各带 ≥3 单位（不含 B）；主色占比约 12%（不含 D）。
  strokes: [
   {"shape":"poly","points":[[44,16],[56,16],[58,26],[70,40],[76,56],[70,70],[64,80],[36,80],[30,70],[24,56],[30,40],[42,26]],"color":1},
   {"shape":"poly","points":[[42,10],[58,10],[56,16],[44,16]],"color":1},
   {"shape":"ellipse","cx":50,"cy":9,"rx":3,"ry":3,"color":2},
   {"shape":"poly","points":[[30,42],[20,34],[8,26],[10,34],[18,42],[26,48]],"color":1},
   {"shape":"arc","cx":66,"cy":46,"r":12,"from":270,"to":90,"thickness":6,"color":1},
   {"shape":"ellipse","cx":37,"cy":41,"rx":7,"ry":7,"color":2},
   {"shape":"rect","x":64,"y":28,"w":3,"h":30,"color":2}
  ]
 },
 {
  id: "s3-3-lidded-jar",
  pageId: "hand-vs-decal",
  scene: 3,
  level: 3,
  difficulty: 5,
  name: {zh: "花口品茗杯", en: "Foliate Teacup"},
  customer: {zh: "阿盏", en: "Ah Zhan"},
  species: "cat",
  task: {zh: "俯看做一只花口杯：内壁画一枝白梅，梅心托着一轮白月，杯口一圈细弦纹。", en: "Looking down, paint a foliate cup: a white plum branch inside, a white moon cradled in it, and a fine ring at the rim."},
  hint: {zh: "梅瓣与月都是白泥；细线只有两单位宽，手一抖就断。", en: "The petals and the moon are bare clay; the fine lines are only two units wide and break at a shaky hand."},
  // 「明月青风」花口品茗杯（俯视）。釉下彩单，命中 F+A+B+C：9 笔；白月与五瓣梅线都被内壁釉色完全包围（C）；五条 width=2 的梅瓣与 thickness=2 的弦纹（B）；内壁釉色占器物约 43%（不含 D）；花口与梅枝左右对称（不含 E）。
  strokes: [
   {"shape":"poly","points":[[82,50],[69.8,69.8],[50,82],[30.2,69.8],[18,50],[30.2,30.2],[50,18],[69.8,30.2]],"color":1},
   {"shape":"ellipse","cx":50,"cy":50,"rx":20,"ry":20,"color":2},
   {"shape":"ellipse","cx":50,"cy":44,"rx":6,"ry":6,"color":1},
   {"shape":"ring","cx":50,"cy":50,"r":24,"thickness":2,"color":2},
   {"shape":"rect","x":48,"y":62,"w":2,"h":8,"color":1},
   {"shape":"rect","x":58,"y":56,"w":2,"h":8,"color":1},
   {"shape":"rect","x":40,"y":56,"w":2,"h":8,"color":1},
   {"shape":"rect","x":34,"y":48,"w":8,"h":2,"color":1},
   {"shape":"rect","x":58,"y":48,"w":8,"h":2,"color":1}
  ]
 }
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));
export const patternFor = (scene, level) => PATTERNS.find((p) => p.scene === scene && p.level === level) ?? null;
export const patternsOfScene = (scene) => PATTERNS.filter((p) => p.scene === scene);
