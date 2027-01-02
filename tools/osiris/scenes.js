// The story: nine panels on one wall, read right, left, right.
const T0=[0,10,24,37.5,51.5,65,79.5,93.5,107.5];           // when each panel starts to be carved
const CELL=i=>{const r=i/3|0,c=r===1?2-i%3:i%3;return[c*CW,r*CH]};
const DUST=[]; // {t,x,y,n,w,vy,life,size}
const puff=(i,t,x,y,n=40,w=120,o={})=>{const[a,b]=CELL(i);DUST.push({t:T0[i]+t,x:a+x,y:b+y,n,w,s:o.s||1,up:o.up||0,life:o.life||2.4,k:DUST.length})};
const GR=985; // ground line in a panel

// captions: [panel, from, to, text]
const CAP=[[1,1.2,6.6,'IN THE BEGINNING THERE WAS ONLY DARK WATER'],[1,7.2,13.6,'THEN THE FIRST SUN ROSE BENEATH THE SKY'],
 [2,1.4,7,'OSIRIS WAS THE FIRST KING'],[2,7.5,13,'AND UNDER HIM THE LAND GREW GREEN'],
 [3,1.3,6.4,'SET, HIS BROTHER, LAID A TRAP OF CEDAR AND GOLD'],[3,7,13.6,'AND GAVE THE KING TO THE RIVER'],
 [4,1.2,6.2,'ISIS SEARCHED EVERY SHORE OF THE NILE'],[4,6.9,13,'HER WINGS BEAT THE BREATH BACK INTO HIM'],
 [5,1.3,6.8,'THEIR SON HORUS CAME FOR THE THRONE'],[5,8.4,14,'HE BROKE SET, AND WORE THE TWO CROWNS'],
 [6,1.3,6.6,'OSIRIS WOKE AS LORD OF THE DEAD'],[6,7.2,13.6,'WHERE EVERY HEART IS WEIGHED AGAINST A FEATHER'],
 [7,1.3,6.6,'EACH NIGHT RA SAILS THE WORLD BELOW'],[7,7.2,13.6,'AND EACH NIGHT THE SERPENT RISES, AND FALLS'],
 [8,1.2,20,'AND EVERY MORNING THE SUN RETURNS']];
// the writing between the panels: real names and set phrases
const WORDS=['𓆓 𓌃 𓇋 𓈖 𓊨 𓁹 𓀭 𓎟 𓋹','𓏌 𓏏 𓇯 𓈗 𓇳 𓆣 𓊹 𓋹 𓆓','𓊨 𓁹 𓀭 𓎟 𓇾 𓇾 𓏙 𓋹 𓆓','𓋴 𓏏 𓄡 𓃩 𓌃 𓂝 𓄿 𓅱 𓊪','𓊨 𓏏 𓆇 𓁐 𓌃 𓎛 𓂓 𓏏 𓋹','𓅃 𓊹 𓄤 𓎟 𓇓 𓆤 𓋹 𓍑 𓋴','𓇋 𓈖 𓊪 𓅱 𓃣 𓐙 𓂝 𓏏 𓆄','𓇳 𓏤 𓀭 𓅝 𓉻 𓊪 𓊪 𓆙 𓌪','𓆣 𓂋 𓇋 𓇳 𓈌 𓏙 𓋹 𓆓 𓏏'];

function frame(i,t){ // borders of a panel
  const words=WORDS[i].split(' ');
  group(()=>{
    // feather frieze at the top
    part(rect(118,26,CW-236,14),PAL.blue,{b:4,moat:3,top:196});part(rect(118,112,CW-236,12),PAL.gold,{b:4,moat:3,top:200,gold:.9});
    for(let x=146,k=0;x<CW-130;x+=46,k++){const c=[PAL.blue,PAL.turq,PAL.red][k%3];part(cr([[x-17,110,1],[x-12,80],[x-18,52],[x,44],[x+18,52],[x+12,80],[x+17,110,1]]),c,{b:6,moat:4,top:192});inc(poly([[x-11,80],[x+11,80]],false),5,{c:PAL.gold,d:.2});part(ell(x,92,7),PAL.gold,{b:3,moat:0,base:150,top:212,gold:.8})}
    // writing column borders and ground
    for(const x of[-12,100,CW-112]){if(x===-12)continue;part(rect(x,0,12,CH-60),PAL.blue,{b:4,moat:3,top:190})}
    part(rect(118,GR,CW-236,16),PAL.red,{b:4,moat:4,top:200});part(rect(118,1168,CW-236,10),PAL.blue,{b:3,moat:3,top:196});
    for(let x=140,k=0;x<CW-130;x+=34,k++)part(rect(x-13,1186,26,26),[PAL.gold,PAL.blue,PAL.cream,PAL.red][k%4],{b:3,moat:2,top:186,gold:k%4?0:.8,line:1});
    part(rect(0,1222,CW,12),PAL.gold,{b:4,moat:3,top:198,gold:.9})});
  words.forEach((g,k)=>{const y=86+k*126;glyph(g,50,y,92,[PAL.lapis,PAL.red,PAL.leaf,PAL.black][k%4],{w:4});glyph(words[(k+4)%words.length],CW-50,y,92,[PAL.red,PAL.lapis,PAL.black,PAL.leaf][k%4],{w:4})});
}
function captions(i,u){for(const c of CAP)if(c[0]===i&&u>c[1]-.1&&u<c[2]+1){const s=c[3],sz=s.length>44?60:68;H.save();H.font=sz+'px Caption';const ls=5,ws=[...s].map(ch=>H.measureText(ch).width+ls);H.restore();const tot=ws.reduce((a,b)=>a+b,0);let x=CW/2-tot/2;
  [...s].forEach((ch,k)=>{const q=k/s.length,a=ss(c[1]+q*1.7,c[1]+q*1.7+.35,u)*(1-ss(c[2]+q*.4,c[2]+q*.4+.35,u));if(a>.01&&ch!==' ')glyph(ch,x+ws[k]/2,1086,sz,'#f0bd4a',{font:'Caption',a,w:3.4,h:58,gold:.55,glow:.85});x+=ws[k]})}}
// several lines of small writing above a figure
function label(s,x,y,sz=46,c=PAL.lapis){const a=s.split(' ');a.forEach((g,k)=>glyph(g,x,y+k*sz*1.12,sz,c,{w:2.4}))}
function cartouche(s,x,y,w,h,sz){group(()=>{const r=Math.min(w,h)/2;const p=new Path2D();p.roundRect(x-w/2,y-h/2,w,h,r);part(p,PAL.gold,{b:6,moat:5,gold:1,top:206});const q=new Path2D();q.roundRect(x-w/2+12,y-h/2+12,w-24,h-24,r-12);tint(q,PAL.cream,{d:.16,gold:0});if(w>h)part(rect(x+w/2,y-h/2,11,h),PAL.gold,{b:4,gold:1});else part(rect(x-w/2,y+h/2,w,11),PAL.gold,{b:4,gold:1})});
  const a=s.split(' ');a.forEach((g,k)=>w>h?glyph(g,x-w/2+ (k+.5)*(w-30)/a.length+15,y+3,sz,[PAL.red,PAL.lapis,PAL.black][k%3],{w:3}):glyph(g,x,y-h/2+22+(k+.5)*(h-44)/a.length,sz,[PAL.red,PAL.lapis,PAL.black][k%3],{w:3}))}
function wingedDisc(x,y,s,sp,glow){group(()=>{G.at(x,y,()=>{for(const d of[1,-1]){G.save();G.sc(d,1);G.at(44,-6,()=>wing(560,sp,{n:17,long:190}),-.05);G.restore()}
   for(const d of[1,-1]){G.save();G.sc(d,1);part(tube([[40,40,7],[74,66,9],[70,96,8],[88,116,9],[84,84,10],[104,66,6]]),PAL.gold,{b:6,gold:1});G.restore()}sunDisc(74,glow)},0,s)})}

const SCENE=[
// 0 the title
(u,t)=>{const sp=sm(1.6,4.6,u)*.94+.06+Math.sin(t*.9)*.015;wingedDisc(CW/2,300,1.25,sp,.25+.5*ss(3,6,u));
  glyph('THE LEGEND OF',CW/2,545,78,'#a8301c',{font:'Caption',ls:22,w:4,h:60});
  glyph('OSIRIS',CW/2,720,270,'#f0bd4a',{font:'Caption',ls:44,w:9,h:48,gold:.9,glow:.14});
  cartouche('𓊨 𓁹 𓀭 𓎟 𓇾 𓇾',CW/2,905,620,118,78);
  for(const d of[1,-1]){group(()=>{G.save();G.tr(CW/2-d*770,GR);G.sc(d,1);plinth(330,110);G.tr(0,-110);jackalLying(t);G.restore()});}
  for(const d of[-1,1]){group(()=>{G.at(CW/2+d*430,GR,()=>papyrus(96,Math.sin(t+d)*4,.9));G.at(CW/2+d*520,GR,()=>papyrus(130,Math.sin(t*1.1+d)*4,.75))})}},
// 1 the first sunrise
(u,t)=>{const rise=sm(5.6,10.5,u),pop=sm(3.2,6,u),cx=CW/2;
  // the sky: Nut bends over everything
  const nut=ss(.6,1.6,u);if(nut>0){const br=Math.sin(t*.8)*5;group(()=>{
    const sky=rect(118,124,CW-236,860);
    part(tube([[1752,250,28],[1800,420,24],[1812,600,21],[1822,780,17],[1822,930,13]]),PAL.fair,{b:12,top:188});
    const b=cr([[330,975,1],[330,640],[346,380],[410,236],[560,186+br],[1120,170+br],[1640,178+br],[1770,200],[1806,262],[1760,326],[1640,316],[1560,352],[1490,318],[1120,286+br],[640,306+br],[486,350],[430,480],[404,640],[392,975,1]]);
    part(b,PAL.lapis,{b:30,top:206});for(let i=0;i<58;i++){const q=i/58;let x,y;if(q<.24){x=lerp(364,380,q*4);y=lerp(930,420,q/.24)}else{const k=(q-.24)/.76;x=lerp(480,1690,k);y=258-Math.sin(k*Math.PI)*30+br+(i%2?24:-22)}star(x,y,13+3*hash(i),Math.sin(t*.6+i)*.14,.16+.12*Math.sin(t*1.3+i*2.1)+.1*rise)}
    for(let k=0;k<4;k++)inc(cr([[1716+k*12,188],[1728+k*12,256],[1712+k*12,324]],false),8,{clip:b,c:[PAL.gold,PAL.red,PAL.turq,PAL.gold][k],gold:k%3?0:1,d:.14});
    part(tube([[1738,262,29],[1740,420,24],[1716,600,21],[1706,780,17],[1704,930,13]]),PAL.fair,{b:12,top:214});
    for(const[x,y]of[[1738,400],[1706,800],[1822,800]]){part(rect(x-26,y-10,52,20),PAL.gold,{b:4,moat:0,base:170,gold:1,top:224});inc(poly([[x-26,y],[x+26,y]],false),7,{c:PAL.red,d:.14})}
    G.save();G.tr(1776,250);G.rot(Math.PI*.5);G.sc(1.12);HEAD.human({skin:PAL.fair,wig:'#1d1b22'});G.restore();
    for(let k=0;k<4;k++)inc(poly([[326,860+k*12],[396,860+k*12]],false),6,{c:k%2?PAL.gold:PAL.red,gold:k%2})})}
  // the sun
  const sy=lerp(800,482,rise),gl=ss(4.6,8,u);if(pop>0)group(()=>{G.at(cx,sy,()=>{
      const n=32;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+t*.03,l=(150+(i%2)*56+Math.sin(t*1.6+i*1.7)*8)*ss(7,10.5,u);if(l>4){const p=poly([[Math.cos(a-.03)*116,Math.sin(a-.03)*116],[Math.cos(a)*(116+l),Math.sin(a)*(116+l)],[Math.cos(a+.03)*116,Math.sin(a+.03)*116]]);part(p,PAL.gold,{b:4,moat:3,gold:1,glow:.35*gl})}}
      sunDisc(104,.15+.75*gl);G.at(0,8,()=>scarab(.78,Math.sin(t*3)*.6))})},{clip:rect(118,124,CW-236,740)});
  // mound and lotus
  if(pop>0)group(()=>{const y=lerp(1010,800,pop);part(cr([[cx-430,1000,1],[cx-330,y+120],[cx-190,y+50],[cx-60,y+8],[cx+60,y+8],[cx+190,y+50],[cx+330,y+120],[cx+430,1000,1]]),'#7a4a28',{b:40,top:200});for(let i=0;i<7;i++)inc(cr([[cx-400+i*20,1000-i*6],[cx-180+i*14,y+74+i*18],[cx+180-i*14,y+74+i*18],[cx+400-i*20,1000-i*6]],false),3,{d:.2,c:PAL.line});
      for(const d of[-1,1,0]){const o=ss(4.5+Math.abs(d)*.7,7+Math.abs(d)*.7,u);if(o>0)G.at(cx+d*250,y+(d?88:14),()=>{part(tube([[0,6,5],[d*6,-50*o,5],[d*10,-100*o,5]]),PAL.leaf,{b:4,moat:5});G.at(d*10,-96*o,()=>lotus((d?1:1.25)*o,.35+.65*o))},Math.sin(t*.9+d)*.03)}},{clip:rect(118,124,CW-236,830)});
  // two goddess-frogs and serpents of the deep are in the writing
  ['𓆏','𓆣','𓆣','𓆏'].forEach((g,k)=>{const x=[560,720,1520,1680][k],s=ss(8.5+k*.3,9.6+k*.3,u);if(s>0)glyph(g,x,760+Math.sin(t*1.1+k)*6,150,[PAL.leaf,PAL.red][k%2],{a:s,w:4})});
  group(()=>water(118,CW-118,lerp(640,872,sm(2.4,6.4,u)),GR,t,{A:lerp(16,8,sm(3,7,u))}))},
// 2 the king
(u,t)=>{const gr=sm(3.4,9.5,u);
  // vine canopy posts
  group(()=>{for(const x of[1290,1990])part(tube([[x,GR,13],[x,600,10],[x,300,11]]),PAL.turq,{b:8});part(rect(1250,262,780,36),PAL.gold,{b:7,gold:1,top:200});for(let i=0;i<17;i++)G.at(1274+i*46,262,()=>{part(cr([[-14,0,1],[-18,-26],[-6,-50],[8,-54],[18,-34],[12,0,1]]),PAL.lapis,{b:6,moat:4});part(ell(0,-62,10),PAL.red,{b:5,moat:3,gold:.4,glow:.2})});
   for(const x of[1290,1990])G.at(x,300,()=>lotus(.62,.5),Math.PI)});
  group(()=>{plinth(0,0);part(rect(1400,GR-46,520,46),PAL.cream,{b:5,top:186});for(let x=1410;x<1910;x+=40)G.at(x+14,GR-8,()=>{part(poly([[-9,0],[9,0],[9,-30],[-9,-30]]),[PAL.blue,PAL.red][((x-1410)/40)%2],{b:3,moat:2,top:196})});
    G.at(1650,GR-46,()=>{G.sc(-1,1);throne(190,176)})});
  // Isis behind him
  group(()=>person({x:1880,y:GR-46,s:.82,flip:1,skin:PAL.fair,dress:'sheath',crown:'throne',wig:'#1d1b22',legF:[.1,.1],legB:[-.08,-.08],armF:{to:[170,-262+Math.sin(t*1.1)*5],bend:1},armB:[-.05,.06],handB:'fist',itemB:'ankh'}));
  const br=Math.sin(t*1.2)*.02;
  group(()=>person({x:1660,y:GR-46,s:.94,flip:1,seat:1,skin:PAL.green,crown:'atef',wig:0,beard:1,hip:192,legF:[1.5,.02],legB:[1.44,0],armB:{to:[62,-148],bend:1},armF:{to:[lerp(96,176,sm(2.6,4,u)),lerp(-150,-236,sm(2.6,4,u))+br*60],bend:-1},handF:'fist',handB:'fist',itemF:'crook',itemB:'flail',levelF:.2,levelB:.45,overB:1,nod:br,sw:Math.sin(t*1.3)*2,sandal:1}));
  // the field
  const wx=x=>Math.sin(t*1.25+x*.008)*13;
  group(()=>{for(let i=0;i<30;i++){const x=190+i*36+hash(i)*16,h=(210+hash(i+9)*70)*ss(i*.02,.45+i*.02,gr);if(h>12)G.at(x,GR,()=>wheat(h,wx(x)*h/240))}});
  for(let k=0;k<3;k++){const x=[360,700,1040][k],sw=Math.sin(t*2.1+k*1.3),e=.5+.5*sw;group(()=>person({x,y:GR,s:.7,skin:PAL.skin,wig:'#201c20',plain:1,tail:0,lean:.24+.1*e,legF:[.42,.05],legB:[-.3,-.42],foot:[0,0],armF:{to:[lerp(180,80,e),lerp(-120,-30,e)],bend:-1},armB:{to:[lerp(120,96,e),-60],bend:-1},handF:'fist',handB:'fist',itemF:'sickle',levelF:-.3-e*.5,nod:-.1}))}
  group(()=>{for(let i=0;i<22;i++){const x=180+i*50+hash(i+50)*20,h=(120+hash(i+3)*50)*ss(i*.02,.5+i*.02,gr);if(h>12)G.at(x,GR,()=>wheat(h,wx(x)*h/220))}
    part(rect(118,GR,CW-236,16),PAL.leaf,{b:4,moat:4,top:200})});
  // birds over the field
  for(let k=0;k<5;k++){const x=220+k*190+((t*26)%190),y=300+Math.sin(t*.8+k*1.9)*26+k%2*60;if(x<1210)glyph(k%2?'𓅮':'𓅯',x,y,96,[PAL.lapis,PAL.red,PAL.turq][k%3],{w:3.4,a:ss(200,260,x)*(1-ss(1130,1200,x))})}
  label('𓊨 𓏏 𓆇',1950,430,52);},
// 3 the chest
(u,t)=>{const shut=Math.pow(sm(4.6,5.5,u),2.2),riv=sm(6.6,8.6,u),go=sm(7.6,13.6,u),shake=u>5.5&&u<6.3?Math.sin(u*70)*5*(1-ss(5.5,6.3,u)):0;
  const storm=ss(6.2,8,u);
  // storm
  group(()=>{for(let k=0;k<7;k++){const x=300+k*290,y=225+Math.sin(t*.7+k)*8;if(storm>0){const w=130*storm;part(cr([[x-w,y+22],[x-w*.7,y-18],[x-w*.2,y-34],[x+w*.3,y-26],[x+w*.8,y-14],[x+w,y+22],[x,y+34]]),PAL.grey,{b:16,top:200});for(let j=0;j<9;j++){const q=((t*1.5+j*.37+k*.2)%1),l=46*storm,xx=x-100+j*25-q*40,yy=y+50+q*330;inc(poly([[xx,yy],[xx-10,yy+l]],false),5,{c:'#9cc3cf',d:.34*storm*(1-q)})}}}});
  if(storm>.6)for(const[a,x]of[[8.3,520],[10.4,1500],[12,900]]){const q=1-Math.abs(u-a-.25)/.55;if(q>0)group(()=>{const p=[[x,240],[x-50,360],[x+10,370],[x-70,530],[x-6,536],[x-90,720]],B=p.concat([[x-20,520],[x-90,516],[x-16,352],[x-76,346],[x-26,240]].map((v,i)=>v));part(poly(p.concat([[x-34,520],[x-98,514],[x-18,354],[x-78,346],[x-30,240]])),PAL.gold,{b:5,gold:1,glow:.9*Math.min(1,q*1.6)})})}
  const by=lerp(GR,GR-50,riv)+Math.sin(t*1.5)*12*riv,bx=lerp(1180,540,go),br=(Math.sin(t*1.2)*.05-.02)*riv;
  // the guests, or the reeds
  group(()=>{for(let k=0;k<6;k++){const x=170+k*64;G.at(x,GR,()=>papyrus(310+hash(k)*150,Math.sin(t*(1+storm)+k)*(10+30*storm),1))}for(let k=0;k<2;k++)G.at(1990+k*70,GR,()=>papyrus(360+hash(k+7)*160,Math.sin(t*(1+storm)+k*1.4)*(10+30*storm),1))});
  // the chest with the king in it
  H.save();H.translate(bx,by+shake*.3);H.rotate(br);group(()=>{G.save();G.tr(-345,-84);G.sc(.93);mummy('none');G.restore()},{clip:rect(-400,-500,800,420)});H.restore();
  group(()=>{G.save();G.tr(bx,by+shake*.3);G.rot(br);
    const box=poly([[-400,-112],[400,-112],[400,0],[-400,0]]);part(box,'#7a4424',{b:9,top:216,moat:9});
    for(const x of[-392,-205,-14,177,366])part(rect(x,-112,28,112),PAL.gold,{b:5,gold:1,moat:0,base:160,top:226});part(rect(-400,-112,800,14),PAL.gold,{b:4,gold:1,moat:0,base:160,top:226});part(rect(-400,-15,800,15),PAL.gold,{b:4,gold:1,moat:0,base:160,top:226});
    G.restore()});
  H.save();H.translate(bx,by);H.rotate(br);['𓊨 𓁹 𓀭','𓋹 𓍑 𓋴','𓎟 𓇾 𓇾','𓊽 𓋹 𓊽'].forEach((s,i)=>s.split(' ').forEach((g,k)=>glyph(g,-345+i*191+k*52,-56,52,PAL.gold,{w:2.4,gold:1})));H.restore();
  group(()=>{G.save();G.tr(bx,by+shake*.3);G.rot(br);G.tr(-400,-112);G.rot(lerp(-1.02,0,shut));
    const lid=cr([[0,0,1],[0,-24,1],[40,-56],[120,-66],[600,-66],[730,-62],[800,-24,1],[800,0,1]]);part(lid,'#8a5028',{b:14,top:218,moat:9});for(let i=0;i<5;i++)part(poly([[60+i*160,-70],[90+i*160,-70],[90+i*160,2],[60+i*160,2]]),PAL.gold,{b:5,gold:1,moat:0,base:160,top:226,clip:lid});part(rect(0,-10,800,12),PAL.gold,{b:4,gold:1,moat:0,base:160,top:226,clip:lid});
    for(let i=0;i<4;i++)G.at(155+i*160,-36,()=>{const e=cr([[34,2,1],[10,-16],[-14,-12],[-32,2,1],[-10,12],[14,12]]);part(e,PAL.white,{b:5,moat:0,base:160,top:222});tint(ell(2,-1,11),PAL.black,{d:.2});inc(cr([[-30,3],[-48,10]],false),4,{c:PAL.black})});G.restore()});
  // Set
  const sx=lerp(1690,1640,riv),push=sm(3.9,5.1,u),wr=sm(7,8.4,u),armUp=lerp(0,1,wr);
  group(()=>person({x:sx,y:GR,s:1.02,flip:1,head:'set',skin:'#9a3a22',kilt:'#d9b25a',lean:lerp(.02,.2,push*(1-wr)),legF:[lerp(.2,.42,push*(1-wr)),lerp(.2,.12,push*(1-wr))],legB:[-.24,-.3],
    armF:{to:[lerp(lerp(120,215,push),170,wr),lerp(lerp(-90,-190,push),-400+Math.sin(t*2)*10,wr)],bend:-1},armB:{to:[lerp(-120,-150,wr),lerp(-60,-360-Math.sin(t*2)*8,wr)],bend:lerp(-1,-1,wr)},handF:'open',handB:'fist',itemB:'was',levelB:.02,tsw:Math.sin(t*1.5)*8,nod:-.12*wr}));
  label('𓋴 𓏏 𓄡',1870,360,60,PAL.red);
  if(riv>0)group(()=>water(118,CW-118,lerp(GR+4,GR-96,riv),GR,t*1.6,{A:14,c:'#1b4f86'}));},
// 4 the wings of Isis
(u,t)=>{const come=sm(.4,5.4,u),op=sm(5.4,8,u),fl=Math.sin(t*2.2)*.5+.5,life=ss(8,11,u);
  const bx=720;
  // reeds
  group(()=>{for(let k=0;k<15;k++){const x=1330+k*56+hash(k)*20;G.at(x,GR,()=>papyrus(330+hash(k+3)*330,Math.sin(t*.9+k*.8)*14,1.05))}});
  for(let k=0;k<4;k++)glyph(['𓅟','𓅭','𓆟','𓅰'][k],[1500,1700,1880,1400][k]+Math.sin(t*.7+k)*8,[330,470,300,440][k],100,[PAL.lapis,PAL.red,PAL.turq,PAL.black][k],{w:3.4});
  // the lion bier and the dead king
  group(()=>{const y=GR-180;
    for(const[x,d]of[[bx-430,0],[bx-380,1],[bx+340,0],[bx+392,1]])part(tube([[x,y+10,22],[x+6,y+70,17],[x-4,y+130,13],[x+2,GR-14,12],[x+20,GR-7,7]]),PAL.gold,{b:9,gold:1,top:d?212:194});
    part(tube([[bx-470,y+6,17],[bx-500,y-60,11],[bx-486,y-150,10],[bx-520,y-196,8]]),PAL.gold,{b:8,gold:1});
    part(poly([[bx-490,y-18],[bx+430,y-18],[bx+430,y+22],[bx-490,y+22]]),PAL.gold,{b:9,gold:1,top:214});for(let i=0;i<22;i++)tint(rect(bx-474+i*41,y-8,26,20),[PAL.blue,PAL.red,PAL.turq][i%3],{d:.14,gold:0});
    G.at(bx+436,y-26,()=>{part(cr([[-50,40],[-58,-20],[-40,-80],[4,-104],[44,-88],[70,-56],[74,-34],[50,-20],[38,0],[20,40]]),PAL.gold,{b:16,gold:1,top:220});for(let i=0;i<7;i++)inc(cr([[-40+i*8,-76-i*3],[-46+i*9,-20],[-38+i*9,36]],false),3,{c:PAL.brown});inc(ell(38,-66,6),4,{c:PAL.black});inc(cr([[72,-44],[56,-38],[50,-28]],false),3.4,{c:PAL.black});part(ell(0,-98,13,15),PAL.gold,{b:6,gold:1,moat:4})});
    for(let i=0;i<4;i++)G.at(bx-250+i*165,GR,()=>{part(cr([[-30,0,1],[-38,-50],[-22,-84],[22,-84],[38,-50],[30,0,1]]),PAL.cream,{b:12});});});
  ['𓁶','𓃢','𓃻','𓅃'].forEach((g,i)=>glyph(g,bx-250+i*165,GR-110,58,[PAL.black,PAL.red,PAL.lapis,PAL.leaf][i],{w:2.6}));
  const lift=life*.10+Math.sin(t*1.4)*.008*life;
  group(()=>{G.save();G.tr(bx-330,GR-254);G.rot(-lift*.5);G.sc(.95);mummy('atef');G.restore()});
  // Isis on her boat, then over him
  const ix=lerp(2000,1500,come)-op*680,iy=GR-60+(1-op)*Math.sin(t*1.5)*6,hv=op*(96+Math.sin(t*2.2)*12);
  if(op<1)group(()=>{G.at(lerp(2000,1510,come)+op*260,GR-84+Math.sin(t*1.5)*6,()=>boat(430),Math.sin(t*1.3)*.02)},{});
  const wa=op>0?()=>G.at(0,0,()=>wing(lerp(200,520,op),op*lerp(.9,1,fl),{n:14,long:lerp(90,250,op)}),0):null;
  group(()=>{G.save();G.tr(ix,iy-hv-26);G.rot(0);
    person({x:0,y:0,s:lerp(.84,.8,op),flip:1,skin:PAL.fair,dress:'sheath',crown:'throne',wig:'#1d1b22',legF:[.08+.05*op,.08-.2*op],legB:[-.08-.1*op,-.08-.45*op],foot:[op*.5,op*.6],lean:.06+.16*op,
      armF:op>0?[lerp(.9,1.62+(fl-.5)*.34,op),lerp(1.5,1.72+(fl-.5)*.44,op)]:{to:[168,-300+Math.sin(t*2)*8],bend:-1},armB:op>0?[lerp(-.1,-1.55-(fl-.5)*.34,op),lerp(.5,-1.66-(fl-.5)*.44,op)]:[-.1,.5],handF:'open',handB:op>.3?'open':'fist',itemB:op>.3?null:'ankh',
      wingF:op>.02?()=>{G.save();G.rot(lerp(.3,-.06-(fl-.5)*.36,op));wing(lerp(160,600,op),op,{n:15,long:lerp(70,270,op)});G.restore()}:null,wingB:op>.02?()=>{G.save();G.sc(-1,1);G.rot(lerp(.3,-.02-(fl-.5)*.36,op));wing(lerp(160,600,op),op,{n:15,long:lerp(70,270,op)});G.restore()}:null});G.restore()});
  // the breath of life
  if(life>0)group(()=>{for(let i=0;i<5;i++){const q=((u*.34+i/5)%1),x=lerp(ix-190,bx+290,q),y=lerp(GR-560,GR-330,q)-Math.sin(q*3.1)*40;G.at(x,y,()=>G.at(0,0,()=>{const g=.9*Math.sin(q*Math.PI)*life;part(cr([[0,8,1],[-20,-18],[-16,-46],[0,-54],[16,-46],[20,-18]]),PAL.gold,{b:5,gold:1,glow:g,moat:4});tint(cr([[0,-6,1],[-9,-22],[-7,-38],[0,-43],[7,-38],[9,-22]]),PAL.red,{d:.3,glow:g});part(poly([[-34,0],[-4,5],[4,5],[34,0],[34,18],[6,14],[8,66],[-8,66],[-6,14],[-34,18]]),PAL.gold,{b:5,gold:1,glow:g,moat:4})},0,.62*Math.sin(q*Math.PI)+.05),Math.sin(t+i)*.1)}});
  group(()=>water(1180,CW-118,GR-52,GR,t,{A:7}))},
// 5 the duel
(u,t)=>{ // Horus on the right, Set on the left
  const hx=key(u,[[0,1830],[2.4,1560],[3.2,1440],[3.9,1500],[4.8,1390],[5.5,1470],[6.4,1390],[6.9,1240],[8.0,1270],[10,1500]]),
        sx=key(u,[[0,440],[2.4,700],[3.2,830],[3.9,770],[4.8,830],[5.5,760],[6.4,820],[6.9,760],[7.8,660]]);
  const hl=key(u,[[0,.02],[2.8,.02],[3.2,.24],[3.9,-.06],[4.8,.12],[5.5,-.1],[6.4,-.08],[6.85,.36],[7.8,.2],[9,0]]),
        sl=key(u,[[0,.02],[2.8,-.05],[3.2,.1],[3.9,-.05],[4.5,-.2],[4.85,.3],[5.5,0],[6.4,.1],[6.9,-.25],[7.8,-.42]]);
  const fall=sm(6.9,8.2,u),win=sm(8.4,10.2,u),step=x=>Math.sin(x*.021)*.5;
  const sA=key(u,[[0,[130,-120]],[2.6,[40,-360]],[3.2,[190,-190]],[3.9,[60,-240]],[4.5,[-20,-420]],[4.85,[200,-210]],[5.5,[90,-200]],[6.3,[30,-400]],[6.9,[60,-300]],[7.8,[150,-120]]]);
  const sR=key(u,[[0,0],[2.6,-.7],[3.2,1.1],[3.9,.2],[4.5,-.9],[4.85,1.2],[5.5,.3],[6.3,-.8],[6.9,-.3],[7.8,1.9]]);
  const hA=key(u,[[0,[120,-120]],[2.6,[70,-170]],[3.2,[200,-215]],[3.9,[90,-170]],[4.8,[150,-280]],[5.5,[60,-180]],[6.4,[20,-190]],[6.85,[214,-200]],[8.2,[150,-150]],[9.6,[120,-130]]]);
  const hR=key(u,[[0,.05],[2.2,.1],[2.8,1.35],[3.2,1.5],[3.9,1.2],[4.8,.35],[5.5,1.35],[6.85,1.58],[8.2,1.2],[9.6,.02]]);
  // walls of names behind
  ['𓅃 𓊹 𓄤','𓇓 𓆤 𓋹'].forEach((s,k)=>s.split(' ').forEach((g,j)=>glyph(g,1890+k*92,300+j*112,96,[PAL.lapis,PAL.red,PAL.leaf][(j+k)%3],{w:3.6})));
  ['𓋴 𓏏 𓄡','𓃩 𓌪 𓂡'].forEach((s,k)=>s.split(' ').forEach((g,j)=>glyph(g,220+k*92,300+j*112,96,[PAL.red,PAL.black][(j+k)%2],{w:3.6})));
  // the Eye over the field
  group(()=>{G.at(CW/2,300,()=>{const g=.15+.75*win;const e=cr([[170,6,1],[90,-52],[-20,-66],[-120,-30],[-180,14,1],[-90,48],[0,58],[90,46]]);part(e,PAL.white,{b:16,top:214});part(ell(4,-8,52),PAL.turq,{b:18,moat:0,base:150,top:228,gold:.3,glow:g*.7});tint(ell(4,-8,24),PAL.black,{d:.2});
     part(cr([[210,-60],[120,-120],[0,-136],[-130,-104],[-220,-40],[-214,-66],[-130,-132],[0,-166],[130,-146],[216,-84]]),PAL.lapis,{b:9});part(cr([[176,2],[90,-64],[-20,-80],[-126,-42],[-250,22],[-250,40],[-176,26],[-90,62],[0,74],[96,60],[180,22],[90,44],[0,54],[-90,44],[-174,12],[-120,-24],[-20,-62],[90,-48]]),PAL.lapis,{b:6,moat:0,base:150,top:220});
     part(cr([[40,70,1],[30,150],[10,176,1],[62,160],[74,70,1]]),PAL.lapis,{b:8});part(tube([[-20,70,9],[-70,120,9],[-140,150,9],[-190,130,9],[-186,100,8],[-160,104,6]]),PAL.lapis,{b:7})})});
  // the throne they fight for
  group(()=>{G.at(CW/2-10,GR,()=>{part(rect(-170,-40,340,40),PAL.cream,{b:5,top:180});G.at(10,-40,()=>throne(180,150))})},{});
  const ds=step(sx),dh=step(hx);
  group(()=>person({x:sx,y:GR,s:.96,head:'set',skin:'#9a3a22',kilt:'#d9b25a',lean:sl,legF:fall?[lerp(.3,1.5,fall),lerp(.1,-.2,fall)]:[.26+ds*.5,.2-Math.max(0,ds)*.3],legB:fall?[lerp(-.3,.05,fall),lerp(-.35,-1.5,fall)]:[-.3+ds*.3,-.34-Math.max(0,-ds)*.4],hip:fall?lerp(306,172,fall):undefined,foot:[fall*.1,fall*2.95],
     armF:{to:sA,b:1},armB:{to:[lerp(-130,-150,fall),lerp(-120,-60,fall)],bend:-1},handF:'fist',handB:'fist',itemF:fall>.5?null:'mace',levelF:sR,nod:lerp(0,.3,fall),tsw:Math.sin(t*3)*10}));
  if(fall>.5)group(()=>G.at(lerp(900,1010,ss(.5,1,fall)),GR-26,()=>ITEM.mace(),1.45));
  group(()=>person({x:hx,y:GR,s:.98,flip:1,head:'falcon',skin:PAL.skin,crown:win>.02?'none':'none',lean:hl,legF:[.28+dh*.5+ (u>6.5&&u<8.2?.2:0),.2-Math.max(0,dh)*.3],legB:[-.3+dh*.3,-.34-Math.max(0,-dh)*.4],armF:{to:hA,bend:-1},armB:[lerp(.3,-1.45,win),lerp(1.5,2.57,win)],handF:'fist',handB:win>.5?'fist':'fist',itemB:win>.5?'ankh':null,itemF:'spear',levelF:hR,tsw:-Math.sin(t*3)*10,nod:-.04*win}));
  // the two crowns come down on him
  if(win>0){group(()=>{G.at(hx,GR,()=>{G.sc(-.98,.98);G.tr(4,-264-308-lerp(150,0,win));CROWN.double()})})}
  // sparks where the weapons meet
  for(const[a,x,y]of[[3.15,1130,GR-465],[4.82,1110,GR-540],[6.87,915,GR-460]]){const q=(u-a)/.7;if(q>0&&q<1)group(()=>{for(let i=0;i<14;i++){const an=i/14*6.28+hash(i)*.4,r0=30+q*150,r1=r0+70*(1-q)*(.6+hash(i+4));part(poly([[x+Math.cos(an-.05)*r0,y+Math.sin(an-.05)*r0],[x+Math.cos(an)*r1,y+Math.sin(an)*r1],[x+Math.cos(an+.05)*r0,y+Math.sin(an+.05)*r0]]),PAL.gold,{b:3,moat:2,gold:1,glow:1-q})}})}},
// 6 the weighing of the heart
(u,t)=>{const tip=key(u,[[0,.0],[4,0],[5.6,.15],[7,-.11],[8.4,.07],[9.8,-.035],[11.4,0]]),ok=ss(11,12.4,u);
  // columns and roof
  group(()=>{part(rect(118,150,CW-236,30),PAL.gold,{b:6,gold:1,top:194});for(let i=0;i<42;i++)G.at(150+i*47,222,()=>{part(cr([[-16,10,1],[-17,-22],[0,-36],[17,-22],[16,10,1]]),[PAL.turq,PAL.red,PAL.blue][i%3],{b:7,moat:4,top:196})})});
  // Osiris in his shrine
  group(()=>{part(poly([[1690,GR],[1690,330],[1716,330],[1716,GR]]),PAL.turq,{b:7});part(poly([[2070,GR],[2070,330],[2096,330],[2096,GR]]),PAL.turq,{b:7});part(cr([[1660,332,1],[1664,296],[1760,262],[1900,252],[2030,262],[2116,300],[2122,332,1]]),PAL.gold,{b:12,gold:1});part(rect(1716,GR-50,354,50),PAL.blue,{b:5,top:184});for(let i=0;i<6;i++)inc(poly([[1720+i*60,GR-10],[1740+i*60,GR-40],[1760+i*60,GR-10]],false),5,{c:PAL.cream});
    G.at(1930,GR-50,()=>{G.sc(-1,1);throne(176,158)})});
  group(()=>person({x:1940,y:GR-50,s:.80,flip:1,seat:1,dress:'shroud',skin:PAL.green,crown:'atef',wig:0,beard:1,hip:196,legF:[1.5,.02],legB:[1.5,.02],armB:{to:[40,-150],bend:1},armF:{to:[104,-168],bend:-1},handF:'fist',handB:'fist',itemF:'crook',itemB:'flail',levelF:.25,levelB:.6,overB:1,nod:.03*Math.sin(t)+.05*ok,sw:Math.sin(t*1.2)*2}));
  label('𓊨 𓁹 𓀭',1660-26,400,50);
  // the soul led in
  const wx=lerp(120,265,sm(0,4,u)),st=Math.sin(u*3.4)*(1-ss(3.4,4,u));
  group(()=>person({x:wx,y:GR,s:.82,skin:PAL.skin,wig:'#1d1b22',kilt:PAL.white,tail:0,legF:[.2+st*.12,.18],legB:[-.2+st*.12,-.26],armF:{to:[150,-330+Math.sin(t*1.6)*6],bend:-1},armB:{to:[60,-320+Math.sin(t*1.6)*6],bend:1},nod:-.05}));
  // the balance
  const px=890,py=430;
  group(()=>{part(tube([[px,GR,14],[px,700,11],[px,py+14,11]]),PAL.brown,{b:9,moat:8});part(poly([[px-80,GR],[px-50,GR-34],[px+50,GR-34],[px+80,GR]]),PAL.brown,{b:8});for(let i=0;i<4;i++)part(rect(px-16,GR-90-i*120,32,20),PAL.gold,{b:5,gold:1,moat:3});
    const L=225,e=d=>[px+Math.cos(tip)*L*d,py+Math.sin(tip)*L*d];
    for(const d of[-1,1]){const[x,y]=e(d),sw=Math.sin(t*1.4+d)*6;for(const k of[-1,0,1])inc(poly([[x,y],[x+k*62+sw,y+238]],false),4.4,{c:PAL.line,d:.36});
      G.at(x+sw,y+238,()=>{if(d<0){const p=1+.05*Math.pow(Math.max(0,Math.sin(t*3.6)),6);G.sc(p);part(cr([[-16,-70],[-40,-58],[-42,-28],[-20,-2],[20,-2],[42,-28],[40,-58],[16,-70]]),PAL.red,{b:16,top:224,glow:.18});part(rect(-18,-88,36,20),'#c0563a',{b:5,moat:4});for(const q of[-1,1])part(tube([[q*36,-52,5],[q*54,-44,5],[q*40,-28,4]]),PAL.red,{b:4,moat:3})}else{part(cr([[0,0,1],[18,-50],[22,-110],[6,-146],[-20,-138],[-22,-96],[-10,-44]]),PAL.white,{b:8,top:222,glow:.3*ok});inc(cr([[0,-2],[2,-70],[-6,-134]],false),2.6,{c:PAL.line});for(let i=0;i<11;i++)inc(poly([[1,-26-i*10],[24,-38-i*10]],false),2,{c:i%2?PAL.blue:PAL.turq})}});
      part(cr([[x-78+sw,y+236,1],[x+78+sw,y+236,1],[x+46+sw,y+262],[x+sw,y+270],[x-46+sw,y+262]]),PAL.gold,{b:8,gold:1})}
    const a=e(-1.04),b=e(1.04);part(tube([[a[0],a[1],8],[px,py-3,13],[b[0],b[1],8]]),PAL.gold,{b:7,gold:1,moat:7});
    G.at(px,py-26,()=>{part(ell(0,0,17),PAL.red,{b:8,gold:.4,glow:.3});part(cr([[-14,-14],[-24,-50],[-8,-74],[14,-70],[24,-44],[14,-14]]),PAL.turq,{b:9});})});
  // Anubis kneels at the plumb line
  const pl=Math.sin(t*1.7)*.5;
  group(()=>person({x:470,y:GR,s:.8,head:'jackal',skin:'#2c282c',kilt:PAL.white,hip:172,legF:[1.52,0],legB:[.1,-1.5],foot:[0,2.95],armF:{to:[150,-250+pl*14],bend:-1},armB:{to:[130,-120-pl*10],bend:1},nod:.04+.03*pl,tail:0}));
  label('𓇋 𓈖 𓊪 𓅱',400,262,42,PAL.black);
  // Ammit
  group(()=>{G.at(1290,GR,()=>{G.sc(-.86,.86);const o=.5+.5*Math.sin(t*1.5),c='#8a7a3c';part(tube([[-120,-20,14],[-160,-60,8],[-150,-110,6],[-170,-130,8]]),PAL.grey,{b:6});part(cr([[-130,0,1],[-142,-60],[-110,-128],[-50,-150],[0,-190],[30,-240],[78,-232],[86,-170],[72,-110],[64,0,1],[24,0,1],[20,-70],[-10,-60],[-20,0,1]]),PAL.wheat,{b:22,top:208});
     part(cr([[-136,0,1],[-148,-60],[-112,-126],[-60,-130],[-30,-80],[-26,-30],[-20,0,1]]),PAL.grey,{b:18,top:214});for(let i=0;i<7;i++)inc(cr([[-132+i*6,-90+i*3],[-110+i*9,-70],[-100+i*9,-30]],false),2,{d:.2});
     for(let i=0;i<9;i++)inc(cr([[8+i*8,-226+i*2],[0+i*9,-180],[4+i*8,-130]],false),4,{c:i%2?PAL.red:PAL.brown});for(const x of[24,-60])part(cr([[x,-16],[x+56,-14],[x+64,0,1],[x,0,1]]),x>0?PAL.wheat:PAL.grey,{b:6,top:220});
     G.at(62,-238,()=>{G.at(0,10,()=>part(cr([[-20,-6],[60,0],[118,-4,1],[110,12],[50,20],[-20,18]]),'#3f6f3c',{b:8}),.12+o*.12);for(let i=0;i<6;i++)part(poly([[40+i*12,2],[45+i*12,15],[50+i*12,2]]),PAL.white,{b:2,moat:0,line:0});part(cr([[-34,20],[-36,-20],[0,-38],[34,-34],[60,-16],[112,-18],[130,-8],[118,6],[40,8],[0,20]]),'#4a8044',{b:11,top:220});inc(ell(20,-20,7),4,{c:PAL.gold,gold:1});for(let i=0;i<8;i++)inc(poly([[44+i*9,-12],[48+i*9,-4]],false),2)},-.1-o*.05)})});
  // Thoth writes it down
  const wr=Math.sin(t*5.2)*(1-ok);
  group(()=>person({x:1510,y:GR,s:.86,flip:1,head:'ibis',skin:PAL.skin,crown:'none',armF:{to:[120+wr*5,-190+wr*9],bend:-1},armB:{to:[150,-140],bend:1},handF:'fist',handB:'fist',itemF:'reed',itemB:'palette',levelF:.6+wr*.1,levelB:.2,overB:0,legF:[.2,.2],legB:[-.2,-.22],nod:.1}));
  label('𓅝 𓏏 𓏭',1600,270,48,PAL.lapis);
  if(0)glyph('𓐙 𓊤'.split(' ')[0],1260,500,120,PAL.gold,{a:ok,gold:1,glow:.5*ok,w:4})},
// 7 the barque and the serpent
(u,t)=>{const bob=Math.sin(t*1.25)*9,bx=key(u,[[0,420],[5,660],[7.2,690],[8.6,665],[14,800]]);
  const up=sm(3.2,6.4,u),str=key(u,[[0,0],[6.6,0],[7.5,-.5],[8.3,1],[8.9,.8],[10.4,.5]]),die=sm(8.6,11.6,u),hit=u>8.3?ss(8.3,8.5,u)*(1-ss(8.5,9.6,u)):0;
  // stars of the twelve hours
  group(()=>{part(rect(118,140,CW-236,72),PAL.lapis,{b:8,top:170});for(let i=0;i<30;i++)star(160+i*66,176,25,Math.sin(t*.5+i)*.1,.2+.15*Math.sin(t*1.1+i*1.7));});
  // hours as disks
  group(()=>{for(let i=0;i<12;i++){const on=ss(i*.9+1,i*.9+1.7,u);part(ell(260+i*156,266,17),on>.5?PAL.red:PAL.grey,{b:8,gold:.4*on,glow:.55*on})}});
  // Apep
  const hy=lerp(1180,470,up)+Math.sin(t*1.6)*14*(1-die)+die*330,hxs=1720-str*115+die*150+Math.sin(t*1.1)*12;
  const pts=[];const N=26;for(let i=0;i<N;i++){const q=i/(N-1);const amp=lerp(1,.5,die),sx=lerp(2160,1660,Math.pow(q,.9)),wv=Math.sin(q*9.5-t*1.9)*150*amp*(1-Math.pow(q,4))*lerp(.2,1,up);
     let x=lerp(2030,1900,q)+Math.cos(q*9.5-t*1.9)*120*(1-q*.6),y=lerp(960,780,q)+wv*.75+lerp(260,0,up);const e=ss(.62,1,q);x=lerp(x,hxs,e);y=lerp(y,hy+lerp(0,0,e),e)-Math.sin(e*Math.PI)*-60;pts.push([x,y,lerp(20,58,Math.sin(Math.min(1,q*1.25)*Math.PI*.62))*lerp(1,.72,e)])}
  if(up>0)group(()=>{serpent(pts);const a=pts[N-2],b=pts[N-1];G.save();G.tr(b[0],b[1]);G.sc(-1.5,1.5);G.rot(lerp(.06,.62,die)-str*.05);serpentHead(clamp(lerp(.35+.25*Math.sin(t*2),1,Math.abs(str))*(1-die*.3)));G.restore()},{clip:rect(118,212,CW-236,775)});
  // the barque of millions of years
  const by=GR-130+bob,tilt=Math.sin(t*1.1)*.018-hit*.02;
  group(()=>{G.save();G.tr(bx,by);G.rot(tilt);
    // steering oar
    G.save();G.sc(1);part(tube([[-330,-150,6],[-400,0,7],[-416,40,7]]),PAL.brown,{b:5});part(cr([[-404,20],[-430,40],[-450,96],[-424,108],[-400,60]]),PAL.red,{b:8});
    // cabin
    part(poly([[-150,8],[-150,-430],[-130,-430],[-130,8]]),PAL.turq,{b:6});part(poly([[150,8],[150,-430],[170,-430],[170,8]]),PAL.turq,{b:6});part(cr([[-184,-426,1],[-178,-462],[-90,-486],[40,-492],[150,-482],[200,-458],[206,-426,1]]),PAL.gold,{b:10,gold:1});for(let i=0;i<8;i++)tint(rect(-158+i*44,-446,24,12),[PAL.red,PAL.blue][i%2],{d:.14,gold:0});G.restore();
    G.restore()});
  group(()=>{G.save();G.tr(bx,by);G.rot(tilt);G.save();G.tr(0,2);throne(130,112);G.restore();
    person({x:-6,y:4,s:.66,seat:1,head:'falcon',skin:PAL.skin,crown:'disc',glow:.95,hip:188,legF:[1.5,.02],legB:[1.44,0],armF:{to:[150,-170],bend:-1},armB:{to:[60,-96],bend:1},handF:'fist',handB:'fist',itemF:'was',itemB:'ankh',levelF:.02});
    person({x:-262,y:0,s:.62,head:'ibis',skin:PAL.skin,armF:{to:[150,-200],bend:-1},armB:{to:[140,-120],bend:1},legF:[.18,.18],legB:[-.18,-.2]});
    G.restore()});
  const th=key(u,[[0,0],[6.9,0],[7.6,-1],[8.3,1],[9.3,.7],[11.5,0]]);
  group(()=>{G.save();G.tr(bx,by);G.rot(tilt);person({x:lerp(300,330,clamp(th)),y:lerp(-16,-22,clamp(th)),s:.74,head:'set',skin:'#9a3a22',kilt:'#d9b25a',lean:.06+th*.2,legF:[.34+Math.max(0,th)*.2,.16],legB:[-.3,-.36],armF:{to:[120+th*94,-215+th*16],bend:-1},armB:{to:[-20+th*96,-230+th*10],b:1},overB:1,handF:'fist',handB:'fist',itemF:'spear',levelF:1.42+.1*th});G.restore()});
  group(()=>{G.save();G.tr(bx,by);G.rot(tilt);boat(940,{c:PAL.gold,gold:.8});G.restore()});
  H.save();H.translate(bx,by);H.rotate(tilt);glyph('𓂀',300,24,70,PAL.lapis,{w:3});H.restore();
  if(hit>0)group(()=>{const x=hxs-190,y=hy+10;for(let i=0;i<16;i++){const an=i/16*6.28,q=(u-8.3)/1.3,r0=40+q*200,r1=r0+90*(1-q);part(poly([[x+Math.cos(an-.05)*r0,y+Math.sin(an-.05)*r0],[x+Math.cos(an)*r1,y+Math.sin(an)*r1],[x+Math.cos(an+.05)*r0,y+Math.sin(an+.05)*r0]]),PAL.gold,{b:3,moat:2,gold:1,glow:hit})}},{clip:rect(118,212,CW-236,775)});
  group(()=>water(118,CW-118,GR-118,GR,t*1.2,{A:12,c:'#15406e'}))},
// 8 morning
(u,t)=>{const r=sm(.8,5,u),gl=ss(1,5,u),cx=CW/2,cy=lerp(760,560,r);
  group(()=>{const n=48;G.at(cx,cy-150,()=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2+t*.02,l=(230+(i%2)*110+Math.sin(t*1.5+i*1.3)*14)*ss(1.6,5,u);if(l>6)part(poly([[Math.cos(a-.022)*168,Math.sin(a-.022)*168],[Math.cos(a)*(168+l),Math.sin(a)*(168+l)],[Math.cos(a+.022)*168,Math.sin(a+.022)*168]]),PAL.gold,{b:4,moat:3,gold:1,glow:.3*gl})}})},{clip:rect(118,124,CW-236,860)});
  group(()=>{G.at(cx,cy+50,()=>{for(const d of[1,-1]){G.save();G.sc(d,1);G.at(62,10,()=>wing(545,lerp(.1,1,sm(.6,4,u)),{n:16,long:270}),-.16-.07*Math.sin(t*1.5));G.restore()}scarab(2.0,Math.sin(t*2.6)*.6)});G.at(cx,cy-150,()=>sunDisc(146,.2+.8*gl))});
  // the horizon: two hills, and the baboons that greet the sun
  group(()=>{for(const d of[-1,1])part(cr([[cx+d*120,GR,1],[cx+d*250,GR-110],[cx+d*400,GR-190],[cx+d*560,GR-170],[cx+d*700,GR,1]]),'#a8622f',{b:34,top:204});for(const d of[-1,1])for(let k=0;k<7;k++)inc(cr([[cx+d*(180+k*16),GR-10],[cx+d*(400+k*10),GR-170+k*24],[cx+d*(650-k*14),GR-20]],false),3,{c:PAL.line,d:.18})});
  for(const d of[-1,1]){group(()=>{person({x:cx+d*820,y:GR,s:.8,flip:d>0,head:d<0?'falcon':'human',wig:d<0?undefined:'#1d1b22',dress:d<0?'kilt':'sheath',skin:d<0?PAL.skin:PAL.fair,crown:d<0?'double':'throne',legF:d<0?[.22,.2]:[.08,.08],legB:d<0?[-.24,-.26]:[-.08,-.08],armF:{to:[150,-340+Math.sin(t*1.3)*8],bend:-1},armB:{to:[-60,-372+Math.sin(t*1.3)*8],bend:-1}})})}
}];
function jackalLying(t){const c='#232126';part(tube([[-150,-30,9],[-176,10,9],[-180,70,12],[-176,104,5]]),c,{b:7});part(cr([[-156,0,1],[-164,-50],[-130,-84],[-70,-78],[10,-84],[60,-130],[92,-120],[96,-70],[84,-30],[150,-22],[178,-10],[176,0,1]]),c,{b:22,top:210});for(let i=0;i<7;i++)inc(cr([[-20+i*11,-72],[-26+i*11,-44],[-14+i*11,-18]],false),2.2,{d:.24,c:'#5d5148'});inc(cr([[-130,-70],[-70,-60],[-50,-20],[-70,-4]],false),3.4,{d:.3});
  part(tube([[62,-100,30],[84,-140,24],[92,-172,24]]),c,{b:14,top:214});part(tube([[58,-112,9],[84,-124,9],[112,-122,8]]),PAL.red,{b:5,moat:0,base:170,top:226});G.at(78,-118,()=>{for(const q of[0,16])part(cr([[-10+q,-92],[-8+q,-130],[2+q,-166,1],[14+q,-130],[14+q,-90]]),c,{b:7,top:q?196:222});part(cr([[-22,-50],[-24,-90],[10,-104],[40,-92],[70,-76],[112,-68],[114,-56],[70,-50],[36,-44],[10,-30]]),c,{b:12,top:220});eye(34,-76,.62,PAL.gold)},Math.sin(t*.7)*.03)}

// ---------- falling dust ----------
for(let i=0;i<9;i++)for(let k=0;k<10;k++)puff(i,k*.26+(i?0:.9),i>=3&&i<6?CW-k*230-80:k*230+80,120+hash(i*31+k)*700,26,240,{life:2.8});
puff(3,5.5,1180,GR-110,170,840,{up:1,s:1.5,life:2});puff(3,5.5,1180,GR-700,60,900);puff(5,3.15,1130,GR-465,50,60,{up:1});puff(5,4.82,1110,GR-540,50,60,{up:1});puff(5,6.87,915,GR-460,90,90,{up:1,s:1.3});puff(5,7.9,660,GR-20,120,300,{up:1,s:1.4});puff(7,4.4,1750,GR-120,70,300,{up:1});puff(7,8.35,1380,540,120,120,{up:1,s:1.4});puff(7,10.6,1800,GR-110,120,500,{up:1,s:1.4});puff(8,1,1120,900,90,900);
function dust(t,cam){D.setTransform(1,0,0,1,0,0);D.globalCompositeOperation='source-over';D.fillStyle='#000';D.fillRect(0,0,W/2,HT/2);D.globalCompositeOperation='lighter';
  const s=cam.z/2;D.setTransform(s,0,0,s,W/4-cam.x*s,HT/4-cam.y*s);
  for(const p of DUST){const a=t-p.t;if(a<0||a>p.life+.6)continue;for(let i=0;i<p.n;i++){const q=p.k*97+i*3.7,b=a-hash(q)*.6,L=p.life*(.5+.5*hash(q+1));if(b<0||b>L)continue;const f=b/L,x0=p.x+(hash(q+2)-.5)*p.w,an=(hash(q+3)-.5);
      const big=hash(q+4)>.86,g=big?560:200;let x=x0+an*(p.up?320:50)*(1-Math.exp(-b*2))+Math.sin(b*2+q)*6,y=p.y+(hash(q+5)-.5)*(p.up?30:200)-(p.up?(140+hash(q+6)*260)*(1-Math.exp(-b*2.4)):0)+g*b*b*.5*(big?1:.5);
      const r=(big?3.2:1.3+hash(q+7)*2)*p.s,al=(big?.85:.5)*(1-f)*Math.min(1,b*8);D.fillStyle=`rgba(255,255,255,${al})`;D.beginPath();D.ellipse(x,y,r,r*(1+b*(big?1.6:1)),0,0,7);D.fill();
      if(i%6===0){const R=(30+80*f)*p.s;const gr=D.createRadialGradient(x0+an*(p.up?300:60)*f,y,0,x0+an*(p.up?300:60)*f,y,R);gr.addColorStop(0,`rgba(255,255,255,${.1*(1-f)*Math.min(1,b*4)})`);gr.addColorStop(1,'rgba(255,255,255,0)');D.fillStyle=gr;D.fillRect(x0-R*4,y-R,R*8,R*2)}}}}

// ---------- the camera, the torch ----------
const cc=(i,dx=0,dy=0,z=.9)=>{const[a,b]=CELL(i);return[a+CW/2+dx,b+CH/2+dy,Math.log(z)]};
const CAM=[[0,cc(0,-60,-10,1.16)],[4,cc(0,0,20,.96)],[8.6,cc(0,30,0,.90)],[10.8,cc(1,-60,20,.93)],[15.5,cc(1,0,26,.9)],[17.4,cc(1,0,6,.92)],[22.6,cc(1,0,10,.96)],
 [25,cc(2,-60,16,.92)],[30,cc(2,40,26,.9)],[32.2,cc(2,0,20,.9)],[36.1,cc(2,10,20,.95)],
 [38.9,cc(3,60,10,.9)],[41.8,cc(3,20,30,.97)],[44.8,cc(3,0,20,.92)],[50,cc(3,-40,16,.9)],
 [52.8,cc(4,60,16,.91)],[57.5,cc(4,0,20,.9)],[59.6,cc(4,-30,20,.9)],[63.6,cc(4,-50,20,.95)],
 [66.4,cc(5,30,16,.9)],[69.6,cc(5,0,26,.95)],[72.2,cc(5,-10,26,.98)],[74.6,cc(5,0,16,.9)],[78.1,cc(5,10,10,.92)],
 [80.9,cc(6,-50,16,.91)],[85,cc(6,-20,24,.93)],[88,cc(6,0,20,.9)],[92.1,cc(6,10,20,.92)],
 [94.9,cc(7,-50,20,.9)],[99.5,cc(7,0,26,.92)],[102,cc(7,30,26,.96)],[106,cc(7,10,16,.9)],
 [108.8,cc(8,0,20,.9)],[111.4,cc(8,0,0,.94)],[116.8,[CW*1.5,CH*1.5,Math.log(.283)]],[120,[CW*1.5,CH*1.5,Math.log(.28)]]];
function camAt(t){const k=key(t,CAM);let z=Math.exp(k[2]);let x=k[0]+Math.sin(t*.37)*7,y=k[1]+Math.sin(t*.29+1)*5;for(const[a,m]of[[43,16],[86.37-100,0],[68.15,7],[69.82,8],[71.87,13],[101.8,12]]){const d=t-a;if(d>0&&d<.9){const e=Math.exp(-d*6)*m;x+=Math.sin(d*61)*e;y+=Math.cos(d*53)*e}}return{x,y,z}}
const TORCH='1,.64,.34'.split(',').map(Number);
// the torch: panel, time, where it is over the panel, how high off the wall
const LT=[[0,0,-300,500,240],[0,2.2,500,420,300],[0,5,1000,420,330],[0,9,1500,560,330],[1,.4,300,500,320],[1,4.5,1000,820,330],[1,9,1120,520,420],[1,13,1500,520,360],[2,.6,400,420,330],[2,5,1300,420,350],[2,9,800,420,360],[2,13,1500,480,360],
 [3,.8,1800,440,330],[3,4,1420,520,320],[3,8,1300,420,340],[3,13,700,460,330],[4,.8,1750,440,330],[4,5,1250,420,330],[4,8.5,850,330,360],[4,13,700,420,360],[5,1,1400,420,340],[5,4,1120,420,340],[5,7,980,440,340],[5,9.6,1160,400,360],[5,14,900,460,350],
 [6,1,500,440,330],[6,5.5,820,440,340],[6,9,1100,440,340],[6,13,1500,440,360],[7,1,500,400,330],[7,5,1150,400,340],[7,8.3,1300,420,340],[7,13,1100,420,350],[8,.8,800,520,330],[8,4,1120,420,380]].map(([i,t,x,y,z])=>{const[a,b]=CELL(i);return[T0[i]+t,[a+x-260,b+y*.34-60,z*.86]]});
function state(t){const cam=camAt(t),i=(()=>{let k=0;T0.forEach((v,j)=>{if(t>=v)k=j});return k})();
  const rv=T0.map((v,j)=>clamp((t-v-(j?0:.9))/(j?2.9:3.6))),pn=T0.map((v,j)=>.16+.84*ss(j?.8:3,j?4.6:7,t-v));
  const breathe=1+.05*Math.sin(t*2.3)+.035*Math.sin(t*5.1+1),on=ss(.5,2.6,t),end=ss(111.5,116.3,t);
  const L=[{p:key(t,LT),c:TORCH.map(v=>v*.82*breathe*on*(1-end)),r:900}];
  // what shines on the wall by itself
  const u=t-T0[i],[ox,oy]=CELL(i),life=i<8?ss(0,1.6,u)*(1-ss(T0[i+1]-T0[i]-1.4,T0[i+1]-T0[i]-.05,u)):1,glow=(x,y,z,c,r)=>L.push({p:[ox+x,oy+y,z],c:c.map(v=>v*life),r});
  if(i===0)glow(CW/2,300,150,[.42*ss(3,6,u),.22*ss(3,6,u),.09*ss(3,6,u)],330);
  if(i===1){const g=ss(5,8.5,u);glow(CW/2,lerp(820,505,sm(5.6,10.5,u)),230,[.6*g,.36*g,.16*g],540)}
  if(i===3)for(const[a,x]of[[8.3,520],[10.4,1500],[12,900]]){const q=1-Math.abs(u-a-.25)/.55;if(q>0)glow(x,420,260,[.42*q,.54*q,.74*q],620)}
  if(i===4){const g=ss(8,11,u);glow(820,560,210,[.5*g,.36*g,.18*g],440)}
  if(i===5){const g=ss(8.6,10.6,u);glow(CW/2,300,200,[.13*g,.34*g,.32*g],460);for(const[a,x,y]of[[3.15,1130,GR-465],[4.82,1110,GR-540],[6.87,915,GR-460]]){const q=(u-a)/.6;if(q>0&&q<1)glow(x,y,160,[1*(1-q),.62*(1-q),.27*(1-q)],360)}}
  if(i===7){const bx=key(u,[[0,420],[5,660],[7.2,690],[8.6,665],[14,800]]);glow(bx,300,210,[.6,.3,.13],420);const q=(u-8.3)/.8;if(q>0&&q<1)glow(1430,480,180,[1*(1-q),.58*(1-q),.25*(1-q)],480)}
  if(i===8){const g=ss(1,5,u);glow(CW/2,lerp(610,410,sm(.8,5,u)),300,[.6*g*(1-.2*end),.36*g*(1-.2*end),.16*g*(1-.2*end)],720)}
  const a=lerp(-.25,.5,ss(110,120,t));
  return{t,cam,rv,pn,lights:L,amb:lerp(.15,.2,end)*ss(0,3,t),dawn:ss(111,116.3,t)*.42,sd:[-1,-.6,.38],fade:ss(0,1.2,t)*(1-ss(118.9,119.95,t)),i,u}}
function draw(t){const s=state(t),c=s.cam;for(const q of[H,C,M]){q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='source-over'}
  H.fillStyle=gv(WALL);H.fillRect(0,0,W,HT);C.clearRect(0,0,W,HT);M.fillStyle='#000';M.fillRect(0,0,W,HT);
  const hw=W/2/c.z+40,hh=HT/2/c.z+40;
  for(let i=0;i<9;i++){const[x,y]=CELL(i);if(x>c.x+hw||x+CW<c.x-hw||y>c.y+hh||y+CH<c.y-hh||t<T0[i]-.05)continue;
    H.save();H.setTransform(c.z,0,0,c.z,W/2-c.x*c.z,HT/2-c.y*c.z);H.translate(x,y);const u=t-T0[i];frame(i,t);SCENE[i](u,t);captions(i,u);H.restore()}
  dust(t,c);compose(s)}
