const { open, Fake, chromium } = require('./lib');const fs=require('fs');
(async () => { const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const A = await open({ browser, fake: new Fake(), uid: null });const pg=A.page;const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 const D='/home/claude/lab/mlv/node_modules/maplibre-gl/dist/',T='/home/claude/osmhacktw/tiles-ghp/tiles',C=pg.context();const miss=new Set();
 pg.on('response',r=>{if(/tiles\/cine/.test(r.url())&&r.status()!==200)miss.add(r.url().split('cine/')[1])});
 await C.route(/cdn\.jsdelivr\.net\/npm\/maplibre-gl/,r=>r.fulfill({path:D+(r.request().url().endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')}));
 await C.route(/api\.maptiler\.com\/tiles/,r=>{const u=r.request().url(),H={'Access-Control-Allow-Origin':'*'};
  if(/terrain-rgb-v2\/tiles\.json/.test(u))return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({tilejson:'2.0.0',tiles:['https://api.maptiler.com/tiles/dem/{z}/{x}/{y}.png'],minzoom:7,maxzoom:12,tileSize:256,bounds:[119.97,21.8,122.03,25.4]})});
  if(/tiles\.json/.test(u))return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({tilejson:'2.0.0',tiles:['https://api.maptiler.com/tiles/none/{z}/{x}/{y}.pbf'],minzoom:0,maxzoom:14})});
  const m=u.match(/dem\/(\d+\/\d+\/\d+)\.png/);if(m&&fs.existsSync(T+'/'+m[1]+'.png'))return r.fulfill({path:T+'/'+m[1]+'.png',headers:H});return r.fulfill({status:204,headers:H,body:''})});
 await pg.waitForTimeout(1500);await pg.evaluate(async()=>{for(const [r,d] of [[54,'2026-11-22'],[2,'2026-08-02'],[75,'2026-08-02'],[44,'2026-11-01']])await YY.addAscent(String(r),{date:d,style:'單攻',verified:'self'});document.querySelectorAll('.help:not(#gsum),.cele').forEach(x=>x.remove());YY.setTab('plan')});await pg.waitForTimeout(500);
 const idle=async n=>{await pg.evaluate(ms=>new Promise(r=>{const m=YY.RM().map;const t=setTimeout(r,ms);m&&m.once('idle',()=>{clearTimeout(t);setTimeout(r,300)})}),n)};
 await pg.evaluate(()=>YY.mapOpen({}));await pg.waitForTimeout(4000);await idle(40000);await pg.screenshot({path:'c1.png'});
 const pick=async(q,f)=>{await pg.fill('#rmQ','');await pg.click('#rmQ');await pg.keyboard.type(q);await pg.waitForTimeout(250);await pg.keyboard.press('Enter');await pg.waitForTimeout(1500);await idle(40000);await pg.screenshot({path:f});console.log(q,(await pg.innerText('#rmInfo')).replace(/\n+/g,' | ').slice(0,160),'h',await pg.evaluate(()=>rmBar.dataset.h+' '+rmBar.offsetHeight+'/'+innerHeight))};

 await pg.waitForTimeout(4000);const fs2=require('fs');const rdy=async()=>{for(let q=0;q<80;q++){await pg.waitForTimeout(250);if(await pg.evaluate(()=>{const m=YY.RM().map;return m.loaded()&&m.areTilesLoaded()&&!m.isMoving()}))break}await pg.waitForTimeout(300)};
 await pg.addStyleTag({content:'body *{visibility:hidden!important}#rmap,#rmMap,#rmMap .maplibregl-canvas-container,#rmMap canvas{visibility:visible!important}'});
 await pg.evaluate(()=>{const m=YY.RM().map;m.setMaxPitch(80);m.getStyle().layers.map(l=>l.id).filter(x=>!/^(sea|land|cine)$/.test(x)).forEach(l=>m.setLayoutProperty(l,'visibility','none'));m.setPaintProperty('sea','background-color','#5d5355');if(m.getLayer('land'))m.setLayoutProperty('land','visibility','none')});
 const want=process.env.R?process.env.R.split(',').map(Number):Array.from({length:100},(_,i)=>i+1).filter(r=>r%2===+process.env.K);
 for(const r of want){const f='shots/'+r+'.png';if(fs2.existsSync(f)&&!process.env.R)continue;
  await pg.evaluate(r=>{const m=YY.RM().map,p=YY.byRank[r],b=p.lat<22.95?12:168;window.__p=p;m.jumpTo({center:[p.lon,p.lat],zoom:12.25,pitch:63,bearing:b})},r);
  await pg.waitForTimeout(900);await rdy();
  for(let k=0;k<3;k++){await pg.evaluate(()=>{const m=YY.RM().map,q=m.project([__p.lon,__p.lat]);m.panBy([q.x-innerWidth*.60,q.y-innerHeight*.41],{animate:false})});await pg.waitForTimeout(500);await rdy()}
  await pg.waitForTimeout(700);await pg.screenshot({path:f})}
 console.log('miss',[...miss].slice(0,8),miss.size,'errs',errs);await browser.close()})();
