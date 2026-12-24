const {webkit,devices}=require('playwright');const fs=require('fs');(async()=>{const b=await webkit.launch();fs.mkdirSync('shots',{recursive:true});let i=0;
for(const [u,slow] of [['old/a2.html',0],['old/a2.html',1],['intro3/a2.html#d',0],['intro3/a2.html#d',1],['intro3/a2.html#d',2]]){const c=await b.newContext({...devices['iPhone 15 Pro']}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log('C',m.text().slice(0,300)));
if(slow==1)await p.route(/st-p[1z]\.webp|old.*st-p0/,async r=>{await new Promise(q=>setTimeout(q,60000));r.continue().catch(()=>{})});
if(slow==2)await p.addInitScript(()=>{setTimeout(()=>{const g=document.querySelector('#gl').getContext('webgl'),x=g.getExtension('WEBGL_lose_context');window.X=x;x.loseContext()},6000)});
await p.goto('http://localhost:3000/'+u,{waitUntil:'commit'});await p.waitForTimeout(5000);
if(u[0]=='i'&&!slow)await p.screenshot({path:`shots/w${++i}.png`});
await p.evaluate(()=>{const s=document.querySelector('#stage');scrollTo(0,s.offsetTop+(s.offsetHeight-innerHeight)*.06)});await p.waitForTimeout(5000);console.log(u,slow,await p.evaluate(()=>document.querySelector('pre')?.textContent));await p.screenshot({path:`shots/w${++i}.png`});
if(slow==2){await p.evaluate(()=>X.restoreContext());await p.waitForTimeout(3000);console.log('restored',await p.evaluate(()=>document.querySelector('pre')?.textContent))}
if(u[0]=='i'&&!slow){await p.evaluate(()=>{const s=document.querySelector('#stage');scrollTo(0,s.offsetTop+(s.offsetHeight-innerHeight)*.25)});await p.waitForTimeout(2500);const r=await p.locator('#hold').boundingBox();await p.mouse.move(r.x+60,r.y+30);await p.mouse.down();await p.waitForTimeout(700);await p.screenshot({path:`shots/w${++i}.png`});await p.waitForTimeout(2500);await p.mouse.up();await p.screenshot({path:`shots/w${++i}.png`})}
await c.close()}await b.close();process.exit()})()
