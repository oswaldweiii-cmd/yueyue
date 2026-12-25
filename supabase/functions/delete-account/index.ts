// 月岳：刪除帳號（使用者自己按的）
// 1. 用使用者的登入憑證確認是誰  2. 刪掉他雲端照片空間裡的檔案  3. 刪掉帳號（資料表會跟著一起刪）
// 需要的金鑰由 Supabase 自動提供（SUPABASE_URL、SUPABASE_SECRET_KEYS），程式碼裡沒有任何金鑰。
// 部署時請關掉「Verify JWT」：瀏覽器的預檢請求沒有登入憑證，身分改由下面的 getUser 檢查。
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOW = ['https://oswaldweiii-cmd.github.io', 'capacitor://localhost', 'http://localhost'];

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

  // 新版金鑰放在 SUPABASE_SECRET_KEYS（JSON），舊版是 SUPABASE_SERVICE_ROLE_KEY；都由 Supabase 自動提供
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  try { const ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); key = ks['default'] || Object.values(ks)[0] as string || key; } catch (_) { /* 用舊版的 */ }
  if (!key) return out(500, { error: 'config' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u?.user) return out(401, { error: 'login' });
  const uid = u.user.id;

  // 照片：一次最多列 1000 個，刪到空為止
  const bucket = admin.storage.from('photos');
  for (let i = 0; i < 50; i++) {
    const { data: files, error } = await bucket.list(uid, { limit: 1000 });
    if (error) return out(500, { error: 'photos' });
    if (!files || !files.length) break;
    const { error: re } = await bucket.remove(files.map((f) => `${uid}/${f.name}`));
    if (re) return out(500, { error: 'photos' });
  }

  const { error: de } = await admin.auth.admin.deleteUser(uid);
  if (de) return out(500, { error: 'delete' });
  return out(200, { ok: true });
});
