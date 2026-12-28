/* 月岳離線快取：第一次有網路打開時把整個 App 存進手機，山上沒網路也能開 */
const V='yy-v56';
const CINE='yy-cine-2'; // 排行程的地形圖磚：看過才存，改版不用重抓；最多留 1200 張
/* 檔案清單和指紋由 tools/swlist.mjs 產生（npm run sync 會自動跑），不要手改 */
const CORE=/*LIST*/{
"lit.jpg":"1a7b3e97e7e118ab",
"veil.jpg":"1346c1369a1a0e16",
"manifest.webmanifest":"11996ad31c6fc834",
"legal.html":"7227a810386af622",
"others.json":"72706abba8fee31b",
"icon-180.png":"9d02bc41ec40ac53",
"icon-192.png":"001da08aa15dfce2",
"icon-512.png":"4ac5a79e4dd435c5",
"tiles/index.json":"f37070de8606738d",
"tiles/l0_4.jpg":"2172c6d89b59806f",
"tiles/l0_5.jpg":"ed8f7f0a0c3eaf84",
"tiles/l0_6.jpg":"f9daa7ab0b1dc6bb",
"tiles/l0_7.jpg":"040ea7a18b3ec01c",
"tiles/l0_8.jpg":"10ec60905fb25079",
"tiles/l0_9.jpg":"4600003784c2cf5b",
"tiles/l1_3.jpg":"59e8ba169c2f809c",
"tiles/l1_4.jpg":"9b67e7f0aec5a8f6",
"tiles/l1_5.jpg":"3307b24de1294d67",
"tiles/l1_6.jpg":"3df6f705351ac2de",
"tiles/l1_7.jpg":"fba5b822c1e0716a",
"tiles/l1_8.jpg":"51f61e3fe237a503",
"tiles/l1_9.jpg":"7de55b90f1c452d9",
"tiles/l2_1.jpg":"6a7f36a9b5cbdf20",
"tiles/l2_10.jpg":"cd16fb406b3ce2cf",
"tiles/l2_11.jpg":"dc7c78b6f3eaf474",
"tiles/l2_2.jpg":"450447b04bf779a6",
"tiles/l2_3.jpg":"b7a37470c3b3a736",
"tiles/l2_4.jpg":"834e2fef21de9a39",
"tiles/l2_5.jpg":"79c8d7e62583ed67",
"tiles/l2_6.jpg":"9f35c3e203d24189",
"tiles/l2_7.jpg":"c5ca9b4fa42425ed",
"tiles/l2_8.jpg":"7bca81c1fdab05f6",
"tiles/l2_9.jpg":"9add227b33c343a7",
"tiles/l3_0.jpg":"f7235447b83c0804",
"tiles/l3_1.jpg":"2923cc5506773937",
"tiles/l3_2.jpg":"904b7bd534e45220",
"tiles/l3_3.jpg":"940ae91706f3cb38",
"tiles/l3_4.jpg":"5d64a8d436a7f4e5",
"tiles/l3_5.jpg":"66701f526966e0a1",
"tiles/l3_6.jpg":"21c67b4392528a2e",
"tiles/l3_7.jpg":"7cc89823fb340e4b",
"tiles/l3_8.jpg":"a7ace12535f7218d",
"tiles/l3_9.jpg":"ba8bc02009b54efe",
"tiles/l4_0.jpg":"38e3c74cfd76a9fb",
"tiles/l4_1.jpg":"7105f456465c2fe8",
"tiles/l4_10.jpg":"54e3572fd72727e7",
"tiles/l4_11.jpg":"fae07a2c8f351bab",
"tiles/l4_2.jpg":"587fcda1b7bc7f95",
"tiles/l4_3.jpg":"c7186d483364ef45",
"tiles/l4_4.jpg":"a36845d64b48efd8",
"tiles/l4_5.jpg":"b58323f2caeb8eb4",
"tiles/l4_6.jpg":"ba16dc63df32ba32",
"tiles/l4_7.jpg":"4dee4411f212223b",
"tiles/l4_8.jpg":"39ac0b673f2c62fb",
"tiles/l5_0.jpg":"f1a7061723fc1685",
"tiles/l5_1.jpg":"e6eee92d479a27eb",
"tiles/l5_11.jpg":"b2385a6e7437875b",
"tiles/l5_2.jpg":"4f44f2044c7075c0",
"tiles/l5_3.jpg":"40147fd97d7cb5ea",
"tiles/l5_4.jpg":"bbe35c8b1d5ce4b7",
"tiles/l6_1.jpg":"1355191f7332f8e3",
"tiles/v0_4.jpg":"a4d3fc8515b3e96a",
"tiles/v0_5.jpg":"48ad4bb34a16962d",
"tiles/v0_6.jpg":"83805a8a8bf8cbe3",
"tiles/v0_7.jpg":"d82f25fc6ed13cef",
"tiles/v0_8.jpg":"210d2aa7422359df",
"tiles/v0_9.jpg":"34211b49f0307e85",
"tiles/v1_3.jpg":"b80e8fc6b8ff0565",
"tiles/v1_4.jpg":"f8713fe1151bd06a",
"tiles/v1_5.jpg":"bde83f12431d4c5d",
"tiles/v1_6.jpg":"8d4bed95b8fdd30c",
"tiles/v1_7.jpg":"8e320640f91da75d",
"tiles/v1_8.jpg":"c83c3c311ae6fe45",
"tiles/v1_9.jpg":"5b15994f2183d9e3",
"tiles/v2_1.jpg":"5713952afa57765c",
"tiles/v2_10.jpg":"c838e081f6d30cab",
"tiles/v2_11.jpg":"b2e7700d6188ff63",
"tiles/v2_2.jpg":"362b17d022456549",
"tiles/v2_3.jpg":"bb6a22e2eba5a49d",
"tiles/v2_4.jpg":"1f220ba385129a36",
"tiles/v2_5.jpg":"14e0ae430551ff18",
"tiles/v2_6.jpg":"c0e2f80ed7402959",
"tiles/v2_7.jpg":"4a9205ec4b2c3c1e",
"tiles/v2_8.jpg":"9efa0c582769a91a",
"tiles/v2_9.jpg":"72dcad0bc4ce82ba",
"tiles/v3_0.jpg":"d6ada22b5cb5d7ed",
"tiles/v3_1.jpg":"6113fade018f706b",
"tiles/v3_2.jpg":"77c556996aee34b0",
"tiles/v3_3.jpg":"bbfb3291dc980c70",
"tiles/v3_4.jpg":"ca9402a7c81bd4ef",
"tiles/v3_5.jpg":"93ec9a4444509986",
"tiles/v3_6.jpg":"fffb4556ca419433",
"tiles/v3_7.jpg":"5ab64bcab7aa47e4",
"tiles/v3_8.jpg":"3da00a2761d243ac",
"tiles/v3_9.jpg":"1c4025da5dd5f01d",
"tiles/v4_0.jpg":"ed31d6fce87e4917",
"tiles/v4_1.jpg":"1e07946d71c8ba77",
"tiles/v4_10.jpg":"e2f59362bf2b9cb9",
"tiles/v4_11.jpg":"4c0d9f177dbec40d",
"tiles/v4_2.jpg":"2b8df6aba400febb",
"tiles/v4_3.jpg":"5153a23de4dbf6cd",
"tiles/v4_4.jpg":"994c0a428c427826",
"tiles/v4_5.jpg":"2559acc1fed38604",
"tiles/v4_6.jpg":"3b33ec89371936ed",
"tiles/v4_7.jpg":"7f7776ba86e735ae",
"tiles/v4_8.jpg":"97c78eb5a63d626a",
"tiles/v5_0.jpg":"1ed30d9c3a945c85",
"tiles/v5_1.jpg":"7f10679520c84c94",
"tiles/v5_11.jpg":"9d3afbe6c7dcad99",
"tiles/v5_2.jpg":"045b5e0317f8762f",
"tiles/v5_3.jpg":"3c5241e078b81141",
"tiles/v5_4.jpg":"e3986e314ac9618b",
"tiles/v6_1.jpg":"a9dd04cab4aadbf8",
"lib/supabase-2.99.3.js":"588fb53d9380e3cb",
"lib/maplibre-4.7.1.js":"e877fe22fdfac649",
"lib/maplibre-4.7.1.css":"576b085fdd9487a6",
"lib/contour-0.2.0.js":"1d033eb2af0a08da"}/*END*/;
const LAZY=/*LAZY*/{
"trails.json":"7476f9f5eb542682",
"lib/three-0.170.0.js":"08fd7545d13d2c7f",
"lib/deer-1.js":"08f7ee46ab95c13c",
"lib/deer-room-1.js":"a8429faaaeda366d",
"lib/deer-map-1.js":"0b3e6b3a0eca29e4"}/*END2*/; // 用到才下載；更新時沒變就沿用
const FONT='https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600;700;900&family=Noto+Sans+TC:wght@400;500;700&family=JetBrains+Mono:wght@500;700&display=swap';
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');
/* 從舊版的快取找同一個檔案，內容指紋一樣才沿用 */
async function reuse(c,olds,u,h){for(const o of olds){try{const r=await o.match(u);if(r&&r.ok&&await sha(await r.clone().arrayBuffer())===h){await c.put(u,r);return true}}catch(e){}}return false}
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V),olds=[];for(const k of await caches.keys())if(k!==V&&k!==CINE)olds.push(await caches.open(k));
  const get=async u=>{const r=await fetch(new Request(u,{cache:'no-cache'}));if(!r.ok)throw new Error(u);await c.put(u,r)};
  // 頁面本體一定抓最新的；其他檔案沒變就沿用手機裡的，有變才下載
  await get('./');{const r=await c.match('./');await c.put('index.html',r)}
  // 地圖圖磚單張失敗不會讓整個離線安裝失敗（之後用到時會再補）
  const all=Object.entries(CORE),isTile=u=>/(^|\/)tiles\/l/.test(u),one=async([u,h])=>{if(!await reuse(c,olds,u,h))await get(u)};
  await Promise.all(all.filter(x=>!isTile(x[0])).map(one));await Promise.allSettled(all.filter(x=>isTile(x[0])).map(one));
  if(olds.length){for(const [u,h] of Object.entries(LAZY))await reuse(c,olds,u,h);
    // 字型檔網址不會變內容，直接搬過來
    for(const o of olds)for(const q of await o.keys())if(/^https:\/\/fonts\.(gstatic|googleapis)\.com\//.test(q.url)&&!await c.match(q)){const r=await o.match(q);if(r)await c.put(q,r)}}
  if(!await c.match(FONT))await c.add(new Request(FONT,{mode:'cors'})).catch(()=>{});self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V&&k!==CINE)await caches.delete(k);await self.clients.claim()})())});
const timeout=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error('slow')),ms))]);
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  // 頁面：先試網路（3 秒內），拿不到就用手機裡的版本 → 有網路時永遠是最新版
  // 只有 App 本體存成 index.html；其他頁面（例如隱私權政策）各存各的，不會蓋掉 App
  const app=u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname);
  if(r.mode==='navigate'||app){const key=app?'index.html':u.origin+u.pathname;
    e.respondWith((async()=>{const c=await caches.open(V);try{const res=await timeout(fetch(r),3000);if(res.ok&&u.origin===location.origin)c.put(key,res.clone());return res}
      catch(err){return (await c.match(key,{ignoreSearch:true}))||(app?await c.match('./'):null)||(await c.match('index.html'))||Response.error()}})());return}
  if(u.origin===location.origin&&/\/tiles\/(cine|dem|peak|osm)\//.test(u.pathname)){e.respondWith((async()=>{const c=await caches.open(CINE),hit=await c.match(r);if(hit)return hit;
    try{const res=await fetch(r);if(res.ok){c.put(r,res.clone()).then(async()=>{if(Math.random()<.04){const ks=await c.keys();for(const k of ks.slice(0,Math.max(0,ks.length-1200)))await c.delete(k)}}).catch(()=>{})}return res}catch(err){return Response.error()}})());return}
  // 其他：地圖圖磚、圖片、程式庫、字體 → 先用手機裡的，沒有才上網抓並存起來
  const cacheable=u.origin===location.origin||/(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
  if(!cacheable)return;
  e.respondWith((async()=>{const c=await caches.open(V),hit=await c.match(r);if(hit){if(/fonts\.googleapis/.test(u.hostname))fetch(r).then(x=>x.ok&&c.put(r,x)).catch(()=>{});return hit}
    try{const res=await (u.origin===location.origin?fetch(r):timeout(fetch(r),8000));if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}catch(err){return Response.error()}})());
});
