// 把上層的網頁版複製成 App 的內容（www/）。網頁版改了，跑一次 npm run sync 就會更新 App。
// App 版把 three.js、Supabase 放進 App 裡（不從網路下載）：開得快，山上沒網路也能開。
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const src = new URL('../', import.meta.url), out = new URL('./www/', import.meta.url), nm = new URL('./node_modules/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'legal.html', 'others.json', 'trails.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'lit.jpg', 'veil.jpg', 'tiles', 'y3'])
  cpSync(new URL(f, src), new URL(f, out), { recursive: true, filter: p => !/tiles[\\/](cine|dem|peak|osm)/.test(p) }); // 地形圖磚從網站拿，不放進 App
const V = { 'three/build/three.module.js': 'vendor/three/three.module.js',
  'three/examples/jsm/controls/OrbitControls.js': 'vendor/three/addons/controls/OrbitControls.js',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js': 'vendor/three/addons/geometries/RoundedBoxGeometry.js',
  '@supabase/supabase-js/dist/umd/supabase.js': 'vendor/supabase.js' };
for (const [a, b] of Object.entries(V)) { mkdirSync(new URL(b.replace(/[^/]+$/, ''), out), { recursive: true }); cpSync(new URL(a, nm), new URL(b, out)) }
const idx = new URL('index.html', out); let h = readFileSync(idx, 'utf8');
const sub = (a, b) => { if (!h.includes(a)) throw new Error('build: 找不到 ' + a); h = h.split(a).join(b) };
sub('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', './vendor/three/three.module.js');
sub('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', './vendor/three/addons/');
sub('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.3/dist/umd/supabase.js', 'vendor/supabase.js');
writeFileSync(idx, h);
console.log('www/ ready');
