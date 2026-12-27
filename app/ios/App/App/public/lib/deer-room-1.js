// 小鹿的房間（3D）和地圖角落用的小圖。點進去才載入，關掉就整個釋放
import * as THREE from './three-0.170.0.js';
import {makeDeer,animator,stageOf,stageAt,STAGE,U} from './deer-1.js';
/* 拍幾張小圖給首頁地圖用：0 站著 1 眨眼 2 看你 3 動耳朵 4 開心 5 睡著 6~9 跑步（臉都朝左，往右跑時左右翻） */
export async function bake(n){const W=300,H=384,r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(W,H,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;const s=new THREE.Scene();s.add(new THREE.HemisphereLight('#a9bcf0','#2b3040',1.4));const d=new THREE.DirectionalLight('#fff1dc',2.4);d.position.set(-3,5,4);s.add(d);
  const D=makeDeer(n,{step:.036,shells:10,px:.42}),hy=D.height/D.size,c=new THREE.PerspectiveCamera(20,W/H,.1,60),half=Math.max(hy*.54,.66*H/W*1.12),z=half/Math.tan(10*Math.PI/180);const cx=Math.sin(-.62)*D.parts.head.position.z*.72;c.position.set(cx,half*.93,z+.3);c.lookAt(cx,half*.93,0);D.root.rotation.y=-.62;s.add(D.root);
  const out=[],pose=async o=>{const a=animator();a.look=o.look||[.15,0];if(o.sleep)a.sleep=1;if(o.joy)a.joy=99;for(let i=0;i<150;i++){a.blink=9;a.ear=9;a.update(D,i*.02,.02)}if(o.shut)for(const E of D.eyes){E.b.visible=false;E.shut.visible=true;if(E.lash)E.lash.visible=false}if(o.ear)D.ears[0].rotation.z+=.32;D.root.rotation.y=-.62;c.position.x=cx;c.lookAt(cx,half*.93,0);if(o.run!=null){const q=[[-.75,-.55,.80,.62],[-.15,.10,.10,-.15],[.62,.48,-.62,-.48],[.12,-.12,-.10,.14]][o.run];D.parts.legs.forEach((L,i)=>L.rotation.x=q[i]);D.parts.body.rotation.x=[-.10,0,.10,.02][o.run];D.root.position.y=[.10,.03,.05,.12][o.run];D.root.rotation.y=-1.22;const x2=Math.sin(-1.22)*D.parts.head.position.z*.42;c.position.x=x2;c.lookAt(x2,half*.93,0)}const g=U.glow.value;r.render(s,c);U.glow.value=g;
    const v=document.createElement('canvas');v.width=W;v.height=H;const x=v.getContext('2d');x.save();x.translate(W/2,H*.945);x.scale(1,.16);const k=x.createRadialGradient(0,0,0,0,0,W*.36);k.addColorStop(0,'rgba(3,8,16,'+(o.run!=null?.4:.75)+')');k.addColorStop(1,'rgba(3,8,16,0)');x.fillStyle=k;x.fillRect(-W/2,-W/2,W,W);x.restore();x.drawImage(r.domElement,0,o.sleep?D.leg*.17*H/(2*half):0);out.push(await new Promise(q=>v.toBlob(q,'image/png')));await new Promise(q=>setTimeout(q,16))};
  try{for(const o of [{},{shut:1},{look:[1.0,-.05]},{ear:1,look:[.3,0]},{look:[.9,0],joy:1},{sleep:1},{run:0},{run:1},{run:2},{run:3}])await pose(o)}finally{D.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});r.dispose();r.forceContextLoss()}
  return{n,h:D.height,f:out}}

/* 打開房間：st 是放畫面的格子，el 是文字和按鈕，from 是上次看到牠時的座數 */
export function room(st,el,{n:goal,from}){
const $=i=>el[i],calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=innerWidth<800;let closed=false;
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});let DPR=Math.min(devicePixelRatio||1,small?1.75:2);
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;st.prepend(R.domElement);
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(26,1,.1,200),rnd=(i,k=0)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
S.fog=new THREE.Fog('#33456b',9,46);
S.add(new THREE.HemisphereLight('#9db4ee','#1c2636',1.35));const sun=new THREE.DirectionalLight('#fff0d8',2.2);sun.position.set(-4.5,7.5,6.2);S.add(sun);

/* 夜空、月亮、星星 */
const glow=(sz,stops)=>{const c=document.createElement('canvas');c.width=c.height=sz;const x=c.getContext('2d'),g=x.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);stops.forEach(s=>g.addColorStop(s[0],s[1]));x.fillStyle=g;x.fillRect(0,0,sz,sz);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
const spr=(t,x,y,z,s,o=1,add=true)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,opacity:o,depthWrite:false,fog:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));m.position.set(x,y,z);m.scale.setScalar(s);S.add(m);return m};
const back=new THREE.Group();S.add(back);
const halo=spr(glow(256,[[0,'rgba(255,240,205,.75)'],[.12,'rgba(255,232,190,.32)'],[.4,'rgba(170,190,240,.10)'],[1,'rgba(0,0,0,0)']]),-4.2,12.6,-40,17);
const moon=spr(glow(256,[[0,'#fffaf0'],[.86,'#ffeec8'],[.94,'rgba(255,238,200,.95)'],[1,'rgba(255,238,200,0)']]),-4.2,12.6,-39,2.5,1,false);
{const P=[],n=420;for(let i=0;i<n;i++)P.push((rnd(i)-.5)*70,3+rnd(i,1)*26,-46);const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));S.add(new THREE.Points(G,new THREE.PointsMaterial({size:.13,color:'#dbe6ff',transparent:true,opacity:.75,fog:false,depthWrite:false,map:glow(32,[[0,'#fff'],[.4,'rgba(255,255,255,.7)'],[1,'rgba(255,255,255,0)']])})))}
/* 遠山：高低用雜訊算，月光打出稜線 */
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>rnd(a,b);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
const ridge=(x,y)=>{let s=0,a=1,f=1;for(let k=0;k<5;k++){const n=1-Math.abs(vn(x*f+k*17,y*f+k*9)*2-1);s+=n*n*a;a*=.48;f*=2.05}return s};
for(const [z,h,y,c,o] of[[-36,3.3,-1.5,'#4a608f',0],[-26,2.5,-1.7,'#2b3f66',31]]){const G=new THREE.PlaneGeometry(64,9,190,34);G.rotateX(-Math.PI/2);const a=G.attributes.position;for(let i=0;i<a.count;i++){const X=a.getX(i),Z=a.getZ(i);a.setY(i,ridge(X*.13+o,Z*.16+o)*h*Math.exp(-((Z/3.4)**2))*(.72+.28*Math.min(1,Math.abs(X)/7)))}G.computeVertexNormals();const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({color:c,roughness:1}));m.position.set(0,y,z);S.add(m)}
const mist=glow(256,[[0,'rgba(196,210,240,.55)'],[.5,'rgba(170,188,228,.22)'],[1,'rgba(160,180,220,0)']]),mists=[];for(let i=0;i<9;i++){const m=spr(mist,(i-4)*6+rnd(i)*3,-.6+rnd(i,2)*.9,-20-rnd(i,3)*5,9,.5,false);m.scale.set(13,3.2,1);mists.push(m)}

/* 小山丘、草、小白花 */
const ground=(x,z)=>-.055*(x*x+z*z)*(1/(1+.02*(x*x+z*z)))+.035*Math.sin(x*2.1+1)*Math.cos(z*1.7)*Math.min(1,(x*x+z*z)*.6);
{const G=new THREE.CircleGeometry(9,96,0,Math.PI*2);const g2=new THREE.PlaneGeometry(22,16,110,80);g2.rotateX(-Math.PI/2);const a=g2.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,ground(a.getX(i),a.getZ(i)));g2.computeVertexNormals();S.add(new THREE.Mesh(g2,new THREE.MeshStandardMaterial({color:'#2c4a3c',roughness:1})));G.dispose()}
const wind={value:0};
{const b=new THREE.BufferGeometry();const w=.017;b.setAttribute('position',new THREE.Float32BufferAttribute([-w,0,0,w,0,0,-w*.75,.5,.02,w*.75,.5,.02,0,1,.10],3));b.setIndex([0,1,3,0,3,2,2,3,4]);b.computeVertexNormals();const n=small?3800:8200,m=new THREE.InstancedMesh(b,new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9,side:THREE.DoubleSide}),n),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();
 m.material.onBeforeCompile=s=>{s.uniforms.wind=wind;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;{vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);transformed.x+=sin(wind*1.4+o.x*1.8+o.z*1.3)*.28*position.y*position.y;}').replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,.25);');s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))};
 for(let i=0;i<n;i++){const r=Math.sqrt(rnd(i))*6.2,t=rnd(i,1)*6.283,x=Math.cos(t)*r,z=Math.sin(t)*r*.8+.2,near=Math.min(1,Math.hypot(x,z)/1.0);e.set((rnd(i,2)-.5)*.5,rnd(i,3)*6.28,(rnd(i,4)-.5)*.5);q.setFromEuler(e);const h=(.05+.10*rnd(i,5)+.08*vn(x*1.3+9,z*1.3+4))*(.35+.65*near);M.compose(new THREE.Vector3(x,ground(x,z)-.01,z),q,new THREE.Vector3(1,h,1));m.setMatrixAt(i,M);m.setColorAt(i,c.setHSL(.36+rnd(i,6)*.06,.26+rnd(i,7)*.12,.20+rnd(i,8)*.13))}S.add(m)}
let fp,fc;{const pt=new THREE.CircleGeometry(.021,7);pt.scale(.62,1.25,1);pt.translate(0,.029,0);const n=100,m=new THREE.InstancedMesh(pt,new THREE.MeshBasicMaterial({color:'#eef2ff',side:THREE.DoubleSide}),n*7),ct=new THREE.InstancedMesh(new THREE.SphereGeometry(.013,8,6),new THREE.MeshBasicMaterial({color:'#f2c566'}),n),M=new THREE.Matrix4(),A=new THREE.Matrix4();for(let i=0;i<n;i++){const t=rnd(i,21)*6.283,r=.75+rnd(i,22)*3.2,x=Math.cos(t)*r,z=Math.sin(t)*r*.8+.2,y=ground(x,z)+.10+rnd(i,23)*.06;for(let k=0;k<7;k++){M.makeTranslation(x,y,z).multiply(A.makeRotationX(-.75)).multiply(new THREE.Matrix4().makeRotationZ(k/7*6.283)).multiply(new THREE.Matrix4().makeRotationX(.35));m.setMatrixAt(i*7+k,M)}M.makeTranslation(x,y+.004,z+.004);ct.setMatrixAt(i,M)}S.add(m,ct);m.frustumCulled=ct.frustumCulled=false;fp=m;fc=ct}
const sh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:glow(128,[[0,'rgba(5,10,18,.85)'],[.45,'rgba(5,10,18,.55)'],[1,'rgba(5,10,18,0)']]),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.035;S.add(sh);
/* 螢火蟲、金光 */
const fly=[],ft=glow(64,[[0,'rgba(255,246,205,1)'],[.18,'rgba(255,214,120,.75)'],[1,'rgba(255,190,80,0)']]);for(let i=0;i<13;i++)fly.push(spr(ft,0,0,0,.13));
const sparks=[];for(let i=0;i<22;i++){const s=spr(ft,0,-9,0,.12,0);s.userData.t=9;sparks.push(s)}const burst=(y,n=22,w=.5)=>sparks.slice(0,n).forEach((s,i)=>{const a=rnd(i,performance.now()%97)*6.283;s.userData={t:-i*.012,x:Math.cos(a)*w,z:Math.sin(a)*w*.7+.25,y,v:.5+rnd(i,5)*.8}});
const comet=spr(ft,0,-9,0,.42,0);comet.userData.t=9;

/* 小鹿 */
const pv=new THREE.Group();S.add(pv);const an=animator();let D=null,n=from,yaw=-.36,vy=0,pop=1,next=null,camY=.62,camZ=5,camX=0;
const opt={step:small?.031:.026,shells:small?11:14,px:DPR};
function put(d){if(D){pv.remove(D.root);D.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!o.material.uniforms?.shell)o.material.dispose()})}D=d;pv.add(D.root);const z=D.size;sh.scale.set((1+D.g*.45)*z,(1.4+D.g*.8)*z,1);fc.count=Math.round(5+n*.95);fp.count=fc.count*7;fly.forEach((f,i)=>f.visible=i<3+n/10)}
function label(){const i=stageAt(n),q=STAGE[i+1],a=STAGE[i][0];$('nm').textContent=stageOf(n);$('ct').textContent=n;$('nx').textContent=n>=100?'一百座，都在牠身上了':q?'再 '+(q[0]-n)+' 座，'+q[2]:'';$('bar').style.width=(q?Math.max(3,(n-a)/(q[0]-a)*100):100)+'%'}
function wake(){if(an.sleep){an.sleep=0;$('slp').textContent='睡覺'}idle=0}
let idle=0;
const climb=to=>{if(next||closed)return;wake();const was=n;n=to;an.perk=1.2;const d=makeDeer(n,opt);next={d,t:.95,ev:stageAt(to)>stageAt(was)};comet.userData={t:0};if(!calm)setTimeout(()=>{an.hop=0},420)};
const pet=dir=>{wake();an.joy=2.2;an.tilt=dir||1;burst(D.height*.72,9,.55)};$('pet').onclick=()=>pet(Math.random()<.5?1:-1);
$('slp').onclick=()=>{if(!an.sleep){an.sleep=1;an.joy=0;$('slp').textContent='叫醒'}else{wake();an.perk=1.4}};
let near=0;$('near').onclick=()=>{near^=1;$('near').textContent=near?'退遠':'靠近';};
{const c=R.domElement;let dn=null;c.addEventListener('pointerdown',e=>{dn={x:e.clientX,y:e.clientY,m:0,l:e.clientX};c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',e=>{const b=c.getBoundingClientRect();an.look=[((e.clientX-b.left)/b.width-.5)*1.7-yaw*.3,((e.clientY-b.top)/b.height-.42)*1.1];lookT=2.5;if(dn){const d=e.clientX-dn.l;dn.l=e.clientX;dn.m+=Math.abs(d);yaw+=d*.009;vy=d*.009}});
 const up=e=>{if(dn&&dn.m<8&&e.type==='pointerup'){const b=c.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height;if(Math.abs(x)<(small?.36:.16)&&y>.25&&y<.8)pet(x<0?-1:1)}dn=null};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up)}
let lookT=0,lookN=2.5;const face=()=>Math.max(-1.1,Math.min(1.1,-Math.atan2(Math.sin(yaw),Math.cos(yaw))*1.55));
function size(){const w=st.clientWidth,h=st.clientHeight;R.setPixelRatio(DPR);R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix()}
const ro=new ResizeObserver(size);ro.observe(st);size();
const ck=new THREE.Clock();let T=0;
let raf=0,acc=0,slow=0,cnt=0,last=0;
/* 省電：一秒最多 30 張，睡著時 12 張；手機太慢就自動降低解析度 */
function tick(now){if(closed)return;raf=requestAnimationFrame(tick);if(document.hidden||!D){last=now;return}const gap=now-last;if(gap<(an.sleep&&an.sl>.98?82:31))return;last=now;const dt=Math.min(.06,ck.getDelta());if(cnt<60){cnt++;if(cnt>8&&gap>55)slow++;if(slow>14){slow=-99;DPR=Math.max(1,DPR*.65);size()}}T+=dt;U.time.value=wind.value=calm?0:T;idle+=dt;if(idle>45&&!an.sleep){an.sleep=1;$('slp').textContent='叫醒'}
 if(next){next.t-=dt;if(next.t<=0){const ev=next.ev;put(next.d);label();next=null;pop=ev?.6:.86;an.flash=ev?3:1.2;burst(D.height*(ev?.5:.9),22,ev?.8:.45);if(ev)an.joy=2.6}}
 lookT-=dt;lookN-=dt;if(lookT<0&&lookN<0){lookN=1.6+Math.random()*2.6;an.look=Math.random()<.7?[face(),-.05]:[face()*.6+(Math.random()-.5)*.9,(Math.random()-.6)*.5]}
 yaw+=vy*.0;vy*=.9;pop+=(1-pop)*(1-Math.exp(-9*dt));const w=1+Math.sin((1-pop)*24)*.35*(1-pop);const Z=D.size;pv.scale.set(pop*w*Z,pop*(2-w)*Z,pop*w*Z);pv.rotation.y=yaw;an.update(D,T,dt);
 const port=C.aspect<.8,hY=D.height,hw=(D.by+D.parts.head.userData.y-(an.sl||0)*D.leg*.85)*D.size,hz=D.parts.head.position.z*D.size;camX+=((near?Math.sin(yaw)*hz:0)-camX)*(1-Math.exp(-5*dt));const tz=near?(port?5.4:3.9)*D.size*D.parts.head.scale.y+Math.cos(yaw)*hz:(port?Math.max(8,3.2+hY*2.95):Math.max(7.2,2.6+hY*2.45)),ty=near?hw-(port?.20:.10)*D.size:port?Math.max(.34,hY*.29):Math.max(.46,hY*.34);camZ+=(tz-camZ)*(1-Math.exp(-3*dt));camY+=(ty-camY)*(1-Math.exp(-3*dt));C.position.set(camX+Math.sin(T*.12)*.10*(near?.3:1),camY+(near?.12:.62),camZ);C.lookAt(camX,camY,0);
 const mx=port?2.6:-10,my=port?6.4:5.6;moon.position.set(mx,my,-39);halo.position.set(mx,my,-40);
 fly.forEach((f,i)=>{const a=T*(.16+.1*rnd(i))+i*2.1;f.position.set(Math.cos(a)*(1.1+rnd(i,2)*1.5),.35+rnd(i,3)*1.2+Math.sin(T*.7+i)*.14,Math.sin(a)*(.8+rnd(i,4)));f.material.opacity=Math.max(0,Math.sin(T*(1+rnd(i,5))+i*3))*.85});
 mists.forEach((m,i)=>{m.position.x+=dt*.10*(i%2?1:.6);if(m.position.x>26)m.position.x=-26});
 sparks.forEach(s=>{const u=s.userData;u.t+=dt;const k=u.t/1.1;if(k<0||k>1){s.material.opacity=0;return}s.position.set(u.x*(1+k*.5),u.y+u.v*k*.6,u.z*(1+k*.5));s.material.opacity=Math.sin(k*Math.PI);s.scale.setScalar(.13*(1-k*.4))});
 {const u=comet.userData;u.t+=dt;const k=u.t/.95;if(k<1){const q=1-(1-k)**2;comet.position.set(-1.7*(1-q),D.height+1.5*(1-q)+Math.sin(q*Math.PI)*.25,.2);comet.material.opacity=Math.min(1,k*5);comet.scale.setScalar(.5-.2*k)}else comet.material.opacity=0}
 sh.material.opacity=1-.5*Math.min(1,D.root.position.y*3);R.render(S,C)}

put(makeDeer(n,opt));an.look=[face(),-.05];an.lk=[...an.look];label();raf=requestAnimationFrame(tick);if(goal>from)setTimeout(()=>climb(goal),1300);
return{to(k){if(k>n)climb(k)},close(){closed=true;cancelAnimationFrame(raf);ro.disconnect();S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of [].concat(o.material)){if(m.map)m.map.dispose();m.dispose()}});R.dispose();R.forceContextLoss();R.domElement.remove()}}}
