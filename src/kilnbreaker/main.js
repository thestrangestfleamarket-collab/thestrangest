// KILNBREAKER: weapons, sentries, glazes, the yard and the page, on a screen or in a headset
import * as T from 'three';
import { makeLook } from './look.js';
import * as AIR from './air.js';
const $=i=>document.getElementById(i), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), {random:R,min,max,sin,cos,PI,exp,hypot}=Math;
const clamp=(x,a,b)=>max(a,min(b,x)), rnd=(a,b)=>a+R()*(b-a), pick=a=>a[R()*a.length|0];
const UP=V(0,1,0), YARD=12.2;

/* ---------- renderer, scene ---------- */
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=true; renderer.xr.enabled=true; renderer.xr.setReferenceSpaceType('local-floor');
document.body.prepend(renderer.domElement);
const scene=new T.Scene(); scene.fog=new T.Fog('#c9705c',18,150);
const camera=new T.PerspectiveCamera(75,1,.05,260), rig=new T.Group(); rig.add(camera); scene.add(rig);
scene.add(new T.HemisphereLight('#7fb9c4','#9a5a48',.7));
const sun=new T.DirectionalLight('#ffa764',4.6); sun.position.set(-14,9.5,-16); sun.castShadow=true; sun.userData.disc=V(-14,4.2,-16).normalize();
sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-17,right:17,top:12,bottom:-11,near:1,far:60}); sun.shadow.bias=-.0004; sun.shadow.normalBias=.025; sun.shadow.radius=2.5; scene.add(sun);
const LOOK=makeLook(renderer,scene,camera,sun);let PICK='auto';try{PICK=localStorage.getItem('kilnbreaker.look')||'auto'}catch{}
const phone=matchMedia('(pointer:coarse)').matches||/Quest|OculusBrowser/.test(navigator.userAgent),startLevel=()=>PICK=='auto'?(phone?'light':'full'):PICK;
const resize=()=>{if(renderer.xr.isPresenting)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();LOOK.size(innerWidth,innerHeight);AIR.setScale(LOOK.h*.65)};

const mat=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.8,...o});
const M={clay:mat('#b9502d'),dark:mat('#5b2a20'),bone:mat('#ead3b5'),glaze:mat('#1f9c8e',{roughness:.14}),steel:mat('#d3d9d6',{roughness:.34,metalness:.95}),wood:mat('#74432b'),
  coral:mat('#ef6f49',{roughness:.22}),brick:mat('#dcb8a4',{roughness:1}),wall:mat('#d2ab97',{roughness:1}),glow:new T.MeshBasicMaterial({color:new T.Color('#ffb056').multiplyScalar(4),fog:false}),salt:mat('#cf9384',{roughness:1})};
// CC0 surfaces; the game still runs in flat colour if a file is missing
const TL=new T.TextureLoader(),tex=(n,k=1,srgb=true)=>{const t=TL.load('/kilnbreaker-assets/'+n+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(k,k);t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
const skin=(ms,n,k,ns=1)=>TL.load('/kilnbreaker-assets/'+n+'.jpg',()=>{const a=tex(n,k),b=tex(n+'_n',k,false);for(const m of ms){m.map=a;m.normalMap=b;m.normalScale.setScalar(ns);m.needsUpdate=true}});
skin([M.clay,M.dark,M.bone],'clay',2,1.6);skin([M.coral,M.glaze],'clay',1,.35);skin([M.wood],'wood',1);skin([M.steel],'metal',2,.7);skin([M.salt],'ground',44,1.6);M.salt.color.set('#d98c70');
const arm=(m,n,k)=>TL.load('/kilnbreaker-assets/'+n+'.jpg',()=>{const a=tex(n,1,false);a.repeat.set(...k);m.aoMap=m.roughnessMap=a;m.aoMapIntensity=1.2;m.needsUpdate=true}),brick=(m,u,v)=>{TL.load('/kilnbreaker-assets/brick.jpg',()=>{const a=tex('brick'),b=tex('brick_n',1,false);a.repeat.set(u,v);b.repeat.set(u,v);a.anisotropy=b.anisotropy=8;m.map=a;m.normalMap=b;m.normalScale.setScalar(1.7);m.needsUpdate=true});arm(m,'brick_a',[u,v])};
brick(M.brick,10,6);brick(M.wall,1.15,.5);arm(M.salt,'ground_a',[44,44]);
const crackT=tex('crack',1.4);
const footClay={};TL.load('/kilnbreaker-assets/clay.jpg',()=>{footClay.map=tex('clay',1);footClay.normalMap=tex('clay_n',1,false)});
const mesh=(g,m,p,parent=scene,shadow=true)=>{const o=new T.Mesh(g,m);if(p)o.position.set(...p);o.castShadow=o.receiveShadow=shadow;parent.add(o);return o};
const lathe=(pts,n=14)=>{n=Math.round(n*(phone?1.2:1.8));const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n);const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setY(i,L[i%pts.length]/L.at(-1));return g};

{ // sky
  const m=new T.ShaderMaterial({uniforms:{sky:{value:null},on:{value:0}},side:T.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform sampler2D sky;uniform float on;void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(vec3(.93,.45,.31),vec3(.66,.35,.40),smoothstep(0.,.16,h));c=mix(c,vec3(.10,.33,.37),smoothstep(.1,.42,h));c=mix(c,vec3(.02,.12,.16),smoothstep(.4,1.,h));
  if(on>.5){vec3 q=texture2D(sky,vec2(fract(atan(n.z,n.x)/6.28318+1.065),asin(clamp(h,.004,1.))/3.14159+.5)).rgb;float l=dot(q,vec3(.3,.5,.2));c=c*(.45+l*1.15)+vec3(.95,.42,.26)*smoothstep(.3,.95,l)*smoothstep(.75,.05,h)*.62;}
  float a=atan(n.x,n.z);float b=sin(h*46.+sin(a*3.)*2.2+sin(a*7.)*.7)*.5+.5;c+=vec3(.30,.12,.07)*pow(b,5.)*smoothstep(.02,.1,h)*smoothstep(.42,.14,h)*(1.-on);
  float s=dot(n,normalize(vec3(-14.,4.2,-16.)));c+=vec3(1.,.55,.28)*(smoothstep(.9975,.9982,s)+pow(max(s,0.),40.)*.45);c=pow(max(c,vec3(0.)),vec3(2.3))*1.35;c+=vec3(1.,.52,.2)*pow(max(s,0.),260.)*1.6+vec3(16.,9.,4.)*smoothstep(.9975,.9982,s);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  const s=mesh(new T.SphereGeometry(200,32,20),m,null,scene,false); s.renderOrder=-1;
  const bake=()=>{const p=new T.PMREMGenerator(renderer),sc=new T.Scene(),k=new T.Mesh(s.geometry,m);sc.add(k);scene.environment=p.fromScene(sc,0,.1,400).texture;scene.environmentIntensity=1;p.dispose()};bake();
  TL.load('/kilnbreaker-assets/sky.jpg',t=>{t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;m.uniforms.sky.value=t;m.uniforms.on.value=1;bake()});
}
const hideMir=[];
{ // tiled yard: one drawing gives the colour, the relief and the sheen of every tile
  const Q=phone?2048:4096,cv3=['#54301f','#000','#f2f2f2'].map((bg,i)=>{const c=document.createElement('canvas');c.width=c.height=i?2048:Q;const g=c.getContext('2d',{willReadFrequently:i==1});g.scale(c.width/2048,c.width/2048);g.translate(1024,1024);g.fillStyle=bg;g.fillRect(-1024,-1024,2048,2048);return g});
  const [C,H,S]=cv3,pal=[['#9c5338','#ab6446','#85452f','#a05a3c','#8f5a44'],['#1f8f86','#157a75','#2aa093','#1b857f'],['#e3c29d','#d7b08a','#ebcfae']],arc=(g,a,b,r0,r1,f)=>{g.fillStyle=f;g.beginPath();g.arc(0,0,r1,a,b);g.arc(0,0,r0,b,a,true);g.fill()},v=n=>`rgb(${n},${n},${n})`;
  for(let r=0;r<17;r++){const n=max(6,8+r*6),r0=r*60+4,r1=(r+1)*60-3,fam=r===3||r===10||r===16?1:r===4||r===11?2:0;
    for(let i=0;i<n;i++){const a=i/n*PI*2+(r%2)*PI/n,b=a+PI*2/n-.006-2/(r1+1),gz=fam==1&&!(i%2),k=fam==1&&i%2?2:fam,h=rnd(150,215)|0,e=1.6/(r1+2);
      arc(C,a,b,r0,r1,pal[k][R()*pal[k].length|0]);arc(H,a,b,r0,r1,v(h*.62|0));arc(H,a+e,b-e,r0+1.6,r1-1.6,v(h));const s=gz?rnd(28,48)|0:k==2?rnd(75,115)|0:R()<.22?rnd(80,120)|0:rnd(135,190)|0;arc(S,a,b,r0,r1,v(s));
      if(gz){const q=(a+b)/2,d=(r0+r1)/2;for(const[g,f,z]of[[C,'#f0d6b2',10],[H,v(min(255,h+30)),10],[C,'#c4512c',4]]){g.fillStyle=f;g.beginPath();g.arc(cos(q)*d,sin(q)*d,z,0,7);g.fill()}for(const t of[-1,1])for(const u of[-1,1]){C.fillStyle='#0f5e5b';C.beginPath();C.arc(cos(q+t*(b-a)*.34)*(d+u*15),sin(q+t*(b-a)*.34)*(d+u*15),3.4,0,7);C.fill()}}
      if(R()<.1){for(const[g,f]of[[C,'rgba(40,16,10,.5)'],[H,'rgba(0,0,0,.6)']]){g.strokeStyle=f;g.lineWidth=1;g.beginPath();const q=a+(b-a)*R();let x=cos(q)*r0,y=sin(q)*r0;g.moveTo(x,y);for(let j=1;j<5;j++){const w=q+rnd(-.12,.12)*(b-a),d=r0+(r1-r0)*j/4;g.lineTo(cos(w)*d,sin(w)*d)}g.stroke()}}}}
  for(let i=0;i<260;i++){const x=rnd(-1000,1000),y=rnd(-1000,1000),z=rnd(20,110),g=C.createRadialGradient(x,y,0,x,y,z);g.addColorStop(0,R()<.5?'rgba(40,14,8,.16)':'rgba(236,176,130,.12)');g.addColorStop(1,'rgba(0,0,0,0)');C.fillStyle=g;C.fillRect(x-z,y-z,z*2,z*2)}
  const N=2048,h=H.getImageData(0,0,N,N).data,o=H.createImageData(N,N),d=o.data,at=(x,y)=>h[(((y+N)%N)*N+(x+N)%N)*4];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,nx=(at(x-1,y)-at(x+1,y))/150,ny=(at(x,y+1)-at(x,y-1))/150,l=1/hypot(nx,ny,1);d[i]=nx*l*127+128;d[i+1]=ny*l*127+128;d[i+2]=l*127+128;d[i+3]=255}H.putImageData(o,0,0);
  const [ct,ht,st]=cv3.map((g,i)=>{const t=new T.CanvasTexture(g.canvas);t.anisotropy=16;if(!i)t.colorSpace=T.SRGBColorSpace;return t});
  const m=new T.MeshStandardMaterial({map:ct,normalMap:ht,roughnessMap:st,roughness:1,normalScale:new T.Vector2(.8,.8)});LOOK.floor(m,tex('clay',1,false));
  const fl=mesh(new T.CircleGeometry(13,96),m,[0,0,0]);fl.rotation.x=-PI/2;fl.castShadow=false;const gr=mesh(new T.CircleGeometry(200,48),M.salt,[0,-.06,0],scene,false);gr.rotation.x=-PI/2;gr.receiveShadow=true;hideMir.push(fl,gr);
}
const kilnL=[];let glowC,dustC;
const inst=(g,m,list)=>{const o=new T.InstancedMesh(g,m,list.length),d=new T.Object3D();list.forEach((l,i)=>{d.position.set(l[0],l[1],l[2]);d.rotation.set(0,l[3]||0,0);d.scale.setScalar(l[4]||1);d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.castShadow=o.receiveShadow=true;o.frustumCulled=false;scene.add(o);return o};
const ring=(n,r,y,f=0,s=1)=>Array.from({length:n},(_,i)=>{const a=(i+f)/n*PI*2;return[sin(a)*r,y,cos(a)*r,a,typeof s=='function'?s(i):s]});
{ // kilns and wall
  const ks=i=>[1.1,.86,1.25,.95,1.05,1.3,.9,1.15][i%8], K=ring(8,19,-.05,.5,ks);
  inst(lathe([[3,0],[3.25,.6],[3.2,2.4],[2.8,4],[1.9,5.8],[1.1,7.4],[.85,9],[.95,9.4],[.7,9.45]],22),M.brick,K);
  for(const y of [.7,2.5,4.1]) inst(new T.TorusGeometry(y<1?3.26:y<3?3.2:2.76,.11,6,24).rotateX(PI/2),y==2.5?M.glaze:M.bone,K.map(k=>[k[0],y*k[4],k[2],0,k[4]]));
  const arch=new T.Shape();arch.moveTo(-.85,0);arch.lineTo(-.85,1.5);arch.absarc(0,1.5,.85,PI,0,true);arch.lineTo(.85,0);
  const hole=new T.Path();hole.moveTo(-.68,0);hole.lineTo(-.68,1.45);hole.absarc(0,1.45,.68,PI,0,true);hole.lineTo(.68,0);const mouth=new T.ShapeGeometry(arch,20);arch.absarc;const ringA=new T.Shape();ringA.moveTo(-1.02,0);ringA.lineTo(-1.02,1.5);ringA.absarc(0,1.5,1.02,PI,0,true);ringA.lineTo(1.02,0);ringA.holes.push(hole);
  const front=(k,o)=>[k[0]-sin(k[3])*o*k[4],0,k[2]-cos(k[3])*o*k[4],k[3]+PI,k[4]];
  inst(new T.ExtrudeGeometry(ringA,{depth:.8,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2,curveSegments:20}),M.dark,K.map(k=>front(k,3.75)));
  const fr=inst(mouth.scale(.84,.94,1),AIR.fire(),K.map(k=>front(k,3.3)));fr.castShadow=fr.receiveShadow=false;
  const door=K.map(k=>front(k,4.1)),lampP=ring(16,13.05,3.15,.5);for(const k of door){const l=new T.PointLight('#ff7a30',26,10,1.8);l.position.set(k[0],1.2,k[2]);l.userData.kiln=1;scene.add(l);kilnL.push(l)}
  scene.add(AIR.smoke(K.map(k=>[k[0],9.4*k[4],k[2]])),AIR.embers(door.map(k=>[k[0],.2,k[2]])),glowC=AIR.glows([...lampP.map(k=>({p:[k[0],3.15,k[2]],s:1.5,c:[1.5,.62,.2]})),...door.map(k=>({p:[k[0],1,k[2]],s:5,c:[1.1,.3,.07]}))]),dustC=AIR.dust());
  const bc=document.createElement('canvas');bc.width=128;bc.height=384;{const g=bc.getContext('2d');g.fillStyle='#12706c';g.fillRect(0,0,128,384);g.fillStyle='#e8cfa9';g.fillRect(0,0,128,14);g.fillRect(10,24,4,340);g.fillRect(114,24,4,340);g.fillStyle='#d9552d';g.beginPath();g.arc(64,120,30,0,7);g.fill();g.strokeStyle='#e8cfa9';g.lineWidth=5;for(let i=0;i<16;i++){const a=i/16*PI*2;g.beginPath();g.moveTo(64+cos(a)*36,120+sin(a)*36);g.lineTo(64+cos(a)*47,120+sin(a)*47);g.stroke()}g.lineWidth=6;for(let i=0;i<4;i++){g.beginPath();g.moveTo(24,220+i*30);g.lineTo(64,240+i*30);g.lineTo(104,220+i*30);g.stroke()}g.clearRect(0,0,0,0);g.globalCompositeOperation='destination-out';for(const x of[0,64]){g.beginPath();g.moveTo(x,384);g.lineTo(x+32,352);g.lineTo(x+64,384);g.fill()}}
  const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;bt.anisotropy=8;const bm=AIR.cloth(new T.MeshStandardMaterial({map:bt,alphaTest:.5,side:T.DoubleSide,roughness:.95}));TL.load('/kilnbreaker-assets/leather.jpg',()=>{bm.normalMap=tex('leather_n',2,false);bm.needsUpdate=true});
  const P8=ring(8,12.72,1.72,.25).map(k=>[k[0],k[1],k[2],k[3]+PI]);inst(new T.PlaneGeometry(.62,1.86,4,14),bm,P8);inst(new T.CylinderGeometry(.025,.025,.8,8).rotateZ(PI/2),M.wood,P8.map(k=>[k[0],2.66,k[2],k[3]]));
  inst(new T.BoxGeometry(2.2,.9,.45),M.wall,ring(32,13.4,.4).filter((_,i)=>i%4!=2)); inst(new T.BoxGeometry(2.3,.14,.6),M.glaze,ring(32,13.4,.9).filter((_,i)=>i%4!=2));
  inst(lathe([[.22,0],[.26,.3],[.17,.6],[.16,2.6],[.26,2.8],[.3,3],[0,3.05]],10),M.bone,ring(16,13.05,0,.5));
  inst(new T.SphereGeometry(.15,10,8),M.glow,ring(16,13.05,3.15,.5));
for(const[rr,hh,cc,sd]of[[150,20,'#a8574f',3],[118,11,'#8c4038',8]]){const n=200,p=[],c=[],ix=[],A0=new T.Color(cc),B0=new T.Color('#e08a5e'),k=new T.Color();for(let i=0;i<=n;i++){const a=i/n*PI*2,x=sin(a),z=cos(a),m=(Math.abs(sin(a*3+sd))*.45+Math.abs(sin(a*7+sd*2))*.3+Math.abs(sin(a*17+sd))*.16+Math.abs(sin(a*41+sd*3))*.07),y=hh*min(m*1.25,.62+m*.22),su=max(0,(x*-14+z*-16)/21.3);k.copy(A0).lerp(B0,su*su*.75);p.push(x*rr,-1,z*rr,x*rr,y,z*rr);c.push(k.r*1.15,k.g*1.1,k.b,k.r*.8,k.g*.75,k.b*.85);if(i<n)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),null,scene,false)}
}

/* ---------- audio ---------- */
let AC,out,noiseB;
const snd={init(){if(AC){AC.resume();return}AC=new (window.AudioContext||webkitAudioContext)();out=AC.createDynamicsCompressor();const g=AC.createGain();g.gain.value=.7;out.connect(g).connect(AC.destination);
    noiseB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;
    const w=AC.createBufferSource();w.buffer=noiseB;w.loop=true;w.playbackRate.value=.3;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=260;const v=AC.createGain();v.gain.value=.05;w.connect(f).connect(v).connect(out);w.start()},
  bus(vol,pos){const g=AC.createGain();g.gain.value=vol;const p=AC.createStereoPanner();if(pos){const d=pos.clone().sub(head.pos),l=d.length();g.gain.value=vol/(1+l*.18);p.pan.value=clamp(d.dot(head.right)/(l+.6),-.85,.85)}g.connect(p).connect(out);return g},
  tone(b,f,dur,vol,type='sine',f2,at=0){const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(b);o.start(t);o.stop(t+dur)},
  noise(b,f,q,dur,vol,type='bandpass',f2,at=0){const t=AC.currentTime+at,s=AC.createBufferSource(),l=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseB;l.type=type;l.frequency.setValueAtTime(f,t);if(f2)l.frequency.exponentialRampToValueAtTime(f2,t+dur);l.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(l).connect(g).connect(b);s.start(t,R()*.8);s.stop(t+dur)},
  clang(pos,v=.5){if(!AC)return;const b=this.bus(v,pos),f=rnd(620,900);[1,1.51,2.36,3.17,4.6].forEach((k,i)=>this.tone(b,f*k,.5/(1+i*.4),.3/(1+i),'triangle'));this.noise(b,4200,1,.05,.6)},
  crack(pos,v=.5){if(!AC)return;const b=this.bus(v,pos);this.noise(b,rnd(900,1500),1.2,.12,1);for(let i=0;i<4;i++)this.noise(b,rnd(1800,3600),5,.05,.8,'bandpass',0,.03+R()*.18);this.tone(b,rnd(150,210),.13,.7,'sine',70)},
  whoosh(pos,v=.2){if(!AC)return;this.noise(this.bus(v,pos),500,1.4,.2,1,'bandpass',1500)},
  thud(pos,v=.5){if(!AC)return;this.tone(this.bus(v,pos),130,.22,1,'sine',42)},
  bell(pos,f=330){if(!AC)return;const b=this.bus(.55,pos);[.5,1,1.19,1.5,2,2.74].forEach((k,i)=>this.tone(b,f*k,2.4/(1+i*.3),.3/(1+i*.6)))},
  cast(pos,k){if(!AC)return;const b=this.bus(.5,pos);if(k==0){this.noise(b,300,.7,.45,1,'lowpass',2400)}else if(k==1){[1400,2100,2800].forEach((f,i)=>this.tone(b,f,.3,.2,'sine',f*.6,i*.03))}else{this.tone(b,90,.6,1,'sine',34);this.noise(b,200,.6,.4,.7,'lowpass')}}};
let beatT=0,beat=0; const riff=[1,0,0,2,0,1,3,0,1,0,2,0,3,0,0,2]; // clay-drum pulse during a fight
const music=on=>{if(!AC)return;if(!on){beatT=0;return}if(!beatT||beatT<AC.currentTime-1)beatT=AC.currentTime+.1;while(beatT<AC.currentTime+.12){const at=beatT-AC.currentTime,b=this_bus,k=riff[beat%16];if(k)snd.tone(b,[0,72,146,196][k]*(beat%64>47?1.12:1),.26,.5,'sine',[0,46,110,150][k],at);if(beat%4==2)snd.noise(b,5200,2,.04,.14,'bandpass',0,at);beat++;beatT+=.138}};
let this_bus; const makeBus=()=>{if(!this_bus){this_bus=AC.createGain();this_bus.gain.value=.3;this_bus.connect(out)}};

/* ---------- particles ---------- */
const SH=420,shardM=new T.InstancedMesh(new T.IcosahedronGeometry(.8,0).scale(1.15,.36,.8),new T.MeshStandardMaterial({roughness:.75,flatShading:true}),SH); shardM.frustumCulled=false; shardM.castShadow=true; scene.add(shardM);
const shards=Array.from({length:SH},(_,i)=>{shardM.setColorAt(i,new T.Color('#b9502d'));return{p:V(0,-9,0),v:V(),r:new T.Euler(),w:V(),s:0,t:0}}); let shI=0; const dummy=new T.Object3D(),col=new T.Color();
const puff=AIR.puffs();scene.add(puff);const fxL=new T.PointLight('#ff8a3a',0,7,1.8);scene.add(fxL);const flash=(p,c,k)=>{if(k<fxL.intensity)return;fxL.position.copy(p);fxL.color.set(c);fxL.intensity=k};
const shatter=(p,n,color,vel,size=.07,spread=2.4)=>{puff.add_(p,min(5,1+n/5|0),color,min(1.6,spread*.5),.16+n*.012,.7);for(let i=0;i<n;i++){const s=shards[shI];s.p.copy(p).add(V(rnd(-.09,.09),rnd(-.09,.09),rnd(-.09,.09)));s.v.set(rnd(-1,1),rnd(-.2,1.3),rnd(-1,1)).multiplyScalar(spread);if(vel)s.v.addScaledVector(vel,.35);s.w.set(rnd(-9,9),rnd(-9,9),rnd(-9,9));s.s=size*rnd(.45,1.15);s.t=rnd(3,7);shardM.setColorAt(shI,col.set(color).multiplyScalar(rnd(.75,1.15)));shI=(shI+1)%SH}shardM.instanceColor.needsUpdate=true};
const SP=360,spPos=new Float32Array(SP*3).fill(-99),spCol=new Float32Array(SP*3),sparks=Array.from({length:SP},()=>({v:V(),t:0,c:new T.Color(),g:0}));let spI=0;const me0=V();
const spG=new T.BufferGeometry();spG.setAttribute('position',new T.BufferAttribute(spPos,3));spG.setAttribute('color',new T.BufferAttribute(spCol,3));
const dotC=document.createElement('canvas');dotC.width=dotC.height=32;{const g=dotC.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'#fff');r.addColorStop(.35,'#fffa');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,32,32)}
const dotT=new T.CanvasTexture(dotC), spO=new T.Points(spG,new T.PointsMaterial({size:.09,map:dotT,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));spO.frustumCulled=false;scene.add(spO);
const spark=(p,n,color,sp=3,g=6,life=.5)=>{for(let i=0;i<n;i++){const s=sparks[spI];p.toArray(spPos,spI*3);s.v.randomDirection().multiplyScalar(rnd(.2,1)*sp);s.t=life*rnd(.4,1);s.c.set(color).multiplyScalar(2.4);s.g=g;spI=(spI+1)%SP}};
const stepFx=dt=>{puff.step(dt);AIR.wind.value+=dt;fxL.intensity*=exp(-9*dt);dustC.material.uniforms.eye.value.copy(camera.getWorldPosition(me0));for(let i=0;i<SH;i++){const s=shards[i];if(s.t<=0&&s.s<=0)continue;s.t-=dt;if(s.t<0)s.s=max(0,s.s-dt*.12);s.v.y-=9.8*dt;s.p.addScaledVector(s.v,dt);if(s.p.y<s.s*.35&&s.v.y<0){s.p.y=s.s*.35;s.v.y*=-.3;s.v.x*=.6;s.v.z*=.6;s.w.multiplyScalar(.5)}s.r.x+=s.w.x*dt;s.r.y+=s.w.y*dt;s.r.z+=s.w.z*dt;dummy.position.copy(s.p);dummy.rotation.copy(s.r);dummy.scale.setScalar(max(s.s,1e-5));dummy.updateMatrix();shardM.setMatrixAt(i,dummy.matrix)}shardM.instanceMatrix.needsUpdate=true;
  for(let i=0;i<SP;i++){const s=sparks[i],j=i*3;if(s.t<=0){spPos[j+1]=-99;continue}s.t-=dt;s.v.y-=s.g*dt;spPos[j]+=s.v.x*dt;spPos[j+1]+=s.v.y*dt;spPos[j+2]+=s.v.z*dt;const k=min(1,s.t*4);spCol[j]=s.c.r*k;spCol[j+1]=s.c.g*k;spCol[j+2]=s.c.b*k}spG.attributes.position.needsUpdate=spG.attributes.color.needsUpdate=true};
for(let i=0;i<SH;i++)shardM.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));

/* ---------- text in the world ---------- */
const label=(w,h,px=256)=>{const c=document.createElement('canvas');c.width=w*px;c.height=h*px;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,fog:false,toneMapped:false,depthWrite:false}));
  o.set=(lines,bg)=>{const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(4,4,c.width-8,c.height-8,px*.08);g.fill()}g.fillStyle='#ffeeda';g.textAlign='center';g.textBaseline='middle';
    const H=lines.reduce((a,l)=>a+l[1]*1.25,0)*px;let y=(c.height-H)/2;for(const[s,z,b]of lines){g.font=(b?'400 ':'700 ')+z*px+'px '+(b?'Caprasimo,Georgia,serif':'Karla,sans-serif');y+=z*px*.625;g.fillText(s,c.width/2,y,c.width*.94);y+=z*px*.625}t.needsUpdate=true};return o};

/* ---------- maths ---------- */
const qDir=(()=>{const m=new T.Matrix4(),o=V(),u=V();return(q,d,up=UP)=>{u.copy(up);if(Math.abs(d.dot(u))>.985)u.set(0,0,1).addScaledVector(UP,.1);m.lookAt(o,d,u);return q.setFromRotationMatrix(m)}})();
const damp=(()=>{const d=V(),tmp=V();return(x,v,t,w,dt)=>{const e=exp(-w*dt);d.subVectors(x,t);tmp.copy(d).multiplyScalar(w).add(v).multiplyScalar(dt);v.addScaledVector(tmp,-w).multiplyScalar(e);x.copy(d).add(tmp).multiplyScalar(e).add(t)}})();
const dampQ=(()=>{const q=new T.Quaternion(),d=V(),z=V();return(x,av,t,w,dt)=>{q.copy(t).invert().premultiply(x);if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);const s=hypot(q.x,q.y,q.z),a=2*Math.atan2(s,q.w);d.set(q.x,q.y,q.z).multiplyScalar(s>1e-6?a/s:0);damp(d,av,z,w,dt);const l=d.length();q.setFromAxisAngle(l>1e-7?d.multiplyScalar(1/l):UP,l>1e-7?l:0);x.copy(t).premultiply(q).normalize()}})();
const segs=(()=>{const d1=V(),d2=V(),r=V();return(p1,q1,p2,q2,c1,c2)=>{d1.subVectors(q1,p1);d2.subVectors(q2,p2);r.subVectors(p1,p2);const a=d1.lengthSq(),e=d2.lengthSq(),f=d2.dot(r);let s=0,t=0;
  if(a<1e-8&&e<1e-8){}else if(a<1e-8)t=clamp(f/e,0,1);else{const c=d1.dot(r);if(e<1e-8)s=clamp(-c/a,0,1);else{const b=d1.dot(d2),n=a*e-b*b;s=n>1e-9?clamp((b*f-c*e)/n,0,1):.5;t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a,0,1)}else if(t>1){t=1;s=clamp((b-c)/a,0,1)}}}
  c1.copy(p1).addScaledVector(d1,s);c2.copy(p2).addScaledVector(d2,t);return c1.distanceTo(c2)}})();
const bez=(o,a,b,c,t)=>o.set(0,0,0).addScaledVector(a,(1-t)*(1-t)).addScaledVector(b,2*t*(1-t)).addScaledVector(c,t*t);

/* ---------- weapons: shaft runs along -Z, grip at the origin ---------- */
const GL=[{name:'Ember',c:'#ff7a2e',cost:16,tip:'burns'},{name:'Quench',c:'#8fe9ff',cost:18,tip:'makes clay brittle'},{name:'Thrum',c:'#ffd9a0',cost:28,tip:'throws foes back'}];
const DEF={
  hook:{name:'Hookblade',z0:.12,z1:.88,r:.03,dmg:4.7,w:62,push:1,thr:1},
  trowel:{name:'Trowel',z0:.06,z1:.42,r:.025,dmg:4.2,w:95,push:.5,thr:1.9,stab:1.7},
  maul:{name:'Bell maul',z0:.55,z1:1.02,r:.1,dmg:7.4,w:33,push:2.6,thr:1,ring:1},
  rake:{name:'Kiln fork',z0:.1,z1:1.35,r:.03,dmg:3.7,w:50,push:1.1,thr:1.9,stab:1.8,back:.65},
  saucer:{name:'Saucer',z0:0,z1:.26,r:.05,dmg:4,w:85,push:.8,thr:2.2,home:1},
  lid:{name:'Kiln lid',z0:.04,z1:.05,r:.3,dmg:3,w:60,push:2,thr:1.2,shield:1},
  fist:{name:'Fist',z0:0,z1:.01,r:.075,dmg:2.5,w:99,push:1.5,thr:0}};
const cyl=(r1,r2,l)=>new T.CylinderGeometry(r1,r2,l,10).rotateX(-PI/2);
const flat=(pts,d)=>{const s=new T.Shape();s.moveTo(...pts[0]);for(const p of pts.slice(1))p.length>2?s.quadraticCurveTo(...p):s.lineTo(...p);return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1,curveSegments:8}).translate(0,0,-d/2).rotateY(PI/2)};
// flat(): shape x runs toward -Z, shape y is up
const model=(k,foe)=>{const g=new T.Group(),A=foe?M.dark:M.steel,B=foe?M.clay:M.glaze,add=(ge,m,z=0,y=0)=>mesh(ge,m,[0,y,z],g);
  if(k=='hook'){add(cyl(.018,.022,.24),M.wood);add(new T.SphereGeometry(.032,10,8),B,.13);add(cyl(.05,.05,.03),B,-.12);add(flat([[.13,-.02],[.5,-.05,.86,.13],[.7,.055],[.5,.05,.13,.035]],.007),A)}
  if(k=='trowel'){add(cyl(.018,.02,.16),M.wood);add(cyl(.032,.032,.02),B,-.08);add(flat([[.09,-.022],[.2,-.045],[.42,0],[.2,.045],[.09,.022]],.007),A)}
  if(k=='maul'){add(cyl(.02,.024,1.15),M.wood,-.42);add(cyl(.036,.036,.04),B,.16);const h=add(lathe([[0,.2],[.05,.2],[.085,.13],[.1,-.02],[.15,-.15],[.135,-.16],[0,-.12]],14).rotateX(PI/2),foe?M.clay:M.coral,-.85);h.rotation.y=PI/2;add(cyl(.045,.045,.18),A,-.85)}
  if(k=='rake'){add(cyl(.016,.018,1.65),M.wood,-.18);add(cyl(.03,.024,.08),B,-1);add(flat([[1.02,-.015],[1.12,-.07],[1.38,-.045],[1.15,-.03],[1.16,.03],[1.38,.045],[1.12,.07],[1.02,.015]],.009),A);add(new T.SphereGeometry(.028,8,6),B,.65)}
  if(k=='saucer'){add(lathe([[0,.012],[.09,.012],[.15,.03],[.16,.024],[.1,-.008],[0,-.01]],22),B,-.13);add(new T.TorusGeometry(.155,.008,6,24).rotateX(PI/2),A,-.13,.026)}
  if(k=='lid'){const d=add(lathe([[0,.09],[.06,.085],[.07,.05],[.2,.035],[.31,-.03],[.33,-.03],[.3,-.05],[0,0]],24).rotateX(-PI/2),foe?M.clay:M.glaze,-.05);const r=add(new T.TorusGeometry(.31,.016,6,28),M.bone,-.02)}
  return g};
class Weapon{constructor(k,home,hq){this.k=k;this.def=DEF[k];this.pos=home?home.clone():V();this.quat=hq?hq.clone():new T.Quaternion();this.home=home;this.hq=hq;this.vel=V();this.ang=V();this.a=V();this.b=V();this.hand=null;this.h2=null;this.off=0;this.lock=0;this.idle=0;this.rack=true;this.slot=-1;this.cool=new Map();this.gl=-1;this.glT=0;this.pull=null;this.airT=0;
    if(k!='fist'){this.o=model(k);scene.add(this.o);this.halo=new T.Mesh(this.o.children.at(-1).geometry,new T.MeshBasicMaterial({transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false}));this.halo.scale.setScalar(1.03);this.halo.visible=false;this.o.add(this.halo)}this.ends()}
  ends(){this.a.set(0,0,-this.def.z0).applyQuaternion(this.quat).add(this.pos);this.b.set(0,0,-this.def.z1).applyQuaternion(this.quat).add(this.pos)}
  velAt(p,o){return o.subVectors(p,this.pos).cross(this.ang).negate().add(this.vel)}
  sync(){this.o.position.copy(this.pos);this.o.quaternion.copy(this.quat);this.halo.visible=this.glT>0;if(this.glT>0)this.halo.material.color.set(GL[this.gl].c).multiplyScalar(1.6)}}
const RACK=V(3.6,0,2.2), upQ=new T.Quaternion().setFromAxisAngle(V(1,0,0),PI/2), weapons=[];
{const g=new T.Group();g.position.copy(RACK);g.rotation.y=-1.05;scene.add(g);mesh(new T.BoxGeometry(2.7,.1,.14),M.wood,[0,1.15,-.1],g);mesh(new T.BoxGeometry(2.8,.34,.5),M.clay,[0,.17,0],g);mesh(new T.BoxGeometry(2.9,.06,.58),M.glaze,[0,.36,0],g);for(const x of[-1.35,1.35])mesh(new T.BoxGeometry(.12,1.35,.12),M.bone,[x,.67,-.1],g);g.updateMatrixWorld();
 ['hook','trowel','trowel','maul','rake','saucer','lid','hook'].forEach((k,i)=>{const p=V(-1.15+i*.33,k=='rake'?1.05:k=='maul'?.62:k=='lid'||k=='saucer'?1.3:.75,.05);const q=k=='lid'?new T.Quaternion().setFromAxisAngle(UP,PI):upQ.clone();weapons.push(new Weapon(k,p.applyMatrix4(g.matrixWorld),q.premultiply(g.quaternion)))})}

/* ---------- player ---------- */
const head={pos:V(0,1.68,4.5),fwd:V(0,0,-1),right:V(1,0,0),flat:V(0,0,-1)};
const P={hp:100,max:100,fo:100,foMax:100,pow:1,gl:0,vy:0,slow:false,hurtT:0,alive:true};
const hands=[0,1].map(i=>{const h={i,pos:V(),quat:new T.Quaternion(),vel:V(),last:V(),hist:[],held:null,ge:null,gi:0,charge:0,src:null,ray:V(0,0,-1),was:{},fist:new Weapon('fist'),first:true};h.fist.hand=h;
  const g=h.o=new T.Group(),m=mat('#8a5238'),s=i?1:-1;scene.add(g);skin([m],'leather',1);mesh(new T.SphereGeometry(.05,12,10).scale(.72,1,1.05),m,[0,0,.01],g);for(let f=0;f<4;f++)mesh(new T.CapsuleGeometry(.012,.045,3,6).rotateZ(PI/2),m,[-s*.012,-.022,.035-f*.024],g);mesh(new T.CylinderGeometry(.042,.052,.13,12).rotateX(PI/2.6),M.glaze,[0,-.055,.1],g);mesh(new T.TorusGeometry(.05,.009,6,16),M.bone,[0,-.09,.155],g);
  h.orb=new T.Mesh(new T.SphereGeometry(.05,12,10),new T.MeshBasicMaterial({transparent:true,opacity:.85,fog:false}));h.orb.position.set(0,.05,-.1);h.orb.visible=false;g.add(h.orb);h.trail=AIR.trail();scene.add(h.trail);return h});
const gauge=label(.16,.075,1400);gauge.position.set(0,-.02,.17);gauge.rotation.set(-1.1,0,0);gauge.visible=false;hands[0].o.add(gauge);
const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{a:{value:0}},vertexShader:'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float a;void main(){gl_FragColor=vec4(.8,.18,.06,a*smoothstep(.12,.85,length(u)));}'}));veil.position.z=-.5;veil.renderOrder=99;veil.visible=false;camera.add(veil);
const board=label(2.2,.8);board.visible=false;scene.add(board);let boardT=0;
const say=(t,sub='',d=2.6)=>{$('say').textContent=t;if(sub){const b=document.createElement('small');b.textContent=sub;$('say').append(b)}$('say').style.opacity=1;boardT=d;board.set([[t,.24,1],...(sub?[[sub,.12]]:[])]);board.visible=renderer.xr.isPresenting;board.position.copy(head.pos).addScaledVector(head.flat,3.4);board.position.y=max(3.1,head.pos.y+1.4);board.lookAt(head.pos)};
const buzz=(h,s,ms)=>{try{const a=h&&h.src&&h.src.gamepad&&(h.src.gamepad.hapticActuators||[])[0];if(a&&a.pulse)a.pulse(clamp(s,0,1),ms)?.catch?.(()=>{})}catch{}};
const release=(h,thr)=>{const w=h.held;if(h.ge){h.ge.grab=null;const e=h.ge,v=throwVel(h);if(v.length()>2.2)for(const p of e.v)p.addScaledVector(v,.8);h.ge=null;return}
  if(!w)return;h.held=null;if(w.h2===h){w.h2=null;return}if(w.h2){w.hand=w.h2;w.h2=null;w.off=w.off2;return}
  w.hand=null;w.idle=0;w.airT=0;w.cool.clear();const v=thr||throwVel(h),s=v.length();
  if(xr()&&s<1.6){for(let i=0;i<2;i++)if(hip(i,t9).distanceTo(h.pos)<.24&&!weapons.some(x=>x.slot==i)){w.slot=i;buzz(h,.4,40);return}}
  w.vel.copy(v);w.thrown=s>3?h:null;if(w.def.k=='saucer'||w.k=='saucer')w.ang.set(0,22,0);else if(w.k=='rake'||w.k=='trowel'){if(s>3)qDir(w.quat,t9.copy(v).normalize());w.ang.set(0,0,0)}else if(thr)w.ang.copy(head.right).multiplyScalar(-9);if(s>3)snd.whoosh(h.pos,.3)};
const throwVel=h=>{const v=V();for(const x of h.hist)v.add(x);v.multiplyScalar(1.35/max(1,h.hist.length));if(v.length()>13)v.setLength(13);return v};
const t9=V();
const hip=(i,o)=>o.copy(head.pos).addScaledVector(head.right,i?.25:-.25).addScaledVector(head.flat,.04).setY(head.pos.y-.68);
const take=(h,w)=>{if(w.hand&&w.hand!==h){w.h2=h;h.held=w;w.off2=clamp(-t9.subVectors(h.pos,w.pos).applyQuaternion(new T.Quaternion().copy(w.quat).invert()).z,-.6,1);return}
  w.hand=h;h.held=w;w.pull=null;w.slot=-1;w.rack=false;w.thrown=null;w.cool.clear();w.off=0;if(w.k=='rake'&&xr()){w.off=clamp(-t9.subVectors(h.pos,w.pos).applyQuaternion(new T.Quaternion().copy(w.quat).invert()).z,-.5,.7)}buzz(h,.35,30);if(!xr()&&mode!='title')say(w.def.name,'',1)};
const near=(h,r)=>{let b=null,bd=r;for(const w of weapons){if(w.hand&&(w.hand===h||w.h2||!['maul','rake'].includes(w.k)))continue;const g1=t1.set(0,0,(w.def.back||.1)).applyQuaternion(w.quat).add(w.pos),g2=t2.set(0,0,-(w.k=='maul'?.7:w.k=='rake'?.95:.14)).applyQuaternion(w.quat).add(w.pos),d=segs(h.pos,h.pos,g1,g2,t3,t4);if(d<bd){bd=d;b=w}}return b};
const aimWeapon=(o,d,range=10,cone=.955)=>{let b=null,bs=cone;for(const w of weapons){if(w.hand||w.slot>=0)continue;t1.subVectors(w.pos,o);const l=t1.length();if(l>range)continue;const s=t1.dot(d)/l;if(s>bs){bs=s;b=w}}return b};
const grip=h=>{const w=near(h,.24);if(w)return take(h,w);for(const e of foes){if(e.gone)continue;for(let i=0;i<13;i++)if(!e.lost.has(i)&&e.p[i].distanceTo(h.pos)<(i==0?.2:.17)*e.s+.05){h.ge=e;h.gi=i;e.grab=h;buzz(h,.5,40);return}}
  const f=aimWeapon(h.pos,h.ray);if(f){f.pull=h;f.rack=false;snd.whoosh(h.pos,.2)}};
const glaze=w=>{if(!w||P.fo<25)return;P.fo-=25;w.gl=P.gl;w.glT=9;snd.cast(w.pos,1);spark(w.b,16,GL[P.gl].c,1.5,1,.6)};
const setGl=i=>{P.gl=(i+3)%3;$('gl').textContent=GL[P.gl].name+', '+GL[P.gl].tip};
const shots=[];
const shoot=(p,v,k,own,pw=1)=>{const o=new T.Mesh(new T.SphereGeometry(k=='coal'?.11:.08,10,8),new T.MeshBasicMaterial({color:new T.Color(k=='coal'?'#ff5a26':GL[k].c).multiplyScalar(4),fog:false}));o.position.copy(p);flash(p,k=='coal'?'#ff5a26':GL[k].c,30);scene.add(o);shots.push({p:p.clone(),v:v.clone(),k,own,o,t:4,pw})};
const cast=(h,dir)=>{const g=GL[P.gl],pw=clamp(.5+h.charge*.8,.5,1.3);h.charge=0;h.orb.visible=false;if(P.fo<g.cost){buzz(h,.2,120);return say('Focus is spent','',.9)}P.fo-=g.cost;const d=dir.clone().normalize(),o=h.orb.getWorldPosition(V());
  let bs=.955,best=null;for(const e of foes){if(!e.alive)continue;t1.copy(e.chest).sub(o);const s=t1.normalize().dot(d);if(s>bs){bs=s;best=e}}if(best)d.copy(best.chest).sub(o).normalize();
  snd.cast(o,P.gl);buzz(h,.8,90);if(P.gl<2)shoot(o,d.multiplyScalar(17),P.gl,'me',pw);else{spark(o,46,g.c,7,0,.4);for(const e of foes){if(e.gone)continue;t1.copy(e.chest).sub(o);const l=t1.length();if(l<6&&t1.normalize().dot(d)>.55){const f=(7.5-l*.6)*pw;for(const v of e.v)v.addScaledVector(d,f).y+=f*.22;e.knock(1.6);hurt(e,1,9*pw*P.pow,V(),e.chest,{})}}for(const q of shots)if(q.own!='me'&&q.p.distanceTo(o)<6){q.v.copy(d).multiplyScalar(14);q.own='me'}for(const b of hits)if(b.jar&&b.on&&b.p.distanceTo(o)<4&&t1.subVectors(b.p,o).normalize().dot(d)>.6)b.hit(5)}};
const hurtMe=(d,from)=>{if(!P.alive||mode!='run')return void(P.hurtT=.3);P.hp-=d;P.hurtT=1;snd.thud(null,.9);for(const h of hands)buzz(h,1,160);if(P.hp<=0){P.hp=0;P.alive=false;endRun()}};

/* ---------- foes: spring-driven particle skeletons ---------- */
const [H,LS,RS,LP,RP,LE,LH,RE,RH,LK,LF,RK,RF]=[...Array(13).keys()];
const REST=[[0,1.7,.02],[.2,1.42,0],[-.2,1.42,0],[.1,.92,0],[-.1,.92,0],[.3,1.17,0],[.32,.92,.1],[-.3,1.17,0],[-.32,.92,.1],[.11,.49,.04],[.12,.05,0],[-.11,.49,.04],[-.12,.05,0]].map(a=>V(...a));
const LINK=[[LS,RS],[LP,RP],[LS,LP],[RS,RP],[LS,RP],[RS,LP],[H,LS],[H,RS],[H,LP],[H,RP],[LS,LE],[LE,LH],[RS,RE],[RE,RH],[LP,LK],[LK,LF],[RP,RK],[RK,RF]].map(([a,b])=>[a,b,REST[a].distanceTo(REST[b])]);
// bones: from, to, radius, limb health, particles lost with it
const BONE=[[H,H,.13],[-1,-2,.17],[LS,LE,.062,26,[LE,LH],[2,3]],[LE,LH,.055,22,[LH],[3]],[RS,RE,.062,26,[RE,RH],[4,5]],[RE,RH,.055,22,[RH],[5]],[LP,LK,.085,40,[LK,LF],[6,7]],[LK,LF,.07,32,[LF],[7]],[RP,RK,.085,40,[RK,RF],[8,9]],[RK,RF,.07,32,[RF],[9]]];
const KIND={
  ewer:{name:'Ewer',s:1,hp:62,sp:1.7,w:'hook',dmg:13,wind:.62,str:.27,rest:.75,guard:.5,c:'#b9502d',g:'#2aa596'},
  slip:{name:'Slipling',s:.8,hp:36,sp:2.9,w:'trowel',dmg:8,wind:.4,str:.2,rest:.5,guard:.15,c:'#e0b48c',g:'#ef7a56'},
  bast:{name:'Bastion',s:1.08,hp:92,sp:1.25,w:'maul',dmg:20,wind:.85,str:.32,rest:1,guard:.85,shield:1,c:'#7c3b2c',g:'#ead3b5'},
  spit:{name:'Spitter',s:.94,hp:44,sp:1.4,w:null,dmg:12,wind:.9,str:.25,rest:1.6,guard:0,c:'#4d6f68',g:'#ef7a56'},
  lord:{name:'Kilnlord',s:1.42,hp:270,sp:1.15,w:'maul',dmg:28,wind:.95,str:.36,rest:1.1,guard:.3,c:'#8f2f22',g:'#2aa596'}};
const ATK=[ // hand path and blade direction, facing +Z, left is +X
  [[-.2,1.9,.05],[0,.6,-.8],[-.1,1.75,.65],[0,.5,.9],[-.05,1.05,.5],[0,-.35,.93]],
  [[-.62,1.5,-.05],[-.8,.45,-.4],[-.35,1.4,.75],[-.3,.1,1],[.35,1.12,.35],[.9,-.1,.45]],
  [[.38,1.45,.12],[.8,.45,-.3],[.1,1.35,.8],[.2,.1,1],[-.55,1.1,.3],[-.9,-.1,.45]],
  [[-.32,1.15,-.12],[0,.08,1],[-.2,1.2,.3],[0,.08,1],[-.08,1.32,.62],[0,.06,1]]].map(a=>a.map(v=>V(...v)));
const GE={limb:lathe([[.02,0],[.75,.03],[1.05,.2],[.85,.5],[.95,.72],[.7,.97],[.02,1]],10),band:new T.TorusGeometry(.95,.16,6,12).rotateX(PI/2),
  torso:lathe([[.02,-.12],[.5,-.11],[.62,-.02],[.55,.1],[.8,.38],[1.15,.75],[1.16,.95],[.8,1.1],[.35,1.16],[.3,1.28],[.02,1.28]],16),belt:new T.TorusGeometry(.62,.1,6,18).rotateX(PI/2),collar:new T.TorusGeometry(1.13,.07,6,20).rotateX(PI/2),
  head:lathe([[.02,-.95],[.55,-.9],[.95,-.35],[1,.25],[.85,.62],[.02,.66]],14),lid:lathe([[1.02,.6],[1.08,.68],[.7,.95],[.22,1.08],[.16,1.25],[.24,1.4],[.02,1.46]],14),eye:new T.BoxGeometry(1.15,.17,.2),spout:lathe([[.3,0],[.2,.7],[.34,1],[.2,1]],10).rotateX(PI/2)};
const blobT=dotT, foes=[]; const t1=V(),t2=V(),t3=V(),t4=V(),t5=V(),t6=V(),t7=V(),t8=V(),q1=new T.Quaternion(),q2=new T.Quaternion(),m1=new T.Matrix4();
const ik=(a,c,l1,l2,hint,o)=>{t8.subVectors(c,a);let d=t8.length(),L=(l1+l2)*.995;if(d>L){c.copy(a).addScaledVector(t8,L/d);d=L}if(d<.08)d=.08;t8.normalize();const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(max(0,l1*l1-x*x));t7.copy(hint).addScaledVector(t8,-hint.dot(t8)).normalize();return o.copy(a).addScaledVector(t8,x).addScaledVector(t7,h)};
class Foe{constructor(kind,x,z,hpk=1){const K=this.K=KIND[kind];this.kind=kind;this.s=K.s;this.hp=this.max=K.hp*hpk;this.root=V(x,0,z);this.yaw=Math.atan2(-x,-z);this.vx=0;this.vz=0;this.alive=true;this.gone=false;this.state='stalk';this.t=rnd(.3,1);this.walk=R()*6;this.dead=0;this.lost=new Set;this.off=new Set;this.lhp=BONE.map(b=>(b[3]||0)*(K.s**2)*hpk);this.mus=new Array(13).fill(1);this.chest=V(x,1.2,z);this.pel=V(x,.9,z);this.burn=0;this.brit=0;this.lock=0;this.guardP=V(-.25,1.15,.42);this.guardD=V(.55,.8,.15);this.dir=R()<.5?-1:1;this.hitMe=false;this.wd=V(0,1,0);this.wa=V();this.wb=V();this.wv=V();this.lwb=V();
    this.p=REST.map(r=>this.l2w(r,V()));this.v=REST.map(()=>V());this.tg=REST.map(()=>V());
    this.m=mat(K.c,{...footClay,emissive:'#ff4a12',emissiveIntensity:0,emissiveMap:crackT});this.g=mat(K.g,{...footClay,roughness:.16,normalScale:new T.Vector2(.3,.3)});this.o=new T.Group();scene.add(this.o);
    const E=new T.MeshBasicMaterial({color:'#ffc266',fog:false});this.eye=E;this.b=BONE.map((b,i)=>{const g=new T.Group();this.o.add(g);if(i==0){mesh(GE.head,this.m,null,g);mesh(GE.lid,this.g,null,g);mesh(GE.eye,E,[0,.05,.93],g);if(kind=='spit')mesh(GE.spout,this.g,[0,-.4,.85],g);if(kind=='lord')for(const x of[-1,1]){const c=mesh(new T.ConeGeometry(.25,1.3,8),M.bone,[x*.95,.9,0],g);c.rotation.z=-x*.5}}
      else if(i==1){mesh(GE.torso,this.m,null,g);mesh(GE.belt,this.g,[0,.02,0],g);mesh(GE.collar,this.g,[0,.84,0],g)}else{mesh(GE.limb,this.m,null,g);if(i%2)mesh(GE.band,this.g,[0,.2,0],g)}return g});
    if(K.w){this.w=model(K.w,1);this.w.scale.setScalar(K.s);this.o.add(this.w)}if(K.shield){this.sh=model('lid',1);this.sh.scale.setScalar(1.15);this.o.add(this.sh);this.sp=V();this.shp=70}
    this.bl=new T.Mesh(new T.PlaneGeometry(1.1,1.1).rotateX(-PI/2),new T.MeshBasicMaterial({map:blobT,color:'#2a0d08',transparent:true,opacity:.55,depthWrite:false}));this.bl.position.y=.012;this.o.add(this.bl)}
  l2w(r,o){const s=sin(this.yaw),c=cos(this.yaw),x=r.x*this.s,z=r.z*this.s;return o.set(this.root.x+x*c+z*s,r.y*this.s,this.root.z-x*s+z*c)}
  dirW(r,o){const s=sin(this.yaw),c=cos(this.yaw);return o.set(r.x*c+r.z*s,r.y,-r.x*s+r.z*c)}
  place(x,z,yaw){this.root.set(x,0,z);this.yaw=yaw;REST.forEach((r,i)=>{this.l2w(r,this.p[i]);this.v[i].set(0,0,0)});this.chest.addVectors(this.p[LS],this.p[RS]).multiplyScalar(.5);this.pel.addVectors(this.p[LP],this.p[RP]).multiplyScalar(.5)}
  knock(t){if(!this.alive)return;if(this.kind=='lord')t*=.45;this.state='down';this.t=max(t,this.state=='down'?this.t:0);token(this,false)}
  stagger(t){if(this.alive&&this.state!='down'){this.state='recover';this.t=t;token(this,false)}}
  think(dt){const K=this.K,dx=head.pos.x-this.root.x,dz=head.pos.z-this.root.z,d=hypot(dx,dz)||1,want=Math.atan2(dx,dz);dt*=this.brit>0?.6:1;this.t-=dt;let fx=0,fz=0;
    let dy=((want-this.yaw+PI*3)%(PI*2))-PI;const turn=this.state=='strike'?.6:this.state=='down'?0:5;this.yaw+=clamp(dy,-turn*dt,turn*dt);
    const reach=(K.w?DEF[K.w].z1*.8*K.s:0)+.72*K.s,armed=!this.lost.has(RH),rng=K.w?(armed?reach:.85):7;
    if(this.grab)this.t=max(this.t,.1);
    if(this.state=='stalk'){const act=P.alive&&this.hasTok,to=act||!K.w?rng*.92:3.4,e=d-to;if(Math.abs(e)>.12){const s=clamp(e*2,-.7,1)*K.sp;fx=dx/d*s;fz=dz/d*s}if(!act||!K.w){fx+=dz/d*this.dir*.55;fz-=dx/d*this.dir*.55;if(R()<dt*.25)this.dir*=-1}
      if(this.t<0&&P.alive){if(!this.hasTok)token(this,true);if(this.hasTok&&d<rng*(K.w?1.05:1.5)&&Math.abs(dy)<.35){this.state='wind';this.t=this.tw=K.wind*rnd(.9,1.2);this.atk=ATK[!K.w?0:K.w=='trowel'?pick([1,2,3]):K.w=='maul'?pick([0,0,1]):pick([0,1,2,3])];if(K.w)snd.tone&&AC&&snd.noise(snd.bus(.12,this.chest),700,3,.25,1)}}}
    else if(this.state=='wind'){if(d>rng&&K.w){fx=dx/d*K.sp*.6;fz=dz/d*K.sp*.6}if(!K.w)spark(this.p[H],1,'#ff8a3a',1,-1,.3);if(this.t<0){this.state='strike';this.t=this.ts=K.str;this.hitMe=false;snd.whoosh(this.chest,.3);if(!K.w){const o=this.p[H].clone().addScaledVector(this.dirW(t1.set(0,-.05,1),t2),.22),f=d/9;shoot(o,t3.copy(head.pos).setY(head.pos.y-.25).sub(o).multiplyScalar(1/f).setY((head.pos.y-.25-o.y)/f+4.9*.35*f),'coal','foe')}}}
    else if(this.state=='strike'){if(K.w&&d>.75){fx=dx/d*2.2;fz=dz/d*2.2}if(this.t<0){this.state='recover';this.t=K.rest*rnd(.8,1.2);token(this,false)}}
    else if(this.state=='recover'){if(this.t<0){this.state='stalk';this.t=rnd(.1,.9)}}
    else if(this.state=='down'){if(this.t<0){this.state='recover';this.t=.7;this.root.x=this.pel.x;this.root.z=this.pel.z}}
    if(this.state!='down'){if(d<.62&&!this.grab){fx-=dx/d*2;fz-=dz/d*2}for(const o of foes)if(o!==this&&o.alive){const x=this.root.x-o.root.x,z=this.root.z-o.root.z,l=hypot(x,z)||.01,r=.75*(this.s+o.s)/2;if(l<r*1.4){fx+=x/l*(r*1.4-l)*4;fz+=z/l*(r*1.4-l)*4}}
      const a=1-exp(-9*dt);this.vx+=(fx-this.vx)*a;this.vz+=(fz-this.vz)*a;this.root.x+=this.vx*dt;this.root.z+=this.vz*dt;
      // body shoved away from its feet drags the root along; too far and it topples
      const px=this.pel.x-this.root.x,pz=this.pel.z-this.root.z,pl=hypot(px,pz);if(pl>.12){this.root.x+=px*dt*5;this.root.z+=pz*dt*5}if(pl>.55*this.s)this.knock(1.2);
      this.walk+=hypot(this.vx,this.vz)*dt*4.2/this.s}
    this.pose(dt)}
  pose(dt){const T_=this.tg,sp=min(1,hypot(this.vx,this.vz)/1.5),w=this.walk,sw=this.state=='wind'?1-this.t/this.tw:0,st=this.state=='strike'?1-this.t/this.ts:0,lean=this.state=='strike'?.16:this.state=='wind'?-.08*sw:.03+sp*.05,cr=this.state=='recover'?.1:.05,bob=Math.abs(sin(w))*.03*sp;
    for(let i=0;i<13;i++){t1.copy(REST[i]);if(i<5){t1.z+=lean*(t1.y-.6);t1.y-=cr-bob+(this.state=='recover'?.03:0)}this.l2w(t1,T_[i])}
    const foot=(i,ph,x)=>{const c=sin(ph),u=max(0,cos(ph));t1.set(x,.05+u*.13*sp,-c*.3*sp+(x>0?.13:-.1)*(1-sp));this.l2w(t1,T_[i])};foot(LF,w,.13);foot(RF,w+PI,-.13);
    this.dirW(t6.set(0,0,1),t6);ik(T_[LP],T_[LF],.43*this.s,.44*this.s,t6,T_[LK]);ik(T_[RP],T_[RF],.43*this.s,.44*this.s,t6,T_[RK]);
    // weapon hand
    const hd=t2,wd=t3;if(this.state=='wind'){const e=min(1,sw*2.2);hd.copy(this.guardP).lerp(this.atk[0],e);wd.copy(this.guardD).lerp(this.atk[1],e)}else if(this.state=='strike'){const e=st*st*(3-2*st);bez(hd,this.atk[0],this.atk[2],this.atk[4],e);bez(wd,this.atk[1],this.atk[3],this.atk[5],e)}
    else{if(this.state=='recover'){hd.set(-.35,.95,.25);wd.set(-.2,-.5,.8)}else{ // raise the guard toward a blade that is coming in
        let gx=-.25,gy=1.15;if(R()<this.K.guard+.4)for(const h of hands){const k=h.held;if(k&&k.b.distanceTo(this.chest)<1.5&&k.velAt(k.b,t4).length()>2.5){t4.subVectors(k.b,this.chest);const c=cos(this.yaw),s=sin(this.yaw);gx=clamp(t4.x*c-t4.z*s,-.4,.35);gy=clamp(1.2+t4.y,.8,1.65);this.gT=.3}}this.gT=(this.gT||0)-dt;const a=1-exp(-(3+this.K.guard*9)*dt);this.guardP.x+=(gx-this.guardP.x)*a*(this.gT>0||gx==-.25?1:0);this.guardP.y+=(gy-this.guardP.y)*a;this.guardD.set(.55-this.guardP.x*.5,.8,.15)}
      if(this.state!='recover'){hd.copy(this.guardP);wd.copy(this.guardD)}}
    wd.normalize();this.dirW(wd,this.wt||(this.wt=V()));this.l2w(hd,T_[RH]);this.dirW(t6.set(-.6,-.8,-.4),t6);ik(T_[RS],T_[RH],.28*this.s,.27*this.s,t6,T_[RE]);
    if(this.sh){const g=this.state=='stalk'||this.state=='wind';t1.set(.14,g?1.25:1,g?.48:.35)}else if(this.state=='recover')t1.set(.42,1,.15);else t1.set(.28,1.12,.34);
    if(this.lost.has(RH)&&this.atk&&(this.state=='wind'||this.state=='strike')){t1.copy(hd);t1.x*=-1}
    this.l2w(t1,T_[LH]);this.dirW(t6.set(.6,-.8,-.4),t6);ik(T_[LS],T_[LH],.28*this.s,.27*this.s,t6,T_[LE])}
  sim(dt){const up=this.alive&&this.state!='down',s=this.s;for(let i=0;i<13;i++){if(this.lost.has(i))continue;const p=this.p[i],v=this.v[i];this.mus[i]=min(1,this.mus[i]+dt*1.7);v.y-=9.8*dt;const m=up?this.mus[i]*(this.state=='recover'?.75:1)*(this.grab?.4:1):0;(this.q||(this.q=REST.map(()=>V())))[i].copy(p);if(m>.02)damp(p,v,this.tg[i],(i==RH||i==RE||i==LH?62:40)*m*m,dt);else{v.multiplyScalar(1-.7*dt);p.addScaledVector(v,dt)}this.q[i].copy(p)}
    if(this.grab){const h=this.grab;this.p[h.gi].lerp(h.pos,.85)}
    for(let k=0;k<5;k++){for(const[a,b,l]of LINK){if(this.lost.has(a)||this.lost.has(b))continue;const A=this.p[a],B=this.p[b];t1.subVectors(B,A);const d=t1.length()||1e-4,f=(d-l*s)/d*.5;if(b!=a){A.addScaledVector(t1,f);B.addScaledVector(t1,-f)}}
      // keep the knees and spine from folding through each other
      for(const[a,b,l]of[[LK,RK,.14],[LF,RF,.14],[H,LK,.75],[H,RK,.75],[LH,LS,.2],[RH,RS,.2],[LF,LP,.4],[RF,RP,.4]]){if(this.lost.has(a)||this.lost.has(b))continue;t1.subVectors(this.p[b],this.p[a]);const d=t1.length()||1e-4;if(d<l*s){const f=(d-l*s)/d*.5;this.p[a].addScaledVector(t1,f);this.p[b].addScaledVector(t1,-f)}}
      for(let i=0;i<13;i++){const r=(i==0?.13:i<5?.12:.05)*s,p=this.p[i];if(p.y<r){p.y=r;const f=up?0:.35;p.x+=(this.q[i].x-p.x-this.v[i].x*dt*.5)*f*.5;p.z+=(this.q[i].z-p.z-this.v[i].z*dt*.5)*f*.5}}}
    for(let i=0;i<13;i++){const v=this.v[i];v.addScaledVector(t1.subVectors(this.p[i],this.q[i]),1/dt);if(!up&&this.p[i].y<.16*s){v.x*=1-6*dt;v.z*=1-6*dt}const l=v.length();if(l>13)v.multiplyScalar(13/l)}
    this.chest.addVectors(this.p[LS],this.p[RS]).multiplyScalar(.5);this.pel.addVectors(this.p[LP],this.p[RP]).multiplyScalar(.5);
    const L=this.lost.has(RH),hi=L?LH:RH,el=L?LE:RE;t2.subVectors(this.p[hi],this.p[el]).normalize();const a=up?this.mus[hi]:0;if(this.wt&&!L)t2.lerp(this.wt,a);this.wd.lerp(t2,1-exp(-45*dt)).normalize();
    const D=this.K.w&&!L?DEF[this.K.w]:DEF.fist;this.lwb.copy(this.wb);this.wa.copy(this.p[hi]).addScaledVector(this.wd,D.z0*s);this.wb.copy(this.p[hi]).addScaledVector(this.wd,D.z1*s);this.wr=D.r*s;this.wv.subVectors(this.wb,this.lwb).divideScalar(dt);
    if(this.sp){this.dirW(t2.set(0,0,1),t2);this.shn=(this.shn||V()).copy(t2);this.sp.copy(this.p[LH]).addScaledVector(t2,.07)}}
  bone(i,a,b){const B=BONE[i];a.copy(B[0]==-1?this.chest:this.p[B[0]]);b.copy(B[1]==-2?this.pel:this.p[B[1]]);return B[2]*this.s}
  draw(){const s=this.s;BONE.forEach((B,i)=>{const g=this.b[i];if(!g.visible)return;if(i<2){t1.subVectors(this.p[LS],this.p[RS]).normalize();t2.subVectors(this.chest,this.pel).normalize();t3.crossVectors(t1,t2).normalize();t1.crossVectors(t2,t3);m1.makeBasis(t1,t2,t3);g.quaternion.setFromRotationMatrix(m1);if(i==0){g.position.copy(this.p[H]);g.scale.setScalar(.135*s)}else{g.position.copy(this.pel);g.scale.set(.19*s,this.chest.distanceTo(this.pel),.145*s)}}
      else{const a=this.p[B[0]],b=this.p[B[1]];t1.subVectors(b,a);const l=t1.length()||.01;g.position.copy(a);g.quaternion.setFromUnitVectors(UP,t1.divideScalar(l));g.scale.set(B[2]*s,l*1.06,B[2]*s)}});
    if(this.w){this.w.position.copy(this.p[RH]);qDir(this.w.quaternion,this.wd)}if(this.sh){this.sh.position.copy(this.p[LH]);qDir(this.sh.quaternion,this.shn)}
    this.bl.position.x=this.pel.x;this.bl.position.z=this.pel.z;this.bl.visible=!sun.castShadow;
    const h=1-this.hp/this.max,f=.75+.25*sin(clock*13);this.m.emissive.set(this.brit>0?'#5fd6f5':'#ff5a1c');this.m.emissiveIntensity=this.brit>0?2.6:this.burn>0?7*f:this.alive?h*5.5*f:max(0,3-this.dead*1.6);this.eye.color.set(!this.alive?'#3a1a12':this.state=='wind'||this.state=='strike'?'#ff3b1c':'#ffc266').multiplyScalar(this.alive?4:1)}
  snap(i,vel){if(this.off.has(i)||i<2)return;const B=BONE[i];for(const j of B[5]){if(this.off.has(j))continue;this.off.add(j);this.b[j].visible=false;this.bone(j,t4,t5);const m=t4.clone().lerp(t5,.5);shatter(m,11,this.K.c,vel,.07*this.s);shatter(m,3,this.K.g,vel,.05*this.s)}for(const p of B[4])this.lost.add(p);if(this.grab&&this.lost.has(this.grab.gi)){this.grab.ge=null;this.grab=null}
    if(i==4||i==5){if(this.w&&this.w.visible){this.w.visible=false;shatter(this.p[RH],6,'#5b2a20',vel,.06)}}if((i==2||i==3)&&this.sh){this.sh.visible=false;this.sp=null}snd.crack(this.chest,.7);
    if(this.alive&&(i>5||(this.lost.has(LH)&&this.lost.has(RH))))this.die()}
  die(){if(!this.alive)return;this.alive=false;this.hp=0;this.dead=0;token(this,false);score.broken++;snd.crack(this.chest,.9);spark(this.chest,20,'#ffb056',3)}
  burst(){if(this.gone)return;this.gone=true;if(this.grab){this.grab.ge=null;this.grab=null}for(let i=0;i<10;i++)if(!this.off.has(i)){this.bone(i,t4,t5);shatter(t4.clone().lerp(t5,.5),i==1?16:6,i==0?this.K.g:this.K.c,null,(i==1?.1:.065)*this.s,1.6)}snd.crack(this.chest,.6);scene.remove(this.o);this.m.dispose();this.g.dispose();this.eye.dispose()}}
let toks=0;const token=(e,on)=>{if(on&&!e.hasTok&&toks<(wave>5?3:2)){e.hasTok=true;toks++}else if(!on&&e.hasTok){e.hasTok=false;toks--}};
const hurt=(e,bi,d,imp,pt,o)=>{if(e.gone)return;if(e.brit>0)d*=1.6;const B=BONE[bi];
  const near=B[0]==-1?[LS,RS,LP,RP]:B[0]==B[1]?[H,LS,RS]:[B[0],B[1]];for(const i of near){e.v[i].addScaledVector(imp,(near.length>2?.7:1.1)/e.s);e.mus[i]=min(e.mus[i],e.kind=='lord'?.6:.25)}
  shatter(pt,min(9,2+d/6|0),e.K.c,imp,.04);
  if(!e.alive){if(d>12){if(bi>1)e.snap(bi,imp);else if(d>20)e.burst()}return}
  if(o.gl==0)e.burn=4;if(o.gl==1)e.brit=5;if(o.gl==2){for(const v of e.v)v.addScaledVector(imp,.9);if(d>10)e.knock(1.2)}
  e.hp-=d*(bi==0?1.6:bi==1?1:.55);if(bi>1){e.lhp[bi]-=d;if(e.lhp[bi]<=0)e.snap(bi,imp)}
  if(e.alive&&d>14&&e.state!='strike')e.stagger(.45);if(e.alive&&d>30)e.knock(1.1);if(e.hp<=0)e.die()};

/* ---------- things to strike: bells and jars ---------- */
let mode='title';const hits=[]; const frame=new T.Group();frame.position.set(0,-3.4,.6);scene.add(frame);
mesh(new T.CylinderGeometry(.06,.06,4.3,10).rotateZ(PI/2),M.wood,[0,2.45,0],frame);for(const x of[-2,2]){mesh(new T.CylinderGeometry(.08,.12,2.6,10),M.clay,[x,1.3,0],frame);mesh(new T.SphereGeometry(.14,12,10),M.glaze,[x,2.65,0],frame)}
const bellG=lathe([[0,.02],[.07,.02],[.11,-.06],[.15,-.26],[.23,-.42],[.21,-.43],[.13,-.27],[0,-.1]],20);
const bells=[-1.25,0,1.25].map((x,i)=>{const g=new T.Group();g.position.set(x,2.02,0);frame.add(g);mesh(new T.CylinderGeometry(.012,.012,.45,6),M.dark,[0,.22,0],g);mesh(bellG,[M.glaze,M.coral,M.bone][i],null,g);const l=label(1.15,.36);l.position.set(x,1.32,.12);frame.add(l);
  const b={p:V(),r:.23,on:true,cd:0,sw:0,g,l,hit(){if(b.cd>0||!b.f||!frameUp)return;b.cd=.9;b.sw=1;snd.bell(b.p,[392,330,262][i]);spark(b.p,14,'#ffd9a0',2);const f=b.f;later(.35,f)}};hits.push(b);return b});
let frameUp=true;const setBells=a=>{frameUp=!!a;if(a)a.forEach((d,i)=>{const b=bells[i];b.f=d&&d[2];b.g.visible=b.l.visible=!!d;if(d)b.l.set([[d[0],.13,1],[d[1],.075]],'#082b30e0')})};
const jarG=lathe([[0,0],[.13,0],[.2,.14],[.21,.28],[.12,.42],[.1,.47],[.14,.52],[.11,.52],[0,.44]],16), jars=[];
const vases=[]; // scanned props, filled in when they arrive
fetch('/kilnbreaker-assets/props.json').then(r=>r.json()).then(a=>{for(const q of a){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(q.u,2));g.setIndex(phone?q.j:q.i);const t=tex(q.name);t.flipY=false;const m=new T.MeshStandardMaterial({map:t,roughness:.65});
  if(q.name.startsWith('ceramic')){g.computeBoundingBox();const k=.56/g.boundingBox.max.y;g.scale(k*1.15,k,k*1.15);vases.push([g,m,t])}
  else{const at=(a,r,e=0,y=0)=>[sin(a)*r,y,cos(a)*r,a+e,1],L=q.name.startsWith('wine')?[.2,.27,.9,2.45,3.95,4.6,5.42]:q.name.includes('crate')?[1,1.65,2.52,3.05,4.68,5.5]:[.34,.97,2.38,4.02,5.35];
    inst(g,m,L.map((a,i)=>at(a,q.name.includes('bucket')?11.9:12.35,i*.7)))}}if(mode=='lobby'||mode=='title'){dropJars();waterJars()}}).catch(()=>{});
const jar=(x,z,m,f,text)=>{const o=new T.Group();o.position.set(x,text?.55:0,z);const v=vases.length&&pick(vases);if(v&&!text){m=v[1]}else if(v){m=m.clone();m.map=v[2];m.normalMap=null}mesh(v?v[0]:jarG,m,null,o);if(text){mesh(new T.CylinderGeometry(.24,.3,.55,12),M.dark,[0,-.275,0],o);const l=label(.95,.34);l.position.set(0,.75,0);l.set(text,'#082b30e0');l.lookAt(head.pos.x-x,.75,head.pos.z-z);o.add(l)}scene.add(o);
  const j={jar:1,p:V(x,o.position.y+.26,z),r:.21,on:true,o,hit(s){if(!j.on)return;j.on=false;scene.remove(o);shatter(j.p,16,m.color.getHex()==0xffffff?'#d9cbb4':'#'+m.color.getHexString(),null,.08);snd.crack(j.p,.7);f&&f(j)},drop(){j.on=false;scene.remove(o)}};hits.push(j);jars.push(j);return j};
const dropJars=()=>{for(const j of jars)j.drop();jars.length=0;for(let i=hits.length;i--;)if(hits[i].jar)hits.splice(i,1)};
const waterJars=()=>{for(let i=0;i<5;i++){const a=rnd(.6,PI*2-.6);jar(sin(a)*rnd(9.5,11.3),cos(a)*rnd(9.5,11.3),pick([M.clay,M.glaze,M.coral]),()=>{if(mode=='run'){P.hp=min(P.max,P.hp+12);P.fo=min(P.foMax,P.fo+20);spark(head.pos.clone().addScaledVector(head.fwd,.8),12,'#8fe9ff',1,-1)}})}};

/* ---------- game flow ---------- */
mode='title';let wave=0,queue=[],spawnT=0,practiceKind=0,clock=0,playing=false,timers=[];const score={broken:0};let best=0;try{best=+localStorage.getItem('kilnbreaker.best')||0}catch{}
const later=(t,f)=>timers.push([t,f]);
const clear=()=>{for(const e of foes)if(!e.gone){e.gone=true;scene.remove(e.o)}foes.length=0;for(const h of hands){h.ge=null}toks=0;for(const s of shots)scene.remove(s.o);shots.length=0;queue=[]};
const lobby=(a,b)=>{mode='lobby';timers=[];music(false);dropJars();waterJars();setBells([['Begin firing',best?'Best: firing '+best:'Waves of sentries',startRun],['Practice',"You can't be hurt",startPractice],a?[a,b,()=>say(a,b)]:null])};
const heal=()=>{P.hp=P.max;P.fo=P.foMax;P.alive=true};
const startRun=()=>{clear();Object.assign(P,{max:100,foMax:100,pow:1});heal();score.broken=0;wave=0;mode='run';setBells(null);nextWave()};
const nextWave=()=>{wave++;dropJars();waterJars();const n=2+Math.floor(wave*1.25),pool=['ewer','ewer'];if(wave>1)pool.push('slip','slip');if(wave>2)pool.push('bast');if(wave>3)pool.push('spit');queue=Array.from({length:min(n,14)},()=>pick(pool));if(wave==3)queue[0]='bast';if(wave==2)queue[0]='slip';if(wave==4)queue[0]='spit';if(wave%5==0)queue.push('lord');spawnT=2;say('Firing '+wave,wave%5==0?'A Kilnlord stirs':'');snd.init&&AC&&snd.bell(null,196)};
const kilnAt=i=>{const a=(i+.5)/8*PI*2;return[sin(a)*12.4,cos(a)*12.4]};
const spawn=k=>{const o=[...Array(8).keys()].map(kilnAt).filter(p=>hypot(p[0]-head.pos.x,p[1]-head.pos.z)>7),[x,z]=pick(o.length?o:[kilnAt(3)]),e=new Foe(k,x,z,1+max(0,wave-1)*.07);foes.push(e);spark(V(x,1,z),24,'#ff8a3a',3,-1);return e};
const waveDone=()=>{mode='boon';P.hp=min(P.max,P.hp+25);dropJars();const f=head.flat.clone(),c=head.pos.clone().setY(0).addScaledVector(f,2.6),r=head.right.clone(),back=c.length()>10.6;if(back){f.copy(head.pos).setY(0).normalize().negate();c.copy(head.pos).setY(0).addScaledVector(f,2.6);r.crossVectors(f,UP)}say('The yard is quiet',back?'Turn to the centre and break one jar':'Break one jar to claim it',4);const go=(t,fn)=>()=>{fn();spark(head.pos.clone().addScaledVector(head.fwd,.8),20,'#ffd9a0',1.5,-1);for(const j of jars)if(j.on)j.drop();say(t,'',1.4);mode='run';spawnT=99;later(2.2,nextWave)};
  [[M.coral,'Hard-fired','+25 health',()=>{P.max+=25;P.hp=P.max}],[M.glaze,'Deep well','+30 focus',()=>{P.foMax+=30;P.fo=P.foMax}],[M.bone,'Heavy hands','+15% damage',()=>{P.pow*=1.15}]].forEach((b,i)=>{const p=c.clone().addScaledVector(r,(i-1)*1.15);jar(p.x,p.z,b[0],go(b[1],b[3]),[[b[1],.12,1],[b[2],.085]])})};
const endRun=()=>{const w=wave;if(w>best){best=w;try{localStorage.setItem('kilnbreaker.best',w)}catch{}}say('You fall at firing '+w,score.broken+' sentries broken',4);for(const e of foes)token(e,false);later(3.4,()=>{clear();heal();rig.position.set(0,0,4.5);rig.position.y=0;yaw=0;if(!xr())rig.rotation.y=0;lobby('Last run','Firing '+w+', '+score.broken+' broken')})};
const PK=Object.keys(KIND);
const practiceBells=()=>setBells([['Call '+KIND[PK[practiceKind]].name,'Up to five at once',()=>{if(foes.filter(e=>e.alive).length<5)spawn(PK[practiceKind])}],['Next kind','Now: '+KIND[PK[practiceKind]].name,()=>{practiceKind=(practiceKind+1)%PK.length;practiceBells()}],['Finish','Back to the yard',()=>{clear();heal();lobby()}]]);
const startPractice=()=>{clear();heal();wave=1;mode='practice';practiceBells();say('Practice yard','Strike a bell to call a sentry')};

/* ---------- input ---------- */
const xr=()=>renderer.xr.isPresenting, keys={}; let yaw=0,pitch=0,mvx=0,mvy=0,swing=null,guard=false,guardT=9,locked=false,free=false,touch=matchMedia('(pointer:coarse)').matches;
const R_=hands[1],L_=hands[0];
const PATH={rl:[[.5,-.02,-.35],[.8,.5,-.3],[.35,-.05,-1.05],[.3,.05,-1],[-.42,-.28,-.42],[-.9,-.1,-.4]],lr:[[-.35,-.02,-.4],[-.8,.5,-.3],[-.05,-.05,-1.05],[-.3,.05,-1],[.55,-.28,-.4],[.9,-.1,-.4]],
  dn:[[.2,.34,-.25],[0,1,.35],[.12,.4,-1],[0,.6,-1],[.04,-.5,-.5],[0,-.75,-.65]],up:[[.25,-.55,-.3],[0,-.8,-.4],[.12,-.35,-1],[0,-.2,-1],[.05,.25,-.45],[0,1,-.1]],th:[[.26,-.24,-.18],[-.05,.06,-1],[.18,-.2,-.6],[-.05,.05,-1],[.04,-.1,-.92],[0,.02,-1]]};
for(const k in PATH)PATH[k]=PATH[k].map(a=>V(...a));
const strike=()=>{if(swing&&swing.t<swing.d*.8)return;const a=Math.abs(mvx),b=Math.abs(mvy);let k;if(max(a,b)<5)k=keys.KeyW||touch?pick(touch?['rl','lr','dn']:['dn','th']):'th';else k=a>b?(mvx<0?'rl':'lr'):(mvy>0?'dn':'up');const w=R_.held;swing={p:PATH[k],t:0,d:.36*(w?clamp(62/w.def.w,.75,1.7):.8)};snd.whoosh(null,.12)};
const useTake=()=>{const old=R_.held,w=aimWeapon(head.pos,head.fwd,9,.93)||near(R_,.9);if(!w)return say('Look at a weapon to take it','',1);if(old)release(R_,V(0,1,0));w.rack=false;w.pull=R_;if(w.pos.distanceTo(head.pos)<1.2)take(R_,w)};
const throwIt=()=>{if(R_.held){let d=head.fwd.clone(),bs=.97;for(const e of foes)if(e.alive){t1.subVectors(e.chest,R_.pos).normalize();const s=t1.dot(head.fwd);if(s>bs){bs=s;d.copy(t1)}}release(R_,d.multiplyScalar(13).add(V(0,1.1,0)))}};
const castDown=()=>{if(!L_.casting)L_.casting=true},castUp=()=>{if(L_.casting){L_.casting=false;cast(L_,head.fwd)}};
addEventListener('keydown',e=>{if(!playing||xr())return;if(['Space','KeyQ','Tab'].includes(e.code))e.preventDefault();if(e.repeat)return;keys[e.code]=1;const c=e.code;if(c=='KeyQ')castDown();if(c=='KeyE')useTake();if(c=='KeyG')throwIt();if(c=='KeyR')glaze(R_.held);if(c=='Space')jump();if(c.startsWith('Digit')&&+c[5]>=1&&+c[5]<=3)setGl(+c[5]-1);if(c.startsWith('Shift'))P.slow=!P.slow&&P.fo>10;if(c=='Escape'||c=='KeyP')pause()});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code=='KeyQ')castUp()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0;guard=false});
const cv=renderer.domElement;
addEventListener('mousemove',e=>{if(!playing||xr()||touch||(!locked&&!free))return;const x=clamp(e.movementX,-160,160),y=clamp(e.movementY,-160,160);yaw-=x*.0023;pitch=clamp(pitch-y*.0023,-1.45,1.45);mvx+=x;mvy+=y});
cv.addEventListener('mousedown',e=>{if(!playing||touch)return;if(!locked&&!free)lock();if(e.button==0)strike();if(e.button==2){guard=true;guardT=0}});addEventListener('mouseup',e=>{if(e.button==2)guard=false});addEventListener('contextmenu',e=>e.preventDefault());
const lock=()=>{const no=()=>{free=true};try{const p=cv.requestPointerLock();p&&p.catch&&p.catch(no)}catch{no()}};
document.addEventListener('pointerlockerror',()=>{free=true});document.addEventListener('pointerlockchange',()=>{const was=locked;locked=document.pointerLockElement===cv;if(was&&!locked&&playing&&!xr())pause()});
const jump=()=>{if(rig.position.y<=.001)P.vy=3.6};
let stick=null,look=null;const js={x:0,y:0};
cv.addEventListener('pointerdown',e=>{if(e.pointerType=='mouse'||!playing)return;touch=true;if(e.clientX<innerWidth*.42&&!stick)stick={id:e.pointerId,x:e.clientX,y:e.clientY};else if(!look)look={id:e.pointerId,x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(stick&&e.pointerId==stick.id){js.x=clamp((e.clientX-stick.x)/55,-1,1);js.y=clamp((e.clientY-stick.y)/55,-1,1)}else if(look&&e.pointerId==look.id){const x=e.clientX-look.x,y=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;yaw-=x*.006;pitch=clamp(pitch-y*.006,-1.4,1.4);mvx+=x;mvy+=y}});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(stick&&e.pointerId==stick.id){stick=null;js.x=js.y=0}if(look&&e.pointerId==look.id)look=null;guard=touch?false:guard;if(touch)castUp()});
$('tStrike').onpointerdown=strike;$('tGuard').onpointerdown=()=>{guard=true;guardT=0};$('tCast').onpointerdown=castDown;$('tTake').onpointerdown=useTake;$('tGlaze').onpointerdown=()=>setGl(P.gl+1);
const begin=()=>{snd.init();makeBus();playing=true;$('menu').hidden=true;$('hud').hidden=false;$('pad').hidden=!touch;if(mode=='title'){rig.position.set(0,0,4.5);yaw=0;pitch=0;lobby();if(!R_.held&&!xr())take(R_,weapons[0]);say('Strike a bell to begin',xr()?'':'',3)}};
const pause=()=>{if(!playing||xr())return;playing=false;P.slow=false;guard=false;$('menu').hidden=false;$('hud').hidden=true;$('play').textContent='Resume';$('lead').textContent='Paused. The sentries will wait.';if(document.pointerLockElement)document.exitPointerLock()};
$('play').onclick=()=>{begin();if(!touch)lock()};

/* ---------- VR session ---------- */
const note=t=>$('xrnote').textContent=t;
(async()=>{if(!isSecureContext)return note('VR needs an https address. This page was opened without one.');if(!navigator.xr)return note('This browser has no WebXR. Open this page in your headset’s own browser to play in VR.');
  const p=document.featurePolicy||document.permissionsPolicy;if(p&&p.allowsFeature&&p.features&&p.features().includes('xr-spatial-tracking')&&!p.allowsFeature('xr-spatial-tracking'))return note('The page showing this game blocks VR. Host the file at its own https address and open that in your headset.');
  let ok=false;try{ok=await navigator.xr.isSessionSupported('immersive-vr')}catch{return note('The page showing this game blocks VR. Host the file at its own https address and open that in your headset.')}
  $('vr').disabled=!ok;note(ok?'Headset ready.':'No headset found here. Open this page in your headset’s own browser to play in VR.');if(ok){$('vr').className='go';$('play').className=''}})();
$('vr').onclick=async()=>{snd.init();try{const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});lampsOn(false);sun.shadow.mapSize.setScalar(2048);sun.shadow.map?.dispose();sun.shadow.map=null;xrS=0;await renderer.xr.setSession(s);{const l=renderer.xr.getBaseLayer();AIR.setScale((l?.textureHeight||l?.framebufferHeight||1700)*.5)}renderer.xr.setFoveation(1);
    rig.rotation.set(0,0,0);if(R_.held)release(R_,V());begin();gauge.visible=true;for(const h of hands){h.first=true;h.casting=false}weapons.filter(w=>w.k=='hook'||w.k=='trowel').slice(0,2).forEach((w,i)=>{if(!w.hand){w.slot=1-i;w.rack=false}});
    s.addEventListener('end',()=>{sun.castShadow=true;setLook(startLevel());gauge.visible=false;board.visible=veil.visible=false;for(const h of hands){release(h,V());h.src=null;h.first=true}for(const w of weapons)w.slot=-1;yaw=rig.rotation.y;pitch=0;camera.position.set(0,1.68,0);P.slow=false;playing=true;resize();setTimeout(()=>{if(!R_.held)take(R_,weapons[0]);pause()},50)})}catch(e){note('VR could not start: '+e.message)}};
const ctr=[0,1].map(i=>{const g=renderer.xr.getControllerGrip(i),c=renderer.xr.getController(i);rig.add(g,c);const o={g,c,src:null};c.addEventListener('connected',e=>{o.src=e.data});c.addEventListener('disconnected',()=>{o.src=null});return o});
let snapped=false;
const xrInput=dt=>{for(const h of hands){const c=ctr.find(c=>c.src&&c.src.handedness==(h.i?'right':'left'));h.src=c?c.src:null;h.o.visible=!!c;if(!c||!c.src.gamepad)continue;(c.g.visible?c.g:c.c).matrixWorld.decompose(h.pos,h.quat,t1);h.ray.set(0,0,-1).transformDirection(c.c.matrixWorld);
    const g=c.src.gamepad,b=i=>!!(g.buttons[i]&&g.buttons[i].pressed),w=h.was,gr=b(1)||(g.buttons[1]&&g.buttons[1].value>.55),tr=g.buttons[0].value>.5;
    if(gr&&!w.gr)grip(h);if(!gr&&w.gr){release(h);for(const x of weapons)if(x.pull===h)x.pull=null}
    if(tr&&!w.tr){if(h.held)glaze(h.held.hand===h?h.held:null);else h.casting=true}if(!tr&&w.tr&&h.casting){h.casting=false;if(!h.held){const v=throwVel(h);cast(h,v.length()>2?v:h.ray)}}
    if(b(4)&&!w.a)jump();if(b(5)&&!w.b){setGl(P.gl+1);buzz(h,.3,25);say(GL[P.gl].name,GL[P.gl].tip,1)}if(h.i&&b(3)&&!w.s)P.slow=!P.slow&&P.fo>10;Object.assign(w,{gr,tr,a:b(4),b:b(5),s:b(3)});
    const ax=g.axes[2]??g.axes[0]??0,ay=g.axes[3]??g.axes[1]??0;if(!h.i){js.x=Math.abs(ax)>.15?ax:0;js.y=Math.abs(ay)>.15?ay:0}else{if(Math.abs(ax)>.65){if(!snapped){snapped=true;const a=-Math.sign(ax)*PI/6;t1.copy(head.pos).sub(rig.position).setY(0);t2.copy(t1).applyAxisAngle(UP,a);rig.position.add(t1).sub(t2);rig.rotation.y+=a;for(const k of hands)k.first=true}}else if(Math.abs(ax)<.3)snapped=false}}};

const deskHands=dt=>{const m=camera.matrixWorld,q=camera.getWorldQuaternion(q1);const set=(h,p,d,up)=>{h.pos.copy(p).applyMatrix4(m);qDir(q2,d,up);h.quat.copy(q).multiply(q2);h.ray.copy(head.fwd);h.o.visible=true};
  const bob=sin(clock*7)*.008*(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||js.x||js.y?1:.2);let p=t5.set(.3,-.3+bob,-.52),d=t6.set(-.22,.75,-.6),lid=R_.held&&R_.held.def.shield;if(lid)d.set(-.2,.1,-1);
  if(guard){p.set(lid?.02:.26,lid?-.08:-.16,-.5);d.set(...(lid?[0,.05,-1]:[-.95,.42,-.12]))}
  if(swing){swing.t+=dt;const k=swing.t/swing.d,A=swing.p;if(k<.3){const e=k/.3;p.lerp(A[0],e);d.lerp(A[1],e)}else if(k<.8){const x=(k-.3)/.5,e=x*x*(3-2*x);bez(p,A[0],A[2],A[4],e);bez(d,A[1],A[3],A[5],e)}else{const e=min(1,(k-.8)/.5);p.lerp(A[4],1-e);d.lerp(A[5],1-e);if(e>=1)swing=null}}
  set(R_,p,d.normalize());p=t5.set(-.3,-.32-bob,-.5);d=t6.set(.25,.45,-.8);if(L_.casting){p.set(-.2,-.17,-.55);d.set(.1,.3,-1)}set(L_,p,d.normalize())};

/* ---------- weapon physics ---------- */
const N=V(),C1=V(),C2=V(),VR=V(),A=V(),B=V(),TP=V(),TQ=new T.Quaternion();
const bounce=(w,n,pen,at,k)=>{w.pos.addScaledVector(n,pen*.7);const vn=w.vel.dot(n);if(vn<0)w.vel.addScaledVector(n,-vn*(1+k));t7.subVectors(at,w.pos).cross(n);w.ang.addScaledVector(t7,k*14);w.ends()};
const collide=(w,dt)=>{const free=!w.hand;if(w.def===DEF.fist&&(w.hand.held||w.hand.ge))return;w.lock-=dt;const heldBy=w.hand;
  for(const h of hits){if(!h.on)continue;const d=segs(w.a,w.b,h.p,h.p,C1,C2);if(d<w.def.r+h.r){const s=w.velAt(C1,VR).length();if(s>1.6){h.hit(s);buzz(heldBy,.6,60)}}}
  for(const q of shots)if(q.own!='me'){const d=segs(w.a,w.b,q.p,q.p,C1,C2);if(d<w.def.r+.2&&w.def!==DEF.fist){q.own='me';let e=foes.filter(e=>e.alive).sort((a,b)=>a.chest.distanceTo(q.p)-b.chest.distanceTo(q.p)).find(e=>e.K.w==null)||null;q.v.copy(e?t1.subVectors(e.chest,q.p).normalize():head.fwd).multiplyScalar(15);snd.clang(q.p,.5);spark(q.p,20,'#ff8a3a',4);buzz(heldBy,.8,70)}}
  for(const e of foes){if(e.gone||e.pel.distanceTo(w.pos)>3.2*e.s)continue;let block=false;
    if(e.alive&&e.state!='down'){ // steel on steel
      if((e.K.w||e.lost.has(RH))&&!(e.lost.has(RH)&&e.state!='strike')&&!(e.w&&!e.w.visible&&!e.lost.has(RH))){const d=segs(w.a,w.b,e.wa,e.wb,C1,C2),st=e.state=='strike',tol=w.def.r+e.wr+.02+(st&&heldBy?(xr()?.05:guard?.32:.05):0);
        if(d<tol){VR.copy(w.velAt(C1,VR)).sub(e.wv);const s=VR.length();N.subVectors(C1,C2);if(N.lengthSq()<1e-6)N.copy(VR).negate();N.normalize();
          if(st&&!e.hitMe&&heldBy){const ringing=xr()?w.velAt(C1,t4).length()>2.2:guardT<.28||(swing&&swing.t<swing.d*.7);e.hitMe=true;e.stagger(ringing?1.5:.7);e.mus[RH]=e.mus[RE]=.12;for(const i of[RH,RE])e.v[i].addScaledVector(N,-(ringing?6:3));P.fo=min(P.foMax,P.fo+(ringing?18:6));snd.clang(C1,ringing?.9:.55);flash(C1,'#ffd9a0',ringing?45:18);spark(C1,ringing?34:14,'#ffd9a0',ringing?5:3);buzz(heldBy,1,ringing?130:70);if(ringing&&!xr())say('Ringing parry','',.6);bounce(w,N,.03,C1,.4);block=true}
          else if(s>1.5&&w.lock<0){w.lock=.16;snd.clang(C1,min(.7,s*.08));spark(C1,8,'#ffd9a0',2.5);buzz(heldBy,s*.12,45);e.v[RH].addScaledVector(N,-min(5,s*.55)*w.def.push);e.mus[RH]=max(.3,e.mus[RH]-.14*w.def.push*s/5);bounce(w,N,min(.05,tol-d),C1,.35);block=true}else if(w.lock>0)block=true}}
      if(e.sp&&!block){segs(w.a,w.b,e.sp,e.sp,C1,C2);t4.subVectors(C1,e.sp);const dn=t4.dot(e.shn);if(t4.length()<.34*e.s+w.def.r&&dn>-.12){const s=w.velAt(C1,VR).length();if(VR.dot(e.shn)<0||dn>0){block=true;if(s>1.5&&w.lock<0){w.lock=.2;snd.crack(C1,.3);snd.clang(C1,.25);spark(C1,8,'#ffd9a0',2);buzz(heldBy,s*.14,50);bounce(w,e.shn,.04,C1,.4);for(const i of[LH,LE])e.v[i].addScaledVector(e.shn,-s*.5*w.def.push);e.shp-=s*w.def.dmg*.5*P.pow;shatter(C1,3,e.K.c,null,.04);if(e.shp<=0){e.sp=null;e.sh.visible=false;shatter(C1,26,e.K.c,VR,.09);snd.crack(C1,.9);e.stagger(1.2)}}}}}}
    if(block){w.cool.set(e,.12);continue}
    let bi=-1,bp=0;for(let i=0;i<10;i++){if(e.off.has(i))continue;const r=e.bone(i,A,B),d=segs(w.a,w.b,A,B,t1,t2),pen=r+w.def.r-d;if(pen>bp){bp=pen;bi=i;C1.copy(t1);C2.copy(t2)}}
    if(bi<0)continue;const bv=BONE[bi][0]<0?e.v[LS]:e.v[BONE[bi][0]];w.velAt(C1,VR).sub(bv);const s=VR.length();N.subVectors(C1,C2);if(N.lengthSq()<1e-6)N.copy(VR).negate();N.normalize();
    if(s>(w.def===DEF.fist?2.4:1.8)&&!(w.cool.get(e)>0)&&(!free||s>2.5)){w.cool.set(e,.24);const fw=t4.subVectors(w.b,w.a).normalize(),stab=VR.dot(fw)/s>.7&&C1.distanceTo(w.b)<.16,ds=min(s,10)*w.def.dmg*P.pow*(stab?w.def.stab||1.15:1)*(free?w.def.thr:1)*(!xr()&&!free?.92:1),imp=VR.clone().multiplyScalar(.42*w.def.push);if(imp.length()>7)imp.setLength(7);
      hurt(e,bi,ds,imp,C1.clone(),{gl:w.glT>0?w.gl:-1});snd.crack(C1,clamp(ds/45,.2,.8));if(w.def.ring)snd.bell(C1,210);else if(ds>18)snd.thud(C1,.5);if(w.glT>0){spark(C1,14,GL[w.gl].c,3);flash(C1,GL[w.gl].c,30)}buzz(heldBy,clamp(ds/35,.25,1),70);bounce(w,N,min(.03,bp),C1,free?.4:.12);stop=max(stop,ds>24?.05:.02);if(free&&!w.def.home)w.vel.multiplyScalar(.35)}
    else if(!(w.cool.get(e)>.1)){bounce(w,N,min(bp,.05)*.7,C1,.02);const b0=BONE[bi];for(const i of b0[0]<0?[LS,RS,LP,RP]:[b0[0],b0[1]])e.v[i].addScaledVector(N,-min(1.2,bp*14))}}};
let stop=0;
const stepWeapon=(w,dt,k)=>{for(const[e,t]of w.cool){if(t-dt<=0||e.gone)w.cool.delete(e);else w.cool.set(e,t-dt)}
  if(w.hand){const h=w.hand;TP.copy(h.lp).lerp(h.pos,k);TQ.copy(h.lq).slerp(h.quat,k);if(w.k=='saucer'&&!xr())TQ.multiply(q2.setFromAxisAngle(V(0,0,1),.4));let om=w.def.w;if(w.h2){t1.subVectors(w.h2.pos,TP);if(w.off2<w.off)t1.negate();if(t1.lengthSq()>.004){qDir(TQ,t1.normalize(),t2.set(0,1,0).applyQuaternion(h.quat));om*=1.5}}
    if(w.off)TP.add(t1.set(0,0,w.off).applyQuaternion(TQ));w.vel.sub(h.vel);damp(w.pos,w.vel,TP,om,dt);w.vel.add(h.vel);dampQ(w.quat,w.ang,TQ,om*.85,dt);if(w.pos.distanceTo(TP)>1.2){w.pos.copy(TP);w.vel.set(0,0,0)}w.ends();collide(w,dt)}
  else if(w.slot>=0){hip(w.slot,w.pos);w.quat.copy(qDir(q1,t1.copy(head.flat).multiplyScalar(.35).add(t2.set(0,-1,0)).normalize(),head.flat));w.vel.set(0,0,0);w.ends()}
  else if(w.pull){const h=w.pull;t1.subVectors(h.pos,w.pos);const d=t1.length();if(d<.22){take(h,w);return}w.vel.lerp(t1.multiplyScalar(min(16,5+d*4)/d),1-exp(-14*dt));w.pos.addScaledVector(w.vel,dt);w.quat.slerp(h.quat,1-exp(-9*dt));w.ends()}
  else if(!w.rack){w.airT+=dt;w.idle+=dt;if(w.def.home&&w.thrown&&w.airT>.75){const h=w.thrown;if(!h.held&&(!xr()||h.was.gr||1)){t1.subVectors(h.pos,w.pos);const d=t1.length();if(d<.3){w.ang.set(0,0,0);if(!xr()||h.was.gr)take(h,w);else{w.thrown=null;w.vel.multiplyScalar(.1)}return}w.vel.lerp(t1.multiplyScalar(13/d),1-exp(-7*dt))}else w.thrown=null}
    else w.vel.y-=(w.def.home&&w.thrown?1.5:9.8)*dt;w.pos.addScaledVector(w.vel,dt);const l=w.ang.length();if(l>1e-4)w.quat.premultiply(q1.setFromAxisAngle(t1.copy(w.ang).divideScalar(l),l*dt)).normalize();
    for(const z of[w.def.back||.12,-w.def.z1]){t1.set(0,0,z).applyQuaternion(w.quat);const y=w.pos.y+t1.y-.03;if(y<0){w.pos.y-=y;const vy=w.vel.y+(w.ang.z*t1.x-w.ang.x*t1.z);if(vy<0){if(vy<-1.5)snd.clang(w.pos,min(.25,-vy*.04));w.vel.y-=vy*.65;const im=-vy*1.1/max(.08,t1.x*t1.x+t1.z*t1.z);w.ang.x-=t1.z*im*.5;w.ang.z+=t1.x*im*.5}w.vel.x*=1-5*dt;w.vel.z*=1-5*dt;w.ang.multiplyScalar(1-5*dt)}}
    const r=hypot(w.pos.x,w.pos.z);if(r>YARD+.6){t1.set(-w.pos.x/r,0,-w.pos.z/r);w.pos.addScaledVector(t1,r-YARD-.6);const vn=w.vel.dot(t1);if(vn<0)w.vel.addScaledVector(t1,-1.4*vn)}
    w.ends();if(w.vel.length()>1.5)collide(w,dt);if(w.idle>25&&w.pos.distanceTo(head.pos)>3){w.rack=true;w.pos.copy(w.home);w.quat.copy(w.hq);w.vel.set(0,0,0);w.ang.set(0,0,0);w.ends()}}};

/* ---------- frame ---------- */
const me1=V(),me2=V(); let lastHud='';
const readHead=()=>{rig.updateMatrixWorld(true);camera.getWorldPosition(head.pos);head.fwd.set(0,0,-1).transformDirection(camera.matrixWorld);head.right.set(1,0,0).transformDirection(camera.matrixWorld).setY(0).normalize();head.flat.crossVectors(UP,head.right).normalize()};
const update=rdt=>{clock+=rdt;for(let i=timers.length;i--;){timers[i][0]-=rdt;if(timers[i][0]<=0){const f=timers.splice(i,1)[0][1];f()}}
  if(!xr()){rig.rotation.y=yaw;camera.rotation.set(pitch,0,0);camera.position.set(0,1.68,0)}readHead();guardT+=rdt;mvx*=exp(-10*rdt);mvy*=exp(-10*rdt);
  if(xr())xrInput(rdt);
  const ix=(keys.KeyD?1:0)-(keys.KeyA?1:0)+js.x,iz=(keys.KeyS?1:0)-(keys.KeyW?1:0)+js.y,il=max(1,hypot(ix,iz)),sp=(guard?1.8:3.3)*rdt/il;if(P.alive)rig.position.addScaledVector(head.right,ix*sp).addScaledVector(head.flat,-iz*sp);
  t1.copy(head.pos).setY(0);const hr=hypot(head.pos.x,head.pos.z);if(hr>YARD)rig.position.addScaledVector(t1.normalize(),YARD-hr);P.vy-=9.8*rdt;rig.position.y=max(0,rig.position.y+P.vy*rdt);if(rig.position.y<=0)P.vy=0;readHead();
  if(!xr())deskHands(rdt);
  for(const h of hands){if(!h.lp){h.lp=V();h.lq=new T.Quaternion()}if(h.first){h.last.copy(h.pos);h.lp.copy(h.pos);h.lq.copy(h.quat);h.hist.length=0;h.first=false;if(h.held){h.held.vel.set(0,0,0);h.held.ang.set(0,0,0);if(h.held.hand===h){h.held.pos.copy(h.pos);h.held.quat.copy(h.quat)}}}h.vel.subVectors(h.pos,h.last).divideScalar(rdt);if(h.vel.length()>16)h.vel.setLength(16);h.last.copy(h.pos);h.hist.push(h.vel.clone());if(h.hist.length>5)h.hist.shift();
    if(h.casting){h.charge=min(1,h.charge+rdt*1.4);h.orb.visible=true;h.orb.material.color.set(GL[P.gl].c).multiplyScalar(3);flash(h.orb.getWorldPosition(t1),GL[P.gl].c,4+h.charge*8);h.orb.scale.setScalar(.4+h.charge+sin(clock*20)*.06);if(R()<.3)spark(h.orb.getWorldPosition(t1),1,GL[P.gl].c,.6,-1,.4)}else{h.orb.visible=false;h.charge=0}}
  if(P.slow){P.fo-=rdt*14;if(P.fo<=0){P.fo=0;P.slow=false}}else P.fo=min(P.foMax,P.fo+rdt*6);
  const scale=(P.slow?.32:1)*(stop>0?.12:1)*(P.alive?1:.35);stop-=rdt;const dt=rdt*scale,n=Math.ceil(rdt*125);
  for(const e of foes)if(e.alive){e.think(dt);if(e.burn>0){e.burn-=dt;e.hp-=5*dt*P.pow;if(R()<.4)spark(e.chest,1,'#ff7a2e',1,-2,.5);if(e.hp<=0)e.die()}if(e.brit>0)e.brit-=dt}else{e.dead+=dt;if(e.dead>2.6&&!e.grab)e.burst()}
  for(let i=1;i<=n;i++){const k=i/n;for(const e of foes)if(!e.gone)e.sim(dt/n);for(const w of weapons)stepWeapon(w,(w.hand?rdt:dt)/n,k);for(const h of hands){const f=h.fist;f.pos.copy(h.lp).lerp(h.pos,k);f.vel.copy(h.vel);f.ends();for(const[e,t]of f.cool)t<0?f.cool.delete(e):f.cool.set(e,t-rdt/n);if(h.o.visible&&(xr()||(h.i&&swing)))collide(f,rdt/n)}
    me1.copy(head.pos).y+=.06;me2.copy(head.pos).setY(rig.position.y+.55);for(const e of foes)if(e.alive&&e.state=='strike'&&!e.hitMe&&e.K.w){const d=segs(e.wa,e.wb,me1,me2,C1,C2);if(d<.17+e.wr){e.hitMe=true;hurtMe(e.K.dmg*(1+wave*.03),e);spark(C1,10,'#ff5a26',2)}}}
  for(const h of hands){h.lp.copy(h.pos);h.lq.copy(h.quat)}
  for(let i=shots.length;i--;){const s=shots[i];s.t-=dt;if(s.k=='coal')s.v.y-=(s.own=='me'?0:9.8*.35)*dt;const pr=t1.copy(s.p);s.p.addScaledVector(s.v,dt);s.o.position.copy(s.p);spark(s.p,1,s.k=='coal'?'#ff7a3a':GL[s.k].c,.6,-1,.35);let done=s.t<0||s.p.y<.05;
    if(s.own=='me'){const hs=pr.clone();for(const e of foes){if(e.gone||done)continue;for(let b=0;b<10;b++){if(e.off.has(b))continue;const r=e.bone(b,A,B);if(segs(hs,s.p,A,B,C1,C2)<r+.1){const k=s.k=='coal'?0:s.k;hurt(e,b,(k==0?24:13)*(s.pw||1)*P.pow,s.v.clone().multiplyScalar(k==0?.24:.12),C2.clone(),{gl:k});snd.crack(s.p,.5);done=true;break}}}for(const h of hits)if(h.on&&segs(hs,s.p,h.p,h.p,C1,C2)<h.r+.1){h.hit(5);done=true}}
    else{me1.copy(head.pos);me2.copy(head.pos).setY(rig.position.y+.6);if(segs(s.p,s.p,me1,me2,C1,C2)<.27){hurtMe(12+wave*.3);done=true}}
    if(done){flash(s.p,s.k=='coal'?'#ff7a3a':GL[s.k].c,60);spark(s.p,26,s.k=='coal'?'#ff7a3a':GL[s.k].c,4);scene.remove(s.o);s.o.geometry.dispose();s.o.material.dispose();shots.splice(i,1)}}
  for(let i=foes.length;i--;)if(foes[i].gone)foes.splice(i,1);else foes[i].draw();
  for(const w of weapons){w.glT-=dt;if(w.glT>0&&R()<.35)spark(t1.copy(w.a).lerp(w.b,R()),1,GL[w.gl].c,.4,-1,.4);w.sync()}
  for(const h of hands){const w=h.held;if(w&&w.hand===h&&!w.def.shield){h.trail.push(t1.copy(w.a).lerp(w.b,.25),w.b,w.velAt(w.b,t2).length(),w.glT>0?GL[w.gl].c:'#ffe2c4',w.glT>0);if(w.glT>0)flash(w.b,GL[w.gl].c,7)}else h.trail.clear_();h.o.position.copy(h.held&&h.held.hand===h&&!h.held.off?h.held.pos:h.pos);h.o.quaternion.copy(h.held&&h.held.hand===h?h.held.quat:h.quat)}
  frame.position.y+=((frameUp?0:-3.4)-frame.position.y)*(1-exp(-4*rdt));for(const b of bells){b.cd-=rdt;b.sw*=exp(-1.4*rdt);b.g.rotation.x=sin(clock*7)*b.sw*.5;b.g.getWorldPosition(b.p).y-=.24;b.on=frameUp&&b.g.visible}
  if(mode=='run'&&P.alive){spawnT-=rdt;const al=foes.filter(e=>e.alive).length;if(queue.length&&spawnT<0&&al<min(5,2+(wave>>1))){spawn(queue.shift());spawnT=rnd(.8,1.8)}if(!queue.length&&!al&&spawnT<0)waveDone()}
  music((mode=='run'&&P.alive)||(mode=='practice'&&foes.length>0));
  stepFx(dt);hud(rdt)};
const hud=dt=>{P.hurtT=max(0,P.hurtT-dt*1.8);const v=max(P.hurtT*.85,P.alive&&P.hp<30?.35+sin(clock*5)*.1:P.alive?0:.9);if(xr()){veil.visible=v>.01;veil.material.uniforms.a.value=v}else $('hurt').style.opacity=v;
  if(boardT>0&&(boardT-=dt)<=0){$('say').style.opacity=0;board.visible=false}const left=queue.length+foes.filter(e=>e.alive).length,s=[P.hp|0,P.fo|0,P.gl,wave,left,mode].join();if(s==lastHud)return;lastHud=s;
  $('hp').style.width=P.hp/P.max*100+'%';$('fo').style.width=P.fo/P.foMax*100+'%';$('info').textContent=mode=='run'?`Firing ${wave}, ${left} left`:mode=='practice'?'Practice':mode=='boon'?'Break one jar':best?'Best: firing '+best:'';
  if(xr())gauge.set([[`Health ${P.hp|0}`,.021],[`Focus ${P.fo|0}, ${GL[P.gl].name}`,.016]],'#082b30')};

// title scene: two sentries stand in the yard while the camera drifts
waterJars();const poseTitle=()=>{for(const[k,x,z]of[['ewer',1.0,.6],['bast',2.3,-.7],['slip',.1,-1.4]]){const e=new Foe(k,x,z);e.yaw=.35;foes.push(e)}};poseTitle();setBells(null);setGl(0);
const show=dt=>{if(xr()){LOOK.headset();govXr(dt);return renderer.render(scene,camera)}hideMir.length=2;hideMir.push(veil,board,hands[0].o,hands[1].o);if(frame.position.y<-3)hideMir.push(frame);
  let f=mode=='title'?4.1:9;if(mode!='title'){for(const e of foes){if(e.gone)continue;t1.subVectors(e.chest,head.pos);const d=t1.length();if(t1.dot(head.fwd)/d>.86&&d<f)f=d}if(head.fwd.y<-.12)f=min(f,-head.pos.y/head.fwd.y)}LOOK.draw(dt,hideMir,{focus:max(1.3,f),slow:P.slow,title:mode=='title',time:clock});govern(dt)};
let slowT=0,seenT=0;const govern=dt=>{if(PICK!='auto'||document.hidden||!playing)return;seenT+=dt;if(seenT<2)return;slowT+=(dt>1/38?dt:-dt*1.5);slowT=max(0,slowT);if(slowT>2.5&&LOOK.level!='light'){setLook(LOOK.level=='full'?'balanced':'light');slowT=0;seenT=0}};
let xrS=0;const govXr=dt=>{xrS=max(0,xrS+(dt>1/64?dt:-dt));if(xrS>2&&sun.castShadow){sun.castShadow=false;xrS=0}};
const lampsOn=on=>{for(const l of kilnL)l.visible=on};
const setLook=n=>{LOOK.set(n,innerWidth,innerHeight);lampsOn(LOOK.q.lamps);AIR.setScale(LOOK.h*.65);glowC.material.uniforms.sc.value=LOOK.h*.65};
const looks=[...document.querySelectorAll('#looks button')],markLook=()=>looks.forEach(b=>b.setAttribute('aria-pressed',b.value==PICK));for(const b of looks)b.onclick=()=>{PICK=b.value;try{localStorage.setItem('kilnbreaker.look',PICK)}catch{}slowT=seenT=0;setLook(startLevel());markLook()};markLook();
addEventListener('resize',resize);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();setLook(startLevel());
let prev=0;
const tick=t=>{const raw=(t-prev)/1000;prev=t;const dt=clamp(raw,.001,.045);
  if(mode=='title'&&!playing){clock+=dt;const a=sin(clock*.16)*.12;rig.position.set(sin(a)*4.2-.1,0,cos(a)*3.9+.5);camera.position.set(0,1.45,0);camera.rotation.set(.04,0,0);rig.rotation.y=innerWidth>900?.2+a:-.32+a;readHead();for(const h of hands)h.o.visible=false;for(const e of foes){e.pose(dt);for(let i=0;i<2;i++)e.sim(dt/2);e.draw()}for(const w of weapons)w.sync();if(R()<.3)spark(V(rnd(-10,10),.2,rnd(-10,4)),1,'#ff9a4a',.6,-.6,3);stepFx(dt)}
  else if(playing)update(dt);
  show(dt)};
const firstClear=()=>{if(mode=='title')clear()};$('play').addEventListener('click',firstClear,{capture:true});$('vr').addEventListener('click',firstClear,{capture:true});
renderer.setAnimationLoop(tick);window.__ready=true;
document.fonts&&document.fonts.load('40px Caprasimo').then(()=>document.fonts.load('700 20px Karla')).catch(()=>{});
window.__kiln={P,foes,weapons,hands,head,rig,hits,shots,update,spawn,startRun,startPractice,begin,get mode(){return mode},get wave(){return wave},get queue(){return queue},set yaw(v){yaw=v},set pitch(v){pitch=v},strike,setGuard(v){guard=v;guardT=0},cast,take,throwIt,castDown,castUp,score,stopLoop(){renderer.setAnimationLoop(null)},render(dt=.5){show(dt)},LOOK,scene,camera,renderer,setLook,flash,hurt,nextWave,lobby,THREE:T,weaponBy:k=>weapons.find(w=>w.k==k),simulate(s){for(let i=0;i<s*60;i++)update(1/60)}};
