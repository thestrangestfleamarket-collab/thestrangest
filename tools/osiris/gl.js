// The stone: turns the three pictures into a carved, painted, torch-lit wall.
const cv=document.getElementById('c');cv.width=W;cv.height=HT;const gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');
const VS=`#version 300 es
out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const HD=`#version 300 es
precision highp float;in vec2 v;out vec4 o;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
function prog(fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,HD+fs]]){const q=gl.createShader(t);gl.shaderSource(q,s);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));gl.attachShader(p,q)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};return{p,u:n=>u[n]??=gl.getUniformLocation(p,n)}}
function tex(w,h,f=gl.RGBA16F,mip){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,mip?Math.log2(w)+1|0:1,f,w,h);const wr=mip?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);return t}
function rt(w,h,f,mip){const t=tex(w,h,f,mip),b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,b,w,h}}
function run(P,out,texs,set){gl.useProgram(P.p);gl.bindFramebuffer(gl.FRAMEBUFFER,out?out.b:null);gl.viewport(0,0,out?out.w:W,out?out.h:HT);Object.entries(texs).forEach(([n,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(P.u(n),i)});set&&set(P.u,gl);gl.drawArrays(gl.TRIANGLES,0,3)}
gl.bindVertexArray(gl.createVertexArray());

const pStone=prog(`
float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,P),b=mod(i+1.,P);return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
float fb(vec2 u,float P,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*vn(u*P+float(i)*7.,P);t+=a;a*=.5;P*=2.;}return s/t;}
void main(){vec2 u=fract(v);float g=fb(u,64.,4),m=fb(u+.3,5.,6);
 float pit=0.;for(int k=0;k<2;k++){float P=k==0?38.:90.;vec2 q=u*P,i=floor(q);float d=9.;float id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),w=mod(c,P)+float(k)*51.;vec2 o2=vec2(h21(w),h21(w+19.));float r=h21(w+77.);float e=length(q-c-o2)/(.12+.5*r*r*r);if(e<d){d=e;id=h21(w+5.);}}pit=max(pit,(1.-smoothstep(.1,1.,d))*step(.72,id)*(k==0?1.:.6));}
 float ch=0.;{vec2 q=vec2(u.x*40.+u.y*18.,u.y*6.-u.x*2.);q=vec2(u.x*48.,u.y*10.);ch=vn(vec2(q.x+floor(q.y*2.)*0.,q.y),48.)*vn(u*16.,16.);}
 o=vec4(g,m,pit,ch);}`);
const pH=prog(`uniform sampler2D A,S;uniform vec2 cam;uniform float sc,rv[9];uniform vec2 R;
vec4 T(vec2 p){return texture(S,p);}
float art(vec2 u){vec2 e=1./R;float s=0.;s+=texture(A,u).r*.25;for(int i=0;i<4;i++){vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);s+=texture(A,u+d*e).r*.125;}for(int i=0;i<4;i++){vec2 d=vec2(i<2?1:-1,i%2==0?1:-1);s+=texture(A,u+d*e).r*.0625;}return s;}
void main(){vec2 u=vec2(v.x,1.-v.y);vec2 w=(u*R-R*.5)/sc+cam;
 vec4 a=T(w/620.),b=T(w/2310.+.37),c=T(w/5200.+.11);
 float h=art(u);
 // the carving front crossing each panel
 vec2 cw=vec2(2240.,1260.);ivec2 ce=ivec2(clamp(floor(w/cw),vec2(0),vec2(2)));int id=ce.y==1?5-ce.x:ce.y*3+ce.x;vec2 l=clamp(w/cw-vec2(ce),0.,1.);if(ce.y==1)l.x=1.-l.x;
 float f=l.x*.66+.2*b.g+.16*a.g+l.y*.06;float r=rv[id]*1.16;float m=smoothstep(f,f+.05,r);float edge=m*(1.-m)*4.;
 float cut=abs(h-.588);h=mix(.588,h,m);
 // broken places, where the face of the stone is gone
 float dmg=smoothstep(.74,.765,c.g*.3+b.g*.35+a.g*.4);float fl=.50+a.g*.10;h=mix(h,min(h,fl),dmg);
 // courses of blocks
 float row=floor((w.y+40.)/317.);float jx=row*531.+h21(vec2(row,3.))*400.;vec2 bl=vec2(mod(w.x+jx,690.),mod(w.y+40.,317.));bl=min(bl,vec2(690.,317.)-bl);float j=min(bl.x,bl.y)+(a.g-.5)*7.;float joint=1.-smoothstep(.8,3.6,j);joint*=.5+.5*smoothstep(.35,.6,b.g);
 float cr=abs(T(w/3700.+.23).g-.5+(a.g-.5)*.016);float cm=smoothstep(.56,.62,T(w/4100.+.7).g);float crack=(1.-smoothstep(.001,.0045,cr))*cm;
 float det=(a.r-.5)*.040+(a.g-.5)*.055-a.b*.055*smoothstep(.5,.68,b.g)+(a.a-.3)*.05*(1.-smoothstep(.02,.1,cut));
 det+=(T(w/170.+.2).r-.5)*.022*smoothstep(.4,1.2,sc);
 h+=det*smoothstep(.15,.7,sc+.05)-joint*.13-crack*.16;
 o=vec4(h,edge,dmg,m);}`);
const pB=prog(`uniform sampler2D A;uniform vec2 d;void main(){vec4 s=texture(A,v)*.1964;float w[4]=float[](.1746,.1210,.0656,.0406);for(int i=0;i<4;i++){s+=(texture(A,v+d*float(i+1))+texture(A,v-d*float(i+1)))*w[i];}o=s;}`);
const pL=prog(`uniform sampler2D Ht,Bl,Cl,Mt,S,Du;uniform vec2 cam,R;uniform float sc,t,pn[9],amb,dawn;uniform vec3 lp[3],lc[3];uniform float lr[3];uniform vec3 sd;
const float K=36.;
float hh(vec2 p){return texture(Ht,p).r*K;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(vec2 u,float h,vec2 dir,float slope,float jit){float occ=0.;float st=0.;for(int i=0;i<15;i++){st=(float(i)+.3+jit)*(1.5+float(i)*.28);vec2 q=u+vec2(dir.x,-dir.y)*st*sc/R;float e=hh(q)-h-slope*st;occ=max(occ,e/(.45+st*.085));}return 1.-clamp(occ,0.,1.);}
void main(){vec2 u=vec2(v.x,1.-v.y);vec2 w=(u*R-R*.5)/sc+cam;vec4 H4=texture(Ht,v);float h=H4.r*K;vec2 e=1./R;
 float px=1./sc;vec2 g=vec2(hh(v+vec2(e.x,0))-hh(v-vec2(e.x,0)),hh(v-vec2(0,e.y))-hh(v+vec2(0,e.y)))/(2.*px);g*=min(1.,.35+sc);vec3 n=normalize(vec3(-g,1.));
 vec4 a=texture(S,w/620.),b=texture(S,w/2310.+.37),c=texture(S,w/5200.+.11);
 vec2 cw=vec2(2240.,1260.);ivec2 ce=ivec2(clamp(floor(w/cw),vec2(0),vec2(2)));int id=ce.y==1?5-ce.x:ce.y*3+ce.x;
 float ao=clamp(1.-(texture(Bl,v).r*K-h)*.13,.25,1.25);
 vec3 stone=mix(vec3(.43,.315,.215),vec3(.60,.475,.345),smoothstep(.25,.75,b.g*.7+a.g*.3));stone=mix(stone,vec3(.34,.225,.15),smoothstep(.5,.72,c.g)*.55);stone*=.84+.32*a.r;stone=mix(stone,vec3(.66,.56,.43),H4.b*.5);stone*=1.-a.b*.18;
 vec4 pc=texture(Cl,u);vec4 mt=texture(Mt,u);vec3 pr=pow(pc.rgb/max(pc.a,.01),vec3(2.2));
 float wf=texture(S,w/300.+.6).g;float wear=smoothstep(.375,.42,wf*.72+b.g*.2+.12*a.r);wear=mix(mix(.25,.75,wear),wear,smoothstep(.3,.6,c.g))*(.86+.14*a.g);float P=pc.a*pn[id]*H4.a*(1.-H4.b)*wear;
 pr*=.82+.36*a.r;pr=mix(vec3(dot(pr,vec3(.3,.55,.15))),pr,.86);vec3 al=mix(stone,pr*1.05,P*.96);al*=.62+.38*clamp(ao,0.,1.1);
 float gold=mt.r*P,glow=mt.g*pn[id]*H4.a,wet=mt.b*P;
 float jit=ign(gl_FragCoord.xy);
 vec3 dif=vec3(0),spe=vec3(0);vec3 V=vec3(0,0,1);float shin=mix(10.,46.,max(gold,wet));float ks=mix(.05,1.,gold)+wet*.55;
 for(int i=0;i<3;i++){if(lr[i]<=0.)continue;vec3 L=lp[i]-vec3(w,h);L.z=max(L.z,20.);float d2=dot(L.xy,L.xy);float d=sqrt(dot(L,L));vec3 l=L/d;float at=1./(1.+d2/(lr[i]*lr[i])+d2*d2/(lr[i]*lr[i]*lr[i]*lr[i]*6.));vec2 dir=L.xy/max(1.,length(L.xy));float sl=L.z/max(1.,length(L.xy));
  float sh=sl<2.6&&at>.01?shadow(v,h,dir,sl,jit):1.;float nl=max(0.,dot(n,l));nl/=.28+.72*l.z;dif+=lc[i]*at*nl*sh;vec3 hv=normalize(l+V);spe+=lc[i]*at*sh*pow(max(0.,dot(n,hv)),shin)*ks*step(.001,nl);}
 if(dawn>0.){vec3 l=normalize(sd);float sl=l.z/length(l.xy);float sh=shadow(v,h,normalize(l.xy),sl,jit);float nl=max(0.,dot(n,l));vec3 lc2=vec3(1.,.70,.42)*2.7*dawn;dif+=lc2*nl*sh;spe+=lc2*sh*pow(max(0.,dot(n,normalize(l+V))),shin)*ks;}
 float up=.5-.5*n.y;vec3 am=(vec3(.15,.20,.30)*(.5+up)+vec3(.26,.16,.09))*amb*clamp(ao,.25,1.1);
 vec3 col=al*(dif+am)+mix(vec3(1.),vec3(1.,.72,.32),gold)*spe*.8;
 col+=glow*pr*vec3(1.5,.95,.55)*1.15;
 col+=H4.g*vec3(1.,.5,.13)*.35*(.4+a.r);
 float du=texture(Du,u).r;vec3 lg=dif*.5+am;col=mix(col,vec3(.95,.72,.46)*(lg*1.1+.05),clamp(du,0.,.9));
 o=vec4(col,1.);}`);
const pBr=prog(`uniform sampler2D A;void main(){vec3 c=texture(A,v).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.55,1.8,l),1.);}`);
const pF=prog(`uniform sampler2D A,B1,B2;uniform float t,fade,sc;uniform vec2 cam,R;uniform vec3 lp;
float mote(vec2 p,float s,float k){p*=s;p+=vec2(sin(t*.21+k)*.6+t*.05,-t*.07+sin(t*.13+k*2.)*.4);vec2 i=floor(p),f=fract(p)-.5;float r=h21(i+k*31.);vec2 q=(vec2(h21(i+5.),h21(i+9.))-.5)*.7;q+=.1*vec2(sin(t*.7+r*40.),cos(t*.6+r*30.));return step(.72,r)*smoothstep(.045*(.4+r),0.,length(f-q)*.5);}
void main(){vec2 c=v-.5;vec3 x=texture(A,v).rgb;vec3 b=texture(B1,v).rgb*.5+texture(B2,v).rgb*.65;x+=b*.42;
 vec2 w=(vec2(v.x,1.-v.y)*R-R*.5)/sc+cam;float ld=1./(1.+dot(w-lp.xy,w-lp.xy)/260000.);vec2 q=vec2(v.x*R.x/R.y,v.y)+cam*vec2(.00035,-.00035);
 x+=vec3(1.,.66,.34)*(mote(q,7.,1.)*.5+mote(q*1.1,12.,2.)*.35+mote(q*.9,4.,3.)*.28)*ld*.55;
 x*=1.-dot(c,c)*1.35;x*=.98*fade;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=pow(clamp(x,0.,1.),vec3(1./2.2));x=mix(x,x*x*(3.-2.*x),.28);
 x+=(h21(gl_FragCoord.xy+fract(t)*917.)-.5)*.022;o=vec4(x,1.);}`);

const stone=rt(1024,1024,gl.RGBA16F,true);run(pStone,stone,{});gl.bindTexture(gl.TEXTURE_2D,stone.t);gl.generateMipmap(gl.TEXTURE_2D);
const fH=rt(W,HT),q1=rt(W/4,HT/4),q2=rt(W/4,HT/4),fL=rt(W,HT),b1=rt(W/4,HT/4),b2=rt(W/4,HT/4),s1=rt(W/16|0,HT/16|0),s2=rt(W/16|0,HT/16|0);
const tA=tex(W,HT,gl.RGBA8),tC=tex(W,HT,gl.RGBA8),tM=tex(W,HT,gl.RGBA8),tD=tex(W/2,HT/2,gl.RGBA8);
const up=(t,c)=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c.canvas)};
function compose(s){ // s: cam{x,y,z}, t, rv, pn, lights, amb, dawn, sd, fade
  gl.activeTexture(gl.TEXTURE0);up(tA,H);up(tC,C);up(tM,M);up(tD,D);const sc=s.cam.z;const base=(u,g)=>{g.uniform2f(u('cam'),s.cam.x,s.cam.y);g.uniform1f(u('sc'),sc);g.uniform2f(u('R'),W,HT);g.uniform1f(u('t'),s.t)};
  run(pH,fH,{A:tA,S:stone.t},(u,g)=>{base(u,g);g.uniform1fv(u('rv'),s.rv)});
  run(pB,q1,{A:fH.t},(u,g)=>g.uniform2f(u('d'),1.6*Math.max(.5,sc)/(W/4),0));run(pB,q2,{A:q1.t},(u,g)=>g.uniform2f(u('d'),0,1.6*Math.max(.5,sc)/(HT/4)));
  run(pL,fL,{Ht:fH.t,Bl:q2.t,Cl:tC,Mt:tM,S:stone.t,Du:tD},(u,g)=>{base(u,g);g.uniform1fv(u('pn'),s.pn);g.uniform1f(u('amb'),s.amb);g.uniform1f(u('dawn'),s.dawn);g.uniform3fv(u('sd'),s.sd);const L=s.lights;const a=[],c=[],r=[];for(let i=0;i<3;i++){const l=L[i]||{p:[0,0,1],c:[0,0,0],r:0};a.push(...l.p);c.push(...l.c);r.push(l.r)}g.uniform3fv(u('lp'),a);g.uniform3fv(u('lc'),c);g.uniform1fv(u('lr'),r)});
  run(pBr,b1,{A:fL.t});run(pB,b2,{A:b1.t},(u,g)=>g.uniform2f(u('d'),1.5/(W/4),0));run(pB,b1,{A:b2.t},(u,g)=>g.uniform2f(u('d'),0,1.5/(HT/4)));
  run(pB,s1,{A:b1.t},(u,g)=>g.uniform2f(u('d'),1.5/(W/16),0));run(pB,s2,{A:s1.t},(u,g)=>g.uniform2f(u('d'),0,1.5/(HT/16)));run(pB,s1,{A:s2.t},(u,g)=>g.uniform2f(u('d'),2.4/(W/16),0));run(pB,s2,{A:s1.t},(u,g)=>g.uniform2f(u('d'),0,2.4/(HT/16)));
  run(pF,null,{A:fL.t,B1:b1.t,B2:s2.t},(u,g)=>{base(u,g);g.uniform1f(u('fade'),s.fade);g.uniform3fv(u('lp'),(s.lights[0]||{p:[0,0,0]}).p)})}
