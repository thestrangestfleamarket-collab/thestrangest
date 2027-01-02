// Drawing kit: every shape goes into a height picture (H), a paint picture (C) and a material picture (M: gold, glow, wet).
const W=1920,HT=1080,CW=2240,CH=1260;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})};
let SS=1;
const H=mk(W,HT),C=mk(W,HT),M=mk(W,HT),D=mk(W/2,HT/2);
const WALL=150;
const PAL={skin:'#8a4029',fair:'#c4954f',green:'#47795a',blue:'#2c5487',lapis:'#22396a',turq:'#3f8a80',red:'#96331f',black:'#1d1a1c',white:'#ece1c8',gold:'#c99a3a',grey:'#5d6672',leaf:'#4a6638',wheat:'#c79a45',brown:'#6b3a20',cream:'#dcc79a',line:'#3a170c'};
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), rad=Math.PI/180;
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*x*(x*(x*6-15)+10)};
const back=(a,b,x)=>{x=clamp((x-a)/(b-a));const c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
// keys: [[t,v],...], v a number or an array
const key=(t,ks)=>{if(t<=ks[0][0])return ks[0][1];for(let i=1;i<ks.length;i++)if(t<ks[i][0]){const a=ks[i-1],b=ks[i],u=sm(a[0],b[0],t);return Array.isArray(a[1])?a[1].map((v,j)=>lerp(v,b[1][j],u)):lerp(a[1],b[1],u)}return ks[ks.length-1][1]};

let ops=null;
const G={save(){H.save()},restore(){H.restore()},tr(x,y){H.translate(x,y)},rot(a){H.rotate(a)},sc(x,y=x){H.scale(x,y)},
  at(x,y,f,a=0,s=1){H.save();H.translate(x,y);if(a)H.rotate(a);if(s!==1)H.scale(s,s);f();H.restore()}};
// smooth closed/open path through points; a third value of 1 makes a sharp corner
function cr(p,closed=true,k=.5){const P=new Path2D(),n=p.length,g=i=>closed?p[(i+n)%n]:p[clamp(i,0,n-1)];
  const tan=i=>{const q=g(i);if(q[2])return[0,0];const a=g(i-1),b=g(i+1);return[(b[0]-a[0])*k/1.5,(b[1]-a[1])*k/1.5]};
  P.moveTo(p[0][0],p[0][1]);for(let i=0;i<(closed?n:n-1);i++){const a=g(i),b=g(i+1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    let s=tan(i),e=tan(i+1);const cl=v=>{const m=Math.hypot(v[0],v[1]),x=l*.45;return m>x?[v[0]*x/m,v[1]*x/m]:v};s=cl(s);e=cl(e);
    P.bezierCurveTo(a[0]+s[0],a[1]+s[1],b[0]-e[0],b[1]-e[1],b[0],b[1])}
  if(closed)P.closePath();return P}
const poly=(p,c=true)=>{const P=new Path2D();p.forEach((q,i)=>i?P.lineTo(q[0],q[1]):P.moveTo(q[0],q[1]));if(c)P.closePath();return P};
const ell=(x,y,a,b=a,r=0)=>{const P=new Path2D();P.ellipse(x,y,a,b,r,0,7);return P};
const rect=(x,y,w,h)=>{const P=new Path2D();P.rect(x,y,w,h);return P};
// outline of a limb: centre points with a width to the front and to the back
function tubePts(pts){const L=[],R=[],n=pts.length;for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
  const p=pts[i],wb=p[3]??p[2];L.push([p[0]+dy*p[2],p[1]-dx*p[2]]);R.push([p[0]-dy*wb,p[1]+dx*wb])}return[L,R]}
const tube=(pts)=>{const[L,R]=tubePts(pts);return cr(L.concat(R.reverse()))};

function part(path,c,o={}){ops.push({k:0,T:H.getTransform(),path,c,top:o.top??205,base:o.base??118,b:o.b??11,moat:o.moat??6,gold:o.gold||0,glow:o.glow||0,wet:o.wet||0,line:o.line??1.6,lc:o.lc||PAL.line,clip:o.clip,flat:o.flat})}
function inc(path,w=2,o={}){ops.push({k:1,T:H.getTransform(),path,w,d:o.d??.28,c:o.c,clip:o.clip,up:o.up,gold:o.gold,glow:o.glow})}
function tint(path,c,o={}){ops.push({k:2,T:H.getTransform(),path,c,clip:o.clip,d:o.d||0,gold:o.gold,glow:o.glow})}
const gv=v=>{v|=0;return`rgb(${v},${v},${v})`};
function group(fn,o={}){const keep=ops;ops=[];fn();const L=ops;ops=keep;
  for(const c of[H,C,M]){c.save();if(o.clip){c.setTransform(o.clipT||H.getTransform());c.clip(o.clip)}}
  // the cut round the figure
  H.save();H.lineJoin='round';for(const q of L)if(q.k===0&&q.moat){H.setTransform(q.T);H.lineWidth=q.moat*2+3;H.strokeStyle=gv(134);H.stroke(q.path)}
  for(const q of L)if(q.k===0&&q.moat){H.setTransform(q.T);H.lineWidth=q.moat*2;H.strokeStyle=gv(92);H.stroke(q.path)}
  H.restore();
  for(const q of L){for(const c of[H,C,M]){c.save();if(q.clip){c.setTransform(q.T);c.clip(q.clip)}c.setTransform(q.T);c.lineJoin='round';c.lineCap='round'}
    if(q.k===0){H.save();H.clip(q.path);H.fillStyle=gv(q.top);H.fill(q.path);if(!q.flat){const n=9;for(let i=0;i<n;i++){const d=1-i/n;H.lineWidth=2*q.b*d;H.strokeStyle=gv(lerp(q.base,q.top,Math.sqrt(1-Math.pow(1-(d-.5/n),2))));H.stroke(q.path)}}H.restore();
      if(q.c){C.fillStyle=q.c;C.fill(q.path)}else{C.globalCompositeOperation='destination-out';C.fill(q.path);C.globalCompositeOperation='source-over'}
      if(q.line){C.lineWidth=q.line*2;C.strokeStyle=q.lc;C.save();C.clip(q.path);C.stroke(q.path);C.restore()}
      M.fillStyle=`rgb(${q.gold*255|0},${q.glow*255|0},${q.wet*255|0})`;M.fill(q.path)}
    else if(q.k===1){H.lineWidth=q.w;H.strokeStyle=q.up?`rgba(255,255,255,${q.d})`:`rgba(0,0,0,${q.d})`;H.stroke(q.path);if(q.c){C.lineWidth=q.w;C.strokeStyle=q.c;C.stroke(q.path)}
      if(q.gold!=null||q.glow!=null){M.lineWidth=q.w;M.strokeStyle=`rgb(${(q.gold||0)*255|0},${(q.glow||0)*255|0},0)`;M.stroke(q.path)}}
    else{C.fillStyle=q.c;C.fill(q.path);if(q.d){H.fillStyle=`rgba(0,0,0,${q.d})`;H.fill(q.path)}if(q.gold!=null||q.glow!=null){M.fillStyle=`rgb(${(q.gold||0)*255|0},${(q.glow||0)*255|0},0)`;M.fill(q.path)}}
    for(const c of[H,C,M])c.restore()}
  for(const c of[H,C,M])c.restore()}

// ---------- patterns ----------
function scales(clip,x0,y0,x1,y1,s,cols){let r=0;for(let y=y0;y<y1;y+=s*.72,r++)for(let x=x0+(r%2?s/2:0);x<x1+s;x+=s){const p=new Path2D();p.moveTo(x-s/2,y);p.quadraticCurveTo(x-s/2,y+s*.95,x,y+s);p.quadraticCurveTo(x+s/2,y+s*.95,x+s/2,y);
  const c=cols[(r+(x/s|0))%cols.length];if(c)tint(p,c,{clip});inc(p,s*.1,{clip,d:.3,c:PAL.line})}}
function netting(clip,x0,y0,x1,y1,s,c){for(let d=x0-(y1-y0);d<x1;d+=s){inc(poly([[d,y0],[d+(y1-y0),y1]],false),2.2,{clip,d:.22,c});inc(poly([[d,y1],[d+(y1-y0),y0]],false),2.2,{clip,d:.22,c})}}
function stripesAlong(clip,a,b,n,w=2,c){for(let i=0;i<=n;i++){const u=i/n;const p=new Path2D();p.moveTo(lerp(a[0][0],b[0][0],u),lerp(a[0][1],b[0][1],u));if(a.length===3)p.quadraticCurveTo(lerp(a[1][0],b[1][0],u),lerp(a[1][1],b[1][1],u),lerp(a[2][0],b[2][0],u),lerp(a[2][1],b[2][1],u));else p.lineTo(lerp(a[1][0],b[1][0],u),lerp(a[1][1],b[1][1],u));inc(p,w,{clip,d:.3,c})}}

// ---------- heads: neck at 0,0, looking along +x ----------
const wigPath=cr([[46,-118,1],[30,-143],[-6,-152],[-44,-136],[-62,-95],[-64,-40],[-72,30],[-70,62,1],[-30,64,1],[-26,14],[-6,2],[4,20],[2,74,1],[40,74,1],[40,20],[28,-18],[8,-42],[2,-72],[10,-104,1]]);
function wig(c='#1f2f66',c2=PAL.gold){part(wigPath,c,{b:10,top:214});
  for(let i=0;i<15;i++){const u=i/14;const p=new Path2D();p.moveTo(lerp(34,-30,u),-146);
    if(u<.42){const v=u/.42;p.bezierCurveTo(lerp(6,-14,v),-120,lerp(6,-12,v),-50,lerp(36,6,v),8);p.lineTo(lerp(37,5,v),60)}else{const v=(u-.42)/.58;p.bezierCurveTo(lerp(-16,-56,v),-125,lerp(-26,-62,v),-60,lerp(-32,-70,v),60)}
    inc(p,2.4,{clip:wigPath,d:.34,c:c2==='none'?null:'#0c1230'})}
  for(const[x,w,y]of[[0,42,60],[-74,46,49]]){tint(rect(x,y,w,6),PAL.gold,{clip:wigPath,gold:1});inc(rect(x,y,w,6),1.6,{clip:wigPath})}
  const band=cr([[48,-124],[10,-112],[-30,-110],[-64,-100]],false);inc(band,8,{c:PAL.gold,d:.0,clip:wigPath,gold:1});inc(band,1.6,{clip:wigPath,d:.4})}
function eye(x,y,s=1,iris=PAL.black){G.at(x,y,()=>{const e=cr([[19,1,1],[6,-8],[-8,-6],[-17,1,1],[-6,6],[8,6]]);part(e,PAL.white,{moat:0,b:5,top:224,base:150,line:0});
  tint(ell(3,-1,6.4,6.4),iris,{clip:e,d:.12});inc(e,3,{c:PAL.black,d:.34});inc(cr([[-17,1],[-36,3]],false),4,{c:PAL.black,d:.34});inc(cr([[24,-15],[6,-21],[-16,-17],[-36,-11]],false),4.4,{c:PAL.black,d:.3})},0,s)}
function beard(){const b=cr([[36,-40],[46,-40],[49,-10],[58,14],[50,18],[38,-6]]);part(b,PAL.lapis,{b:5,moat:5,top:200});for(let i=0;i<6;i++)inc(poly([[34,-32+i*8],[56,-28+i*8]],false),1.8,{clip:b})}
const HEAD={
 human(o){const f=cr([[24,16],[21,-22],[28,-34],[41,-36],[48,-44],[45,-52],[49,-56],[45,-60],[50,-66],[47,-71],[59,-76],[57,-82],[47,-98],[46,-112],[36,-134],[0,-146],[-40,-128],[-46,-88],[-30,-46],[-27,16]]);
  part(f,o.skin,{b:13,top:208});inc(cr([[49,-60],[38,-58],[33,-60]],false),2.4,{d:.4,c:PAL.line});inc(cr([[50,-77],[46,-73]],false),2.2,{d:.3,c:PAL.line});eye(24,-92,.92);
  if(o.wig!==0)wig(o.wig);const e=cr([[-9,-97],[0,-99],[3,-88],[-3,-76],[-11,-78]]);part(e,o.skin,{b:4,moat:0,top:216,base:160});inc(cr([[-7,-92],[-1,-90],[-4,-82]],false),1.8,{c:PAL.line});if(o.beard)beard()},
 falcon(o){const f=cr([[25,16],[23,-30],[27,-52],[40,-60],[52,-58,1],[61,-50,1],[66,-64],[62,-82],[50,-98],[36,-118],[4,-136],[-36,-122],[-44,-80],[-30,-40],[-27,16]]);
  part(f,'#d9cdb0',{b:13,top:208});const bk=cr([[40,-60,1],[52,-58,1],[61,-50,1],[67,-65],[62,-82],[50,-95,1],[43,-78]]);part(bk,PAL.grey,{b:6,moat:0,top:212,base:160});inc(cr([[40,-62],[54,-66],[60,-64]],false),2.2,{d:.36,c:PAL.line});
  tint(cr([[46,-102],[20,-112],[-10,-100],[-6,-80],[10,-76],[6,-56],[12,-38],[22,-52],[24,-72],[40,-82]]),'#22365f',{clip:f});
  part(ell(24,-92,11,11),PAL.gold,{moat:0,b:4,top:224,base:150,gold:.6});tint(ell(25,-92,6,6),PAL.black,{d:.15});inc(cr([[40,-90],[24,-104],[4,-94],[-14,-90]],false),3,{c:PAL.black,d:.3});
  for(let i=0;i<5;i++)inc(cr([[18-i*5,-46+i*6],[10-i*5,-40+i*6],[14-i*5,-34+i*6]],false),1.6,{clip:f});wig(o.wig)},
 jackal(o){const ear=(dx,t)=>{const e=cr([[18+dx,-112],[14+dx,-160],[4+dx,-204,1],[-12+dx,-164],[-20+dx,-112]]);part(e,'#242226',{b:8,top:t});const i=cr([[10+dx,-118],[8+dx,-158],[3+dx,-188,1],[-5+dx,-158],[-10+dx,-118]]);tint(i,'#7b3a2a',{d:.12});for(let k=0;k<4;k++)inc(poly([[-4+dx+k*4,-122],[2+dx+k,-172]],false),1.4)};
  ear(24,186);const f=cr([[26,16],[22,-34],[34,-50],[64,-54],[94,-56],[104,-64],[101,-76],[84,-80],[56,-94],[38,-118],[8,-128],[-34,-116],[-42,-76],[-30,-36],[-27,16]]);part(f,'#2a272c',{b:13,top:208});
  inc(cr([[100,-66],[72,-64],[50,-68]],false),2.4,{d:.42,c:'#8d6a3a'});part(ell(101,-71,6,5),PAL.black,{moat:0,b:4,base:170,top:220});eye(36,-94,.8,PAL.gold);for(let i=0;i<4;i++)inc(ell(74+i*6,-68+((i%2)*4),.8),2,{d:.3});wig(o.wig);ear(-4,218)},
 ibis(o){const f=cr([[24,16],[18,-30],[22,-58],[40,-74],[42,-100],[24,-124],[-4,-130],[-36,-114],[-42,-76],[-30,-36],[-27,16]]);part(f,'#e2d8c0',{b:12,top:206});
  const b=tube([[30,-90,15],[62,-92,12],[92,-74,8.5],[114,-44,6],[124,-14,3]]);part(b,'#22262f',{b:7,top:210});inc(cr([[40,-86],[64,-88],[90,-72],[112,-42],[122,-16]],false),2,{d:.4,c:'#8a8f98'});
  tint(cr([[42,-102],[24,-122],[2,-112],[6,-84],[24,-76],[42,-78]]),'#2b3346',{clip:f});eye(22,-96,.7);wig(o.wig)},
 set(o){const ear=(dx,t)=>{const e=cr([[9+dx,-112],[6+dx,-150],[15+dx,-226,1],[-13+dx,-228,1],[-7+dx,-150],[-9+dx,-112]]);part(e,'#7a3423',{b:8,top:t});inc(poly([[0+dx,-124],[1+dx,-200]],false),3);};
  ear(30,186);const f=cr([[26,16],[22,-34],[30,-52],[52,-46],[78,-26],[96,-14],[108,-20],[106,-38],[88,-62],[64,-88],[42,-114],[8,-130],[-34,-118],[-42,-76],[-30,-36],[-27,16]]);part(f,'#8b3b25',{b:13,top:208});
  inc(cr([[102,-26],[82,-38],[58,-58],[44,-62]],false),2.4,{d:.42,c:PAL.line});inc(ell(99,-34,2.5),2.4,{d:.4});eye(32,-92,.84,PAL.red);for(let i=0;i<4;i++)inc(cr([[60+i*9,-82+i*9],[56+i*9,-74+i*9]],false),1.6);wig(o.wig||'#4a1c14');ear(-10,218)}};
// crowns sit on a head's own frame
const whiteP=cr([[47,-114,1],[34,-160],[16,-214],[10,-244],[2,-262],[-12,-262],[-18,-244],[-26,-206],[-52,-150],[-58,-104],[-46,-66,1],[-20,-84],[-2,-106],[22,-112]]);
function uraeus(x,y,s=1){G.at(x,y,()=>{part(tube([[0,20,4],[-4,8,5],[6,-4,6],[2,-20,8],[6,-34,6],[16,-38,3]]),PAL.gold,{b:5,moat:4,gold:1});part(ell(2,-18,7,10),PAL.turq,{b:4,moat:0,base:170})},0,s)}
const CROWN={
 white(){part(whiteP,PAL.white,{b:18,top:214});uraeus(50,-122,.8)},
 atef(){for(const d of[1,-1]){const f=cr([[-8+d*14,-110],[-8+d*56,-130],[-8+d*52,-200],[-8+d*44,-262],[-8+d*20,-280],[-8+d*16,-230]]);part(f,PAL.turq,{b:7,top:196});inc(cr([[-8+d*18,-116],[-8+d*36,-180],[-8+d*32,-270]],false),2.6,{clip:f,c:PAL.line});for(let i=0;i<13;i++)inc(poly([[-8+d*32,-130-i*11],[-8+d*58,-142-i*11]],false),1.8,{clip:f,c:i%2?PAL.red:PAL.blue})}
  part(whiteP,PAL.white,{b:18,top:216});for(let i=0;i<9;i++)inc(cr([[46-i*4,-116-i*15],[0,-108-i*17],[-60+i*4,-100-i*16]],false),1.5,{clip:whiteP,d:.16});part(ell(-6,-272,15),PAL.gold,{b:8,gold:1});uraeus(50,-122,.8)},
 double(){part(whiteP,PAL.white,{b:18,top:206});const r=cr([[48,-112,1],[46,-150,1],[10,-152],[-28,-166],[-46,-210],[-54,-268,1],[-72,-266,1],[-70,-190],[-66,-120],[-50,-62,1],[-22,-82],[-2,-106],[22,-112]]);part(r,PAL.red,{b:9,top:216});
  inc(cr([[34,-154],[40,-200],[66,-226],[84,-212],[76,-196],[64,-206]],false),6,{up:1,d:.5,c:PAL.red});uraeus(50,-122,.85)},
 throne(){const p=poly([[-36,-148],[30,-148],[30,-172],[0,-172],[0,-232],[-36,-232]]);part(p,PAL.gold,{b:7,gold:1,top:214});inc(poly([[-28,-156],[22,-156],[22,-165],[-8,-165],[-8,-224],[-28,-224]]),2.4);tint(rect(-27,-222,18,64),PAL.blue);tint(rect(-27,-164,48,7),PAL.red);uraeus(48,-120,.8)},
 disc(o={}){part(ell(-4,-196,50),PAL.red,{b:22,top:222,gold:.35,glow:o.glow??.4});inc(ell(-4,-196,42),2);uraeus(44,-178,1)},
 feather(){const f=cr([[-4,-146],[10,-176],[14,-224],[2,-254],[-22,-250],[-24,-216],[-12,-180]]);part(f,PAL.white,{b:6});inc(cr([[-5,-148],[-2,-200],[-8,-246]],false),2,{c:PAL.line});for(let i=0;i<9;i++)inc(poly([[-3,-166-i*9],[16,-176-i*9]],false),1.5,{clip:f,c:PAL.blue})},
 none(){}};

// ---------- hands and things held ----------
function hand(kind,skin){if(kind==='fist'){part(cr([[-13,-6],[13,-6],[18,12],[14,32],[-8,34],[-16,16]]),skin,{b:8,moat:4,top:216});for(let i=0;i<3;i++)inc(poly([[-10+i,8+i*7],[15,7+i*7]],false),1.8,{c:PAL.line});inc(cr([[-12,4],[2,2],[10,10]],false),2.2,{c:PAL.line})}
 else if(kind==='open'){const h=cr([[-11,-6],[11,-6],[15,16],[13,40],[9,66],[2,70],[-6,62],[-10,40],[-14,16]]);part(h,skin,{b:7,moat:5,top:210});for(let i=0;i<3;i++)inc(poly([[-7+i*5.5,30],[-4+i*4.5,62]],false),1.5,{c:PAL.line});part(cr([[10,4],[20,14],[25,32],[18,36],[10,22]]),skin,{b:5,moat:4,top:212})}}
const ITEM={
 was(){const s=tube([[0,250,4.5],[0,-150,5],[0,-236,5]]);part(s,PAL.gold,{b:5,gold:1,moat:5});part(cr([[-6,-232],[2,-256],[18,-262],[48,-246],[44,-238],[18,-244],[8,-230]]),PAL.gold,{b:5,gold:1,moat:5});part(cr([[-2,-250],[-18,-278],[-6,-272],[8,-256]]),PAL.gold,{b:4,gold:1,moat:4});part(poly([[-4,246],[-12,266],[-5,264],[0,254],[5,264],[12,266],[4,246]]),PAL.gold,{b:3,gold:1,moat:4});for(let i=0;i<9;i++)inc(poly([[-6,-200+i*8],[6,-200+i*8]],false),1.6)},
 ankh(){const a=new Path2D();a.addPath(cr([[0,8,1],[-20,-18],[-16,-46],[0,-54],[16,-46],[20,-18]]));part(a,PAL.gold,{b:6,gold:1,moat:5});tint(cr([[0,-6,1],[-9,-22],[-7,-38],[0,-43],[7,-38],[9,-22]]),PAL.blue,{d:.3});part(poly([[-4,4],[4,4],[8,74],[-8,74]]),PAL.gold,{b:5,gold:1,moat:5});part(poly([[-34,0],[-4,5],[4,5],[34,0],[34,20],[4,15],[-4,15],[-34,20]]),PAL.gold,{b:5,gold:1,moat:5})},
 crook(){part(tube([[0,90,5],[0,-70,5],[0,-96,5],[14,-116,5],[30,-106,5],[28,-90,4]]),PAL.gold,{b:5,gold:1,moat:5});for(let i=0;i<12;i++)inc(poly([[-6,80-i*13],[6,80-i*13]],false),4,{c:i%2?PAL.blue:PAL.red,d:.15})},
 flail(sw=0){part(tube([[0,80,4.5],[0,-92,5]]),PAL.gold,{b:5,gold:1,moat:5});for(let i=-1;i<2;i++){const p=tube([[0,-90,3],[-22+i*4,-78,4],[-40+i*13+sw*8,-34,5],[-44+i*15+sw*16,8,6]]);part(p,i?PAL.blue:PAL.red,{b:4,moat:4});for(let k=0;k<6;k++)inc(poly([[-60+i*14+sw*10,-60+k*11],[-20+i*14+sw*10,-62+k*11]],false),1.8,{clip:p,c:PAL.gold})}},
 spear(){part(tube([[0,300,4.5],[0,-250,4.5]]),PAL.brown,{b:4,moat:5});part(cr([[0,-340,1],[15,-290],[11,-262],[0,-250],[-11,-262],[-15,-290]]),PAL.gold,{b:8,gold:1,moat:5});inc(poly([[0,-330],[0,-256]],false),2);for(let i=0;i<5;i++)inc(poly([[-5,-246+i*6],[5,-243+i*6]],false),2,{c:PAL.white})},
 mace(){part(tube([[0,120,5],[0,-120,6]]),PAL.brown,{b:5,moat:5});part(cr([[0,-164],[24,-146],[22,-118],[0,-106],[-22,-118],[-24,-146]]),PAL.white,{b:14,moat:6,top:220});inc(cr([[-20,-132],[0,-128],[20,-132]],false),2)},
 sickle(){part(tube([[0,30,5],[0,-10,5],[10,-34,6],[34,-48,6],[62,-36,3]]),PAL.brown,{b:5,moat:5});inc(cr([[12,-28],[34,-41],[58,-33]],false),2.4,{c:PAL.white})},
 reed(){part(tube([[0,40,2.4],[0,-46,3]]),PAL.red,{b:3,moat:4})},
 palette(){part(poly([[-12,-60],[12,-60],[12,60],[-12,60]]),PAL.wheat,{b:5,moat:5});tint(ell(0,-44,6),PAL.black,{d:.3});tint(ell(0,-26,6),PAL.red,{d:.3});for(let i=0;i<3;i++)inc(poly([[-5+i*5,-8],[-5+i*5,50]],false),2,{c:PAL.brown})},
 lotus(){part(tube([[0,90,3.5],[2,20,3.5],[0,-24,4]]),PAL.leaf,{b:4,moat:4});G.at(0,-20,()=>lotus(.9,.8))},
 sheaf(){for(let i=-3;i<4;i++)G.at(0,20,()=>wheat(130,0),i*.13)}};
function lotus(s=1,open=1){for(const i of[-3,3,-2,2,-1,1,0]){const a=i*.42*open;G.at(0,0,()=>{const p=cr([[0,4,1],[13,-26],[9,-56],[0,-76,1],[-9,-56],[-13,-26]]);part(p,Math.abs(i)%2?PAL.blue:(i?'#5d8fc4':PAL.white),{b:7,moat:5,top:206});inc(poly([[0,-4],[0,-66]],false),1.7,{c:PAL.line});inc(cr([[-5,-10],[-6,-34],[-2,-58]],false),1.3);inc(cr([[5,-10],[6,-34],[2,-58]],false),1.3)},a,s)}
  G.at(0,0,()=>part(cr([[-16,-14],[0,-24],[16,-14],[8,10],[-8,10]]),PAL.leaf,{b:6,moat:4,top:214}),0,s)}
function wheat(h,sw=0){part(tube([[0,0,2.6],[sw*.3,-h*.5,2.4],[sw,-h,2]]),PAL.leaf,{b:3,moat:4,top:190});for(let i=0;i<6;i++)for(const d of[-1,1])G.at(sw,-h-i*9,()=>part(cr([[0,0,1],[6,-7],[3,-17,1],[-2,-8]]),PAL.wheat,{b:4,moat:3,gold:.25}),d*.5+sw*.01);G.at(sw,-h-54,()=>part(cr([[0,0],[5,-8],[0,-18,1],[-5,-8]]),PAL.wheat,{b:4,moat:3,gold:.25}));for(let i=-2;i<3;i++)inc(poly([[sw,-h-50],[sw+i*9,-h-86]],false),1.6,{c:PAL.wheat,d:.2})}
function papyrus(h,sw=0,s=1){part(tube([[0,0,5*s],[sw*.3,-h*.5,4.5*s],[sw,-h,4*s]]),PAL.leaf,{b:5,moat:5,top:192});G.at(sw,-h,()=>{const u=cr([[-7,4,1],[-30,-28],[-52,-64,1],[-26,-76],[0,-80],[26,-76],[52,-64,1],[30,-28],[7,4,1]]);part(u,'#5f8650',{b:10,moat:6});for(let i=-7;i<8;i++)inc(poly([[i*.8,0],[i*7.4,-80]],false),1.9,{clip:u,c:i%2?'#274f2a':PAL.wheat});for(let i=-1;i<2;i++)part(cr([[i*9-6,8],[i*9,-34,1],[i*9+6,8]]),PAL.leaf,{b:4,moat:0,base:160})},sw*.003,s)}

// ---------- a wing: bone from 0,0 along +x, feathers hanging down (+y) ----------
function wing(len,sp=1,o={}){const n=o.n||15,cols=o.cols||[PAL.blue,PAL.turq,PAL.red],L=o.long||len*.5;
  const row=(n,l0,l1,off,wd,cset,top)=>{for(let i=0;i<n;i++){const u=i/(n-1),x=lerp(len*.06,len*.97,u*sp+(1-sp)*u*.35),a=-lerp(-.1,1.12,Math.pow(u,1.7))*sp+ (1-sp)*.15,l=lerp(l0,l1,Math.pow(u,.8))*lerp(.55,1,sp);
     G.at(x,off,()=>{const f=cr([[-wd,0,1],[-wd*1.02,l*.5],[-wd*.8,l*.9],[0,l],[wd*.8,l*.9],[wd*1.02,l*.5],[wd,0,1]]);part(f,cset[0],{b:wd*.75,moat:5,top,base:130});tint(rect(-wd*2,l*.72,wd*4,l),cset[1],{clip:f});tint(rect(-wd*2,l*.64,wd*4,l*.07),PAL.gold,{clip:f,gold:1});inc(poly([[0,0],[0,l*.96]],false),2.2,{clip:f,c:PAL.line});
       for(let k=1;k<l/11;k++)for(const d of[-1,1])inc(poly([[0,k*11],[d*wd*1.1,k*11+7]],false),1,{clip:f,d:.17})},a)}};
  const w=len/n*.56;row(n,L*.62,L*1.28,6,w,[cols[0],cols[2]],190);row(Math.round(n*1.05),L*.4,L*.74,4,w*.95,[cols[1],cols[0]],202);row(Math.round(n*1.1),L*.2,L*.38,2,w*.9,[cols[2],PAL.gold],212);
  const e=lerp(len*.38,len,sp),b=tube([[-4,2,len*.05],[e*.3,-5,len*.046],[e*.7,-5,len*.036],[e,4,len*.018]]);part(b,cols[1],{b:9,moat:6,top:222});scales(b,-10,-len*.06,e+10,len*.06,len*.034,[PAL.gold,cols[0],cols[1]])}

// ---------- a person ----------
const dv=(a,l)=>[Math.sin(a)*l,Math.cos(a)*l];
function ik(sx,sy,tx,ty,l1,l2,bend=1){const dx=tx-sx,dy=ty-sy,d=clamp(Math.hypot(dx,dy),Math.abs(l1-l2)+2,l1+l2-1),b=Math.atan2(dx,dy),q=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)),a1=b-bend*q,ex=Math.sin(a1)*l1,ey=Math.cos(a1)*l1,ux=Math.sin(b)*d,uy=Math.cos(b)*d;return[a1,Math.atan2(ux-ex,uy-ey)]}
const TH=158,SH=150,UA=116,FA=104;
function person(o){const skin=o.skin||PAL.skin,d=o.dress||'kilt',lean=o.lean||0;
  const lF=o.legF||[.22,.22],lB=o.legB||[-.24,-.24]; // [thigh, shin], from straight down, + forward
  const reach=l=>Math.cos(l[0])*TH+Math.cos(l[1])*SH+14,hip=o.hip??Math.max(reach(lF),reach(lB));
  G.save();G.tr(o.x||0,o.y||0);G.sc((o.flip?-1:1)*(o.s||1),o.s||1);G.tr(0,-hip);if(o.rot)G.rot(o.rot);
  const knee=l=>dv(l[0],TH),ank=l=>{const k=knee(l),a=dv(l[1],SH);return[k[0]+a[0],k[1]+a[1]]};
  const leg=(l,ox,top)=>{const k=knee(l),a=ank(l),t=(u,f,b)=>[ox+k[0]*u,k[1]*u,f,b],q=(u,f,b)=>[ox+lerp(k[0],a[0],u),lerp(k[1],a[1],u),f,b];
    // widths: first is the front (+x when the leg hangs down)
    const p=tube([t(-.02,42,42),t(.35,40,40),t(.7,31,31),t(.97,25,23),q(.14,20,24),q(.34,17,31),q(.62,14,22),q(.88,11,13),q(1,13,13)]);part(p,skin,{b:15,top});
    inc(cr([[ox+k[0]+4,k[1]-16],[ox+k[0]+14,k[1]],[ox+k[0]+4,k[1]+14]],false),2,{d:.22,c:PAL.line});inc(cr([q(.2,0),q(.5,0),q(.8,0)].map((v,i)=>[v[0]-6+i,v[1]]),false),2.2,{d:.16});
    G.at(ox+a[0],a[1],()=>{const f=cr([[-13,-10],[-22,4],[-20,15,1],[4,13],[22,11],[36,15],[80,15,1],[84,8],[70,0],[44,-6],[20,-16],[12,-22]]);part(f,skin,{b:8,top:top+4});inc(cr([[62,2],[68,8],[66,14]],false),1.7,{c:PAL.line});inc(cr([[73,4],[77,9],[76,14]],false),1.5,{c:PAL.line});
      if(o.sandal)part(poly([[-22,15],[82,15],[82,21],[-22,21]]),PAL.gold,{b:3,moat:3,gold:1})},(o.foot&&o.foot[ox>0?0:1])||0);
    const bd=q(.86);G.at(bd[0],bd[1],()=>band(15,11),-l[1])};
  const band=(w,h,c=PAL.gold)=>{const r=poly([[-w,-h],[w,-h],[w,h],[-w,h]]);part(r,c,{b:4,moat:0,top:222,base:170,gold:1});inc(poly([[-w,-h*.4],[w,-h*.4]],false),1.5);inc(poly([[-w,h*.4],[w,h*.4]],false),1.5);tint(rect(-w,-h*.3,w*2,h*.6),PAL.blue);for(let i=-2;i<3;i++)inc(poly([[i*w*.36,-h*.3],[i*w*.36,h*.3]],false),2,{c:PAL.red})};
  const arm=(S,ab,kind,item,level,top,bw)=>{const[a,b]=ab,e=dv(a,UA),w=dv(b,FA),E=[S[0]+e[0],S[1]+e[1]],Wr=[E[0]+w[0],E[1]+w[1]];
    const th=b-a>0?1:-1;const pth=tube([[S[0]-e[0]*.06,S[1]-e[1]*.06,27,27],[S[0]+e[0]*.3,S[1]+e[1]*.3,26,26],[S[0]+e[0]*.7,S[1]+e[1]*.7,21,21],[E[0]-w[0]*.02,E[1]-w[1]*.02,19,19],[E[0]+w[0]*.3,E[1]+w[1]*.3,18,18],[E[0]+w[0]*.75,E[1]+w[1]*.75,13,13],[Wr[0],Wr[1],11,11]]);
    if(bw)G.at(S[0],S[1],()=>bw(),0);
    const hnd=()=>G.at(Wr[0],Wr[1],()=>{if(item)G.at(0,14,()=>ITEM[item]?ITEM[item](o.sw):item(),level?b-(o.leanKeep?0:lean)*1+(level===true?0:level):Math.PI*.0);hand(kind,skin)},-b);
    hnd();part(pth,skin,{b:12,top});G.at(S[0]+e[0]*.52,S[1]+e[1]*.52,()=>band(25,9),-a);G.at(E[0]+w[0]*.84,E[1]+w[1]*.84,()=>band(15,11),-b)};
  // tail of the kilt, legs
  const kF=knee(lF),kB=knee(lB);
  if(d==='kilt'&&o.tail!==0&&!o.seat){G.at(-44,-62,()=>{part(tube([[0,0,5],[-8+(o.tsw||0)*.3,90,5],[-12+(o.tsw||0),190,6],[-14+(o.tsw||0)*1.4,232,9],[-12+(o.tsw||0)*1.5,262,3]]),PAL.brown,{b:5})})}
  const S0=[90,-246],S1=[-88,-246],tors=f=>{G.save();G.rot(lean);f();G.restore()};
  const aF=o.armF||[.12,.2],aB=o.armB||[-.08,.1];const A=(x,S)=>x.to?ik(S[0],S[1],x.to[0],x.to[1],UA,FA,x.b||(x.to[0]-S[0]>-8?1:-1)):x;
  const backArm=()=>tors(()=>arm(S1,A(aB,S1),o.handB||'open',o.itemB,o.levelB??true,196,o.wingB));
  const frontArm=()=>tors(()=>arm(S0,A(aF,S0),o.handF||'open',o.itemF,o.levelF??true,214,o.wingF));
  if(!o.overB)backArm();if(o.underF)frontArm();
  if(d!=='shroud'){leg(lB,-8,188);leg(lF,8,200)}
  // trunk
  const T=cr([[26,-262,1],[62,-264],[104,-256],[112,-232],[88,-200],[76,-172],[66,-150],[50,-110],[48,-76],[58,-20],[52,14],[-46,16],[-60,-14],[-50,-70],[-48,-106],[-62,-150],[-80,-204],[-108,-232],[-102,-256],[-60,-264],[-26,-262,1]]);
  tors(()=>{part(T,d==='shroud'?PAL.white:skin,{b:20,top:206});
    if(d!=='shroud'){inc(cr([[72,-176],[56,-166],[36,-168]],false),2.4,{d:.2,c:PAL.line});inc(ell(64,-182,3.4),2.4,{d:.24,c:PAL.line});inc(ell(18,-62,2.8),3,{d:.34,c:PAL.line});inc(cr([[10,-196],[6,-130],[16,-74]],false),2.6,{d:.12});inc(cr([[60,-250],[24,-244],[-30,-246],[-64,-250]],false),2.2,{d:.16})}});
  if(d==='kilt'){const c=o.kilt||PAL.white;let K;
    if(o.seat)K=cr([[-46,-82,1],[48,-80,1],[56,-46],[kF[0]-10,kF[1]-34],[kF[0]+22,kF[1]-20],[kF[0]+20,kF[1]+34,1],[40,kF[1]+40],[-62,34,1],[-60,-20]]);
    else K=cr([[-47,-82,1],[47,-80,1],[62,-24],[kF[0]*.82+40,kF[1]*.8,1],[(kF[0]+kB[0])*.4+6,Math.max(kF[1],kB[1])*.84],[kB[0]*.82-38,kB[1]*.8,1],[-64,-22]]);
    part(K,c,{b:14,top:210});const top0=[-44,-78],top1=[44,-76];
    for(let i=0;i<20;i++){const u=i/19,p=new Path2D();p.moveTo(lerp(-44,40,u),-78);if(o.seat)p.quadraticCurveTo(lerp(-40,70,u),lerp(20,-34,u),lerp(-50,kF[0]+20,u),lerp(40,kF[1]+34,Math.min(1,u*1.2)));else p.quadraticCurveTo(lerp(-60,52,u),0,lerp(kB[0]*.82-40,kF[0]*.82+40,u),lerp(kB[1],kF[1],u)*.86);inc(p,1.9,{clip:K,d:.24,c:'#b09a70'})}
    if(!o.seat){const ap=cr([[6,-78,1],[44,-76,1],[kF[0]*.9+52,kF[1]*.78,1],[kF[0]*.55+6,kF[1]*.86,1]]);part(ap,PAL.gold,{b:7,moat:0,base:170,top:222,gold:.9});for(let i=0;i<9;i++){const u=i/9;inc(poly([[lerp(0,kF[0]*.5,u),lerp(-66,kF[1]*.84,u)],[lerp(50,kF[0]*.9+56,u),lerp(-66,kF[1]*.76,u)]],false),i%2?6:4,{clip:ap,c:[PAL.blue,PAL.red,PAL.turq][i%3],d:.22,gold:0})}}
    const bl=poly([[-50,-96],[50,-94],[50,-72],[-50,-74]]);part(bl,PAL.gold,{b:5,moat:0,top:224,base:170,gold:1});for(let i=0;i<9;i++)tint(rect(-46+i*11,-90,7,12),[PAL.blue,PAL.red,PAL.turq][i%3],{d:.14,gold:0})}
  if(d==='sheath'){const a=ank(lF),b=ank(lB),q=(l,u)=>{const k=knee(l),e=ank(l);return[lerp(k[0],e[0],u),lerp(k[1],e[1],u)]},f=q(lF,.84),g=q(lB,.84);
    const K=cr([[70,-176,1],[52,-112],[50,-76],[64,-14],[kF[0]+30,kF[1]],[f[0]+26,f[1],1],[g[0]-24,g[1],1],[kB[0]-28,kB[1]],[-62,-12],[-50,-72],[-50,-110],[-66,-170,1]]);
    part(K,o.cloth||PAL.red,{b:18,top:210});scales(K,-90,-176,150,310,22,o.pat||[PAL.red,PAL.turq,PAL.gold,PAL.red,PAL.blue]);
    for(const[y,c]of[[-176,PAL.gold],[-166,PAL.blue],[-82,PAL.gold],[-72,PAL.red]])inc(poly([[-90,y+4],[90,y+4]],false),8,{clip:K,c,d:.16,gold:c===PAL.gold?1:0});inc(poly([[g[0]-40,g[1]-8],[f[0]+40,f[1]-8]],false),14,{clip:K,c:PAL.gold,d:.1,gold:1});
    G.at(20,-76,()=>{part(tube([[0,0,7],[6,70,8],[10,150,10],[12,210,12]]),PAL.gold,{b:5,moat:3,gold:1});inc(poly([[0,8],[11,206]],false),3,{c:PAL.blue})})}
  if(d==='shroud'){let K;if(o.seat){const a=ank(lF);K=cr([[-54,-110,1],[54,-106],[62,-50],[kF[0]-10,kF[1]-40],[kF[0]+30,kF[1]-18],[a[0]+32,a[1]-50],[a[0]+46,a[1]-8],[a[0]+84,a[1]+6],[a[0]+80,a[1]+15,1],[a[0]-26,a[1]+15,1],[a[0]-34,a[1]-60],[kF[0]-60,kF[1]+46],[-50,46],[-66,-10]])}
    else K=cr([[-54,-110,1],[54,-106],[64,-20],[52,120],[36,250],[38,284],[82,298],[80,314,1],[-26,314,1],[-34,250],[-52,110],[-66,-16]]);
    part(K,PAL.white,{b:20,top:212});netting(K,-80,-110,o.seat?kF[0]+100:110,316,26,'#3f8f86');
    for(let i=0;i<3;i++)inc(o.seat?cr([[kF[0]-60,kF[1]-60+i*9],[kF[0]-50,kF[1]+60+i*9]],false):poly([[-80,60+i*12],[80,60+i*12]],false),7,{clip:K,c:[PAL.red,PAL.gold,PAL.blue][i],d:.12});
    tors(()=>netting(T,-110,-200,110,-60,26,'#3f8f86'))}
  // collar, head
  const HEAD_=()=>HD();const HD=()=>{G.at(4,-264,()=>{HEAD[o.head||'human']({skin,wig:o.wig,beard:o.beard})},o.nod||0)};
  tors(()=>{if(o.plain){HEAD_()}else{const col=new Path2D();col.ellipse(0,-262,92,74,0,0,Math.PI);col.closePath();const R=[[92,74,PAL.gold,1],[84,66,PAL.turq],[72,56,PAL.red],[62,47,PAL.blue],[50,37,PAL.gold,1],[42,30,PAL.turq]];
    part(col,PAL.gold,{b:7,moat:0,top:226,base:170,gold:1,clip:T});for(const[a,b,c,g]of R){const e=new Path2D();e.ellipse(0,-262,a,b,0,0,Math.PI);e.closePath();tint(e,c,{gold:g||0,clip:T});inc(e,2,{d:.34,c:PAL.line,clip:T})}
    for(let i=1;i<26;i++){const a=i/26*Math.PI,c=Math.cos(a),s=Math.sin(a);inc(poly([[c*64,-262+s*48],[c*83,-262+s*65]],false),2,{d:.3,c:PAL.line,clip:T})}for(let i=1;i<34;i++){const a=i/34*Math.PI,c=Math.cos(a),s=Math.sin(a);inc(ell(c*88,-262+s*70,1.6),2.4,{d:.34,clip:T})}for(let i=1;i<18;i++){const a=i/18*Math.PI,c=Math.cos(a),s=Math.sin(a);inc(poly([[c*43,-262+s*31],[c*61,-262+s*46]],false),2,{d:.3,c:PAL.line,clip:T})}
    HD()}G.at(4,-264,()=>{if(o.crown)CROWN[o.crown](o)},o.nod||0)});
  if(o.overB)backArm();if(!o.underF)frontArm();
  if(o.extra)tors(o.extra);
  G.restore()}

// a mummy lying along +x: feet at 0,0, head to +x end, chest up
function mummy(crown='atef',glow=0){G.save();G.rot(Math.PI/2);G.sc(-1,1);G.tr(0,0);person({dress:'shroud',skin:PAL.green,hip:314,armF:{to:[-14,-112]},armB:{to:[30,-176],bend:1},overB:1,handF:'fist',handB:'fist',itemF:'flail',itemB:'crook',levelF:-.5,levelB:.5,crown,wig:0,beard:1});G.restore()}

// ---------- things ----------
function throne(w=170,h=150){const p=poly([[-w*.62,-h],[w*.38,-h],[w*.38,0],[-w*.62,0]]);part(p,PAL.gold,{b:7,gold:1,top:190});const q=poly([[-w*.56,-h+10],[w*.32,-h+10],[w*.32,-10],[-w*.56,-10]]);scales(q,-w*.56,-h+10,w*.34,-8,20,[PAL.blue,PAL.turq,PAL.red]);inc(q,4,{c:PAL.gold});
  const sq=poly([[-w*.56,-10],[-w*.56,-h*.48],[-w*.12,-h*.48],[-w*.12,-10]]);part(sq,PAL.white,{b:4,moat:3,top:204});G.at(-w*.34,-16,()=>{papyrus(h*.2,-16,.34);papyrus(h*.2,16,.34)});
  part(cr([[-w*.62,-h-4],[-w*.68,-h-44],[-w*.56,-h-52],[-w*.48,-h-8]]),PAL.red,{b:7,moat:5});part(poly([[-w*.66,-h-8],[w*.42,-h-8],[w*.42,-h+4],[-w*.66,-h+4]]),PAL.red,{b:5,moat:4,top:214})}
function plinth(w,h,c=PAL.cream){const p=poly([[-w/2,-h],[w/2,-h],[w/2,0],[-w/2,0]]);part(p,c,{b:5,top:184});for(let x=-w/2+14;x<w/2-14;x+=30){tint(rect(x,-h+8,8,h-16),PAL.blue,{d:.12});tint(rect(x+11,-h+8,8,h-16),PAL.red,{d:.12})}inc(poly([[-w/2,-h+6],[w/2,-h+6]],false),2)}
function boat(L=760,o={}){const c=o.c||PAL.wheat,d=L/2;const hull=cr([[-d,-190],[-d*.93,-120],[-d*.72,-34],[-d*.36,2],[0,8],[d*.36,2],[d*.72,-34],[d*.93,-120],[d,-190],[d*1.05,-184],[d*1.02,-96],[d*.84,10],[d*.5,62],[0,76],[-d*.5,62],[-d*.84,10],[-d*1.02,-96],[-d*1.05,-184]]);
  part(hull,c,{b:22,top:212,gold:o.gold||0});for(let i=1;i<6;i++){const k=i/6;inc(cr([[-d*1.02,-150],[-d*.8,lerp(-34,10,k)],[-d*.44,lerp(0,62,k)],[0,lerp(8,76,k)],[d*.44,lerp(0,62,k)],[d*.8,lerp(-34,10,k)],[d*1.02,-150]],false),2.4,{clip:hull,d:.26,c:PAL.brown})}
  for(let i=-9;i<10;i++){const x=i*d/10.4;inc(poly([[x-5+i*3,-180],[x+5-i*1.5,90]],false),9,{clip:hull,c:i%2?PAL.leaf:PAL.red,d:.16});}
  for(const s of[-1,1])G.at(s*d*1.025,-182,()=>{const u=cr([[-10,6,1],[-26,-30],[-46,-60,1],[0,-72],[46,-60,1],[26,-30],[10,6,1]]);part(u,PAL.turq,{b:9});for(let i=-5;i<6;i++)inc(poly([[i,0],[i*9,-74]],false),2,{clip:u,c:i%2?PAL.gold:PAL.lapis});for(let i=0;i<3;i++)inc(poly([[-10,10+i*8],[10,10+i*8]],false),5,{c:[PAL.red,PAL.gold,PAL.blue][i]})},s*(o.in?-.5:.45))}
function water(x0,x1,y0,y1,t,o={}){const r=poly([[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);const surf=new Path2D();surf.moveTo(x0,y1);const A=o.A??9;for(let x=x0;x<=x1;x+=12)surf.lineTo(x,y0+Math.sin(x*.016+t*1.7)*A+Math.sin(x*.037-t*1.1)*A*.45);surf.lineTo(x1,y1);surf.closePath();part(surf,o.c||PAL.blue,{b:10,top:150,base:100,moat:5,wet:1,line:0});
  let r0=0;for(let y=y0+20;y<y1;y+=24,r0++){const p=new Path2D(),s=28,off=((t*(r0%2?22:-16))%(s*2)+s*2)%(s*2)-s*2;for(let i=0,x=x0+off;x<x1+s;x+=s,i++){const yy=y+(i%2?9:-9)+Math.sin(x*.011+t*1.3+r0*.6)*6;i?p.lineTo(x,yy):p.moveTo(x,yy)}inc(p,5.5,{clip:surf,d:.34,c:r0%2?'#7fb6c9':'#0f2c5c'})}}
function star(x,y,r,a=0,g=0){const p=[];for(let i=0;i<10;i++){const q=i*Math.PI/5-Math.PI/2+a,k=i%2?r*.3:r;p.push([x+Math.cos(q)*k,y+Math.sin(q)*k])}part(poly(p),PAL.gold,{b:r*.3,moat:3,gold:1,glow:g});part(ell(x,y,r*.24),PAL.red,{b:2,moat:0,base:190,top:225})}
function sunDisc(r,glow=1,o={}){part(ell(0,0,r),o.c||'#d8482a',{b:r*.5,top:225,gold:.5,glow});inc(ell(0,0,r*.86),3,{c:PAL.gold,d:.25});}
function scarab(s=1,w=0){G.save();G.sc(s);
  const legs=[[[30,-44],[66,-70+w*6],[52,-112+w*6]],[[46,0],[88,4-w*6],[104,44-w*6]],[[36,44],[74,76+w*6],[62,124+w*6]]];for(const d of[-1,1])for(const l of legs){const p=l.map((q,i)=>[q[0]*d,q[1],[9,7,3][i]]);part(tube(p),PAL.black,{b:6,moat:6});for(let k=0;k<4;k++)inc(poly([[lerp(p[1][0],p[2][0],k/4),lerp(p[1][1],p[2][1],k/4)],[lerp(p[1][0],p[2][0],k/4)+d*10,lerp(p[1][1],p[2][1],k/4)+2]],false),2,{c:PAL.gold})}
  const el=cr([[0,-36],[40,-26],[54,18],[38,66],[0,86],[-38,66],[-54,18],[-40,-26]]);part(el,PAL.blue,{b:26,top:226,gold:.2});inc(poly([[0,-36],[0,86]],false),3.4,{c:PAL.gold,d:.4});for(let i=1;i<5;i++)for(const d of[-1,1])inc(cr([[d*i*9,-30],[d*i*11.5,20],[d*i*6,80]],false),2,{clip:el,c:'#0c2450'});
  const th=cr([[-42,-34],[-36,-64],[0,-72],[36,-64],[42,-34],[0,-26]]);part(th,PAL.turq,{b:12,top:222});inc(cr([[-34,-46],[0,-40],[34,-46]],false),2.4,{c:PAL.gold});part(cr([[-24,-66],[-28,-88],[-12,-96],[0,-90],[12,-96],[28,-88],[24,-66]]),PAL.gold,{b:8,gold:1,top:218});for(const d of[-1,1])inc(ell(d*12,-78,3),3,{c:PAL.black});G.restore()}
function serpent(pts,o={}){const body=tube(pts);part(body,o.c||'#7c2f22',{b:18,top:212,moat:9});const[L,R]=tubePts(pts);const n=pts.length;
  const at=(A,u)=>{const f=u*(n-1),i=Math.min(n-2,f|0),k=f-i;return[lerp(A[i][0],A[i+1][0],k),lerp(A[i][1],A[i+1][1],k)]};const N=o.N||90;
  for(let i=1;i<N;i++){const a=at(L,i/N),b=at(R,i/N),c=at(pts.map(p=>[p[0],p[1]]),(i+.9)/N);inc(cr([a,c,b],false),2.6,{clip:body,d:.3,c:i%4<2?PAL.gold:PAL.black})}
  for(let i=2;i<N;i+=4){const c=at(pts.map(p=>[p[0],p[1]]),(i+.5)/N),w=at(pts.map(p=>[p[2],0]),(i+.5)/N)[0];part(ell(c[0],c[1],w*.34),PAL.black,{b:5,moat:0,base:180,top:222});tint(ell(c[0],c[1],w*.16),PAL.gold,{gold:1})}}
function serpentHead(open=0){ // neck at 0,0, looking along +x
  G.at(40,10,()=>{const j=cr([[-44,-4],[10,2],[74,-4,1],[62,14],[10,26],[-40,20]]);part(j,'#7c2f22',{b:10,top:200});for(let i=0;i<5;i++)part(poly([[20+i*10,4],[25+i*10,-8],[29+i*10,4]]),PAL.white,{b:2,moat:0,line:0})},open*.5);
  inc(cr([[60,8],[120,10+open*20],[150,0+open*20]],false),5,{c:PAL.red,d:0,up:1});inc(cr([[120,10+open*20],[146,24+open*20]],false),4,{c:PAL.red,up:1,d:.3});
  G.at(0,0,()=>{const h=cr([[-20,-34],[20,-48],[70,-40],[116,-20],[126,-4,1],[100,8],[40,12],[-16,28]]);part(h,'#8d3a28',{b:16,top:220});for(let i=0;i<5;i++)part(poly([[58+i*11,6],[62+i*11,22+(i===3?10:0)],[67+i*11,5]]),PAL.white,{b:2,moat:0,line:0});part(ell(46,-22,11,9),PAL.gold,{b:4,moat:0,base:170,top:228,gold:1,glow:.5});tint(ell(48,-22,3.4,8),PAL.black,{d:.3});inc(cr([[22,-34],[46,-42],[74,-28]],false),4,{c:PAL.black});inc(ell(108,-14,2.4),3);scales(h,-20,-50,36,26,13,[null,PAL.gold,null])},-open*.35)}
const GF=(s)=>`${s}px Glyph`;
// carved writing
const SP={};
function glyph(ch,x,y,s,c,o={}){const sg=!o.font&&SIGNS[ch];if(sg){const k=s/UPM,b=sg.b,q=SP[ch]??=[new Path2D(sg.o),new Path2D(sg.a)];
  const al=o.a??1;if(al<.02)return;group(()=>{G.save();G.tr(x-(b[0]+b[2])/2*k,y+(b[1]+b[3])/2*k);G.sc(k,-k);const px=1/k;
    part(q[0],c||PAL.red,{b:s*.055*px,moat:(1.5+s*.028)*px,top:lerp(150,o.top||206,al),base:lerp(150,124,al),line:0,gold:o.gold||0,glow:o.glow||0});tint(q[1],o.lc||'#2a1712',{d:.34*al,gold:0,glow:0});G.restore()});return}for(const q of[H,C,M]){q.save();if(q!==H)q.setTransform(H.getTransform());q.font=o.font?`${s}px ${o.font}`:GF(s);q.textAlign='center';q.textBaseline=o.base||'middle';q.globalAlpha=o.a??1}
  if(o.ls){H.letterSpacing=C.letterSpacing=M.letterSpacing=o.ls+'px'}
  H.lineJoin='round';H.lineWidth=o.w??s*.03;H.strokeStyle=gv(112);H.strokeText(ch,x,y);H.fillStyle=gv(o.h??66);H.fillText(ch,x,y);if(c){C.fillStyle=c;C.fillText(ch,x,y)}M.fillStyle=o.gold?`rgb(${o.gold*255|0},${(o.glow||0)*255|0},0)`:'#000';M.fillText(ch,x,y);for(const q of[H,C,M])q.restore()}
