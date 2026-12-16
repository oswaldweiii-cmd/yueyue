// cap sync 之後：把 App 用到的外掛原始碼放進 ios/plugins，讓 Xcode 不需要 node_modules 也能打開（下載專案就能跑）
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
const pk = new URL('./ios/App/CapApp-SPM/Package.swift', import.meta.url); let s = readFileSync(pk, 'utf8');
for (const name of ['app', 'browser', 'filesystem', 'share']) {
  const from = new URL(`./node_modules/@capacitor/${name}/`, import.meta.url), to = new URL(`./ios/plugins/${name}/`, import.meta.url);
  rmSync(to, { recursive: true, force: true });
  for (const f of ['Package.swift', 'LICENSE', 'ios']) cpSync(new URL(f, from), new URL(f, to), { recursive: true });
  s = s.split(`path: "../../../node_modules/@capacitor/${name}"`).join(`path: "../../plugins/${name}"`);
}
if (s.includes('node_modules')) throw new Error('Package.swift 還有 node_modules 路徑');
writeFileSync(pk, s); console.log('plugins vendored');
