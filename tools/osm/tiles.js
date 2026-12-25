// roads.json + water.json → tiles/osm/1/{z}/{x}/{y}.pbf（z8–11，更近由地圖放大）。用法：node tiles.js 輸入資料夾 輸出資料夾
const fs=require('fs'),vt=require('geojson-vt'),pbf=require('vt-pbf');const [,,I,O]=process.argv,gv=vt.default||vt;
const rd=JSON.parse(fs.readFileSync(I+'/roads.json')),wt=JSON.parse(fs.readFileSync(I+'/water.json'));const B=[119.97,21.86,122.03,25.33];
const mk=(d,z)=>gv({type:'FeatureCollection',features:d},{maxZoom:z,indexMaxZoom:z,indexMaxPoints:0,tolerance:3,extent:4096,buffer:64});
const X=(l,z)=>Math.floor((l+180)/360*2**z),Y=(a,z)=>{const r=a*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z)};let n=0,b=0,mx=0;
for(const z of [8,9,10,11]){const r=mk(rd.features.filter(f=>f.properties.c<=(z<9?1:z<10?2:3)),z),w=mk(wt.features.filter(f=>z>9||f.properties.a),z);
 for(let x=X(B[0],z);x<=X(B[2],z);x++)for(let y=Y(B[3],z);y<=Y(B[1],z);y++){const L={},a=r.getTile(z,x,y),c=w.getTile(z,x,y);if(a&&a.features.length)L.road=a;if(c&&c.features.length)L.water=c;
  const u=Buffer.from(Object.keys(L).length?pbf.fromGeojsonVt(L,{version:2}):[]);fs.mkdirSync(`${O}/${z}/${x}`,{recursive:true});fs.writeFileSync(`${O}/${z}/${x}/${y}.pbf`,u);n++;b+=u.length;mx=Math.max(mx,u.length)}}
console.log(n,'tiles',(b/1e6).toFixed(1)+' MB, biggest',Math.round(mx/1024)+' KB');
