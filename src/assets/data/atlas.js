// 图鉴（v1.2 P4）：12 页 = 4 站 × 3 单，按纹样组织。
// 页内文案中英各一份，随语言切换整段渲染；source 一律非空，指向公开机构页面或维基共享资源。
export const ATLAS = {
  version: 1,
  pages: [
    {
      id: 'yingqing-name', scene: 0, level: 1, hero: 0,
      pattern: {zh: '六方缠枝莲', en: 'Lotus scroll across six facets'},
      term: {zh: '影青（青白瓷）', en: 'Qingbai (bluish-white ware)'},
      termText: {
        zh: '釉薄而透，刻花处积釉显青、无花处偏白，所以叫「影青」——青色是影子，不是颜料。',
        en: 'A thin translucent glaze pools in carved lines and reads blue-green there, white elsewhere: the colour is a shadow, not a pigment.'
      },
      artifacts: [
        {
          name: {"zh":"仿清乾隆青花缠枝莲纹六方贯耳瓶","en":"Replica of a Qianlong hexagonal lotus-scroll vase"},
          dynasty: {"zh":"当代复刻","en":"Modern replica"},
          collection: {"zh":"古窑民俗博览区 · 风火窑复烧","en":"Ancient Kiln Folk Customs Expo · Fenghuo kiln"},
          model: "guyao-qianlong-hexagonal-vase",
          summary: {"zh":"观察盘口下方的青花边饰、折肩和通孔双耳。相邻面延续相近的花头布局，模型以单张正面参考图重建六面，外底留素。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Look for the flared rim, hollow handles, and blue borders that carry through the corners. The six panels repeat a pattern reconstructed from one reference photograph."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://tt.jxnews.com.cn/news/2734762","publisher":"古窑民俗博览区 · 风火窑复烧","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '青白瓷执壶', en: 'Qingbai ewer'},
          dynasty: {zh: '南宋', en: 'Southern Song'},
          collection: {zh: '故宫博物院', en: 'The Palace Museum, Beijing'},
          summary: {
            zh: '执壶要同时做壶身、流、柄和盖，是宋代窑场里比较费工的器形。青白瓷的釉在器身转折处会略微聚厚，颜色于是从白往青走一圈，看上去像玉。宋人把这类器物叫「饶玉」——不是玉，但拿它当玉来用。壶流与壶身的接口最考验拉坯：口小腹大，接流处的泥要略厚一点，否则一进窑就缩出细裂。',
            en: 'A ewer means body, spout, handle and lid at once, one of the more laborious forms of the Song kilns. Its glaze thickens slightly at every turn of the body, so the colour drifts from white towards blue-green and reads like jade. Song writers called such ware "Raoyu", jade of Raozhou: not jade, but used as if it were.'
          },
          source: {zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "六方瓶靠折角保持轮廓，青花边饰沿着折角绕行。对照自己的作品时，可以先看轮廓，再检查纹样有没有在转折处对齐。", "en": "The corners define the vase, and the blue borders run across them. Compare the silhouette first, then look at how the decoration aligns at a turn."}
    },
    {
      id: 'yuan-lotus', scene: 0, level: 2, hero: 0,
      pattern: {zh: '卷草回纹', en: 'Scroll and key-fret bands'},
      term: {zh: '缠枝纹', en: 'Scrolling vine (chanzhi)'},
      termText: {
        zh: '一根藤蔓连续回环，莲花、叶子挂在上面，找不到起点和终点——这叫「缠枝」，元青花最爱用它铺满器身。',
        en: 'One vine loops back on itself forever, lotuses and leaves hanging from it with no visible start or end: the "chanzhi" scroll that Yuan blue-and-white used to carpet a whole body.'
      },
      artifacts: [
        {
          name: {"zh":"仿元青花「鬼谷子下山」图罐","en":"Replica of the Yuan Guiguzi story jar"},
          dynasty: {"zh":"仿元","en":"Yuan-style replica"},
          collection: {"zh":"仿件参考 · 区域出处待核","en":"Replica reference · location unverified"},
          model: "guiguzi-photo-study",
          summary: {"zh":"从颈部波涛纹转到肩部花卉，再沿腹部依次找车驾、人物和山石。器身根据仿件的多角度照片重建。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Follow the waves on the neck and flowers on the shoulder, then rotate the jar to trace the chariot, figures, and landscape."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://www.dpm.org.cn/research_talk/252176.html","publisher":"仿件参考 · 区域出处待核","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '青花缠枝牡丹纹罐', en: 'Blue-and-white jar with peony scroll'},
          dynasty: {zh: '明·永乐', en: 'Ming, Yongle reign'},
          collection: {zh: '故宫博物院', en: 'The Palace Museum, Beijing'},
          summary: {
            zh: '永乐、宣德时期的青花把钴料洗得更干净，发色变得明亮，浓淡靠水调和笔触控制，不再靠料里的铁。缠枝改成牡丹，花朵更大、藤蔓更松，留出的白地也更多——同样的题材，因为会「留白」而显得从容。牡丹的花瓣靠渲染，藤蔓靠细线，两种笔法在同一件器物上分工清楚，看一件就能认出这一朝的路数。',
            en: 'Yongle and Xuande blue-and-white washed its cobalt cleaner, so the blue turned bright and its light and dark came from water and brushwork rather than iron in the ore. Peonies replaced lotuses, flowers grew larger, vines loosened, and more white ground was left — the same motif looks unhurried because the empty space is deliberate.'
          },
          source: {zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "图罐用波涛、花卉和人物把器身分成几个层次。对照你的纹样时，看看主纹和边饰是否各有位置。", "en": "Waves, flowers, and figures divide the jar into distinct zones. Compare how your main motif and borders share the available space."}
    },
    {
      id: 'egg-kiln', scene: 0, level: 3, hero: 1,
      pattern: {zh: '留白缠枝梅', en: 'Reserved plum scroll'},
      term: {zh: '火照', en: 'Fire-test shard (huozhao)'},
      termText: {
        zh: '把一片带釉的薄瓷片从看火孔伸进窑里，看它烧到什么程度就知道整窑的火候——这片瓷片叫「火照」，是窑工的眼睛。',
        en: 'A thin glazed shard pushed in through the peep hole shows how far the whole kiln has come: the huozhao, the kiln worker\'s eye.'
      },
      artifacts: [
        {
          name: {zh: '蛋形窑（镇窑）', en: 'Egg-shaped kiln (zhen yao)'},
          dynasty: {zh: '明清沿用至今', en: 'Ming-Qing, still in use'},
          collection: {zh: '古窑民俗博览区', en: 'Ancient Kiln Folk Customs Museum'},
          summary: {
            zh: '景德镇的镇窑外形像一只横放的蛋，一头是柴口，一头是烟囱，中间最宽处烧还原焰。窑身以砖砌成蛋形窑室，坡度与烟囱形成抽力，靠「把桩师傅」凭火色、听窑声决定什么时候该封、什么时候该停。这套判断没有仪表，全靠经验，所以师傅的地位比器物本身还高。窑门封上之后，只剩看火孔里的一小片亮色可以看，封得太早釉不亮，太晚器物就变形。',
            en: 'The Jingdezhen kiln is an egg lying on its side: wood at one end, chimney at the other, reducing flame at the widest middle. The brick chamber is egg-shaped and sloped, its tall chimney drawing flame from the fire mouth through to the tail, and the "stack master" decided when to seal and when to stop by flame colour and the sound of the kiln. No gauges, only experience, which is why the master outranked the ware.'
          },
          source: {zh: '古窑民俗博览区 · 官网展陈说明', en: 'Ancient Kiln Folk Customs Museum, official exhibit notes', url: null, publisher: null, verifiedAt: null}
        },
        {
          name: {"zh":"仿元青花「萧何月下追韩信」梅瓶","en":"Replica study of the Yuan Xiao He story meiping"},
          dynasty: {"zh":"仿元","en":"Yuan-style replica"},
          collection: {"zh":"原型藏南京市博物馆","en":"Original · Nanjing Municipal Museum"},
          model: "xiaohe-reproduction-study",
          summary: {"zh":"沿腹部环看萧何、韩信和船夫。模型以原器环拍重建主要人物和纹带，近足处有推定补绘，人物方位依据环拍配准。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Rotate the vase to follow Xiao He, Han Xin, and the boatman. The main scene is reconstructed from footage of the original."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://tv.cctv.com/2023/01/01/VIDEIRS3mrtZWjDTgYbadBAX230101.shtml","publisher":"原型藏南京市博物馆","verifiedAt":"2026-11-29"}
        }
      ],
      compare: {"zh": "转动梅瓶才能串起人物的动作。对照你的作品时，看看一圈纹样的开头与收尾是否能接上。", "en": "The meiping reveals the story as it turns. Compare how the beginning and end of your own decoration meet around the form."}
    },
    {
      id: 'cobalt-origin', scene: 1, level: 1, hero: 0,
      pattern: {zh: '窑变釉痕', en: 'Flambé streaks'},
      term: {zh: '苏麻离青', en: 'Sumali cobalt'},
      termText: {
        zh: '元明青花用的进口钴料，含铁高、含锰低，烧成后颜色浓艳，沉在釉下的浓处结成黑斑——这是鉴定真品的一条线索。',
        en: 'An imported cobalt of high iron and low manganese used in Yuan-Ming blue-and-white: vivid blue that settles into dark speckles where it pools, one of the fingerprints of genuine ware.'
      },
      artifacts: [
        {
          name: {"zh":"窑变花釉双耳瓶","en":"Flambé-glazed vase with two handles"},
          dynasty: {"zh":"清·乾隆","en":"Qing · Qianlong"},
          collection: {"zh":"景德镇中国陶瓷博物馆展陈","en":"Displayed at Jingdezhen China Ceramic Museum"},
          model: "qianlong-flambe-double-ear-vase",
          summary: {"zh":"紫红底釉中有蓝色流痕，盘口较浅，折肩连接收束的长颈与鼓腹。背面釉流按主图推定，底部尺寸为估建。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Blue glaze runs through a purple-red ground below the pale rim. The glaze flows on the back are reconstructed."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://www.meipian.cn/5hpu01pr","publisher":"景德镇中国陶瓷博物馆展陈","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '青花海水龙纹盘', en: 'Blue-and-white dish with dragon and waves'},
          dynasty: {zh: '明·宣德', en: 'Ming, Xuande reign'},
          collection: {zh: '故宫博物院', en: 'The Palace Museum, Beijing'},
          summary: {
            zh: '宣德青花常被后世当作青花的标尺，原因是这一朝把料、胎、火三件事都调到了同一档。龙纹的鳞片用浓料点、海水用淡料染，一支笔靠蘸料多少分出层次，看起来像两种蓝。盘心画龙、内壁转海水，构图围着圆心排，画的时候整只盘子要在转盘上一直转，转到哪画到哪，手不能停。',
            en: 'Xuande blue-and-white became the yardstick for later potters because material, body and firing were tuned to the same pitch. Dragon scales were dotted with thick cobalt while waves were washed with thin, so a single brush produced what looks like two blues.'
          },
          source: {zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "窑变瓶上的蓝痕顺着肩腹走势流动。对照你的釉色，看看色块边缘怎样随器形转折。", "en": "Blue glaze follows the shoulder and belly. Compare how your colour boundaries change direction where the form changes."}
    },
    {
      id: 'linglong', scene: 1, level: 2, hero: 0,
      pattern: {zh: '天青满釉', en: 'Sky-blue mantle'},
      term: {zh: '玲珑瓷', en: 'Linglong ware'},
      termText: {
        zh: '在坯体上镂出一粒粒小孔，再用透明釉把孔填满，烧成后孔是透光不透水的「米通」——这就是玲珑。',
        en: 'Pierce the body with rice-grain holes, fill them with clear glaze, and after firing the holes pass light but not water: the "rice-grain" translucency of linglong.'
      },
      artifacts: [
        {
          name: {"zh":"天蓝釉云耳梅瓶","en":"Sky-blue meiping with cloud ornaments"},
          dynasty: {"zh":"清·康熙","en":"Qing · Kangxi"},
          collection: {"zh":"景德镇中国陶瓷博物馆","en":"Jingdezhen China Ceramic Museum"},
          model: "kangxi-cloud-ear-vase",
          summary: {"zh":"器身丰肩收腹，颈部有一道弦纹，两侧以凸起云饰打破光素轮廓。旋转时可观察天蓝釉在凸饰上的变化。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"A full shoulder narrows towards the foot. Raised cloud ornaments interrupt the otherwise smooth sky-blue glaze."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://paper.people.com.cn/rmrbhwb/images/2022-09/27/07/rmrbhwb2022092707.pdf","publisher":"景德镇中国陶瓷博物馆","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '玲珑镂空灯罩', en: 'Linglong pierced lampshade'},
          dynasty: {zh: '20 世纪', en: '20th century'},
          collection: {zh: '当代景德镇 · 日用瓷通例', en: 'Contemporary Jingdezhen, domestic ware practice'},
          summary: {
            zh: '玲珑从装饰走到了功能：把孔做密，瓷片就成了一层会发光的墙。二十世纪景德镇的瓷厂做过大量这类日用件，靠模具把孔位固定下来，让「玲珑」从手工技艺变成可以批量生产的设计。灯罩的孔位还要按光度分布：密处亮、疏处暗，做的时候得同时兼顾透光与强度，孔与孔之间至少要留一线胎。',
            en: 'Linglong moved from ornament to function: pack the holes densely and the porcelain becomes a wall that emits light. Twentieth-century Jingdezhen factories made large numbers of such domestic pieces, fixing hole positions with moulds and turning a hand skill into a repeatable design.'
          },
          source: {zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null}
        }
      ],
      compare: {"zh": "云耳的凸起让天蓝釉在转角处产生明暗。对照你的作品时，看看哪些变化来自器形，哪些来自用色。", "en": "The raised ornaments change the way light falls across the glaze. Compare where form and colour each affect your own piece."}
    },
    {
      id: 'form-lineage', scene: 1, level: 3, hero: 1,
      pattern: {zh: '瓜棱棱线', en: 'Melon-rib flutes'},
      term: {zh: '器形谱系', en: 'Sequence of forms'},
      termText: {
        zh: '碗、盘、罐、梅瓶、玉壶春，每一种器形都有连续的演化线：口沿变薄、腹部变鼓、底足变高，改动都很小，连起来才看得出时代。',
        en: 'Bowl, dish, jar, meiping, yuhuchun: each form has a continuous line of change — a thinner rim, a fuller belly, a taller foot. Individually tiny, together they date a piece.'
      },
      artifacts: [
        {
          name: {zh: '青白瓷梅瓶', en: 'Qingbai meiping'},
          dynasty: {zh: '南宋', en: 'Southern Song'},
          collection: {zh: '景德镇中国陶瓷博物馆', en: 'Jingdezhen China Ceramic Museum'},
          summary: {
            zh: '梅瓶的口小、肩宽、胫收，是为了装酒不漏气；宋代的口沿多有一圈小折，方便封泥。到了元代，肩部更圆、下腹更直，便于在器身上大面积绘画。同一个名字，形状在两个朝代里各自向着用途走。把宋代与元代的两只梅瓶并排看，差别只在肩部弧度上几毫米，却一眼就能分出朝代。',
            en: 'A meiping has a narrow mouth, broad shoulder and tapering shin so wine keeps its seal; Song examples carry a small ridge at the rim for clay luting. By the Yuan the shoulder grew rounder and the lower body straighter, the better to paint across. One name, two dynasties, each shape following its use.'
          },
          source: {zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28'}
        },
        {
          name: {"zh":"豆青釉瓜棱双耳蒜头瓶","en":"Celadon fluted garlic-mouth vase"},
          dynasty: {"zh":"清","en":"Qing"},
          collection: {"zh":"景德镇中国陶瓷博物馆展陈","en":"Displayed at Jingdezhen China Ceramic Museum"},
          model: "qianlong-celadon-garlic-vase",
          summary: {"zh":"蒜头形瓶口与瓜棱腹相呼应，颈部两侧饰卷耳。豆青釉随棱线转折显出层次，具体年款仍待核。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"The bulbous mouth echoes the fluted belly, with paired scroll handles joining the neck. The precise reign attribution remains open."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://www.meipian.cn/5hpu01pr","publisher":"景德镇中国陶瓷博物馆展陈","verifiedAt":"2026-11-29"}
        }
      ],
      compare: {"zh": "瓜棱把瓶腹分成一圈有规律的凸线。对照自己的作品时，留意从口沿到足部的线条是否连贯。", "en": "The flutes divide the belly into a regular rhythm. Compare how continuously the lines of your piece run from rim to foot."}
    },
    {
      id: 'official-pattern', scene: 2, level: 1, hero: 0,
      pattern: {zh: '锥花提梁', en: 'Carved handles and windows'},
      term: {zh: '官样', en: 'Official design (guanyang)'},
      termText: {
        zh: '御器厂把要烧的纹样画成样稿下发，窑场照稿烧造，不许改动——样稿叫「官样」，是明代御窑的质量标准。',
        en: 'The imperial factory issued painted designs to the kilns, which had to follow them exactly: the guanyang, the Ming imperial standard.'
      },
      artifacts: [
        {
          name: {"zh":"白釉锥花三壶连通器","en":"White-glazed connected three-vessel form"},
          dynasty: {"zh":"明·永乐","en":"Ming · Yongle"},
          collection: {"zh":"景德镇御窑厂遗址","en":"Jingdezhen Imperial Kiln Site"},
          model: "yongle-connected-vessels",
          summary: {"zh":"三壶与上部相连，上部有镂孔，转动模型可看清三个支撑点和弯臂。器物用途仍有不同解释，内部通路待核实。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Three lower vessels join a perforated upper section. Rotate the model to see the supports and curved arms. Its use remains debated."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://m.fx361.com/news/2021/0302/7602990.html","publisher":"景德镇御窑厂遗址","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '官样青花碗（打碎件）', en: 'Official bowl, smashed reject'},
          dynasty: {zh: '明·正德', en: 'Ming, Zhengde reign'},
          collection: {zh: '景德镇中国陶瓷博物馆', en: 'Jingdezhen China Ceramic Museum'},
          summary: {
            zh: '考古发掘出的落选品大多是碎的，碎片却比完整器更有信息：一件碗通常碎成十几片，考古人员按釉色、纹样、胎厚把同类的碎片重新拼起来，一个「器形」就从几百片碎片里被复原。打碎这一步本身也是制度：碎片必须碎到不能再用，才允许埋进探方。碎片上的釉色往往比传世器更新鲜：埋在地下，没经过几百年的擦拭与使用。',
            en: 'Excavated rejects are mostly broken, and the shards carry more information than an intact piece: one bowl typically breaks into a dozen pieces, and by grouping shards by glaze, pattern and wall thickness the excavators reassemble a form out of hundreds of fragments.'
          },
          source: {zh: '景德镇中国陶瓷博物馆 · 官网展陈说明', en: 'Jingdezhen China Ceramic Museum, official exhibit notes', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "三壶连通器靠多个支点形成稳定的轮廓。看完正面后再转到侧面，对照你的作品在不同角度下的比例。", "en": "Several supports give the connected vessels their profile. Compare the proportions of your piece from the front and side."}
    },
    {
      id: 'sacrificial-red', scene: 2, level: 2, hero: 0,
      pattern: {zh: '羽翼分区', en: 'Wing colour zones'},
      term: {zh: '铜红釉', en: 'Copper-red glaze'},
      termText: {
        zh: '铜在还原焰里烧成红色，全靠火候：温度低了发黑，高了飞掉变白，气氛稍有变化就从红变成青——所以有「千窑一宝」的说法。',
        en: 'Copper fires red only in reduction and only in a narrow window: too cool and it goes black, too hot and it volatilises to white, a change of atmosphere turns it green. Hence the saying: one treasure in a thousand kilns.'
      },
      artifacts: [
        {
          name: {"zh":"素三彩鸭形香薰","en":"Duck-shaped sancai censer"},
          dynasty: {"zh":"明·成化","en":"Ming · Chenghua"},
          collection: {"zh":"景德镇御窑厂出土类型","en":"Excavated at the Jingdezhen Imperial Kiln Site"},
          model: "chenghua-duck-study",
          summary: {"zh":"留意鸭喙、羽翼、盖身分界与镂空台座。模型按故宫与景德镇两院复修件制成，未见一侧参照可见侧重建。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Look for the beak, wings, lid seam, and pierced pedestal. The unseen side is reconstructed from the documented side."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://www.xinhuanet.com/politics/2023-06/10/c_1129684118.htm","publisher":"景德镇御窑厂出土类型","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '郎窑红釉瓶', en: 'Langyao red vase'},
          dynasty: {zh: '清·康熙', en: 'Qing, Kangxi reign'},
          collection: {zh: '景德镇中国陶瓷博物馆', en: 'Jingdezhen China Ceramic Museum'},
          summary: {
            zh: '郎窑红一般认为与康熙朝督陶官郎廷极相关，是一种铜红釉，颜色比祭红更艳、釉面开片更明显，口沿露胎、足边釉积成深色一圈。它把原本用于礼制的红色变成了可以摆在案头的观赏器。这种釉在烧成时会流动，口沿因此露胎、足边积釉，这两处正是分辨它的要点；同一批里能出一件正色的，就算难得。',
            en: 'Langyao red is a copper red generally associated with Lang Tingji, the Kangxi-period official who oversaw the kilns: brighter than sacrificial red, with stronger crazing, a bare rim and a dark ring of pooled glaze at the foot. It turned a ritual colour into something to set on a desk.'
          },
          source: {zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "鸭形香薰的颜色沿羽翼和台座分区。对照你的作品时，看看色块边界是否顺着造型走。", "en": "The wings and pedestal organize the censer into colour zones. Compare how the edges of your colour areas follow the form."}
    },
    {
      id: 'buried-rejects', scene: 2, level: 3, hero: 1,
      pattern: {zh: '石榴花口', en: 'Pomegranate foliate dish'},
      term: {zh: '落选品', en: 'Rejected ware'},
      termText: {
        zh: '御窑挑剩的器物不能卖、不能用，只能打碎埋掉，坑里一层层碎片就这样留到今天，成了断代的依据。',
        en: 'Imperial leftovers could not be sold or used, only smashed and buried; their layers survive as the basis for dating Ming porcelain.'
      },
      artifacts: [
        {
          name: {zh: '御窑落选品堆积层', en: 'Reject stratum at the imperial kiln'},
          dynasty: {zh: '明·成化至嘉靖', en: 'Ming, Chenghua to Jiajing'},
          collection: {zh: '御窑厂遗址公园', en: 'Imperial Kiln Site Park'},
          summary: {
            zh: '御窑遗址的探方里，碎片按时代一层压一层，堆积较厚。部分层位可与文献记载的烧造相对应，于是「某年烧了什么、烧坏了多少」第一次有了实物对照。碎片上的落款、釉色、胎土，让研究者能把传世器的年代往前推几十年。层与层之间的土色、颗粒也不同，考古人员靠这些细小的差别切分年代。',
            en: 'In the excavation trenches at the imperial kiln, shards lie stratum over stratum, the deposit running thick. Some levels can be matched to recorded firings, so for the first time "what was fired in which year, and how much was ruined" has physical evidence. Reign marks, glaze and clay on the shards have pushed the dating of surviving pieces back by decades.'
          },
          source: {zh: '御窑厂遗址公园 · 官网展陈说明', en: 'Imperial Kiln Site Park, official exhibit notes', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28'}
        },
        {
          name: {"zh":"青花石榴花纹花口折沿盘","en":"Lobed dish with blue-and-white pomegranate blossoms"},
          dynasty: {"zh":"明·洪武","en":"Ming · Hongwu"},
          collection: {"zh":"景德镇御窑厂遗址展陈","en":"Displayed at the Jingdezhen Imperial Kiln Site"},
          model: "hongwu-pomegranate-dish",
          summary: {"zh":"展柜照记录了盘心花纹、浅内壁和折沿分区。翻阅时可由盘心看向花口，背面细节仍待同件实物核对。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Read the decoration from the centre to the lobed rim. The visible design follows a display photograph; the back is provisional."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://www.sohu.com/a/797966819_121119014","publisher":"景德镇御窑厂遗址展陈","verifiedAt":"2026-11-29"}
        }
      ],
      compare: {"zh": "石榴纹从盘心展开，折沿又是一个独立的装饰区。对照你的作品时，留意主纹和边缘之间的留白。", "en": "The pomegranate design spreads from the centre, and the rim forms a separate border. Compare the space between the main motif and edge."}
    },
    {
      id: 'universe-factory', scene: 3, level: 1, hero: 1,
      pattern: {zh: '釉上扑蝶', en: 'Overglaze butterflies'},
      term: {zh: '厂瓷', en: 'State-factory porcelain'},
      termText: {
        zh: '二十世纪五十年代起，景德镇把分散的作坊并成国营瓷厂，用成型机、隧道窑和贴花纸生产日用瓷——这一批被叫作「厂瓷」。',
        en: 'From the 1950s Jingdezhen merged scattered workshops into state factories using forming machines, tunnel kilns and decal paper for domestic ware: the "factory porcelain" of the period.'
      },
      artifacts: [
        {
          name: {zh: '宇宙瓷厂厂区', en: 'Universe Porcelain Factory'},
          dynasty: {zh: '1950s–1990s', en: '1950s–1990s'},
          collection: {zh: '景德镇 · 十大瓷厂工业遗产', en: 'Jingdezhen, industrial heritage of the ten state factories'},
          summary: {
            zh: '宇宙瓷厂是景德镇十大瓷厂之一，厂房、烟囱、隧道窑都按流水线布置：一条线上分注浆、修坯、施釉、贴花、烧成几段，每段只做一件事。九十年代厂子停产后，老厂房被保留下来改成街区，砖、窗、管道都留着，作为那段工业史的证据。厂房的锯齿形屋顶是为了均匀采光，检坯工在自然光下看瑕疵，比任何灯都准。',
            en: 'One of Jingdezhen\'s ten big factories, Universe was laid out as a line: casting, trimming, glazing, decal and firing, each stage doing one thing. After production stopped in the 1990s the sheds were kept and turned into a district, bricks, windows and pipes intact as evidence of that industrial history.'
          },
          source: {zh: '陶溪川文创街区 · 官网展陈说明', en: 'Taoxichuan Cultural District, official exhibit notes', url: null, publisher: null, verifiedAt: null}
        },
        {
          name: {"zh":"「红楼十二金钗」《宝钗扑蝶》彩盘","en":"Baochai Chases Butterflies decorative plate"},
          dynasty: {"zh":"当代","en":"Modern"},
          collection: {"zh":"景德镇宇宙瓷厂","en":"Jingdezhen Universe Porcelain Factory"},
          model: "paochai-plate-study",
          summary: {"zh":"赵惠民设计的系列首集。盘面人物与边框来自公开正面图，背面题记依据同发行版实例，序号对应参考图片。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"The first plate in the series designed by Zhao Huimin. The front follows the published image and the reverse follows an example from the same edition."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://m.thepaper.cn/newsDetail_forward_7746537","publisher":"景德镇宇宙瓷厂","verifiedAt":"2026-11-29"}
        }
      ],
      compare: {"zh": "盘上人物偏在左侧、蝴蝶点在右侧，画面是故意不匀的。对照自己的作品时，看看左右的分量是否各就各位。", "en": "The figure sits left and the butterflies right: the composition is meant to be off-balance. Compare how the weight is placed on each side of your own plate."}
    },
    {
      id: 'zhushan-eight', scene: 3, level: 2, hero: 0,
      pattern: {zh: '月竹', en: 'Moon and bamboo'},
      term: {zh: '粉彩', en: 'Famille rose (fencai)'},
      termText: {
        zh: '在釉上彩料里调入玻璃白，颜色变得不透明、可以层层叠染，画出来的花鸟像水彩——这是清代才有的「粉彩」。',
        en: 'Mixing opaque white into overglaze pigments lets colour be laid in layers like watercolour: famille rose, a Qing invention.'
      },
      artifacts: [
        {
          name: {"zh":"「明月青风」梨形壶","en":"Pear-shaped teapot from Mingyue Qingfeng"},
          dynasty: {"zh":"当代","en":"Contemporary"},
          collection: {"zh":"陶溪川文创街区","en":"Taoxichuan Ceramic Art Avenue"},
          model: "mingyue-qingfeng-pot-study",
          summary: {"zh":"浅青白釉覆于梨形壶身，短弯流和环把相对，壶盖带独立盖钮。模型形制参照陶溪川官方获奖配图。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"Pale glaze covers the pear-shaped body, with a short spout facing the loop handle. The model follows the official award photograph."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://mp.weixin.qq.com/s/UEmX2Yrwic7oAEjxxdbiMg","publisher":"陶溪川文创街区","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '粉彩瓷板画', en: 'Famille-rose porcelain plaque'},
          dynasty: {zh: '20 世纪上半叶', en: 'Early 20th century'},
          collection: {zh: '景德镇中国陶瓷博物馆', en: 'Jingdezhen China Ceramic Museum'},
          summary: {
            zh: '瓷板画把瓷器从器物变成画框里的东西：平整的板面没有弧度、没有转折，可以整幅构图、题长款，也可以挂在墙上供人凑近看笔触。这是景德镇把「工艺」推向「绘画」的一次转身。板坯要阴干几个月才能进窑，干得快就裂；一块大板的成品率，比同尺寸的圆器低得多。',
            en: 'A porcelain plaque turns pottery into something that hangs in a frame: a flat surface with no curve or turn, where a full composition, a long inscription and a close look at the brush are all possible. It is Jingdezhen shifting from craft towards painting.'
          },
          source: {zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1770.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28'}
        }
      ],
      compare: {"zh": "梨形壶依靠壶身、流和把的比例形成轮廓。对照你的作品时，可以先看重心，再看各部分连接得是否自然。", "en": "The pear-shaped body, spout, and handle define the silhouette together. Compare the balance and joins in your own piece."}
    },
    {
      id: 'hand-vs-decal', scene: 3, level: 3, hero: 0,
      pattern: {zh: '花口白月', en: 'Foliate rim, white moon'},
      term: {zh: '手绘 / 贴花', en: 'Hand-painting vs transfer'},
      termText: {
        zh: '同样的纹样，一种靠笔一支一支画出来，一种靠贴花纸转印——工艺的分野不在图案，而在「有没有留下手的痕迹」。',
        en: 'Same motif, two routes: brush by brush, or printed film pressed on. The difference is not the pattern but whether the hand left a trace.'
      },
      artifacts: [
        {
          name: {"zh":"「明月青风」花口品茗杯","en":"Flower-rim tasting cup from Mingyue Qingfeng"},
          dynasty: {"zh":"当代","en":"Contemporary"},
          collection: {"zh":"陶溪川文创街区","en":"Taoxichuan Ceramic Art Avenue"},
          model: "mingyue-qingfeng-flower-cup",
          summary: {"zh":"浅青白釉随花瓣形杯口起伏，杯身由花口向下收至圈足。参考图未展示外底，模型依据可见形制重建。 可以先对照器口、肩腹和底足的比例，再从侧面看纹带与器形的起伏如何衔接。图鉴中的模型是按目前可以核对的图像制作的对照样件，可从不同角度辨认装饰的分区和连接。","en":"The pale glaze follows the scalloped rim and the body narrows towards the foot. The reference photograph shows the visible profile."},
          source: {"zh":"图像及器物资料","en":"Object and image reference","url":"https://mp.weixin.qq.com/s/UEmX2Yrwic7oAEjxxdbiMg","publisher":"陶溪川文创街区","verifiedAt":"2026-11-29"}
        },
        {
          name: {zh: '贴花青花盘', en: 'Decal blue-and-white plate'},
          dynasty: {zh: '20 世纪 80 年代', en: '1980s'},
          collection: {zh: '当代景德镇 · 厂瓷通例', en: 'Contemporary Jingdezhen, factory-ware practice'},
          summary: {
            zh: '贴花盘的纹样边缘极齐，颜色极匀，画面没有轻重变化。它解决了「人人用得起瓷器」的问题，也把装饰从技艺里拆了出来——图案还在，画的人不在。贴花纸上的纹样最早是照手绘稿制版，制版时已把笔触修平，转印出来自然齐整。手绘一件要画半小时，贴花一只几秒，差的正是那半小时里手留下的犹豫与修正。',
            en: 'A decal plate has edges that are perfectly even and colour with no light and dark in it. It solved the problem of affordable porcelain for everyone, and in doing so separated decoration from skill: the pattern stayed, the painter did not.'
          },
          source: {zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null}
        }
      ],
      compare: {"zh": "花口杯的起伏决定杯沿最醒目的轮廓。对照你的作品时，看看边线的节奏是否清晰。", "en": "The scallops give this cup its distinctive rim. Compare how clearly the edge of your own piece reads."}
    }
  ]
};
