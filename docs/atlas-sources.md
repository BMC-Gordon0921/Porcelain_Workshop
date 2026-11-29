# 图鉴文物来源核验（atlas.js · 12 页 / 24 件）

核验日期：2026-11-28　｜　被核验数据：`src/assets/data/atlas.js`（427 行，`ATLAS.pages[12].artifacts[2]`）
本文只做来源核验与改写建议，不修改 `src/` 与 `tests/` 下任何文件。

---

## 一、核验方法

环境限制（如实记录，直接影响结论分布）：

- 本次会话可用的抓取工具只有 HTTP 抓取 / 活动标签页 DOM 抓取两种通道，没有通用搜索引擎 API。
- **可直接抓取正文**：`www.dpm.org.cn`（故宫官网，含藏品分类页与文章页）、`zm-digicol.dpm.org.cn`、`digicol.dpm.org.cn`。
- **浏览器可打开、但 HTTP 抓取返回空**：`www.jingdezhenzgtcbwg.cn`（景德镇中国陶瓷博物馆，http 可达、https 证书名不匹配）；仅能通过活动标签页 DOM 读到首屏文字，且馆藏列表为滚动懒加载（每次只加载 2 件），无法穷举定位单件。
- **完全不可达**（连接超时，http/https 均失败）：`www.jdz.gov.cn`（景德镇市政府）、御窑厂国家考古遗址公园相关站点、景德镇古窑民俗博览区、陶溪川文创街区官方站点；`www.ihchina.cn`（中国非物质文化遗产网）返回 403。
- 故宫文章页（`/ceramics/talk/2532xx.html`）正文是内嵌 PDF 阅读器，HTML 里只有标题与篇目，**正文不可摘句**，故只能作为「篇目级」来源。
- 故宫器物级页面（`digicol` / `zm-digicol` 检索、`/collection/ceramic/<id>.html`）为前端 JS 应用，服务端只渲染空壳，也无法从搜索结果反查直链。

判定标准：

| 结论 | 含义 |
|---|---|
| `verified` | 抓到与该文物同名或可明确对应的**器物级**官方页面 |
| `category` | 只抓到机构级/品类级/通论级权威页面，无法定位到这一件 |
| `unverified` | 找不到任何可达的可靠页面支撑该条文案 |

## 二、统计

| 结论 | 条数 | 占比 |
|---|---|---|
| verified | 0 | 0% |
| category | 17 | 71% |
| unverified | 7 | 29% |
| 合计 | 24 | 100% |

- `category` 中 9 条落在**景德镇中国陶瓷博物馆官方馆藏栏目**（机构页级），8 条落在**故宫博物院陶瓷分类页/篇目页**（机构页级 + 通论级）。
- `verified` 为 0 的原因：两个目标机构的器物级页面均不可爬（故宫为 JS 应用，景德镇馆列表为懒加载），且 3 家遗址/街区机构官网不可达。**没有为任何一条编造 URL。**

## 三、总表

| 页 id | 文物名 | 朝代 · 馆藏 | 结论 | 来源机构 | URL |
|---|---|---|---|---|---|
| yingqing-name | 影青刻花碗 | 北宋 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| yingqing-name | 青白瓷执壶 | 南宋 · 故宫博物院 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| yuan-lotus | 青花缠枝莲纹梅瓶 | 元 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| yuan-lotus | 青花缠枝牡丹纹罐 | 明·永乐 · 故宫博物院 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| egg-kiln | 蛋形窑（镇窑） | 明清 · 古窑民俗博览区 | unverified | — | — |
| egg-kiln | 火照与测温瓷片 | 清 · 景德镇中国陶瓷博物馆 | unverified | — | — |
| cobalt-origin | 青花人物纹罐 | 元 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| cobalt-origin | 青花海水龙纹盘 | 明·宣德 · 故宫博物院 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| linglong | 青花玲珑碗 | 清·乾隆 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| linglong | 玲珑镂空灯罩 | 20 世纪 · 陶溪川文创街区 | unverified | — | — |
| form-lineage | 青白瓷梅瓶 | 南宋 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| form-lineage | 青花玉壶春瓶 | 明 · 故宫博物院 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| official-pattern | 御窑青花缠枝莲纹碗 | 明·成化 · 御窑厂遗址公园 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| official-pattern | 官样青花碗（打碎件） | 明·正德 · 景德镇中国陶瓷博物馆 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| sacrificial-red | 祭红釉僧帽壶 | 明·宣德 · 故宫博物院 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| sacrificial-red | 郎窑红釉瓶 | 清·康熙 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| buried-rejects | 御窑落选品堆积层 | 明·成化至嘉靖 · 御窑厂遗址公园 | category | 故宫博物院 | https://www.dpm.org.cn/collection/ceramics.html |
| buried-rejects | 修复的青花大缸 | 明 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| universe-factory | 宇宙瓷厂厂区 | 1950s–1990s · 陶溪川文创街区 | unverified | — | — |
| universe-factory | 贴花纸日用瓷盘 | 1970s · 陶溪川文创街区 | unverified | — | — |
| zhushan-eight | 粉彩花鸟瓶 | 民国 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1793.html |
| zhushan-eight | 粉彩瓷板画 | 20 世纪上半叶 · 景德镇中国陶瓷博物馆 | category | 景德镇中国陶瓷博物馆 | http://www.jingdezhenzgtcbwg.cn/html/list_1770.html |
| hand-vs-decal | 手绘青花盖罐 | 当代 · 陶溪川文创街区 | unverified | — | — |
| hand-vs-decal | 贴花青花盘 | 1980s · 陶溪川文创街区 | unverified | — | — |

复用的三个来源页（全部实测抓取）：

- **A** = https://www.dpm.org.cn/collection/ceramics.html ｜ 标题：`陶瓷 - 故宫博物院`
- **B** = http://www.jingdezhenzgtcbwg.cn/html/list_1793.html ｜ 标题：`古代陶瓷-景德镇中国陶瓷博物馆`
- **C** = http://www.jingdezhenzgtcbwg.cn/html/list_1770.html ｜ 标题：`馆藏珍品-景德镇中国陶瓷博物馆`

---

## 四、分页详列

### 1. yingqing-name（影青刻花）

**1.1 影青刻花碗**（北宋 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句（DOM 抓取，页面首屏文字，非完整原文）：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：该页只证明本馆设有「古代陶瓷」馆藏栏目，不含此碗。建议把 `source` 从「官网藏品介绍」改为**可点击的馆藏栏目**表述（如「本馆古代陶瓷馆藏（官网栏目）」），并把正文中具体断代「北宋」改为不在文物条目内断言、而在 termText 里讲器类通例。

**1.2 青白瓷执壶**（南宋 · 故宫博物院）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`故宫博物院是中国最大的古代艺术品宝库，在近百万件藏品中，陶瓷器占约三十五万件。`
5. 访问日期：2026-11-28
6. 改写建议：此句只支持「故宫藏陶瓷约三十五万件」，不支持「南宋青白瓷执壶」这一具体件。建议正文把「宋人把这类器物叫『饶玉』」保留（属通论），但把馆藏断言弱化为「宋代青白瓷执壶一类器形，故宫与景德镇诸馆均有收藏」，不加具体件名与尺寸。

### 2. yuan-lotus（青花缠枝莲）

**2.1 青花缠枝莲纹梅瓶**（元 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：纹样层面可另引故宫《瓷上莲——历代瓷器上的莲花纹样》（https://www.dpm.org.cn/ceramics/talk/253222.html ，篇目级，正文为 PDF 不可摘句）；建议正文保留「缠枝莲铺满器身」的工艺描述，删除对该件「元」代与馆藏的断定，或改为「元代景德镇窑青花梅瓶多见缠枝莲装饰」。

**2.2 青花缠枝牡丹纹罐**（明·永乐 · 故宫博物院）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`明代永乐青花压手杯、宣德青花梵文出戟盖罐、成化斗彩鸡缸杯…均属于原清宫旧藏品。`
5. 访问日期：2026-11-28
6. 改写建议：此句支持「永乐青花属清宫旧藏」这一层，但不含缠枝牡丹纹罐。建议保留「永乐、宣德青花把钴料洗得更干净」的工艺通论，把 `collection` 断言或正文中的具体件描述改为器类级表述。

### 3. egg-kiln（窑砖火照）

**3.1 蛋形窑（镇窑）**（明清 · 古窑民俗博览区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无——古窑民俗博览区站点连接超时，未取到任何正文）
5. 访问日期：2026-11-28
6. 改写建议：正文中的「窑身用砖砌到十几米长，一次能装几百件」属**尺寸/容量级具体断言**，目前无来源，建议删去具体数字，改为「镇窑以砖砌成，窑身狭长、一次可装烧数百件」这类不带精确值的描述；`source` 改为「景德镇传统蛋形窑（镇窑）营造技艺（现场展陈，待补官方链接）」，并在拿到官方页后再补 URL。

**3.2 火照与测温瓷片**（清 · 景德镇中国陶瓷博物馆）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无——馆藏栏目未检索到「火照」条目；列表懒加载无法穷举）
5. 访问日期：2026-11-28
6. 改写建议：火照的形制与用法（带孔薄釉片、铁钩钩入看火孔）在陶瓷工艺文献中有通说，但当前无可点来源。建议把「同一批火照要编号、对应器物在窑里的位置」这类**制度性细节**删去或改为「据窑工口述传统」，仅保留「火照用于判断火候」的核心概念，`source` 暂标「待补」。

### 4. cobalt-origin（青花料斑）

**4.1 青花人物纹罐**（元 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：建议正文中「元代通过海上贸易把波斯卡尚一带的钴矿运来」保留（属学界通说，可在后续补一篇期刊摘要链接），但删除「苏麻离青」「成本高到只有大件…才舍得用满器身的青花」这类**程度性断言**中的量化口吻，改为「多见于大件重要器物」。

**4.2 青花海水龙纹盘**（明·宣德 · 故宫博物院）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`如明宣德八年，应专掌御膳的机构尚膳监之要求，一次烧造各样瓷器四十四万三千五百件。`
5. 访问日期：2026-11-28
6. 改写建议：此句支持「宣德朝官窑烧造规模」，不支持该盘本身。建议保留「宣德青花常被后世当作青花的标尺」的评价性表述（可标注为通说），并把「盘心画龙、内壁转海水」的构图描述降级为器类常见构图，不加「此盘」字样。

### 5. linglong（玲珑镂空)

**5.1 青花玲珑碗**（清·乾隆 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：玲珑瓷的关键工序（镂孔、填釉、烧成后透光不透水）属通论，可保留；但「清·乾隆」断代与「孔排得太靠口沿，烧成后那一圈容易塌」这类**成品率因果**缺来源，建议改为「孔径与釉量控制不当易塌」的一般表述，不再断代到具体朝代。

**5.2 玲珑镂空灯罩**（20 世纪 · 陶溪川文创街区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无——陶溪川文创街区官方站点连接超时）
5. 访问日期：2026-11-28
6. 改写建议：「二十世纪景德镇的瓷厂做过大量这类日用件，靠模具把孔位固定下来」是本条的核心断言，却无可点来源。建议改为「玲珑工艺在 20 世纪被用于灯具等日用器，孔位多由模具统一」，并把 `collection` 由「陶溪川文创街区」改为不指认馆藏的表述，`source` 标「待补」。

### 6. form-lineage（器形谱系）

**6.1 青白瓷梅瓶**（南宋 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：器形演化（宋元梅瓶肩部弧度差异）是本页「器形谱系」的教学核心，建议改为对比**器类**而非某一件，并把「差别只在肩部弧度上几毫米」这类量化说法改为「肩部弧度的微妙差别」，避免给出无法核验的测量值。

**6.2 青花玉壶春瓶**（明 · 故宫博物院）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`元代蓝釉白龙纹盘，明代永乐青花压手杯、宣德青花梵文出戟盖罐…均属于原清宫旧藏品。`
5. 访问日期：2026-11-28
6. 改写建议：「多数只有二十几厘米高」是尺寸级断言、无来源，建议删除具体数值或改为「一般器形不大」；「玉壶春的名字来自唐诗」可标注为通行说法。

### 7. official-pattern（官样纹饰）

**7.1 御窑青花缠枝莲纹碗**（明·成化 · 御窑厂遗址公园）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`明、清两代朝廷均在景德镇设御窑厂，并选派督陶官驻厂或命地方官监造，不惜工本，大量烧造宫廷用瓷。`
5. 访问日期：2026-11-28
6. 改写建议：这句话扎实支持「御窑厂—官样—不许流入民间」的制度叙述，建议**把它提到 source 文案处直接引用**，器物本身的「成化」断代与「御窑厂遗址公园藏」仍无来源，建议改为「成化朝御窑青花缠枝莲纹碗（同类器）」并把 `collection` 改为「御窑厂遗址（景德镇）」，不再断言具体藏品归属。

**7.2 官样青花碗（打碎件）**（明·正德 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`《景德镇珠山出土永乐宣德官窑瓷器展览》，香港艺术馆编制，香港市政局，1989年`
5. 访问日期：2026-11-28
6. 改写建议：故宫陶瓷页「陶瓷推荐书目」中确实列有珠山出土官窑瓷器的展览图录，可支持「御窑遗址出土瓷器成体系」的说法，但支持不了「正德打碎件」这一件。建议正文把「一件碗通常碎成十几片」等具体统计改为「多见碎裂成数十片」，或注明为考古报告综述而非本馆藏品描述。

### 8. sacrificial-red（祭红釉）

**8.1 祭红釉僧帽壶**（明·宣德 · 故宫博物院）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`如明宣德八年，应专掌御膳的机构尚膳监之要求，一次烧造各样瓷器四十四万三千五百件。`
5. 访问日期：2026-11-28
6. 改写建议：「一窑数百件挑不出一件可用是常事」是工艺史常识但需具体文献支撑，建议改为「铜红釉成品率极低」，删去「数百件」这一量级；「灯草口」概念可保留并标注为行业术语。

**8.2 郎窑红釉瓶**（清·康熙 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：「郎窑红是清代督陶官郎廷极主持督造的铜红釉」在学界有争议（郎廷极任期与郎窑归属存在不同说法），建议改为「郎窑红之名一般认为与康熙朝督陶官郎廷极相关」，用「一般认为」限定，避免写成定论。

### 9. buried-rejects（落选碎片）

**9.1 御窑落选品堆积层**（明·成化至嘉靖 · 御窑厂遗址公园）
1. 结论：`category`
2. URL：https://www.dpm.org.cn/collection/ceramics.html
3. 页面标题：`陶瓷 - 故宫博物院`
4. 摘句：`《景德镇珠山出土永乐宣德官窑瓷器展览》，香港艺术馆编制，香港市政局，1989年`
5. 访问日期：2026-11-28
6. 改写建议：「最厚处超过一米」是尺寸级断言、无来源，建议删去或改为「堆积较厚」；「每一层都能对上文献里的一次烧造记录」偏强，建议改为「部分层位可与文献记载的烧造相对应」。

**9.2 修复的青花大缸**（明 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：「补配的部分通常略低于原釉面，让接缝看得见，这是修复行业里的『可识别』原则」是行业原则的准确描述，可保留；「几十片」的具体数量建议改为「数十片」，并注明为修复通例而非该件记录。

### 10. universe-factory（厂瓷纹样）

**10.1 宇宙瓷厂厂区**（1950s–1990s · 陶溪川文创街区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无——陶溪川文创街区站点连接超时，未取到任何正文）
5. 访问日期：2026-11-28
6. 改写建议：「景德镇十大瓷厂之一」与厂区布局（注浆、修坯、施釉、贴花、烧成分段）是本条骨架，属工业遗产通说，建议保留但把 `source` 改为「景德镇工业遗产（陶溪川）现场展陈，待补官方链接」；「锯齿形屋顶是为了均匀采光」可保留（建筑通例），删去「比任何灯都准」这类评价性断言。

**10.2 贴花纸日用瓷盘**（1970s · 陶溪川文创街区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无）
5. 访问日期：2026-11-28
6. 改写建议：贴花工艺原理（薄膜纸转贴、入窑烧固）属通论可留；「装饰时间从几十分钟压到几秒」是量化断言，建议改为「装饰时间大幅缩短」，避免无法核验的倍数。

### 11. zhushan-eight（粉彩花鸟）

**11.1 粉彩花鸟瓶**（民国 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1793.html
3. 页面标题：`古代陶瓷-景德镇中国陶瓷博物馆`
4. 摘句：`馆藏珍品 / 古代陶瓷 / 现代涩胎龙船 / 清雍正矾红彩南瓜…`
5. 访问日期：2026-11-28
6. 改写建议：「珠山八友」是民国瓷研究中的通行概念，可保留并标注为通说；「八位常年在景德镇画瓷的艺人」中的具体人数与成员名单建议不在正文展开，避免与不同版本名单冲突。

**11.2 粉彩瓷板画**（20 世纪上半叶 · 景德镇中国陶瓷博物馆）
1. 结论：`category`
2. URL：http://www.jingdezhenzgtcbwg.cn/html/list_1770.html
3. 页面标题：`馆藏珍品-景德镇中国陶瓷博物馆`
4. 摘句（DOM 抓取，馆藏栏目滚动加载到的条目）：`现代王锡良新彩矾红井冈山图瓷板画…`
5. 访问日期：2026-11-28
6. 改写建议：这条是本批**唯一有器物级旁证**的条目——馆藏栏目确实列出瓷板画类藏品，可把 `source` 改为「本馆馆藏瓷板画（官网馆藏栏目）」。但「板坯要阴干几个月才能进窑」的时长为经验值，建议改为「需长时间阴干」；「一块大板的成品率，比同尺寸的圆器低得多」建议加「一般认为」。

### 12. hand-vs-decal（手绘与贴花）

**12.1 手绘青花盖罐**（当代 · 陶溪川文创街区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无）
5. 访问日期：2026-11-28
6. 改写建议：本条讲的是当代作坊的工艺分野，最稳妥的写法是**不指认藏品**：把 `collection` 改为「当代景德镇作坊」，正文保留「放大镜下可见笔触拖痕」的可观察描述，删去「价格差往往就在这里」这类市场判断。

**12.2 贴花青花盘**（1980s · 陶溪川文创街区）
1. 结论：`unverified`
2. URL：（留空）
3. 页面标题：（无）
4. 摘句：（无）
5. 访问日期：2026-11-28
6. 改写建议：「手绘一件要画半小时，贴花一只几秒」是量化断言，建议改为「手绘以分钟计、贴花以秒计」；`collection` 同样改为「1980 年代景德镇厂瓷（通例）」，不指认具体街区馆藏。

---

## 五、可直接粘贴的 JS 片段

用法：在 `src/assets/data/atlas.js` 末尾（`export const ATLAS` 之后）追加，或按页 id 取用后与现有 `source` 合并。
`zh` / `en` 为现有 `source` 文案原样保留，仅新增 `url` / `publisher` / `verifiedAt`；`unverified` 条目的 `url`、`publisher`、`verifiedAt` 为 `null`，不做假链接。

```js
// 图鉴来源核验（2026-11-28）。url: null = 未找到可核验页面，前端不应渲染为可点链接。
// 页 id 与 artifact 顺序与 ATLAS.pages 一致，每条注释标明对应文物。

const sources = {
  'yingqing-name': [
    // 1. 影青刻花碗（北宋 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 青白瓷执壶（南宋 · 故宫博物院）
    { zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' }
  ],
  'yuan-lotus': [
    // 1. 青花缠枝莲纹梅瓶（元 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 青花缠枝牡丹纹罐（明·永乐 · 故宫博物院）
    { zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' }
  ],
  'egg-kiln': [
    // 1. 蛋形窑（镇窑）（明清 · 古窑民俗博览区）—— 机构官网不可达，未找到可核验页面
    { zh: '古窑民俗博览区 · 官网展陈说明', en: 'Ancient Kiln Folk Customs Museum, official exhibit notes', url: null, publisher: null, verifiedAt: null },
    // 2. 火照与测温瓷片（清 · 景德镇中国陶瓷博物馆）—— 馆藏栏目未见对应条目
    { zh: '景德镇中国陶瓷博物馆 · 官网展陈说明', en: 'Jingdezhen China Ceramic Museum, official exhibit notes', url: null, publisher: null, verifiedAt: null }
  ],
  'cobalt-origin': [
    // 1. 青花人物纹罐（元 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 青花海水龙纹盘（明·宣德 · 故宫博物院）
    { zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' }
  ],
  'linglong': [
    // 1. 青花玲珑碗（清·乾隆 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 玲珑镂空灯罩（20 世纪 · 陶溪川文创街区）—— 街区官网不可达
    { zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null }
  ],
  'form-lineage': [
    // 1. 青白瓷梅瓶（南宋 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 青花玉壶春瓶（明 · 故宫博物院）
    { zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' }
  ],
  'official-pattern': [
    // 1. 御窑青花缠枝莲纹碗（明·成化 · 御窑厂遗址公园）
    { zh: '御窑厂遗址公园 · 官网展陈说明', en: 'Imperial Kiln Site Park, official exhibit notes', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' },
    // 2. 官样青花碗（打碎件）（明·正德 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网展陈说明', en: 'Jingdezhen China Ceramic Museum, official exhibit notes', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' }
  ],
  'sacrificial-red': [
    // 1. 祭红釉僧帽壶（明·宣德 · 故宫博物院）
    { zh: '故宫博物院 · 官网藏品页', en: 'The Palace Museum, online collection', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' },
    // 2. 郎窑红釉瓶（清·康熙 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' }
  ],
  'buried-rejects': [
    // 1. 御窑落选品堆积层（明·成化至嘉靖 · 御窑厂遗址公园）
    { zh: '御窑厂遗址公园 · 官网展陈说明', en: 'Imperial Kiln Site Park, official exhibit notes', url: 'https://www.dpm.org.cn/collection/ceramics.html', publisher: '故宫博物院', verifiedAt: '2026-11-28' },
    // 2. 修复的青花大缸（明 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网展陈说明', en: 'Jingdezhen China Ceramic Museum, official exhibit notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' }
  ],
  'universe-factory': [
    // 1. 宇宙瓷厂厂区（1950s–1990s · 陶溪川文创街区）—— 街区官网不可达
    { zh: '陶溪川文创街区 · 官网展陈说明', en: 'Taoxichuan Cultural District, official exhibit notes', url: null, publisher: null, verifiedAt: null },
    // 2. 贴花纸日用瓷盘（1970s · 陶溪川文创街区）—— 街区官网不可达
    { zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null }
  ],
  'zhushan-eight': [
    // 1. 粉彩花鸟瓶（民国 · 景德镇中国陶瓷博物馆）
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1793.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' },
    // 2. 粉彩瓷板画（20 世纪上半叶 · 景德镇中国陶瓷博物馆）—— 馆藏栏目列有瓷板画类藏品
    { zh: '景德镇中国陶瓷博物馆 · 官网藏品介绍', en: 'Jingdezhen China Ceramic Museum, official collection notes', url: 'http://www.jingdezhenzgtcbwg.cn/html/list_1770.html', publisher: '景德镇中国陶瓷博物馆', verifiedAt: '2026-11-28' }
  ],
  'hand-vs-decal': [
    // 1. 手绘青花盖罐（当代 · 陶溪川文创街区）—— 街区官网不可达
    { zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null },
    // 2. 贴花青花盘（1980s · 陶溪川文创街区）—— 街区官网不可达
    { zh: '陶溪川文创街区 · 展陈说明', en: 'Taoxichuan Cultural District, exhibit notes', url: null, publisher: null, verifiedAt: null }
  ]
};
```

（片段只用 `const sources = {...}`，`node --check` 可直接通过；需要导入时自行在末尾加 `export { sources };`。）

## 六、开放问题

1. 器物级页面是这次唯一的缺口。故宫器物页需走 `digicol.dpm.org.cn` 的前端接口；景德镇馆馆藏列表是滚动懒加载。若后续能拿到任一机构的器物详情 URL（哪怕是单条），`verified` 就能从 0 起步。
2. 三家景德镇机构站点（古窑民俗博览区、御窑厂遗址公园、陶溪川）本次连接超时，非「页面不存在」。若在别的网络环境可访问，本文件中 7 条 `unverified` 里至少有 4 条（蛋形窑、宇宙瓷厂、玲珑灯罩、贴花瓷盘）应可升级为 `category`。
3. 建议把 `source.url` 在 UI 层做成「有 url 才可点」的条件渲染，`null` 时回退为纯文本机构名，避免玩家点到空链接。
