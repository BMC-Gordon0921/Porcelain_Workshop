// 展品观察来自图鉴及文物参考资料，工坊动作对应同页的游戏订单。
export const ATLAS_STORIES = {
  'yingqing-name': {
    observe: {
      zh: "图鉴里是古窑复刻的清乾隆式青花六方贯耳瓶。肩部的折线让瓶身由窄变宽，颈侧的双贯耳呼应中轴。六面各有一块平整的画面，转动瓶身时，花纹会随着棱角逐面出现。\n\n腹上的缠枝莲靠一根藤把花叶连成连续纹带。沿着藤看，便能发现花头怎样反复出现，边饰又怎样带着视线走到下一面。制作时的一道难关是让折肩和双耳对称，同时把每面青花边饰画在接近的高度。",
      en: "The Ancient Kiln exhibit is a modern replica of a Qianlong-style hexagonal vase. An angled shoulder opens out from the narrow neck, while paired tubular handles frame its centreline. Each facet provides a flat field, revealing another part of the decoration as the vase turns.\n\nIn the lotus scroll, a winding stem links flowers and leaves into a continuous band. Follow it to see how the flower heads recur and how the border leads from one face to the next. A challenge is to keep the shoulders and handles symmetrical while aligning the blue borders across all six faces.",
    },
    source: {"zh": "故宫博物院 · 青花与缠枝纹工艺", "en": "Palace Museum · Blue-and-white and scroll decoration", "url": "https://www.dpm.org.cn/collection/ceramic/226912.html"},
    tryInWorkshop: {
      zh: '重做六方贯耳瓶时，先推好肩线和双耳，再在腹部画缠枝莲带。',
      en: 'When remaking the vase, shape the shoulder and both handles first, then paint the lotus-scroll band around the belly.',
    },
  },
  'yuan-lotus': {
    observe: {
      zh: "这件仿元青花罐取材于十四世纪的《鬼谷子下山》图罐。丰肩鼓腹给画师留出一圈宽阔的画面。从罐颈的波涛纹往下看，肩上的花带隔开了边饰和腹部的人物故事。\n\n画面借鬼谷子下山救徒的故事展开。转罐时会先后看到车驾、人物和山石，读画的顺序随视角变化。鼓腹上安排连续画面是一道难关：各段图景要有呼吸的空处，绕回起点时还要能接上边界。",
      en: "This replica draws on the fourteenth-century Yuan jar known as Guiguzi Descending the Mountain. Its broad shoulders and swelling belly give the painter a long field that wraps around the vessel. Below the waves on the neck, a floral band divides the border from the story.\n\nThe scene tells how Guiguzi descends the mountain to rescue his pupil. Turn the jar to bring the carriage, figures and rocks into view one after another. Planning a continuous picture on the swelling body is demanding: each scene needs space, and the composition has to meet itself around the back.",
    },
    source: {"zh": "佳士得 · 元代鬼谷子下山图罐原型图录", "en": "Christie’s · Catalogue entry for the Yuan Guiguzi jar", "url": "https://www.christies.com/en/lot/lot-4549655"},
    tryInWorkshop: {
      zh: '游戏里的缠枝牡丹罐也把主纹放在腹部。先给白花留一块空，再从周围画起，让主纹和边饰各有位置。',
      en: 'The peony-scroll order also puts its main motif on the belly. Leave space for the white flower first, then paint around it and keep the border distinct.',
    },
  },
  'egg-kiln': {
    observe: {
      zh: "图鉴展示的仿制模型取材于元代青花《萧何月下追韩信》梅瓶。小口、丰肩和收束的下腹把画面集中在瓶腹，沿器身转动才能把人物、山水和近足纹带连起来。\n\n画中萧何追赶韩信，岸边和船夫提示了去路。故事跨过弧形瓶身，画师要让人物的朝向和疏密引导观看，同时控制青料在瓷胎上的线条。模型近足有推定补绘，观察时可先以腹部主要人物为线索。",
      en: "The display model is based on the Yuan blue-and-white vase Xiao He Pursues Han Xin by Moonlight. Its small mouth, broad shoulder and tapering lower body concentrate the narrative on the belly. Turn it to connect the figures and landscape with the bands near the foot.\n\nXiao He rides after Han Xin, with the bank and boatman marking the route ahead. The painter had to lead the viewer through the curved composition using the figures’ direction and spacing, while controlling the lines on the clay body. Some decoration near the foot of the model is reconstructed.",
    },
    source: {"zh": "央视 · 元青花萧何月下追韩信图梅瓶", "en": "CCTV · The Yuan vase depicting Xiao He and Han Xin", "url": "https://tv.cctv.com/2023/01/01/VIDEIRS3mrtZWjDTgYbadBAX230101.shtml"},
    tryInWorkshop: {
      zh: '做缠枝梅纹梅瓶时，先定肩带和腹带的位置，再从白梅两侧收笔，让青花带绕过留白。',
      en: 'On the plum-blossom order, place the shoulder and belly bands first, then end your strokes on either side of the white blossom.',
    },
  },
  'cobalt-origin': {
    observe: {
      zh: "这件清乾隆窑变花釉双耳瓶用长颈、折肩和鼓腹组织轮廓。颈部双耳让视线在上方停一下，蓝痕则顺着肩部向腹部展开。往下看，釉痕有的很细，有的汇成较宽的色块。\n\n这些花纹来自烧成中釉的流动和交融。紫红和蓝色在一起时，有些边界清楚，有些慢慢散开。难处在于让釉流显出变化，同时保住口、肩和足的轮廓。可以对着正面图，看蓝痕从哪道转折开始变宽。",
      en: "The long neck, angled shoulder and rounded belly give this Qianlong vase its outline. Paired handles draw the eye up, while blue streaks descend from the shoulder. Some stay narrow; others spread into wider patches toward the belly.\n\nThese patterns formed as glazes flowed and mingled during firing. Some edges between the blue and reddish purple stay clear, while others diffuse. A challenge is to allow that variation and keep the rim, shoulder and foot legible. On the front view, look for the turn where the blue widens.",
    },
    source: {"zh": "故宫博物院 · 清代窑变釉工艺对照", "en": "Palace Museum · Comparative notes on Qing flambé glaze", "url": "https://www.dpm.org.cn/collection/ceramic/227330.html"},
    tryInWorkshop: {
      zh: '重做双耳瓶时，先塑出肩腹，再按参考图画肩上一道、腹上两道釉痕，试着给它们画出不同宽度。',
      en: 'Shape the shoulder and belly of the order first. Then paint one streak on the shoulder and two on the belly, varying their widths.',
    },
  },
  linglong: {
    observe: {
      zh: "这件清康熙天蓝釉云耳梅瓶，颈细、肩丰，器身往下渐收。左右凸起的云耳让简净的瓶身多了两处转折。从正面看耳的轮廓，再侧转观察同一片釉在凸边和凹处怎样显出深浅。\n\n云形装饰让视线聚在瓶颈两侧，和下方的大面积素釉相衬。这类单色器的一道难关是修好肩腹的曲线、接妥两耳，再施出均匀的釉面。少了繁密的画纹，接痕与轮廓的偏差会更容易被看见。",
      en: "This Kangxi vase has a narrow neck, a broad shoulder and a body that tapers toward the foot. Two raised cloud handles interrupt the otherwise quiet silhouette. Start from the front, then turn the vase to see how the sky-blue glaze changes across edges and recesses.\n\nThe cloud shapes draw attention to either side of the neck and set off the broad plain surface below. A challenge in this sort of monochrome piece is to refine the curves, attach the handles cleanly and glaze the body evenly. The plain surface makes irregular joins and outlines easier to spot.",
    },
    tryInWorkshop: {
      zh: '重做天青云耳瓶时，用一种颜色铺开器身，先留出口沿、足底和两道白弦纹。',
      en: 'Use one colour on the body of the sky-blue vase order. Keep the rim, underside and two narrow bands white.',
    },
  },
  'form-lineage': {
    observe: {
      zh: "这件清代豆青釉瓶把鼓起的蒜头形口、长颈和瓜棱腹连在一起，颈侧还有卷耳。它的具体年款仍待核。转动模型时，口部的小起伏与腹部较长的棱线会彼此呼应。\n\n蒜头和瓜棱取自日常所见的植物形态。这里的纹样随胎体本身起伏，豆青釉衬出棱面之间的明暗。制作难点在于让棱的间距和起伏有规律，同时把每条棱平顺地收进肩部与圈足。",
      en: "This Qing celadon vase joins a bulb-shaped mouth to a long neck and lobed belly, with curled handles at the sides. Its precise reign attribution remains uncertain. Turn it to see how the small rises around the mouth echo the longer ribs below.\n\nThe garlic bulb and melon ribs borrow familiar plant forms. The decoration is built into the clay itself, and the celadon glaze makes the alternating light and shadow easier to see. The challenge is to space the ribs regularly and ease them smoothly into the shoulder and foot.",
    },
    source: {"zh": "故宫博物院 · 瓜棱器形说明", "en": "Palace Museum · Lobed vessel forms", "url": "https://www.dpm.org.cn/collection/ceramic/226912.html"},
    tryInWorkshop: {
      zh: '重做时先确定瓶口到足底的方向，再给四条白棱留出位置。最后检查每一条白棱是否连贯。',
      en: 'Establish the line from mouth to foot, then leave space for the four white ribs. Check each one for gaps.',
    },
  },
  'official-pattern': {
    observe: {
      zh: "这件明永乐白釉三壶连通器把三只壶与上部构件接在一起。转到侧面，可以依次找到三处支点、弯臂和镂孔。研究者对它的具体用途有不同解释，现有材料允许先从外部结构读起。\n\n素白釉面衬出弯臂与孔隙的轮廓，使这些构件本身成了装饰。制作时难在让三处支点落稳，让接合处能撑住上部，还要在收整边缘时保留镂孔。换一个角度看，三个条件会同时变得很直观。",
      en: "Three vessels and an upper structure make up this Yongle white-glazed piece. From the side you can pick out three points of support, curved arms and pierced openings. Researchers have proposed different uses for it; the exterior is the clearest place to start.\n\nThe white glaze brings out the curves and gaps, so the construction becomes part of the decoration. The maker had to keep the three supports level, join the upper structure securely and preserve the openings while finishing their edges. A side view makes those demands easier to see.",
    },
    tryInWorkshop: {
      zh: '重做时先把左右小壶接到中瓶，再用雕刻留出提梁下的通口。退回正面检查两边的高度。',
      en: 'Join the smaller side vessels to the centre first, then carve out the opening beneath the handle. Check the two sides from the front.',
    },
  },
  'sacrificial-red': {
    observe: {
      zh: "这件明成化素三彩鸭形香薰把禽鸟形象做成香具。鸭背与器身的分界形成盖缝，喙、翼和台座各有自己的轮廓。找一找羽翼上的颜色怎样顺着形体分区，再看看台座上留下的开孔。\n\n鸭形给香具带来了可辨认的神态，覆盖于羽翼和台座的色彩又把几部分分得更清楚。制作的一道难关是配好盖身，使接缝顺着鸭背走，同时保住细小的开孔和凸出的喙部。",
      en: "This Chenghua incense burner takes the form of a duck. The seam where its back meets the body marks the lid. The bill, wings and stand have distinct outlines. Look at how the colours follow the wings, then find the openings left in the stand.\n\nThe bird gives the burner an expressive outline, and the colours help separate the wings from the stand. Fitting the lid is one demanding step: the seam needs to follow the duck’s back while the small openings and projecting bill retain their shape.",
    },
    source: {"zh": "故宫博物院院刊 · 成化鸭形香薰工艺图版", "en": "Palace Museum Journal · Chenghua duck incense burner study", "url": "https://img.dpm.org.cn/Uploads/file/2024/10/18/1729243446HzXTyFzRG260.pdf#page=8"},
    tryInWorkshop: {
      zh: '重做时先定鸭背和双翼，保留盖上的孔，再沿参考图的羽翼区域落笔。最后对照左右轮廓。',
      en: 'Shape the back and wings first, keep the opening in the lid, and paint within the wing area shown in the order. Compare the left and right outlines.',
    },
  },
  'buried-rejects': {
    observe: {
      zh: "这件断为明洪武的青花石榴纹盘，以浅内壁托出盘心，再用宽折沿圈出花口。俯看时，视线会先落在盘心的石榴纹上，沿着内壁空出来的一圈走向外缘。\n\n石榴因多籽，在传统装饰里常让人联想到多子。盘心和折沿各占一面，画师可以用中间的留白让两区分开。一道难关是成形时保持花口起伏均匀，落笔时又要在宽沿和主纹之间留下足够的白地。",
      en: "This blue-and-white pomegranate dish is dated to the Hongwu reign. A shallow wall frames the centre, and a broad folded rim sets off the scalloped edge. Seen from above, the eye moves from the central pattern across a pale interval toward the rim.\n\nThe pomegranate’s many seeds often suggest abundant offspring in Chinese decoration. The central motif and the rim occupy different surfaces, and the white space between them keeps them distinct. Forming an even scalloped edge while allowing enough space between the painted zones is a particular challenge.",
    },
    source: {"zh": "故宫博物院 · 石榴纹寓意", "en": "Palace Museum · Pomegranate motifs and their meaning", "url": "https://www.dpm.org.cn/ceramics/talk/207216.html"},
    tryInWorkshop: {
      zh: '俯看重做时，先留出外圈宽沿，再画盘心的石榴花。花心的三粒白籽可以先留出来。',
      en: 'Start by reserving the broad rim in the top-down order. Leave the three white seeds before painting the flower in the centre.',
    },
  },
  'universe-factory': {
    observe: {
      zh: "这件当代《宝钗扑蝶》彩盘取材于《红楼梦》。圆盘给人物与蝴蝶留出同一个画面，左边的宝钗与团扇占了较大的位置，右边的蝴蝶较轻，视线从人物一路追到蝶翼。\n\n纹样把小说里扑蝶的动作停在一个瞬间，盘心留出的空处也给两边留了距离。釉上彩的一道难关是在已烧成的釉面上控制细线和色块的边界，再复烧定色。仔细看人物衣纹与蝶翼时，这些细线尤其显眼。",
      en: "This contemporary plate takes its scene from Dream of the Red Chamber. The round surface gives Baochai and the butterflies a shared setting. Baochai and her fan carry more weight on the left, while the smaller butterflies draw the eye to the right.\n\nThe decoration holds a moment of pursuit, and the space in the centre gives the two sides room. One challenge of overglaze painting is controlling fine lines and colour boundaries on an already-fired surface before firing it again to set the decoration. Look closely at the folds in the figure’s clothing and the butterfly wings.",
    },
    source: {"zh": "故宫博物院 · 釉上彩烧制工艺对照", "en": "Palace Museum · Comparative notes on overglaze firing", "url": "https://www.dpm.org.cn/journal/246893.html"},
    tryInWorkshop: {
      zh: '重做时用朱砂画左边人物，换翠绿画右边蝶翼，给盘心留一块瓷白。',
      en: 'Paint the figure on the left in cinnabar red, then switch to green for the wings on the right. Keep some porcelain white in the centre.',
    },
  },
  'zhushan-eight': {
    observe: {
      zh: "当代陶溪川「明月青风」梨形壶是一件茶器。梨形壶身下部较丰，为盛茶留出空间，短弯流、环把和带钮壶盖则分别服务于出水、执握和揭盖。转到侧面，可顺着流和把看到它们如何接入壶身。\n\n浅青白釉把注意力留给轮廓的轻重。游戏订单另借系列名字加入月亮和青竹，把清静的意象画到壶身两侧。制壶的一道难关是接好流和把，使它们的比例协调，同时留出手能握住的把孔。",
      en: "This contemporary pear-shaped teapot from Taoxichuan’s Bright Moon and Clear Breeze series is made for tea. The fuller lower body holds liquid, while the short spout, loop handle and knob serve pouring, gripping and lifting the lid. Look from the side to see how the spout and handle meet the body.\n\nThe pale glaze draws attention to the balance of the silhouette. The game order adds the moon and bamboo as its own reading of the series name. A challenge in making a working teapot is joining the spout and handle in proportion while leaving an opening large enough to grip.",
    },
    tryInWorkshop: {
      zh: '游戏里的订单再加明月和青竹。先塑好短流和环把，留出把孔，再把月亮和竹叶分到壶身两侧。',
      en: 'The game order adds a moon and bamboo. Shape the spout and handle first, keep the handle open, then paint the moon and bamboo on opposite sides.',
    },
  },
  'hand-vs-decal': {
    observe: {
      zh: "这件当代「明月青风」品茗杯，从花瓣状杯口收向较窄的圈足。杯口的起伏是最醒目的装饰，浅青白釉衬出不同角度的曲线。俯看时，顺着杯沿走一圈，就能读出花口的节奏。\n\n日用茶杯要端得稳，杯口还直接关系到饮茶时的触感。制作的一道难关是在修出花瓣起伏的同时，让薄薄的口沿平顺，避免高低相接处突兀。游戏另加白梅与白月，可以把这两个纹样看作对杯口花形的呼应。",
      en: "This contemporary tea cup from the Bright Moon and Clear Breeze series narrows from a petal-shaped rim to a smaller foot. Its rim is its most visible decoration. Looking down, trace the outline to see how the pale glaze follows the rhythm of the petals.\n\nA tea cup needs to sit steadily, and its rim affects how it feels to drink from. The maker has to preserve the petal shape while smoothing the transitions along the thin edge. The game adds a white plum blossom and moon, which can be read as echoes of the floral rim.",
    },
    tryInWorkshop: {
      zh: '重做时先沿花口画一圈细弦纹，再铺内壁颜色。给白梅和白月留出位置，回看杯沿的起伏是否清楚。',
      en: 'Paint a fine band along the scalloped rim first, then work inward. Leave room for the white plum blossom and moon, and check that the rim still reads clearly.',
    },
  },
};
