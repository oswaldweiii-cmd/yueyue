// 地圖上的小水鹿：真的站在立體地形上（同一個鏡頭、同一個晨光方向、有影子、會被山擋住）
import * as THREE from './three-0.170.0.js';
import {makeDeer,animator,sizeOf,U} from './deer-1.js';
const {sin,cos,PI,min,max,hypot,atan2,abs,tan}=Math,rad=PI/180,cl=(x,a,b)=>x<a?a:x>b?b:x;
/* 太陽：和地形圖磚烤的晨光同一個方向（x 東、y 上、z 南） */
const SUN=new THREE.Vector3(Math.sin(72*Math.PI/180)*.90,.45,-Math.cos(72*Math.PI/180)*.90).normalize();
export function mapDeer(map,ml,onFrame){
  const S=new THREE.Scene(),C=new THREE.Camera(),root=new THREE.Group(),turn=new THREE.Group();root.add(turn);S.add(root);C.matrixAutoUpdate=false;
  const hemi=new THREE.HemisphereLight('#6f86c4','#141a2a',.9),sun=new THREE.DirectionalLight('#ffc98a',2.6);sun.position.copy(SUN);S.add(hemi,sun);
  const env={sunc:new THREE.Vector3(1.02,.84,.56),ambc:new THREE.Vector3(.40,.50,.60),rimk:.30},SH=new THREE.Vector3(SUN.x,.78,SUN.z).normalize(),one=new THREE.Vector3(1,1,1),keep=new THREE.Vector3();
  let R=null,D=null,an=animator(),T=0,last=0,until=0,tm=0;
  const L={on:false,ll:null,yaw:0,px:40,run:0,ph:0,pitch:0,asleep:false,fade:1,n:-1};
  /* 影子：把身體沿著陽光壓到腳下的坡面 */
  const pl={value:new THREE.Vector4(0,1,0,0)},shM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,stencilWrite:true,stencilRef:255,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,side:THREE.DoubleSide,uniforms:{pl,sun:{value:SH},a:{value:.55},up:{value:.03}},
    vertexShader:`uniform vec4 pl;uniform vec3 sun;uniform float up;varying float d;void main(){vec4 w=modelMatrix*vec4(position,1.);float k=max(0.,dot(pl.xyz,w.xyz)-pl.w)/max(.34,dot(pl.xyz,sun));w.xyz-=sun*k;d=length(w.xz);w.xyz+=pl.xyz*up;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z-=.0016*gl_Position.w;}`,
    fragmentShader:`uniform float a;varying float d;void main(){gl_FragColor=vec4(.012,.020,.045,a*smoothstep(3.0,.3,d));}`});
  const shS=new THREE.Scene(),shG=new THREE.Group();shS.add(shG);
  const el=p=>{const v=map.queryTerrainElevation(p);return v==null?0:v};
  const layer={id:'deer3',type:'custom',renderingMode:'3d',
    onAdd(m,gl){R=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});R.autoClear=false;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.92},
    onRemove(){dump();shM.dispose();if(R)R.dispose();R=null},
    render(gl,m){if(!L.on||!L.ll||!D||!R||L.fade<=.01)return;const now=performance.now(),dt=cl((now-last)/1000,0,.05);last=now;T+=dt;
      onFrame&&onFrame(now,dt);
      const cv=map.getCanvas(),z=map.getZoom(),lat=L.ll.lat,mpp=78271.517*cos(lat*rad)/2**z,s=L.px*mpp/D.hy; // 一單位等於幾公尺
      const mc=ml.MercatorCoordinate.fromLngLat(L.ll,el(L.ll)),k=mc.meterInMercatorCoordinateUnits()*s;
      an.update(D,T,dt);pose(dt);
      /* 腳下的坡面 */
      const r=.7*s,dy=r/111320,dx=dy/cos(lat*rad),e0=el(L.ll),gx=(el([L.ll.lng+dx,lat])-el([L.ll.lng-dx,lat]))/(2*r),gz=(el([L.ll.lng,lat-dy])-el([L.ll.lng,lat+dy]))/(2*r);
      const n=keep.set(-gx,1,-gz).normalize();pl.value.set(n.x,n.y,n.z,0);
      const fwd=[sin(turn.rotation.y),cos(turn.rotation.y)],sl=gx*fwd[0]+gz*fwd[1];L.pitch+=(cl(Math.atan(sl)*.6,-.42,.42)-L.pitch)*(dt?1-Math.exp(-7*dt):1);turn.rotation.set(-L.pitch,turn.rotation.y,0,'YXZ');
      /* 鏡頭：把地圖的鏡頭換成牠腳邊的座標 */
      const M=new THREE.Matrix4().fromArray(m).multiply(new THREE.Matrix4().makeTranslation(mc.x,mc.y,mc.z)).multiply(new THREE.Matrix4().set(k,0,0,0, 0,0,k,0, 0,k,0,0, 0,0,0,1));
      const b=map.getBearing()*rad,p=map.getPitch()*rad,far=60,eye=new THREE.Vector3(-sin(b)*sin(p)*far,cos(p)*far+.01,cos(b)*sin(p)*far);
      const V=new THREE.Matrix4().lookAt(eye,new THREE.Vector3(),new THREE.Vector3(sin(b),.0001+(p>.02?1:0),-cos(b)).normalize()).setPosition(eye);
      C.matrixWorld.copy(V);C.matrixWorldInverse.copy(V).invert();C.projectionMatrix.copy(M).multiply(V);C.projectionMatrixInverse.copy(C.projectionMatrix).invert();C.matrixWorldAutoUpdate=false;
      if(D.pts){const u=L.px*map.getPixelRatio()/D.hy;D.pts.material.uniforms.px.value=u*far/2600}
      const m0=U.moon.value.clone(),g0=U.glow.value;U.moon.value.copy(SUN);U.sunc.value.copy(env.sunc);U.ambc.value.copy(env.ambc);U.rimk.value=env.rimk;U.haze.value.set(.050,.066,.072,z<9?.20:.12);
      R.resetState();R.setViewport(0,0,cv.width,cv.height);
      root.updateMatrixWorld(true);gl.clearStencil(0);gl.stencilMask(255);gl.clear(gl.STENCIL_BUFFER_BIT);
      /* 影子用同一副骨架畫 */
      const hid=[];turn.traverse(o=>{if(o.isPoints){if(o.visible){o.visible=false;hid.push(o)}}});S.overrideMaterial=shM;R.render(S,C);S.overrideMaterial=null;hid.forEach(o=>o.visible=true);
      R.render(S,C);R.resetState();
      U.moon.value.copy(m0);U.glow.value=g0;U.sunc.value.copy(one);U.ambc.value.copy(one);U.rimk.value=1;U.haze.value.w=0;
      if(now<until||L.run)map.triggerRepaint()}};
  function pose(dt){const P=D.parts;D.root.position.y=0;turn.rotation.y+=wrap(L.yaw-turn.rotation.y)*(dt?1-Math.exp(-(L.run?9:5)*dt):1);
    if(L.run){const h=L.ph*PI*2,A=.78;P.legs.forEach((g,i)=>{g.rotation.x=A*(i<2?-sin(h-(i?.45:0)):-sin(h+2.55-(i===3?.45:0)))});P.body.rotation.x=.10*sin(h+.6);D.root.position.y=max(0,sin(h+1.1))*.13;P.tail.rotation.x=.9}}
  const wrap=a=>atan2(sin(a),cos(a));
  function dump(){if(!D)return;turn.remove(D.root);D.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of [].concat(o.material))m.dispose()});D=null}
  /* 換成 n 座的樣子 */
  L.set=n=>{if(L.n===n)return;dump();L.n=n;D=makeDeer(n,{step:.042,shells:8,px:1});D.hy=D.height/D.size;L.h=D.height;turn.add(D.root);an=animator();L.an=an;if(L.asleep){an.sleep=1;an.sl=1}L.wake(300)};
  /* 動 ms 毫秒就停，地圖沒在動時完全不重畫 */
  L.wake=ms=>{const t=performance.now();if(t>until)last=t;until=max(until,t+ms);map.triggerRepaint()};
  L.live=()=>performance.now()<until+120||!!L.run;
  L.el=el;L.add=()=>{if(!map.getLayer('deer3'))map.addLayer(layer);L.on=true};L.drop=()=>{L.on=false;try{map.getLayer('deer3')&&map.removeLayer('deer3')}catch(e){}};
  L.info=()=>R&&R.info.render;L.turnNow=()=>{turn.rotation.y=L.yaw};
  /* 有沒有被前面的山擋住 */
  L.seen=(ll,hpx)=>{const p=map.getPitch()*rad,b=map.getBearing()*rad;if(p<.05)return true;const mpp=78271.517*cos(ll.lat*rad)/2**map.getZoom(),e0=el(ll)+hpx*mpp*.45,t=1/tan(p);for(let i=1;i<=14;i++){const d=i*i*2.2*mpp,q=[ll.lng-sin(b)*d/(111320*cos(ll.lat*rad)),ll.lat-cos(b)*d/111320];if(el(q)>e0+d*t)return false}return true};
  /* 沿著稜線：每個點往左右找比較高的地方，再磨順 */
  L.ridge=ps=>{let W=[ps[0]];const D2=(a,b)=>hypot((a.lng-b.lng)*cos(a.lat*rad),a.lat-b.lat);let tot=0;for(let i=1;i<ps.length;i++)tot+=D2(ps[i-1],ps[i]);const st=max(tot/46,.002);
    for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],n=max(1,Math.round(D2(a,b)/st));for(let j=1;j<=n;j++)W.push({lng:a.lng+(b.lng-a.lng)*j/n,lat:a.lat+(b.lat-a.lat)*j/n,fix:j===n})}
    for(let k=0;k<7;k++){W=W.map((p,i)=>{if(!i||i===W.length-1)return p;const a=W[i-1],b=W[i+1],dx=b.lng-a.lng,dy=b.lat-a.lat,l=hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;let best=p,be=el(p);if(!p.fix)for(const o of [-.55,.55]){const q={lng:p.lng+nx*st*o,lat:p.lat+ny*st*o},e=el(q);if(e>be){be=e;best=q}}
      const f=p.fix?.25:.42;return{lng:best.lng*(1-f)+(a.lng+b.lng)/2*f,lat:best.lat*(1-f)+(a.lat+b.lat)/2*f,fix:p.fix}})}return W};
  return L}
