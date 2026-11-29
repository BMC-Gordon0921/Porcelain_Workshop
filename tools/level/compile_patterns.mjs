// 把关卡设计 JSON 编译进运行期数据 src/assets/data/patterns.js。
// 设计稿是唯一真源：改纹样改 JSON，再跑 node tools/level/compile_patterns.mjs [设计稿路径]。
// 不给路径就编 docs/patterns-1.2.4.json；更早的版本传 argv 仍可复现（1.2.1 那份保留不动）。
import {readFileSync, writeFileSync} from 'node:fs';

const SRC = process.argv[2] ?? 'docs/patterns-1.2.4.json';
const OUT = 'src/assets/data/patterns.js';

const raw = JSON.parse(readFileSync(SRC, 'utf8'));
const designs = raw.designs.slice().sort((a, b) => a.scene - b.scene || a.level - b.level);

const problems = [];
for (const d of designs) {
  if (!Array.isArray(d.strokes) || d.strokes.length < 3) problems.push(`${d.id}: strokes < 3`);
  if (!d.name?.zh || !d.task?.zh || !d.hint?.zh) problems.push(`${d.id}: 缺中文文案`);
  if (d.scene < 0 || d.scene > 3 || d.level < 1 || d.level > 3) problems.push(`${d.id}: 页位越界`);
}
if (designs.length !== 12) problems.push(`designs=${designs.length}，应为 12`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const lit = (value) => JSON.stringify(value);
const body = designs.map((d) => ` {
  id: ${lit(d.id)},
  pageId: ${lit(d.pageId)},
  scene: ${d.scene},
  level: ${d.level},
  difficulty: ${Number.isSafeInteger(d.difficulty) ? d.difficulty : 1},
  name: {zh: ${lit(d.name.zh)}, en: ${lit(d.name.en)}},
  customer: {zh: ${lit(d.customer?.zh ?? '')}, en: ${lit(d.customer?.en ?? '')}},
  species: ${lit(d.species ?? 'rabbit')},
  task: {zh: ${lit(d.task.zh)}, en: ${lit(d.task.en)}},
  hint: {zh: ${lit(d.hint.zh)}, en: ${lit(d.hint.en)}},
  // ${d.notes ?? ''}
  strokes: [
${d.strokes.map((s) => `   ${lit(s)}`).join(',\n')}
  ]
 }`).join(',\n');

const file = `// 由 tools/level/compile_patterns.mjs 从 ${SRC} 生成，不要手改。
// 12 单纹样：每单一器形（color 1）+ 主色纹样（color 2），坐标 0-100、x 右 y 下，
// 全部落在泥团超椭圆 |x-50|^4/45^4 + |y-50|^4/45^4 <= 1 内。
// difficulty 1-5 见 docs/关卡设计-1.2.4.md 的 A-F 判据实测表。
export const PATTERNS = [
${body}
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));
export const patternFor = (scene, level) => PATTERNS.find((p) => p.scene === scene && p.level === level) ?? null;
export const patternsOfScene = (scene) => PATTERNS.filter((p) => p.scene === scene);
`;

writeFileSync(OUT, file, 'utf8');
console.log(`PATTERNS ${designs.length} -> ${OUT} (${file.length} chars)`);
