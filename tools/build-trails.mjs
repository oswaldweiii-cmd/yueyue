// 把 index.html 裡的百岳路線軌跡接成一張步道路網，輸出 trails.json（地圖畫路線用）
// 用法：node tools/build-trails.mjs
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = n => { const i = s.indexOf('const ' + n + '='); const j = s.indexOf('\n', i); return eval('(' + s.slice(i + ('const ' + n + '=').length, j).replace(/;\s*$/, '') + ')'); };
const ROUTES = grab('ROUTES');
const T = Math.PI / 180;
const hv = (a, b) => { const dl = (b[0] - a[0]) * T, dn = (b[1] - a[1]) * T, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * T) * Math.cos(b[0] * T) * Math.sin(dn / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(x)); };
const elevAt = (pf, km) => { if (!pf || !pf.length) return null; for (let i = 1; i < pf.length; i++) if (pf[i][0] >= km) { const a = pf[i - 1], b = pf[i], t = (km - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; } return pf[pf.length - 1][1]; };

const nodes = [];            // [lat, lon, ele]
const grid = new Map();      // 約 100m 格子 → node ids
const key = (la, lo) => Math.round(la * 1000) + ',' + Math.round(lo * 1000);
const MERGE = 0.03;          // 30m 內視為同一點
function nodeFor(la, lo, el) {
  const kx = Math.round(la * 1000), ky = Math.round(lo * 1000);
  let best = -1, bd = MERGE;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const id of grid.get((kx + dx) + ',' + (ky + dy)) || []) { const d = hv([la, lo], nodes[id]); if (d < bd) { bd = d; best = id; } }
  if (best >= 0) { if (nodes[best][2] == null && el != null) nodes[best][2] = el; return best; }
  nodes.push([la, lo, el]); const k = key(la, lo); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(nodes.length - 1); return nodes.length - 1;
}
const lines = [];
const seen = new Set();
for (const [k, r] of Object.entries(ROUTES)) {
  const L = r.rline || r.line; if (!L || L.length < 2) continue;
  const sig = L.map(p => p.join()).join(';'); if (seen.has(sig)) continue; seen.add(sig);
  let geo = 0; const cum = [0]; for (let i = 1; i < L.length; i++) { geo += hv(L[i - 1], L[i]); cum.push(geo); }
  const real = +(r.rkm || r.km) || geo, sc = geo ? Math.min(1.6, Math.max(1, real / geo)) : 1;
  const pf = r.rprof || r.prof;
  const ids = L.map((p, i) => nodeFor(+p[0].toFixed(5), +p[1].toFixed(5), pf ? Math.round(elevAt(pf, cum[i] * (real / (geo || 1)))) : null));
  const clean = ids.filter((id, i) => i === 0 || id !== ids[i - 1]);
  if (clean.length > 1) lines.push({ k, n: r.n, s: +sc.toFixed(3), ids: clean });
}
// OSM 步道（tools 外部下載，已含海拔）：只取最高點 ≥700m 的，座標完全相同才合併成同一點
const OSM_FILE = process.env.OSM || '/home/claude/lab/osm/yy_osm_paths.json';
const nRoute = lines.length;
if (fs.existsSync(OSM_FILE)) {
  const W = JSON.parse(fs.readFileSync(OSM_FILE, 'utf8')); const exact = new Map(); let kept = 0;
  for (const w of W) { const g = w[4]; if (g.length < 2) continue; const mx = Math.max(...g.map(p => p[2] || 0)); if (mx < 700) continue;
    const ids = g.map(p => { const k = p[0] + ',' + p[1]; let id = exact.get(k); if (id == null) { nodes.push([p[0], p[1], p[2] >= 0 ? p[2] : null]); id = nodes.length - 1; exact.set(k, id); const gk = key(p[0], p[1]); if (!grid.has(gk)) grid.set(gk, []); grid.get(gk).push(id); } return id; });
    const clean = ids.filter((id, i) => i === 0 || id !== ids[i - 1]); if (clean.length > 1) { lines.push({ n: w[2] || '', s: 1, ids: clean, osm: 1 }); kept++; } }
  console.log('osm ways kept', kept);
}
// 不同路線靠很近（80m 內）但沒接上的地方補連結：點到另一條線段的距離
const links = [], lk = new Set();
const lineOf = new Map(); lines.forEach((l, li) => l.ids.forEach(id => { if (!lineOf.has(id)) lineOf.set(id, new Set()); lineOf.get(id).add(li); }));
const segGrid = new Map();
lines.forEach((l, li) => { for (let i = 1; i < l.ids.length; i++) { const a = nodes[l.ids[i - 1]], b = nodes[l.ids[i]]; const ks = new Set(); for (let t = 0; t <= 4; t++) { const la = a[0] + (b[0] - a[0]) * t / 4, lo = a[1] + (b[1] - a[1]) * t / 4; ks.add(key(la, lo)); } for (const k of ks) { if (!segGrid.has(k)) segGrid.set(k, []); segGrid.get(k).push([li, l.ids[i - 1], l.ids[i]]); } } });
const segDist = (p, a, b) => { const cx = Math.cos(p[0] * T) * 111.32, cy = 110.57; const ax = (a[1] - p[1]) * cx, ay = (a[0] - p[0]) * cy, bx = (b[1] - p[1]) * cx, by = (b[0] - p[0]) * cy; const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; let t = L ? -(ax * dx + ay * dy) / L : 0; t = Math.max(0, Math.min(1, t)); const x = ax + dx * t, y = ay + dy * t; return [Math.hypot(x, y), t]; };
for (let id = 0; id < nodes.length; id++) {
  const p = nodes[id], kx = Math.round(p[0] * 1000), ky = Math.round(p[1] * 1000), mine = lineOf.get(id) || new Set();
  const best = new Map();
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const [li, a, b] of segGrid.get((kx + dx) + ',' + (ky + dy)) || []) {
    if (mine.has(li) || a === id || b === id) continue; if (lines[li].osm && [...mine].every(x => lines[x].osm)) continue; const [d, t] = segDist(p, nodes[a], nodes[b]); if (d > 0.08) continue;
    const cur = best.get(li); if (!cur || d < cur[0]) best.set(li, [d, t < .5 ? a : b, t < .5 ? b : a]);
  }
  for (const [, [, n1, n2]] of best) for (const j of [n1, n2]) { if (hv(nodes[id], nodes[j]) > 0.15) continue; const k2 = id < j ? id + '-' + j : j + '-' + id; if (!lk.has(k2)) { lk.add(k2); links.push([id, j]); } }
}
// 每對路線只留最近的幾個連結，避免太多
// 山屋與營地（OSM）：離路網 300m 內的才收，記最近的路網點
const HUT_FILE = process.env.HUTS || '/home/claude/lab/huts_raw.json'; const huts = [];
if (fs.existsSync(HUT_FILE)) { for (const h of JSON.parse(fs.readFileSync(HUT_FILE, 'utf8'))) {
  if (!/alpi|wild|camp/.test(h[1]) || /露營|農場|民宿|莊園|農莊|休閒|渡假|會館|咖啡|園區|農園|居$|家$|樂窩|Garden|GLAMPING|童軍|營火|露・|車站|部落|臨時/.test(h[0])) continue;
  const kx = Math.round(h[2] * 1000), ky = Math.round(h[3] * 1000); let b = -1, bd = 0.3;
  for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) for (const id of grid.get((kx + dx) + ',' + (ky + dy)) || []) { const d = hv([h[2], h[3]], nodes[id]); if (d < bd) { bd = d; b = id; } }
  if (b >= 0) huts.push([h[0].replace(/\s*\(.*?\)/g, ''), b, /alpi|wild/.test(h[1]) ? 1 : 0]); } }
console.log('huts', huts.length);
const out = { v: 2, nodes: nodes.flatMap(n => [Math.round(n[0] * 1e5), Math.round(n[1] * 1e5), n[2] ?? -1]), lines: lines.map(l => l.osm ? { o: 1, ids: l.ids } : { n: l.n, s: l.s, ids: l.ids }), links, huts };
fs.writeFileSync(new URL('../trails.json', import.meta.url), JSON.stringify(out));
console.log('nodes', nodes.length, 'lines', lines.length, 'links', links.length, 'bytes', JSON.stringify(out).length, 'noEle', nodes.filter(n => n[2] == null).length);
