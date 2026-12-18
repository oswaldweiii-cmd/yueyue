// 月岳：AI 檢查行程（每人每月 5 次）
// 1. 用使用者的登入憑證確認是誰  2. 扣一次本月額度  3. 把 App 算好的路線、時程、人數、交通交給 Claude  4. 回傳精簡結論
// 金鑰：ANTHROPIC_API_KEY 由專案擁有者自己設定在 Edge Function Secrets；SUPABASE_* 由 Supabase 自動提供。程式碼裡沒有任何金鑰。
// 部署時請關掉「Verify JWT」：瀏覽器的預檢請求沒有登入憑證，身分改由下面的 getUser 檢查。
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOW = ['https://oswaldweiii-cmd.github.io', 'capacitor://localhost', 'http://localhost'];
const LIMIT = 5;
const MODEL = 'claude-haiku-5-5';

// 已整理的規定（2026-12 查核，來源見 supabase/rules.md）。標「待查證」的，AI 只能說「建議先向管理處確認」。
const COMMON = [
  '多數百岳路線同時在國家公園生態保護區和山地管制區內：除了入園證，還要另外向警政署申請入山證（台灣登山申請一站式服務網可以一起送）｜已查證',
  '入山入園證出發前印出來帶在身上，登山口和沿途會查核｜已查證',
];
const RULES: Record<string, string[]> = {
  '雪霸': [
    '入園證：進入生態保護區（含志佳陽線、雪山、大霸、聖稜線、武陵四秀）要先在一站式服務網申請入園許可｜已查證',
    '申請時間：入園日前 2 個月到前 5 天｜已查證',
    '申請異動：送出後原則不接受異動，要改就取消並在入園日前 5 日重新申請；領隊無法前往要在入園日前 3 日提交領隊異動申請書｜已查證',
    '入山證：台中市和平區已解除山地管制，志佳陽免辦入山證｜待查證',
    '領隊是否需要 BLS／CPR 證照：尚未查到正式規定｜待查證',
  ],
  '玉山': [
    '玉山主峰線（排雲山莊、圓峰、單攻）都要抽籤：單攻每日限 60 人，排雲山莊床位有限，假日中籤率很低｜已查證',
    '排雲山莊申請：入園日前 2 個月到前 1 個月送件，入園日前 1 個月下午抽籤，沒中可候補到入園前 5 天｜待查證',
    '入園當天要在排雲管理站查核入園證，塔塔加小隊繳交入山證加入園證一份，另一份帶在身上｜已查證',
    '住圓峰的隊伍：全隊沒在 12:00–14:00 到排雲山莊，一律折返下山｜已查證',
    '每年 2 月可能是靜山期，暫停玉山主峰、群峰線入園｜待查證',
  ],
  '太魯閣': [
    '奇萊、南湖、北一段、北二段、閂山鈴鳴、畢祿羊頭縱走等路線：入園日前 2 個月到前 5 天下午 3 點前申請｜已查證',
    '羊頭山、畢祿山單攻：入園日前 2 個月到前 3 天下午 3 點前申請｜已查證',
    '每隊最多 12 人；核准後日期和人員不能換或加，只能取消，加人要另外申請｜已查證',
    '取得入園許可後，要另外向警政署或轄區警察單位申請入山證｜已查證',
    '雪季（約 12 月底到 2 月）進生態保護區要附登山安全計畫書、雪季安全切結書，並帶雪地重裝；審查約 5–7 個工作天｜待查證',
    '颱風或地震時會停止入園、已核發的許可作廢，出發前確認是否開放｜已查證',
  ],
};
// 不在國家公園、但有特別規定的路線（用經過的山或路線名稱判斷）
const SPECIAL: [RegExp, string[]][] = [
  [/嘉明湖|向陽山|三叉山/, [
    '嘉明湖國家步道由林業及自然保育署管理，住山屋要另外申請；單日往返入山前 30 天到前 1 天線上申請｜已查證',
    '嘉明湖單日往返：凌晨 3 點後入山、下午 5 點前離山；上午 10 點沒到嘉明湖山屋或中午 12 點沒到嘉明湖建議原路折返｜已查證',
    '嘉明湖國家步道一樣要向警政署申請入山證｜已查證',
  ]],
];

const SYSTEM = `你是台灣高山的行前顧問，幫使用者檢查一趟已經排好的登山行程。語氣像有經驗的山友：直接、具體、溫和，繁體中文。
規則：
1. 距離、爬升、時間、日落都用資料裡算好的數字，不要自己重算或編數字。
2. 規定只能引用「規則」裡的內容；標「待查證」的要說「建議先向管理處確認」。規則裡沒有的，只能提醒「出發前查清楚入山入園規定」，不能自己編規定或截止日。\n7. 先算出發日距離今天幾天：已經超過申請截止（例如只剩 4 天但要 5 天前申請），要第一條就講。
3. 找出真正會影響成行或安全的事（例如：摸黑、天數不夠、雪季裝備、多人裡有人比較慢、搭車到登山口的接駁、去回不同登山口、前一晚住宿、留守人）。已經沒問題的不要列。
4. 最多 3 條 missing，每條一句話，說清楚怎麼補。
5. 只輸出 JSON，不要其他文字：
{"verdict":"可以去|要注意|不建議","summary":"一句話總結（20 字內）","missing":[{"what":"缺什麼（8 字內）","fix":"怎麼補（25 字內）"}]}
6. 每條要短，像朋友傳訊息提醒，不要重複資料裡的數字。`;

const clip = (s: unknown, n: number) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  // 超過字數：在最後一個句讀處截斷，不留半句話
  const cut = t.slice(0, n);
  const i = Math.max(...['。', '；', '，', '！', '？'].map((c) => cut.lastIndexOf(c)));
  return i >= n * 0.4 ? cut.slice(0, i) + '。' : cut.slice(0, n - 1) + '…';
};

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') || '';
  const cors = {
    'Access-Control-Allow-Origin': ALLOW.includes(origin) ? origin : ALLOW[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { error: 'method' });

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { error: 'login' });
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY') || '';
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  try { const ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); key = ks['default'] || Object.values(ks)[0] as string || key; } catch (_) { /* 用舊版的 */ }
  if (!key || !apiKey) return out(500, { error: 'config' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u?.user) return out(401, { error: 'login' });
  const uid = u.user.id;

  // 資料：App 算好的行程摘要，限制大小
  let facts: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8000) return out(413, { error: 'big' });
    facts = JSON.parse(raw)?.facts;
    if (!facts || typeof facts !== 'object') throw new Error('x');
  } catch (_) { return out(400, { error: 'bad' }); }

  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const { data: used, error: te } = await admin.rpc('yy_ai_take', { p_uid: uid, p_month: month, p_lim: LIMIT });
  if (te) return out(500, { error: 'quota' });
  if (used === -1) return out(429, { error: 'limit', left: 0 });

  const parks = Array.isArray(facts.parks) ? (facts.parks as unknown[]).map(String) : [];
  const rules = [...COMMON.map((r) => '共通｜' + r), ...parks.flatMap((p) => (RULES[p] || []).map((r) => p + '｜' + r))];
  const hay = JSON.stringify([facts['路線'], facts['經過百岳']]);
  for (const [re, rs] of SPECIAL) if (re.test(hay)) rules.push(...rs.map((r) => '特別｜' + r));
  // 季節性規定：依出發日判斷，算好再給 AI，不讓它自己推日期
  const mo = +(String(facts['日期'] || '').match(/^\d{4}-(\d{2})/)?.[1] || 0);
  if (parks.includes('雪霸')) rules.push(mo >= 1 && mo <= 3 ? '雪霸｜這趟在雪季管理期（1/1–3/31）內：全員要會用雪地裝備，領隊要交雪攀裝備及技術自我檢查表｜已查證' : '雪霸｜這趟不在雪季管理期（1/1–3/31）內，不用提雪季規定');
  const toMin = (v: unknown) => { const m = String(v || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : NaN; };
  const spare = toMin(facts['日落']) - toMin(facts['回到']);
  if (spare >= 60) rules.push('時間｜這趟在日落前約 ' + Math.floor(spare / 60) + ' 小時就回到登山口，時間寬裕，不要把時間或摸黑列成缺少的東西｜已查證');
  if (parks.includes('太魯閣') && !(mo === 12 || mo <= 2)) rules.push('太魯閣｜這趟不在雪季，不用提雪季規定');
  const user = '今天：' + new Date().toISOString().slice(0, 10) + '\n規則：\n' + (rules.length ? rules.join('\n') : '（沒有已整理的規則）') + '\n\n行程資料：\n' + JSON.stringify(facts);

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, thinking: { type: 'disabled' }, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) throw new Error('api ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    const text = (j.content || []).map((c: { text?: string }) => c.text || '').join('');
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('nojson ' + j.stop_reason + ' ' + JSON.stringify((j.content || []).map((c: { type?: string }) => c.type)) + ' ' + text.slice(0, 120));
    const a = JSON.parse(m[0]);
    const ai = {
      verdict: ['可以去', '要注意', '不建議'].includes(a.verdict) ? a.verdict : '要注意',
      summary: clip(a.summary, 40),
      missing: (Array.isArray(a.missing) ? a.missing : []).slice(0, 3).map((x: { what?: string; fix?: string }) => ({ what: clip(x.what, 16), fix: clip(x.fix, 60) })).filter((x: { what: string }) => x.what),
    };
    return out(200, { ok: true, ai, left: Math.max(0, LIMIT - used) });
  } catch (e) {
    await admin.rpc('yy_ai_give', { p_uid: uid, p_month: month });
    console.error(String(e));
    // 只回傳 Anthropic 的錯誤類型與訊息（不含金鑰），方便判斷是額度、模型還是金鑰的問題
    return out(502, { error: 'ai', detail: clip(String(e).replace(/sk-ant-[\w-]+/g, '[key]'), 240) });
  }
});
