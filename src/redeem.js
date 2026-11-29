// 兑换码（v1.2.4 第 7 项）：明文与奖励全在 public/redeem-codes.json，开发直接改文件。
// 这里只做三件事：拉码表、按码取奖励、把奖励交给 state.applyRedeem 结算。
// public/ 原样发布到站点根，所以这里按站点根取；dev 与 build 都是同一个地址。
const SOURCE = './redeem-codes.json';
const normalize = code => String(code ?? '').trim().toUpperCase();

let catalogPromise = null;

export function parseCatalog(data) {
  const codes = data && typeof data.codes === 'object' && data.codes ? data.codes : {};
  const table = {};
  for (const [raw, entry] of Object.entries(codes)) {
    const key = normalize(raw);
    if (!key || !entry || !Array.isArray(entry.rewards)) continue;
    table[key] = {name: String(entry.name ?? key), rewards: entry.rewards};
  }
  return table;
}

export function loadCatalog(fetcher = globalThis.fetch) {
  if (!catalogPromise) {
    catalogPromise = Promise.resolve(fetcher ? fetcher(SOURCE, {cache: 'no-cache'}) : null)
      .then(res => (res && res.ok ? res.json() : null))
      .then(parseCatalog)
      .catch(() => ({}));
  }
  return catalogPromise;
}

export async function redeemCode(state, code, fetcher) {
  const key = normalize(code);
  if (!key) return {ok: false, reason: '请输入兑换码。'};
  const catalog = await loadCatalog(fetcher);
  const entry = catalog[key];
  if (!entry) return {ok: false, reason: '兑换码无效，请检查有没有输错。'};
  const result = state.applyRedeem(key, entry.rewards);
  return result.ok ? {...result, name: entry.name} : result;
}
