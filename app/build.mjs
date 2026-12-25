// 把上層的網頁版複製成 App 的內容（www/）。網頁版改了，跑一次 npm run sync 就會更新 App。
// 程式庫都在 lib/，跟著放進 App 裡（不從網路下載）：開得快，山上沒網路也能開。
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const src = new URL('../', import.meta.url), out = new URL('./www/', import.meta.url), nm = new URL('./node_modules/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'legal.html', 'others.json', 'trails.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'lit.jpg', 'veil.jpg', 'tiles', 'y3', 'lib'])
  cpSync(new URL(f, src), new URL(f, out), { recursive: true, filter: p => !/tiles[\\/](cine|dem|peak|osm)/.test(p) }); // 地形圖磚從網站拿，不放進 App
const idx = new URL('index.html', out); let h = readFileSync(idx, 'utf8');
// App 裡的網址是 capacitor://，「只准載入哪些地方」的規則沒在真機測過，先只用在網頁版
h = h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '');
writeFileSync(idx, h);
console.log('www/ ready');
