require('fs').mkdirSync('shots',{recursive:true});const{webkit,devices}=require('playwright');(async()=>{const b=await webkit.launch(),c=await b.newContext({...devices['iPhone 14']}),p=await c.newPage();const L=[];p.on('pageerror',e=>L.push('ERR '+e.message));p.on('console',m=>m.type()=='error'&&L.push(m.text().slice(0,200)));
await p.goto('http://localhost:3000/intro3/'+(process.env.P||'h1lo.html'));let i=0;const S=async()=>{L.push(i+' '+JSON.stringify(await p.evaluate(()=>({ready,good,why,ft,tc,qs,way,vd:!!window.VideoDecoder,wc:WC&&[WC.on,WC.i,WC.q.length],A:A&&[A.readyState,A.currentTime],lit:lit.size,vfc,cv:cv.style.visibility}))));await p.screenshot({path:'shots/'+(i++)+'.png'})};
await p.waitForTimeout(6000);await S();await p.waitForTimeout(5000);await S();
for(let j=0;j<3;j++){const q=await p.evaluate(()=>{const s=S.filter(s=>s.v&&!s.on).sort((a,b)=>b.Y-a.Y)[0];return s?[s.X,s.Y]:null});if(q)await p.touchscreen.tap(q[0],q[1]);await p.waitForTimeout(700)}await S();
for(const f of[.45,1]){await p.evaluate(f=>scrollTo(0,heroL*f),f);await p.waitForTimeout(2500);await S()}
require('fs').writeFileSync('shots/log.txt',L.join('\n'));await b.close()})()
