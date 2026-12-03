// 把上層的網頁版複製成 App 的內容（www/）。網頁版改了，跑一次 npm run sync 就會更新 App。
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const src = new URL('../', import.meta.url), out = new URL('./www/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'legal.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'lit.jpg', 'veil.jpg', 'tiles'])
  cpSync(new URL(f, src), new URL(f, out), { recursive: true });
console.log('www/ ready');
