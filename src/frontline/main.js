// TABLETOP FRONTLINE's whole game, as the owner gave it (29 Nov 2026); three comes from the repo, not a CDN
import * as THREE from 'three';

// ============ constants & helpers ============
const MAP=40, ME=0, FOE=1, CAP=40;
const TEAM=[0x2f7dff,0xff5a2a], HULL=[0x5f7088,0x8c7253];
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angLerp=(a,b,t)=>{const d=((b-a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a+d*Math.min(1,t)};
const Y=new THREE.Vector3(0,1,0), ONE=new THREE.Vector3(1,1,1), QI=new THREE.Quaternion();

const DEF={
  hq:{b:1,name:'Command Post',hp:2600,r:5,h:6,power:20},
  reactor:{b:1,name:'Reactor',hp:700,r:3,h:4,cost:500,power:50,time:9},
  barracks:{b:1,name:'Barracks',hp:900,r:3.5,h:4,cost:400,power:-10,time:9,req:'reactor'},
  factory:{b:1,name:'Foundry',hp:1300,r:4.5,h:4.2,cost:1000,power:-20,time:15,req:'barracks'},
  turret:{b:1,name:'Sentry',hp:600,r:1.7,h:2.2,cost:500,power:-15,time:8,req:'barracks',range:15,dmg:{inf:14,veh:34,bld:0,air:26},rof:.9,proj:'shell'},
  uplink:{b:1,name:'Uplink',hp:800,r:3,h:5.5,cost:1200,power:-30,time:18,req:'factory'},
  harvester:{name:'Hauler',hp:300,r:1.3,h:2.2,speed:5,cost:400,time:8,from:'hq',cls:'veh'},
  rifle:{name:'Trooper',hp:70,r:.55,h:1.7,speed:3.6,cost:100,time:3.5,from:'barracks',cls:'inf',range:9,dmg:{inf:9,veh:3,bld:2,air:4},rof:.55,proj:'tracer'},
  rocket:{name:'Lancer',hp:60,r:.55,h:1.7,speed:3.3,cost:200,time:5,from:'barracks',cls:'inf',range:12,dmg:{inf:8,veh:45,bld:40,air:40},rof:2.4,proj:'rocket'},
  buggy:{name:'Skirmisher',hp:150,r:1.1,h:1.5,speed:9,cost:350,time:6,from:'factory',cls:'veh',range:9,dmg:{inf:8,veh:3,bld:2,air:6},rof:.18,proj:'tracer'},
  tank:{name:'Bulwark',hp:450,r:1.6,h:1.9,speed:4.6,cost:700,time:10,from:'factory',cls:'veh',range:11,dmg:{inf:18,veh:60,bld:55,air:0},rof:1.9,proj:'shell'},
  arty:{name:'Longbow',hp:160,r:1.6,h:2.6,speed:3.4,cost:900,time:12,from:'factory',cls:'veh',range:27,minRange:7,dmg:{inf:70,veh:70,bld:110,air:0},rof:5,proj:'arc',splash:3.5},
  gunship:{name:'Kestrel',hp:260,r:1.5,h:1.5,speed:8,cost:1100,time:14,from:'factory',req:'uplink',cls:'air',fly:5,range:10,dmg:{inf:10,veh:14,bld:10,air:10},rof:.22,proj:'tracer'},
};
for(const k in DEF){const d=DEF[k];if(d.b)d.cls='bld';if(d.dmg)d.maxDmg=Math.max(...Object.values(d.dmg))}

// ============ renderer / scene ============
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.xr.enabled=true;
renderer.xr.setReferenceSpaceType('local-floor');
const scene=new THREE.Scene();
const BG=new THREE.Color(0x0b1016);
scene.background=BG;
const camera=new THREE.PerspectiveCamera(55,1,.02,60);
scene.add(new THREE.HemisphereLight(0xdfe9ff,0x40362a,1.5));
const sun=new THREE.DirectionalLight(0xfff1d6,2.2);sun.position.set(-2,4,3);scene.add(sun);

const env=new THREE.Group();scene.add(env);
{const g=new THREE.GridHelper(12,24,0x2a3644,0x18212c);env.add(g);
 const f=new THREE.Mesh(new THREE.CircleGeometry(8,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x0e141b}));f.position.y=-.005;env.add(f)}

const table=new THREE.Group();scene.add(table);
const world=new THREE.Group();table.add(world);
const T={pos:new THREE.Vector3(0,.8,0),yaw:0,scale:.015};
function applyTable(){table.position.copy(T.pos);table.rotation.y=T.yaw;table.scale.setScalar(T.scale);table.updateMatrixWorld(true)}
function toLocal(v,out){const x=v.x-T.pos.x,z=v.z-T.pos.z,c=Math.cos(T.yaw),s=Math.sin(T.yaw);return out.set((x*c-z*s)/T.scale,(v.y-T.pos.y)/T.scale,(x*s+z*c)/T.scale)}

// ============ geometry kit ============
function part(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){return{geo,color,m:new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),ONE)}}
const Bx=(w,h,d,c,x,y,z,rx,ry,rz)=>part(new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
const Cy=(r1,r2,h,c,x,y,z,rx,ry,rz,seg=10)=>part(new THREE.CylinderGeometry(r1,r2,h,seg),c,x,y,z,rx,ry,rz);
const Sp=(r,c,x,y,z)=>part(new THREE.SphereGeometry(r,8,6),c,x,y,z);
function merge(parts){
  const pos=[],nor=[],col=[],c=new THREE.Color();
  for(const p of parts){
    const g=p.geo.index?p.geo.toNonIndexed():p.geo.clone();g.applyMatrix4(p.m);
    const pa=g.attributes.position.array,na=g.attributes.normal.array;c.set(p.color);
    for(let i=0;i<pa.length;i+=3){pos.push(pa[i],pa[i+1],pa[i+2]);nor.push(na[i],na[i+1],na[i+2]);col.push(c.r,c.g,c.b)}
  }
  const o=new THREE.BufferGeometry();
  o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  o.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  o.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  return o;
}
const H2=Math.PI/2;
function buildModels(t){
  const C=TEAM[t],H=HULL[t],D=0x2b2e34,G=0x9aa4b0,SK=0xd9b38c,TI=0x15161a,m={};
  const wheels=(x,y,zs,r)=>zs.flatMap(z=>[Cy(r,r,.34,TI,-x,y,z,0,0,H2),Cy(r,r,.34,TI,x,y,z,0,0,H2)]);
  m.rifle={body:merge([Bx(.6,.55,.4,D,0,.28,0),Bx(.72,.6,.46,C,0,.85,0),Sp(.27,SK,0,1.38,0),Bx(.62,.16,.62,H,0,1.56,0),Bx(.12,.12,.9,D,.3,.9,.38)])};
  m.rocket={body:merge([Bx(.6,.55,.4,D,0,.28,0),Bx(.72,.6,.46,H,0,.85,0),Bx(.74,.2,.48,C,0,.98,0),Sp(.27,SK,0,1.38,0),Bx(.62,.16,.62,C,0,1.56,0),Cy(.17,.17,1.4,0x3d5a3a,.4,1.3,.1,H2,0,0)])};
  m.buggy={body:merge([Bx(1.5,.4,2.5,H,0,.6,0),Bx(1.52,.14,1,C,0,.86,-.7),Bx(1.2,.5,.9,D,0,1.0,-.2),Bx(.12,.12,1.1,D,0,1.35,.35),...wheels(.85,.4,[-.85,.85],.4)])};
  m.tank={body:merge([Bx(2.1,.6,3.2,H,0,.7,0),Bx(.6,.7,3.4,D,-1.15,.35,0),Bx(.6,.7,3.4,D,1.15,.35,0),Bx(2.12,.16,.7,C,0,.9,-1.15)]),
    turret:merge([Bx(1.4,.5,1.6,C,0,.25,-.1),Bx(1,.3,.9,H,0,.6,-.2),Cy(.13,.13,2,D,0,.25,1.6,H2,0,0)]),ty:1.0};
  m.arty={body:merge([Bx(2,.55,3.2,H,0,.65,0),Bx(.6,.7,3.4,D,-1.1,.35,0),Bx(.6,.7,3.4,D,1.1,.35,0),Bx(1.5,.7,1.3,C,0,1.25,-.8),Cy(.16,.22,3.6,D,0,2.0,.7,H2-.6,0,0)])};
  m.harvester={body:merge([Bx(1.8,.4,3.4,D,0,.6,0),Bx(1.7,1,1,C,0,1.3,1.15),Bx(1.5,.4,.08,0x9fd3ff,0,1.45,1.67),Bx(1.9,1.3,2.1,0xcf9f2e,0,1.45,-.55),...wheels(.95,.42,[-1.2,0,1.2],.42)])};
  m.gunship={body:merge([Bx(1,.9,2.4,H,0,0,.2),Bx(.8,.5,.8,0x9fd3ff,0,.25,1.25),Bx(.3,.3,2.2,H,0,.1,-1.9),Bx(.1,.9,.5,C,0,.5,-2.8),Bx(2.6,.12,.6,C,0,-.2,.2),Cy(.08,.08,.5,D,0,.6,.2)]),
    rotor:merge([Bx(4.4,.05,.26,D,0,0,0),Bx(.26,.05,4.4,D,0,0,0)]),ry:.9};
  m.hq={body:merge([Bx(8,2,8,H,0,1,0),Bx(8.1,.3,8.1,C,0,.5,0),Bx(5,2,5,G,0,3,0),Bx(5.1,.4,5.1,C,0,3.7,0),Bx(2,2.4,2,H,-1,5.2,-1),Cy(.08,.08,3,D,-1,7.8,-1),Cy(1.2,1.2,.2,C,1.4,4.1,1.4),Bx(2,1.4,.2,D,0,.7,4.02)])};
  m.reactor={body:merge([Bx(5,.8,5,H,0,.4,0),Bx(5.05,.2,5.05,C,0,.72,0),Cy(1.3,1.9,3.4,G,-.9,2.5,-.6,0,0,0,12),Cy(1,1.5,2.6,G,1.2,2.1,.9,0,0,0,12),Cy(1.34,1.34,.3,C,-.9,3.9,-.6,0,0,0,12),Cy(1.04,1.04,.3,C,1.2,3.1,.9,0,0,0,12)])};
  m.barracks={body:merge([Bx(6,1.8,4.4,H,0,.9,0),Cy(2.2,2.2,6.02,C,0,1.8,0,0,0,H2,14),Bx(1.3,1.5,.2,D,0,.75,2.25),Bx(6.1,.2,4.5,D,0,.1,0)])};
  m.factory={body:merge([Bx(8,3,7,H,0,1.5,0),Bx(8.05,.4,7.05,C,0,2.6,0),Bx(8,.9,1.7,G,0,3.3,-2.3,.4,0,0),Bx(8,.9,1.7,G,0,3.3,-.1,.4,0,0),Bx(8,.9,1.7,G,0,3.3,2.1,.4,0,0),Bx(3.4,2.2,.2,D,0,1.1,3.52),Cy(.4,.5,2.6,D,3,4.2,-2.6)])};
  m.turret={body:merge([Cy(1.4,1.7,1,H,0,.5,0),Cy(1.46,1.46,.2,C,0,1,0)]),
    turret:merge([Bx(1.5,.8,1.7,C,0,.4,0),Cy(.14,.14,1.8,D,-.35,.45,1.5,H2,0,0),Cy(.14,.14,1.8,D,.35,.45,1.5,H2,0,0)]),ty:1.1};
  m.uplink={body:merge([Bx(4.6,1,4.6,H,0,.5,0),Bx(4.65,.2,4.65,C,0,.92,0),Cy(.5,.7,3,G,0,2.5,0),Cy(2.4,.4,1,0xe6e9ee,0,4.5,.3,.7,0,0,14),Sp(.32,C,0,5.1,1)])};
  return m;
}
const GEO=[buildModels(0),buildModels(1)];
const matV=new THREE.MeshLambertMaterial({vertexColors:true});
const ghostOK=new THREE.MeshBasicMaterial({color:0x4dff9a,transparent:true,opacity:.5,depthWrite:false});
const ghostBad=new THREE.MeshBasicMaterial({color:0xff4d4d,transparent:true,opacity:.5,depthWrite:false});
const pileGeo=merge([Bx(1.6,1.2,1.6,0x3f9d63,-.7,.6,-.5),Bx(1.4,1.1,1.4,0xd8b23a,.8,.55,.4),Bx(1.3,1,1.3,0x3f9d63,-.3,.5,1),Bx(1.2,1,1.2,0xd8b23a,-.1,1.7,-.1,0,.5,0),Bx(1.2,.9,1.2,0x8a6a3a,1,.45,-1,0,.3,0)]);

// ============ terrain ============
const ROCKS=[[-14,-14,3],[14,14,3],[-8,12,2.2],[8,-12,2.2],[-30,-3,2.5],[30,3,2.5]].map(([x,z,r])=>({x,z,r}));
const PILE_AT=[[-36,10,9000],[-10,36,9000],[36,-10,9000],[10,-36,9000],[0,0,14000],[-32,-32,10000],[32,32,10000]];
{
  let s=1234567;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const cv=document.createElement('canvas');cv.width=cv.height=1024;const g=cv.getContext('2d');
  const px=v=>(v+MAP)/(2*MAP)*1024;
  g.fillStyle='#8c8054';g.fillRect(0,0,1024,1024);
  const blot=['#7d8a4c','#6f7d45','#9a8a5c','#a39566','#74693f','#86905a'];
  for(let i=0;i<900;i++){g.globalAlpha=.08+rnd()*.12;g.fillStyle=blot[(rnd()*blot.length)|0];g.beginPath();g.arc(rnd()*1024,rnd()*1024,10+rnd()*60,0,7);g.fill()}
  g.globalAlpha=.55;g.strokeStyle='#5d5645';g.lineCap='round';g.lineWidth=34;
  g.beginPath();g.moveTo(px(-24),px(24));g.lineTo(px(24),px(-24));g.stroke();
  g.lineWidth=22;g.beginPath();g.moveTo(px(-32),px(-32));g.lineTo(px(0),px(0));g.lineTo(px(32),px(32));g.stroke();
  g.globalAlpha=.6;g.fillStyle='#55585c';
  for(const[x,z]of[[-24,24],[24,-24]]){g.beginPath();g.arc(px(x),px(z),120,0,7);g.fill()}
  g.globalAlpha=.07;g.strokeStyle='#000';g.lineWidth=1;
  for(let i=0;i<=16;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,1024);g.moveTo(0,i*64);g.lineTo(1024,i*64);g.stroke()}
  g.globalAlpha=1;g.strokeStyle='#1b222b';g.lineWidth=10;g.strokeRect(0,0,1024,1024);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const top=new THREE.Mesh(new THREE.PlaneGeometry(2*MAP,2*MAP).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:tex}));table.add(top);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(2*MAP+3,2.4,2*MAP+3),new THREE.MeshLambertMaterial({color:0x1b222b}));slab.position.y=-1.23;table.add(slab);
  const parts=[];
  for(const r of ROCKS){parts.push(part(new THREE.DodecahedronGeometry(r.r),0x77787a,r.x,r.r*.35,r.z,rnd(),rnd()*3,0));parts.push(part(new THREE.DodecahedronGeometry(r.r*.55),0x8b8a86,r.x+r.r*.8,r.r*.2,r.z+r.r*.5,rnd()*2,rnd()*3,0))}
  for(let i=0;i<46;i++){const e=(rnd()*4)|0,a=(rnd()*2-1)*38,b=34+rnd()*5;let x=e<2?a:(e===2?b:-b),z=e<2?(e===0?b:-b):a;
    if(Math.hypot(x+24,z-24)<17||Math.hypot(x-24,z+24)<19||PILE_AT.some(p=>Math.hypot(x-p[0],z-p[1])<6))continue;
    const h=1.8+rnd()*1.6;parts.push(Cy(.16,.2,.8,0x5a4630,x,.4,z));parts.push(Cy(0,.9,h,rnd()<.5?0x2f6b3a:0x3c7a40,x,.8+h/2,z,0,0,0,6))}
  table.add(new THREE.Mesh(merge(parts),matV));
}

// ============ instanced helpers ============
const tmpM=new THREE.Matrix4(),tmpV=new THREE.Vector3(),tmpS=new THREE.Vector3(),tmpC=new THREE.Color(),tmpQ=new THREE.Quaternion();
function inst(geo,mat,n){const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;m.setColorAt(0,tmpC.set(0xffffff));m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);table.add(m);m.n=0;m.max=n;return m}
function put(m,x,y,z,q,sx,sy,sz,hex,k=1){if(m.n>=m.max)return;tmpM.compose(tmpV.set(x,y,z),q,tmpS.set(sx,sy,sz));m.setMatrixAt(m.n,tmpM);tmpC.setHex(hex);if(k!==1)tmpC.multiplyScalar(k);m.setColorAt(m.n,tmpC);m.n++}
function flush(m){m.count=m.n;m.n=0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
const shadows=inst(new THREE.CircleGeometry(1,16).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}),300);
const rings=inst(new THREE.RingGeometry(.84,1,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false}),260);
const bars=inst(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({depthTest:false,transparent:true}),520);bars.renderOrder=5;
const fxBox=inst(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),320);
const fxSph=inst(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),160);

// ============ audio ============
let actx=null,noiseBuf=null;
function audioOn(){try{if(!actx){actx=new(window.AudioContext||window.webkitAudioContext)();noiseBuf=actx.createBuffer(1,actx.sampleRate*2,actx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}actx.resume()}catch(e){}}
const SFX={shot:{noise:1,ft:'highpass',f0:1800,f1:900,dur:.06,vol:.07,gap:.05},cannon:{noise:1,ft:'lowpass',f0:900,f1:120,dur:.28,vol:.22,gap:.08,tone:140,tone1:50},
  rocket:{noise:1,ft:'bandpass',f0:600,f1:2200,dur:.35,vol:.1,gap:.1},boom:{noise:1,ft:'lowpass',f0:700,f1:60,dur:.6,vol:.35,gap:.08},
  big:{noise:1,ft:'lowpass',f0:500,f1:40,dur:1.8,vol:.7,gap:.5,tone:70,tone1:30},click:{tone:740,tone1:980,dur:.06,vol:.12,gap:.03},
  deny:{tone:160,tone1:110,wave:'square',dur:.16,vol:.07,gap:.1},done:{tone:520,tone1:1040,wave:'triangle',dur:.25,vol:.12,gap:.2},alarm:{tone:880,tone1:440,wave:'sawtooth',dur:.5,vol:.08,gap:1}};
function sfx(k){if(!actx||actx.state!=='running')return;const S=SFX[k],now=actx.currentTime;if(now-(S.last||-9)<S.gap)return;S.last=now;
  const g=actx.createGain();g.connect(actx.destination);g.gain.setValueAtTime(S.vol,now);g.gain.exponentialRampToValueAtTime(.001,now+S.dur);
  if(S.noise){const n=actx.createBufferSource();n.buffer=noiseBuf;const f=actx.createBiquadFilter();f.type=S.ft;f.frequency.setValueAtTime(S.f0,now);f.frequency.exponentialRampToValueAtTime(S.f1,now+S.dur);n.connect(f);f.connect(g);n.start(now,Math.random());n.stop(now+S.dur)}
  if(S.tone){const o=actx.createOscillator();o.type=S.wave||'sine';o.frequency.setValueAtTime(S.tone,now);o.frequency.exponentialRampToValueAtTime(S.tone1,now+S.dur);o.connect(g);o.start(now);o.stop(now+S.dur)}}

// ============ game state ============
let ents=[],piles=[],projs=[],tracers=[],booms=[],pings=[],strikes=[],obs=[];
let players=[],time=0,over=null,uid=0,running=false,dirty=true;
let placing=null,targeting=false,restartArm=0,baseAlertT=0,msg='',msgT=0;
const selected=new Set();
const ghost=new THREE.Mesh(GEO[0].reactor.body,ghostOK);ghost.visible=false;world.add(ghost);

function spawn(type,team,x,z,construct){
  const def=DEF[type],g=GEO[team][type],mesh=new THREE.Mesh(g.body,matV);mesh.position.set(x,0,z);
  const e={id:++uid,type,def,team,r:def.r,x,z,y:0,hp:def.hp,yaw:team===ME?2.4:-.75,mesh,alive:true,cd:rand(.5),scanT:rand(.4),order:null,seen:null,aim:null,cur:null,done:true,prog:1,turYaw:0};
  if(def.b)e.yaw=0;
  if(g.turret){e.tur=new THREE.Mesh(g.turret,matV);e.tur.position.y=g.ty;mesh.add(e.tur)}
  if(g.rotor){e.rot=new THREE.Mesh(g.rotor,matV);e.rot.position.y=g.ry;mesh.add(e.rot)}
  if(construct){e.done=false;e.prog=0;e.hp=def.hp*.1}
  if(type==='harvester')e.h={state:'seek',pile:null,load:0,t:0};
  world.add(mesh);ents.push(e);return e;
}
function reset(){
  for(const e of ents)world.remove(e.mesh);for(const p of piles)world.remove(p.mesh);
  ents=[];piles=[];projs=[];tracers=[];booms=[];pings=[];strikes=[];selected.clear();
  players=[0,1].map(()=>({credits:2000,q:{hq:[],barracks:[],factory:[]},prog:{hq:0,barracks:0,factory:0},strikeCd:40,sup:0,use:0,low:false}));
  time=0;over=null;placing=null;targeting=false;ghost.visible=false;
  for(const[x,z,amt]of PILE_AT){const mesh=new THREE.Mesh(pileGeo,matV);mesh.position.set(x,0,z);mesh.rotation.y=x*.7+z;world.add(mesh);piles.push({x,z,r:2,amount:amt,max:amt,mesh,def:{r:2,h:2},y:0,alive:true})}
  spawn('hq',ME,-24,24);spawn('hq',FOE,24,-24);
  for(const[t,s]of[[ME,1],[FOE,-1]]){spawn('harvester',t,-17*s,26*s);spawn('harvester',t,-26*s,17*s);for(let i=0;i<4;i++)spawn('rifle',t,(-17+i*1.6)*s,17*s)}
  aiReset();say('Build a Reactor, then a Barracks','#9fd3ff',6);dirty=true;
}
const count=(team,type)=>{let n=0;for(const e of ents)if(e.alive&&e.team===team&&e.type===type&&e.done)n++;return n};
const has=(team,type)=>count(team,type)>0;
function unitCount(team){let n=0;for(const e of ents)if(e.alive&&e.team===team&&!e.def.b)n++;const q=players[team].q;return n+q.hq.length+q.barracks.length+q.factory.length}
function say(text,color='#ffffff',dur=4){msg=text;msgT=dur;drawBanner(text,color);dirty=true}

function queueUnit(team,type){
  const d=DEF[type],pl=players[team];
  if(!has(team,d.from))return'Needs '+DEF[d.from].name;
  if(d.req&&!has(team,d.req))return'Needs '+DEF[d.req].name;
  if(pl.credits<d.cost)return'Not enough credits';
  if(unitCount(team)>=CAP)return'Unit cap reached';
  if(pl.q[d.from].length>=9)return'Queue full';
  pl.credits-=d.cost;pl.q[d.from].push(type);return null;
}
function placementValid(type,x,z,team){
  const r=DEF[type].r;if(Math.abs(x)>MAP-r||Math.abs(z)>MAP-r)return false;
  let near=false;
  for(const e of ents){if(!e.alive||!e.def.b)continue;const d=Math.hypot(e.x-x,e.z-z);if(d<e.def.r+r+1)return false;if(e.team===team&&d<24)near=true}
  for(const o of ROCKS)if(Math.hypot(o.x-x,o.z-z)<o.r+r+.5)return false;
  for(const o of piles)if(Math.hypot(o.x-x,o.z-z)<o.r+r+2)return false;
  return near;
}
function launchStrike(team,x,z){strikes.push({team,x,z,t:3.5});players[team].strikeCd=team===ME?90:130;if(team===FOE){say('Orbital strike inbound!','#ff7a59');sfx('alarm')}}

// ---- combat ----
function inRange(e,t){const d=e.def,dist=Math.hypot(t.x-e.x,t.z-e.z)-t.def.r;return dist<=d.range&&!(d.minRange&&dist<d.minRange)&&d.dmg[t.def.cls]>0}
function scan(e){
  const d=e.def;e.seen=null;e.aim=null;const sight=d.range+6;let bs=1e9,ba=1e9;
  for(const o of ents){if(o.team===e.team||!o.alive)continue;const dm=d.dmg[o.def.cls];if(!dm)continue;
    const dist=Math.hypot(o.x-e.x,o.z-e.z)-o.def.r;if(dist>sight)continue;
    const sc=dist/(dm/d.maxDmg+.25);if(sc<bs){bs=sc;e.seen=o}
    if(dist<=d.range&&!(d.minRange&&dist<d.minRange)&&sc<ba){ba=sc;e.aim=o}}
}
function combat(e,dt){
  const d=e.def;e.cur=null;if(!d.range)return;e.cd-=dt;
  if(d.b&&(!e.done||players[e.team].low))return;
  e.scanT-=dt;if(e.scanT<=0){e.scanT=.3+rand(.15);scan(e)}
  const o=e.order;let t=null;
  if(o&&o.t==='attack'&&o.target.alive&&inRange(e,o.target))t=o.target;
  else if(e.aim&&e.aim.alive&&inRange(e,e.aim))t=e.aim;
  e.cur=t;if(t&&e.cd<=0){e.cd=d.rof*(.9+rand(.2));fire(e,t)}
}
function fire(e,t){
  const d=e.def,sx=e.x,sy=e.y+d.h*.75,sz=e.z,dm=d.dmg[t.def.cls];
  if(d.proj==='tracer'){tracers.push({sx,sy,sz,ex:t.x+rand(-.3,.3),ey:t.y+t.def.h*.5,ez:t.z+rand(-.3,.3),t:.09});damage(t,dm,e);sfx('shot')}
  else if(d.proj==='arc'){const dist=Math.hypot(t.x-sx,t.z-sz);projs.push({k:'arc',src:e,team:e.team,sx,sy,sz,tx:t.x+rand(-1,1),tz:t.z+rand(-1,1),t:0,T:dist/15+.4,H:dist*.3,x:sx,y:sy,z:sz,dx:0,dy:1,dz:0});sfx('cannon')}
  else{projs.push({k:d.proj,src:e,team:e.team,target:t,dm,x:sx,y:sy,z:sz,tx:t.x,ty:t.y+t.def.h*.5,tz:t.z,speed:d.proj==='rocket'?20:45,dx:0,dy:0,dz:1});sfx(d.proj==='rocket'?'rocket':'cannon')}
}
function boom(x,y,z,r,color=0xffa040,T=.45){booms.push({x,y,z,r,t:0,T,color})}
function damage(t,amt,src){
  if(!t.alive)return;t.hp-=amt;
  if(src&&src.alive&&src.team!==t.team){
    if(t.team===FOE)aiAlarm(t,src);
    else if(t.def.b&&time>baseAlertT){baseAlertT=time+20;say('Your base is under attack','#ffcf5a');sfx('alarm')}
    if(!t.def.b&&!t.order&&t.def.range&&t.type!=='arty'&&t.def.dmg[src.def.cls]>0&&Math.hypot(src.x-t.x,src.z-t.z)<t.def.range+12)t.order={t:'attack',target:src};
  }
  if(t.hp<=0)kill(t);
}
function kill(e){
  e.alive=false;world.remove(e.mesh);selected.delete(e);
  boom(e.x,e.y+e.def.h*.5,e.z,e.def.r*(e.def.b?2.2:1.7));if(e.def.b)boom(e.x,e.def.h,e.z,e.def.r*1.4,0xffe080,.8);
  sfx(e.def.cls==='inf'?'shot':'boom');dirty=true;
}
function checkWin(){
  if(over)return;let a=false,b=false;for(const e of ents)if(e.alive&&e.def.b){if(e.team===ME)a=true;else b=true}
  if(!b){over='win';say('VICTORY','#7dffb0',9999);sfx('done')}else if(!a){over='lose';say('DEFEAT','#ff6a5a',9999);sfx('big')}
}

// ---- movement ----
function nearestPile(e){let b=null,bd=1e9;for(const p of piles){if(p.amount<=0)continue;const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<bd){bd=d;b=p}}return b}
function nearestOwn(e,type){let b=null,bd=1e9;for(const o of ents){if(!o.alive||o.team!==e.team||o.type!==type||!o.done)continue;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<bd){bd=d;b=o}}return b}
function moveUnit(e,dt){
  const d=e.def,o=e.order;let goal=null,stop=.6;
  if(e.h){const h=e.h;
    if(o&&o.t==='move')goal=o;
    else{e.order=null;
      if(h.state==='seek'){if(h.load>0)h.state='return';else{if(!h.pile||h.pile.amount<=0)h.pile=nearestPile(e);if(h.pile)h.state='go'}}
      if(h.state==='go'){if(!h.pile||h.pile.amount<=0)h.state='seek';else{goal=h.pile;stop=h.pile.r+d.r+.4}}
      else if(h.state==='load'){h.t-=dt;if(h.t<=0){const take=Math.min(150,h.pile.amount);h.pile.amount-=take;h.load=take;h.state='return';
        if(h.pile.amount<=0){world.remove(h.pile.mesh);h.pile.alive=false}else h.pile.mesh.scale.setScalar(.45+.55*h.pile.amount/h.pile.max)}}
      else if(h.state==='return'){const hq=nearestOwn(e,'hq');if(hq){goal=hq;stop=hq.def.r+d.r+.6}}
    }
  }else if(o){
    if(o.t==='attack'){if(!o.target.alive)e.order=null;else{goal=o.target;stop=d.range*.85+o.target.def.r}}
    else if(o.t==='move')goal=o;
    else if(o.t==='amove'){if(e.seen&&e.seen.alive){goal=e.seen;stop=d.range*.85+e.seen.def.r}else goal=o}
  }else if(d.range&&e.type!=='arty'&&e.seen&&e.seen.alive){goal=e.seen;stop=d.range*.85+e.seen.def.r}
  let vx=0,vz=0;
  if(goal){
    const dx=goal.x-e.x,dz=goal.z-e.z,dist=Math.hypot(dx,dz);let arrived=dist<=stop;
    if(goal===e.order&&dist<4){goal.near=(goal.near||0)+dt;if(goal.near>2.5)arrived=true}
    if(!arrived){vx=dx/dist*d.speed;vz=dz/dist*d.speed}
    else if(e.h&&!e.order){const h=e.h;if(h.state==='go'){h.state='load';h.t=3}else if(h.state==='return'){players[e.team].credits+=h.load;h.load=0;h.state='seek';dirty=true}}
    else if(goal===e.order){e.order=null;if(e.h){e.h.state='seek';e.h.pile=null}}
  }
  if(!d.fly){
    for(const ob of obs){
      const ox=e.x-ob.x,oz=e.z-ob.z,od=Math.hypot(ox,oz),min=ob.r+d.r;if(od>min+.5||od<1e-4)continue;
      const nx=ox/od,nz=oz/od;
      if(ob!==goal&&(vx||vz)){const dot=vx*nx+vz*nz;if(dot<0){vx-=dot*nx;vz-=dot*nz;const l=Math.hypot(vx,vz);if(l<d.speed*.3){vx=-nz*d.speed;vz=nx*d.speed}else{vx*=d.speed/l;vz*=d.speed/l}}}
      if(od<min-.2){e.x=ob.x+nx*(min-.2);e.z=ob.z+nz*(min-.2)}
    }
  }
  e.x=clamp(e.x+vx*dt,-MAP+1,MAP-1);e.z=clamp(e.z+vz*dt,-MAP+1,MAP-1);
  if(d.fly)e.y+=(d.fly+Math.sin(time*2+e.id)*.25-e.y)*Math.min(1,dt*2);
  const tgt=e.cur;
  if(vx||vz)e.yaw=angLerp(e.yaw,Math.atan2(vx,vz),dt*8);
  else if(tgt&&!e.tur)e.yaw=angLerp(e.yaw,Math.atan2(tgt.x-e.x,tgt.z-e.z),dt*8);
}
function separate(){
  for(let i=0;i<ents.length;i++){const a=ents[i];if(a.def.b||!a.alive)continue;
    for(let j=i+1;j<ents.length;j++){const b=ents[j];if(b.def.b||!b.alive||(!!a.def.fly!==!!b.def.fly))continue;
      let dx=b.x-a.x,dz=b.z-a.z;const min=(a.def.r+b.def.r)*.95;if(Math.abs(dx)>min||Math.abs(dz)>min)continue;
      let dist=Math.hypot(dx,dz);if(dist>=min)continue;if(dist<1e-3){dx=rand(-1,1);dz=rand(-1,1);dist=Math.hypot(dx,dz)||1}
      const p=(min-dist)/2/dist;a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p}}
}

// ---- production ----
function production(dt){
  for(let t=0;t<2;t++){const pl=players[t];
    for(const k of['hq','barracks','factory']){const q=pl.q[k];if(!q.length){pl.prog[k]=0;continue}
      const bs=ents.filter(e=>e.alive&&e.team===t&&e.type===k&&e.done);if(!bs.length)continue;
      const d=DEF[q[0]];pl.prog[k]+=dt*(1+.5*(bs.length-1))*(pl.low?.5:1)/d.time;
      if(pl.prog[k]>=1){pl.prog[k]=0;const type=q.shift(),b=bs[(Math.random()*bs.length)|0];
        let dx=-b.x,dz=-b.z;const l=Math.hypot(dx,dz)||1,a=rand(-.7,.7),c=Math.cos(a),s=Math.sin(a);dx/=l;dz/=l;const rx=dx*c+dz*s,rz=-dx*s+dz*c;
        const e=spawn(type,t,b.x+rx*(b.def.r+d.r+.6),b.z+rz*(b.def.r+d.r+.6));
        if(!e.h)e.order={t:'move',x:clamp(b.x+rx*(b.def.r+6+rand(5)),-MAP+1,MAP-1),z:clamp(b.z+rz*(b.def.r+6+rand(5)),-MAP+1,MAP-1),near:0};
        if(t===ME){sfx('done');dirty=true}}}}
}

// ---- AI ----
const ai={t:0,waveT:210,waveN:0,alarmT:0,plan:[]};
function aiReset(){ai.t=0;ai.waveT=210;ai.waveN=0;ai.alarmT=0;
  ai.plan=[['reactor',9,1],['barracks',-9,-2],['factory',-1,11],['turret',-10,9],['reactor',9,-9],['turret',-16,2],['uplink',0,-11],['turret',-3,18],['reactor',3,19],['barracks',-8,-11]].map(([type,dx,dz])=>({type,x:24+dx,z:-24+dz,e:null}))}
function aiAlarm(victim,src){if(time<ai.alarmT)return;ai.alarmT=time+3;
  for(const e of ents)if(e.team===FOE&&e.alive&&!e.def.b&&e.def.range&&!e.wave&&!e.order&&Math.hypot(e.x-victim.x,e.z-victim.z)<45)e.order={t:'amove',x:src.x,z:src.z,near:0}}
function aiTick(){
  const pl=players[FOE],mine=ents.filter(e=>e.team===FOE&&e.alive);if(!mine.some(e=>e.def.b))return;
  let pending=0;
  for(const s of ai.plan){if(s.e&&s.e.alive)continue;const d=DEF[s.type];if(d.req&&!has(FOE,d.req))continue;
    pending=d.cost;if(pl.credits>=d.cost&&!mine.some(e=>e.def.b&&!e.done)){pl.credits-=d.cost;s.e=spawn(s.type,FOE,s.x,s.z,true);pending=0}break}
  const army=mine.filter(e=>!e.def.b&&e.def.range).length;
  const can=t=>{const d=DEF[t];return has(FOE,d.from)&&(!d.req||has(FOE,d.req))&&pl.credits>=d.cost+(army>=4?pending:0)};
  const harv=mine.filter(e=>e.h).length+pl.q.hq.filter(t=>t==='harvester').length;
  const needHarv=harv<3&&!pl.q.hq.length;
  if(needHarv&&pl.credits>=400)queueUnit(FOE,'harvester');
  if(army<30&&!(needHarv&&army>=3)){
    const fac=has(FOE,'factory');
    if(fac&&!pl.q.factory.length){const r=Math.random();let t=r<.4?'tank':r<.65?'buggy':r<.82?'arty':'gunship';if(!can(t))t=r<.5?'tank':'buggy';if(can(t))queueUnit(FOE,t)}
    if(!pl.q.barracks.length&&(!fac||pl.q.factory.length||pl.credits>=900)){const t=Math.random()<.6?'rifle':'rocket';if(can(t))queueUnit(FOE,t)}
  }
  const idle=mine.filter(e=>!e.def.b&&e.def.range&&!e.wave),need=Math.min(3+ai.waveN*2,20);
  if(time>=ai.waveT&&(idle.length>=need||(time>ai.waveT+50&&idle.length>=3))){idle.forEach(e=>e.wave=true);ai.waveN++;ai.waveT=time+85;say('Enemy assault incoming!','#ff7a59');sfx('alarm')}
  for(const e of mine)if(e.wave&&!e.order){let b=null,bd=1e9;for(const o of ents){if(o.team!==ME||!o.alive)continue;const dd=Math.hypot(o.x-e.x,o.z-e.z)*(o.def.b?1:1.5);if(dd<bd){bd=dd;b=o}}
    if(b)e.order={t:'amove',x:b.x,z:b.z,near:0}}
  if(has(FOE,'uplink')&&pl.strikeCd<=0){const tg=ents.filter(e=>e.team===ME&&e.alive&&e.def.b);if(tg.length){const t=tg[(Math.random()*tg.length)|0];launchStrike(FOE,t.x,t.z)}}
}

// ---- sim ----
function sim(dt){
  time+=dt;if(msgT>0){msgT-=dt;if(msgT<=0){msg='';banner.visible=false;dirty=true}}
  for(const pl of players){pl.sup=0;pl.use=0}
  obs.length=0;
  for(const e of ents){if(!e.alive)continue;if(e.def.b){obs.push(e);if(e.done){const p=e.def.power,pl=players[e.team];if(p>0)pl.sup+=p;else pl.use-=p}}}
  for(const r of ROCKS)obs.push(r);for(const p of piles)if(p.alive)obs.push(p);
  for(let t=0;t<2;t++){const pl=players[t];pl.low=pl.use>pl.sup;if(has(t,'hq'))pl.credits+=dt*(t===ME?2:4);if(has(t,'uplink')&&pl.strikeCd>0)pl.strikeCd-=dt}
  production(dt);
  for(let i=0,n=ents.length;i<n;i++){const e=ents[i];if(!e.alive)continue;
    if(e.def.b){if(!e.done){e.prog+=dt/e.def.time*(players[e.team].low?.6:1);e.hp=Math.min(e.def.hp,e.hp+e.def.hp*.9*dt/e.def.time);if(e.prog>=1){e.prog=1;e.done=true;dirty=true;if(e.team===ME){sfx('done');say(e.def.name+' ready','#9fd3ff',2.5)}}}}
    else moveUnit(e,dt);
    combat(e,dt);
    if(e.tur){const t=e.cur;e.turYaw=angLerp(e.turYaw,t?Math.atan2(t.x-e.x,t.z-e.z)-e.yaw:0,dt*7)}}
  separate();
  for(const p of projs){
    if(p.k==='arc'){p.t+=dt;const f=Math.min(1,p.t/p.T),nx=p.sx+(p.tx-p.sx)*f,ny=p.sy*(1-f)+4*p.H*f*(1-f),nz=p.sz+(p.tz-p.sz)*f;p.dx=nx-p.x;p.dy=ny-p.y;p.dz=nz-p.z;p.x=nx;p.y=ny;p.z=nz;
      if(f>=1){p.dead=true;const d=p.src.def;boom(p.tx,.6,p.tz,d.splash*1.2);sfx('boom');
        for(const o of ents){if(!o.alive||o.team===p.team||o.def.cls==='air')continue;const dist=Math.hypot(o.x-p.tx,o.z-p.tz)-o.def.r*.6;if(dist<d.splash)damage(o,d.dmg[o.def.cls]*(1-.6*Math.max(0,dist)/d.splash),p.src)}}}
    else{const t=p.target;if(t.alive){p.tx=t.x;p.ty=t.y+t.def.h*.5;p.tz=t.z}
      const dx=p.tx-p.x,dy=p.ty-p.y,dz=p.tz-p.z,dist=Math.hypot(dx,dy,dz),step=p.speed*dt;
      if(dist<=step+.3){p.dead=true;boom(p.tx,p.ty,p.tz,p.k==='rocket'?1.2:.9,0xffc060,.25);if(t.alive)damage(t,p.dm,p.src)}
      else{p.dx=dx/dist;p.dy=dy/dist;p.dz=dz/dist;p.x+=p.dx*step;p.y+=p.dy*step;p.z+=p.dz*step}}}
  projs=projs.filter(p=>!p.dead);
  for(const s of strikes){s.t-=dt;if(s.t<=0){s.dead=true;boom(s.x,2,s.z,11,0xfff0c0,1.1);boom(s.x,1,s.z,7,0xff7030,1.5);sfx('big');
    for(const o of ents){if(!o.alive||o.team===s.team)continue;const dist=Math.hypot(o.x-s.x,o.z-s.z);if(dist<9)damage(o,750*(1-.75*dist/9),null)}}}
  strikes=strikes.filter(s=>!s.dead);
  ai.t-=dt;if(ai.t<=0&&!over){ai.t=1;aiTick()}
  if(ents.some(e=>!e.alive)){ents=ents.filter(e=>e.alive);checkWin()}
  if(restartArm>0)restartArm-=dt;
}

// ============ panel / banner / help ============
const CW=1280,CH=420,PW=54,PH=PW*CH/CW;
const pcv=document.createElement('canvas');pcv.width=CW;pcv.height=CH;const pg=pcv.getContext('2d');
const ptex=new THREE.CanvasTexture(pcv);ptex.colorSpace=THREE.SRGBColorSpace;ptex.anisotropy=4;
const panelPivot=new THREE.Group();table.add(panelPivot);
const panel=new THREE.Mesh(new THREE.PlaneGeometry(PW,PH),new THREE.MeshBasicMaterial({map:ptex}));
panel.position.set(0,-3,MAP+9);panel.rotation.x=-.95;panelPivot.add(panel);
const BTN=[['build','reactor'],['build','barracks'],['build','factory'],['build','turret'],['build','uplink'],['cmd','strike'],['cmd','army'],['cmd','help'],
  ['train','harvester'],['train','rifle'],['train','rocket'],['train','buggy'],['train','tank'],['train','arty'],['train','gunship'],['cmd','restart']]
  .map(([k,id],i)=>({k,id,x:12+(i%8)*158,y:84+Math.floor(i/8)*166,w:148,h:154}));
let hoverBtn=null,panelT=0,panelSide=0;
const FONT='"Chakra Petch","Trebuchet MS",system-ui,sans-serif';
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function drawPanel(){
  const g=pg,pl=players[ME];g.fillStyle='#10161e';g.fillRect(0,0,CW,CH);g.fillStyle='#19222d';g.fillRect(0,0,CW,72);
  g.textBaseline='middle';g.textAlign='left';g.font='700 34px '+FONT;
  g.fillStyle='#f2b632';g.fillText('$ '+Math.floor(pl.credits),20,38);
  g.fillStyle=pl.low?'#ff5a4d':'#6fe39a';g.fillText('⚡ '+pl.use+' / '+pl.sup+(pl.low?'  LOW':''),210,38);
  g.fillStyle='#9fb2c6';g.fillText('Units '+unitCount(ME)+' / '+CAP,480,38);
  g.textAlign='right';g.fillStyle=over==='win'?'#7dffb0':over==='lose'?'#ff6a5a':'#e8eef4';g.font='600 28px '+FONT;
  g.fillText(over?(over==='win'?'VICTORY — Restart to play again':'DEFEAT — Restart to try again'):placing?'Choose a site near your base':targeting?'Choose the strike target':msg,CW-20,38);
  for(const b of BTN){
    let name,sub,hint='',ok=true,active=false,prog=0,badge=0;const stripe=b.k==='build'?'#36c2a8':b.k==='train'?'#3d8bff':'#f2b632';
    if(b.k==='build'){const d=DEF[b.id];name=d.name;sub='$'+d.cost;if(d.req&&!has(ME,d.req)){ok=false;hint='Needs '+DEF[d.req].name}else if(pl.credits<d.cost)ok=false;hint=hint||(d.power>0?'+'+d.power+' power':d.power+' power');active=placing===b.id}
    else if(b.k==='train'){const d=DEF[b.id];name=d.name;sub='$'+d.cost;const q=pl.q[d.from];badge=q.filter(t=>t===b.id).length;if(q[0]===b.id)prog=pl.prog[d.from];
      if(!has(ME,d.from)){ok=false;hint='Needs '+DEF[d.from].name}else if(d.req&&!has(ME,d.req)){ok=false;hint='Needs '+DEF[d.req].name}else if(pl.credits<d.cost)ok=false;
      hint=hint||{harvester:'Gathers supplies',rifle:'Anti-infantry',rocket:'Anti-armour / air',buggy:'Fast raider',tank:'Main battle tank',arty:'Long-range siege',gunship:'Air support'}[b.id]}
    else if(b.id==='strike'){name='Orbital';sub='Strike';if(!has(ME,'uplink')){ok=false;hint='Needs Uplink'}else if(pl.strikeCd>0){ok=false;hint='Ready in '+Math.ceil(pl.strikeCd)+'s'}else hint='READY';active=targeting}
    else if(b.id==='army'){name='Select';sub='Army';hint='All combat units'}
    else if(b.id==='help'){name='Help';sub='';hint=helpCard.visible?'Hide controls':'Show controls'}
    else{name='Restart';sub='';hint=restartArm>0?'Press again':'New battle';active=restartArm>0}
    rr(g,b.x,b.y,b.w,b.h,8);g.fillStyle=active?'#2c4a6e':ok?'#1e2a38':'#161d26';g.fill();
    g.fillStyle=stripe;g.globalAlpha=ok?1:.35;g.fillRect(b.x+8,b.y+8,b.w-16,5);g.globalAlpha=1;
    if(hoverBtn===b){g.lineWidth=4;g.strokeStyle='#ffffff';rr(g,b.x+2,b.y+2,b.w-4,b.h-4,7);g.stroke()}
    g.textAlign='center';g.fillStyle=ok?'#e8eef4':'#6b7a8a';g.font='700 25px '+FONT;g.fillText(name,b.x+b.w/2,b.y+44);
    g.font='700 27px '+FONT;g.fillStyle=ok?(b.k==='cmd'?'#e8eef4':'#f2b632'):'#6b7a8a';g.fillText(sub,b.x+b.w/2,b.y+80);
    g.font='500 17px '+FONT;g.fillStyle=ok?'#93a3b3':'#b97a6a';g.fillText(hint,b.x+b.w/2,b.y+116);
    if(prog>0){g.fillStyle='#0b1016';g.fillRect(b.x+12,b.y+b.h-18,b.w-24,8);g.fillStyle='#6fe39a';g.fillRect(b.x+12,b.y+b.h-18,(b.w-24)*prog,8)}
    if(badge){g.fillStyle='#3d8bff';g.beginPath();g.arc(b.x+b.w-22,b.y+34,15,0,7);g.fill();g.fillStyle='#fff';g.font='700 19px '+FONT;g.fillText(badge,b.x+b.w-22,b.y+35)}
  }
  ptex.needsUpdate=true;
}
const bcv=document.createElement('canvas');bcv.width=1024;bcv.height=160;const btex=new THREE.CanvasTexture(bcv);btex.colorSpace=THREE.SRGBColorSpace;
const banner=new THREE.Mesh(new THREE.PlaneGeometry(44,44*160/1024),new THREE.MeshBasicMaterial({map:btex,transparent:true,depthTest:false}));banner.position.y=17;banner.renderOrder=6;banner.visible=false;table.add(banner);
function drawBanner(text,color){const g=bcv.getContext('2d');g.clearRect(0,0,1024,160);g.font='700 78px '+FONT;g.textAlign='center';g.textBaseline='middle';g.lineWidth=12;g.strokeStyle='rgba(5,8,12,.85)';g.lineJoin='round';g.strokeText(text,512,84,990);g.fillStyle=color;g.fillText(text,512,84,990);btex.needsUpdate=true;banner.visible=true}
const hcv=document.createElement('canvas');hcv.width=1024;hcv.height=600;const htex=new THREE.CanvasTexture(hcv);htex.colorSpace=THREE.SRGBColorSpace;
const helpCard=new THREE.Mesh(new THREE.PlaneGeometry(40,40*600/1024),new THREE.MeshBasicMaterial({map:htex,transparent:true,opacity:.95}));helpCard.position.set(0,15,-MAP-4);panelPivot.add(helpCard);
function drawHelp(xr){const g=hcv.getContext('2d');g.fillStyle='#10161e';g.fillRect(0,0,1024,600);g.fillStyle='#f2b632';g.fillRect(0,0,1024,8);
  g.textBaseline='middle';g.textAlign='left';g.font='700 46px '+FONT;g.fillStyle='#e8eef4';g.fillText('Field manual',40,62);
  const rows=xr?[['Trigger / pinch','Tap a unit to select it; tap it again for all of its kind'],['Sweep ground','Hold and drag to circle-select a group'],['Tap ground','Move there. Tap an enemy to attack it'],['Tap off-table','Deselect and cancel'],['Grip','Grab the table: move and turn. Two grips resize'],['Thumbstick','Turn (left/right) and resize (up/down)'],['Goal','Haulers bring credits. Destroy every enemy building']]
    :[['Left click','Select a unit; click again for all of its kind'],['Left drag','Circle-select a group'],['Click ground','Move there. Click an enemy to attack it'],['Esc','Deselect and cancel'],['Right drag','Orbit the table'],['Wheel','Zoom'],['Goal','Haulers bring credits. Destroy every enemy building']];
  rows.forEach(([a,b],i)=>{const y=140+i*64;g.font='700 30px '+FONT;g.fillStyle='#3d8bff';g.fillText(a,40,y);g.font='500 27px '+FONT;g.fillStyle='#b9c6d3';g.fillText(b,300,y,700)});htex.needsUpdate=true}

function clickButton(b){
  const pl=players[ME];let err=null;
  if(b.id==='restart'){if(restartArm>0){reset();restartArm=0}else restartArm=3;sfx('click');dirty=true;return}
  if(b.id==='help'){helpCard.visible=!helpCard.visible;sfx('click');dirty=true;return}
  if(over)return;
  if(b.k==='build'){const d=DEF[b.id];targeting=false;
    if(placing===b.id)placing=null;else if(d.req&&!has(ME,d.req))err='Needs '+DEF[d.req].name;else if(pl.credits<d.cost)err='Not enough credits';
    else{placing=b.id;ghost.geometry=GEO[ME][b.id].body}}
  else if(b.k==='train')err=queueUnit(ME,b.id);
  else if(b.id==='strike'){placing=null;if(!has(ME,'uplink'))err='Needs Uplink';else if(pl.strikeCd>0)err='Strike charging';else targeting=!targeting}
  else if(b.id==='army'){selected.clear();for(const e of ents)if(e.alive&&e.team===ME&&!e.def.b&&e.def.range)selected.add(e)}
  if(err){say(err,'#ffb0a0',2);sfx('deny')}else sfx('click');dirty=true;
}

// ============ input ============
const pointers=[];
const dotGeo=new THREE.SphereGeometry(1,10,8),dotMat=new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true});
function mkPointer(kind){const p={kind,o:new THREE.Vector3(),d:new THREE.Vector3(0,0,-1),active:false,down:false,was:false,press:null,pressGp:null,drag:false,dragR:0,gp:null,hit:{kind:'none'},grab:false,src:null,dot:new THREE.Mesh(dotGeo,dotMat)};
  p.dot.renderOrder=9;p.dot.visible=false;scene.add(p.dot);pointers.push(p);return p}
const mouseP=mkPointer('mouse');
const orbit={az:0,el:.8,dist:1.75,on:false,x:0,y:0};
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let mouseIn=false;
function setNdc(e){const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);mouseIn=true}
canvas.addEventListener('pointerdown',e=>{audioOn();setNdc(e);try{canvas.setPointerCapture(e.pointerId)}catch(_){}if(e.button===0)mouseP.down=true;else{orbit.on=true;orbit.x=e.clientX;orbit.y=e.clientY}});
canvas.addEventListener('pointermove',e=>{setNdc(e);if(orbit.on){orbit.az-=(e.clientX-orbit.x)*.006;orbit.el=clamp(orbit.el+(e.clientY-orbit.y)*.006,.15,1.5);orbit.x=e.clientX;orbit.y=e.clientY}});
const up=e=>{if(e.button===0)mouseP.down=false;else orbit.on=false};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',()=>{mouseP.down=false;orbit.on=false});
canvas.addEventListener('pointerleave',()=>{mouseIn=false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();orbit.dist=clamp(orbit.dist*Math.exp(e.deltaY*.001),.5,5)},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Escape'){selected.clear();placing=null;targeting=false;dirty=true}});

const lineGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(0,0,-1)]);
for(let i=0;i<2;i++){
  const c=renderer.xr.getController(i);scene.add(c);const p=mkPointer('xr');p.ctrl=c;
  p.line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0x9fd3ff,transparent:true,opacity:.7}));c.add(p.line);
  c.addEventListener('selectstart',()=>{p.down=true});c.addEventListener('selectend',()=>{p.down=false});
  c.addEventListener('squeezestart',()=>{p.grab=true});c.addEventListener('squeezeend',()=>{p.grab=false});
  c.addEventListener('connected',e=>{p.src=e.data});c.addEventListener('disconnected',()=>{p.src=null;p.down=false;p.grab=false});
}
function buzz(p,v=.4,ms=30){try{p.src&&p.src.gamepad&&p.src.gamepad.hapticActuators&&p.src.gamepad.hapticActuators[0]&&p.src.gamepad.hapticActuators[0].pulse(v,ms)}catch(e){}}

const invT=new THREE.Matrix4(),invP=new THREE.Matrix4(),tA=new THREE.Vector3(),tB=new THREE.Vector3(),oL=new THREE.Vector3(),dL=new THREE.Vector3();
function cast(p){
  const h={kind:'none',t:1e9};p.gp=null;
  tA.copy(p.o).applyMatrix4(invP);tB.copy(p.o).add(p.d).applyMatrix4(invP).sub(tA);let tp=-1,btn=null;
  if(tB.z<-1e-6){const t=-tA.z/tB.z;if(t>0){const x=tA.x+tB.x*t,y=tA.y+tB.y*t;if(Math.abs(x)<PW/2&&Math.abs(y)<PH/2){tp=t;const cx=(x/PW+.5)*CW,cy=(.5-y/PH)*CH;btn=BTN.find(b=>cx>=b.x&&cx<=b.x+b.w&&cy>=b.y&&cy<=b.y+b.h)||null}}}
  oL.copy(p.o).applyMatrix4(invT);dL.copy(p.o).add(p.d).applyMatrix4(invT).sub(oL);let tg=-1;
  if(dL.y<-1e-9){const t=-oL.y/dL.y;if(t>0){const x=oL.x+dL.x*t,z=oL.z+dL.z*t;if(Math.abs(x)<=MAP+2&&Math.abs(z)<=MAP+2){tg=t;p.gp={x:clamp(x,-MAP,MAP),z:clamp(z,-MAP,MAP)}}}}
  if(tp>0&&(tg<0||tp<tg)){h.kind='panel';h.t=tp;h.btn=btn;return h}
  const dd=dL.dot(dL);let best=null,bt=1e9,isPile=false;
  const test=(e,pile)=>{const R=Math.max(e.def.r,e.def.h*.5,.9)*1.1,cx=e.x-oL.x,cy=e.y+e.def.h*.5-oL.y,cz=e.z-oL.z,t=(cx*dL.x+cy*dL.y+cz*dL.z)/dd;if(t<=0||t>=bt)return;
    const px=cx-dL.x*t,py=cy-dL.y*t,pz=cz-dL.z*t;if(px*px+py*py+pz*pz<R*R){best=e;bt=t;isPile=pile}};
  for(const e of ents)if(e.alive)test(e,false);for(const e of piles)if(e.alive)test(e,true);
  if(best){h.kind=isPile?'pile':'ent';h.e=best;h.t=bt}else if(tg>0){h.kind='ground';h.t=tg}
  return h;
}
function ping(x,z,color){pings.push({x,z,t:0,color})}
function commandMove(pt){
  const sel=[...selected];if(!sel.length)return false;const n=sel.length,cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
  sel.forEach((e,i)=>{e.order={t:'move',x:clamp(pt.x+(i%cols-(cols-1)/2)*2.7,-MAP+1,MAP-1),z:clamp(pt.z+(Math.floor(i/cols)-(rows-1)/2)*2.7,-MAP+1,MAP-1),near:0}});
  ping(pt.x,pt.z,0x55ff99);sfx('click');return true;
}
function release(p,h){
  const pr=p.press;p.press=null;const wasDrag=p.drag;p.drag=false;if(!pr)return;
  if(pr.kind==='panel'){if(h.kind==='panel'&&h.btn&&h.btn===pr.btn){clickButton(h.btn);buzz(p)}return}
  if(over)return;
  if(placing){
    if(p.gp&&h.kind!=='none'){const d=DEF[placing];if(placementValid(placing,p.gp.x,p.gp.z,ME)&&players[ME].credits>=d.cost){players[ME].credits-=d.cost;spawn(placing,ME,p.gp.x,p.gp.z,true);placing=null;sfx('click');buzz(p,.7,50)}else{sfx('deny');say('Cannot build there','#ffb0a0',2)}}
    else placing=null;dirty=true;return}
  if(targeting){if(p.gp&&h.kind!=='none'){launchStrike(ME,p.gp.x,p.gp.z);say('Strike launched','#ffcf5a',3);buzz(p,1,120)}targeting=false;dirty=true;return}
  if(wasDrag){selected.clear();for(const e of ents)if(e.alive&&e.team===ME&&!e.def.b&&Math.hypot(e.x-p.pressGp.x,e.z-p.pressGp.z)<=p.dragR+e.def.r)selected.add(e);if(selected.size){sfx('click');buzz(p)}return}
  if(h.kind==='none'){selected.clear();return}
  if(h.kind==='ent'){const e=h.e;
    if(e.team===ME){if(e.def.b){say(e.def.name+(e.done?'':' (building)'),'#9fd3ff',1.5);return}
      if(selected.size===1&&selected.has(e)){for(const o of ents)if(o.alive&&o.team===ME&&o.type===e.type&&Math.hypot(o.x-e.x,o.z-e.z)<30)selected.add(o)}else{selected.clear();selected.add(e)}sfx('click');buzz(p)}
    else{let n=0;for(const u of selected)if(u.def.range&&u.def.dmg[e.def.cls]>0){u.order={t:'attack',target:e};n++}else if(!u.h)u.order={t:'move',x:e.x,z:e.z,near:0};if(selected.size){ping(e.x,e.z,0xff5544);sfx('click');buzz(p,.6,40)}}
    return}
  if(h.kind==='pile'){let any=false;for(const u of selected){if(u.h){u.order=null;u.h.pile=h.e;u.h.state=u.h.load>0?'return':'go';any=true}}if(any){ping(h.e.x,h.e.z,0xf2b632);sfx('click')}else if(p.gp)commandMove(p.gp);return}
  if(h.kind==='ground'&&p.gp){if(commandMove(p.gp))buzz(p,.3,20)}
}

let grabKey='',grab={};const gA=new THREE.Vector3();
function anchorSet(w){toLocal(w,gA);grab.pL=gA.clone()}
function anchorApply(w){const c=Math.cos(T.yaw),s=Math.sin(T.yaw),x=grab.pL.x*T.scale,z=grab.pL.z*T.scale;T.pos.set(w.x-(x*c+z*s),w.y-grab.pL.y*T.scale,w.z-(-x*s+z*c))}
const mid=new THREE.Vector3();
function updateGrab(dt,xr){
  const g=xr?pointers.filter(p=>p.kind==='xr'&&p.grab&&p.active):[];const key=g.map(p=>pointers.indexOf(p)).join();
  if(g.length===1){const p=g[0],cy=Math.atan2(p.d.x,p.d.z);if(key!==grabKey){anchorSet(p.o);grab.off=T.yaw-cy}T.yaw=cy+grab.off;anchorApply(p.o)}
  else if(g.length===2){const a=g[0].o,b=g[1].o;mid.copy(a).add(b).multiplyScalar(.5);const dist=Math.max(.02,a.distanceTo(b)),ang=Math.atan2(b.x-a.x,b.z-a.z);
    if(key!==grabKey){anchorSet(mid);grab.d0=dist;grab.s0=T.scale;grab.a0=ang;grab.y0=T.yaw}
    T.scale=clamp(grab.s0*dist/grab.d0,.004,.2);T.yaw=grab.y0+(ang-grab.a0);anchorApply(mid)}
  grabKey=key;
  if(xr){const s=renderer.xr.getSession();if(s)for(const src of s.inputSources){const gp=src.gamepad;if(!gp||gp.axes.length<4)continue;const ax=gp.axes[2],ay=gp.axes[3];if(Math.abs(ax)>.25)T.yaw-=ax*dt*1.4;if(Math.abs(ay)>.25)T.scale=clamp(T.scale*(1-ay*dt*.9),.004,.2)}}
}

let xrMode=null,needPlace=0;const fwd=new THREE.Vector3(),camL=new THREE.Vector3();
function updateInput(dt){
  const xr=renderer.xr.isPresenting;
  if(xr&&needPlace>0&&--needPlace===0){camera.getWorldDirection(fwd);fwd.y=0;if(fwd.lengthSq()<1e-4)fwd.set(0,0,-1);fwd.normalize();
    T.scale=.015;T.yaw=Math.atan2(-fwd.x,-fwd.z);T.pos.copy(camera.position).addScaledVector(fwd,.95);T.pos.y=clamp(camera.position.y-.6,.55,1.05)}
  updateGrab(dt,xr);applyTable();
  if(!xr){const od=orbit.dist*Math.max(1,1.3/camera.aspect);camera.position.set(T.pos.x+Math.sin(orbit.az)*Math.cos(orbit.el)*od,T.pos.y+Math.sin(orbit.el)*od,T.pos.z+Math.cos(orbit.az)*Math.cos(orbit.el)*od);camera.lookAt(T.pos.x,T.pos.y-.08,T.pos.z);camera.updateMatrixWorld()}
  toLocal(camera.position,camL);const a=Math.atan2(camL.x,camL.z),cur=panelSide*H2;let da=((a-cur+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  if(Math.abs(da)>1.0){panelSide=((Math.round(a/H2)%4)+4)%4;panelPivot.rotation.y=panelSide*H2}
  table.updateMatrixWorld(true);invT.copy(table.matrixWorld).invert();invP.copy(panel.matrixWorld).invert();
  let hb=null,gpPtr=null;
  for(const p of pointers){
    if(p.kind==='mouse'){p.active=!xr&&mouseIn&&!orbit.on&&running;if(p.active){ray.setFromCamera(ndc,camera);p.o.copy(ray.ray.origin);p.d.copy(ray.ray.direction)}}
    else{p.active=xr&&p.ctrl.visible&&running;if(p.active){p.o.copy(p.ctrl.position);p.d.set(0,0,-1).applyQuaternion(p.ctrl.quaternion)}}
    if(!p.active){p.dot.visible=false;p.down=false;p.was=false;p.press=null;p.drag=false;p.hit={kind:'none'};continue}
    const h=cast(p);p.hit=h;if(h.kind==='panel'&&h.btn)hb=h.btn;if(p.gp&&h.kind!=='panel'&&!gpPtr)gpPtr=p;
    if(p.down&&!p.was){p.press=h;p.pressGp=p.gp&&h.kind!=='panel'?{x:p.gp.x,z:p.gp.z}:null;p.drag=false}
    if(p.down&&p.press&&p.pressGp&&p.gp&&!placing&&!targeting){const r=Math.hypot(p.gp.x-p.pressGp.x,p.gp.z-p.pressGp.z);if(r>1.6)p.drag=true;p.dragR=r}
    if(!p.down&&p.was)release(p,h);
    p.was=p.down;
    const vis=h.kind!=='none';
    if(p.kind==='xr'){const len=vis?h.t:2.5;p.line.scale.z=len;p.dot.visible=vis;if(vis){p.dot.position.copy(p.o).addScaledVector(p.d,h.t);p.dot.scale.setScalar(.004+h.t*.004)}}
  }
  if(hb!==hoverBtn){hoverBtn=hb;dirty=true}
  ghost.visible=false;
  if(placing&&gpPtr){ghost.visible=true;ghost.position.set(gpPtr.gp.x,0,gpPtr.gp.z);ghost.material=placementValid(placing,gpPtr.gp.x,gpPtr.gp.z,ME)?ghostOK:ghostBad}
  strikeAim=targeting&&gpPtr?gpPtr.gp:null;
}
let strikeAim=null;

// ============ visuals sync ============
const qL=new THREE.Quaternion(),qT=new THREE.Quaternion(),rightV=new THREE.Vector3(),frontV=new THREE.Vector3(),Zax=new THREE.Vector3(0,0,1),dirV=new THREE.Vector3();
function sync(dt){
  qT.setFromAxisAngle(Y,T.yaw);qL.copy(qT).invert().multiply(camera.quaternion);rightV.set(1,0,0).applyQuaternion(qL);frontV.set(0,0,1).applyQuaternion(qL);
  banner.quaternion.copy(qL);
  const hov=new Set();for(const p of pointers)if(p.active&&(p.hit.kind==='ent'||p.hit.kind==='pile'))hov.add(p.hit.e);
  for(const e of ents){
    const m=e.mesh;m.position.set(e.x,e.y,e.z);m.rotation.y=e.yaw;if(e.def.b)m.scale.y=.12+.88*e.prog;if(e.tur)e.tur.rotation.y=e.turYaw;if(e.rot)e.rot.rotation.y+=dt*28;
    const r=e.def.r;{const sr=e.def.b?r*1.05:r*1.2;put(shadows,e.x,.05,e.z,QI,sr,1,sr,0)};
    const sel=selected.has(e),hv=hov.has(e);
    if(sel)put(rings,e.x,.09,e.z,QI,r*1.5,1,r*1.5,0x55ff99);else if(hv)put(rings,e.x,.09,e.z,QI,r*1.5,1,r*1.5,e.team===ME?0xffffff:0xff5544);
    if(sel||hv||e.hp<e.def.hp-.5){const w=Math.max(1.5,r*1.5),f=clamp(e.hp/e.def.hp,0,1),y=e.y+e.def.h+.8;
      put(bars,e.x,y,e.z,qL,w+.16,.36,1,0x0b1016);const off=-(1-f)*w/2;
      put(bars,e.x+rightV.x*off+frontV.x*.05,y+rightV.y*off+frontV.y*.05,e.z+rightV.z*off+frontV.z*.05,qL,Math.max(.01,w*f),.22,1,f>.5?0x55e08a:f>.25?0xf2c032:0xff4d40)}
  }
  for(const p of piles)if(p.alive&&hov.has(p))put(rings,p.x,.09,p.z,QI,3,1,3,0xf2b632);
  for(const p of pointers)if(p.drag&&p.pressGp)put(rings,p.pressGp.x,.1,p.pressGp.z,QI,p.dragR,1,p.dragR,0xffe066);
  for(const p of pings){p.t+=dt;const s=.6+p.t*5;put(rings,p.x,.1,p.z,QI,s,1,s,p.color,1-p.t/.6)}pings=pings.filter(p=>p.t<.6);
  if(strikeAim)put(rings,strikeAim.x,.1,strikeAim.z,QI,9,1,9,0xff5544);
  for(const s of strikes){const k=9*(.3+.7*(s.t/3.5));put(rings,s.x,.12,s.z,QI,k,1,k,0xff3322);put(rings,s.x,.12,s.z,QI,9,1,9,0xff3322);put(fxBox,s.x,30,s.z,QI,.25,60,.25,0xff5533)}
  for(const t of tracers){t.t-=dt;dirV.set(t.ex-t.sx,t.ey-t.sy,t.ez-t.sz);const len=dirV.length()||1;tmpQ.setFromUnitVectors(Zax,dirV.multiplyScalar(1/len));put(fxBox,(t.sx+t.ex)/2,(t.sy+t.ey)/2,(t.sz+t.ez)/2,tmpQ,.07,.07,len,0xffe9a0)}tracers=tracers.filter(t=>t.t>0);
  for(const p of projs){dirV.set(p.dx,p.dy,p.dz);if(dirV.lengthSq()<1e-8)dirV.set(0,1,0);tmpQ.setFromUnitVectors(Zax,dirV.normalize());
    if(p.k==='arc')put(fxBox,p.x,p.y,p.z,tmpQ,.35,.35,.8,0x30343a);else if(p.k==='rocket')put(fxBox,p.x,p.y,p.z,tmpQ,.18,.18,.9,0xff9a3d);else put(fxBox,p.x,p.y,p.z,tmpQ,.16,.16,.7,0xfff2b0)}
  for(const b of booms){b.t+=dt;const f=b.t/b.T,s=b.r*(.3+.7*Math.sqrt(f));put(fxSph,b.x,b.y,b.z,QI,s,s,s,b.color,Math.max(0,1-f))}booms=booms.filter(b=>b.t<b.T);
  flush(shadows);flush(rings);flush(bars);flush(fxBox);flush(fxSph);
  panelT-=dt;if(dirty||panelT<=0){drawPanel();dirty=false;panelT=.25}
}

// ============ session / boot ============
const menu=document.getElementById('menu'),hud=document.getElementById('hud'),note=document.getElementById('note');
const bAR=document.getElementById('bAR'),bVR=document.getElementById('bVR');
function resize(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;if(renderer.xr.isPresenting)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
async function enter(mode){
  audioOn();
  try{const s=await navigator.xr.requestSession(mode,{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});
    xrMode=mode;const ar=mode==='immersive-ar';scene.background=ar?null:BG;env.visible=!ar;renderer.setClearColor(0x000000,0);
    await renderer.xr.setSession(s);try{renderer.xr.setFoveation(1)}catch(e){}
    needPlace=8;running=true;menu.hidden=true;hud.hidden=true;drawHelp(true);
    s.addEventListener('end',()=>{xrMode=null;scene.background=BG;env.visible=true;running=false;menu.hidden=false;T.pos.set(0,.8,0);T.yaw=0;T.scale=.015;drawHelp(false);setTimeout(resize,50)});
  }catch(e){note.textContent='Could not start the headset session: '+(e&&e.message||e)}
}
bAR.onclick=()=>enter('immersive-ar');bVR.onclick=()=>enter('immersive-vr');
document.getElementById('bFlat').onclick=()=>{audioOn();running=true;menu.hidden=true;hud.hidden=false};
hud.onclick=()=>{running=false;menu.hidden=false;hud.hidden=true};
(async()=>{let ar=false,vr=false;
  try{if(navigator.xr){ar=await navigator.xr.isSessionSupported('immersive-ar');vr=await navigator.xr.isSessionSupported('immersive-vr')}}catch(e){}
  bAR.disabled=!ar;bVR.disabled=!vr;
  if(!ar&&!vr)note.textContent='No headset session is available in this browser view. Open the page directly in the Quest browser over HTTPS for mixed reality, or play on this screen.';
})();

reset();drawHelp(false);applyTable();
const clock=new THREE.Clock();
function frame(){const dt=Math.min(clock.getDelta(),.05);updateInput(dt);if(running)sim(dt);sync(dt)}
renderer.setAnimationLoop(()=>{frame();renderer.render(scene,camera)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{dirty=true;drawHelp(!!xrMode)});
window.__game={proj:(x,y,z,onPanel)=>{const v=new THREE.Vector3(x,y,z);(onPanel?panel:table).localToWorld(v);v.project(camera);return[(v.x+1)/2*canvas.clientWidth,(1-v.y)/2*canvas.clientHeight]},sel:()=>selected.size,PW,PH,CW,CH,piles:()=>piles,get ents(){return ents},players:()=>players,sim,state:()=>({time,over,n:ents.length}),start:()=>{running=true;menu.hidden=true},queueUnit,clickButton,BTN};
