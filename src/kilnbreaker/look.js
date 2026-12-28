// KILNBREAKER's picture on a screen: the tiles' mirror, ambient occlusion, bloom, sun shafts, focus and the grade; a headset draws straight and skips all of it
import * as T from 'three';
export const LEVELS = {
  full: { dpr: 2, msaa: 4, ao: 1, dof: 1, shafts: 1, mirror: .5, shadow: 4096, lamps: true },
  balanced: { dpr: 1.25, msaa: 4, ao: 1, dof: 0, shafts: 1, mirror: .35, shadow: 2048, lamps: true },
  light: { dpr: 1, msaa: 0, ao: 0, dof: 0, shafts: 0, mirror: 0, shadow: 1024, lamps: false } };
const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const pass = (frag, uni) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u;' + frag, uniforms: Object.fromEntries(Object.entries(uni).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
const target = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o });
const POS = 'uniform sampler2D dep;uniform mat4 inv;vec3 at(vec2 q){vec4 p=inv*vec4(vec3(q,texture2D(dep,q).r)*2.-1.,1.);return p.xyz/p.w;}';

export function makeLook(renderer, scene, camera, sun) {
  const main = target({ depthBuffer: true, samples: 4 }), mir = target({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), ao = target(), ao2 = target(), ray = target();
  main.depthTexture = new T.DepthTexture(4, 4); const mips = Array.from({ length: 6 }, () => target());
  const PX = new T.Vector2(), V = () => new T.Vector3();
  const mAo = pass(POS + `uniform float rad;void main(){vec3 p=at(u);if(p.z<-60.){gl_FragColor=vec4(1.,60.,0.,1.);return;}vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,s=0.;float r=min(rad/-p.z,.22);
    for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;a+=2.399;vec3 v=at(u+vec2(cos(a),sin(a))*r*k*vec2(.62,1.))-p;float d=dot(v,v);s+=max(0.,dot(v,n)+.004*p.z)/(d+.012)*smoothstep(rad*rad*1.6,0.,d);}
    gl_FragColor=vec4(clamp(1.-s*rad*.2,0.,1.),-p.z,0.,1.);}`, { dep: main.depthTexture, inv: new T.Matrix4(), rad: .5 });
  const mBlur = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,u).rg;float s=0.,w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 q=texture2D(t,u+vec2(x,y)*px).rg;float k=1./(1.+abs(q.g-c.g)*18.);s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, { t: null, px: PX });
  const mDown = pass(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(30.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.2,2.8,l);c/=1.+l*.06;}return c;}
    void main(){gl_FragColor=vec4(g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625,1.);}`, { t: null, px: new T.Vector2(), first: 0 });
  const mUp = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u-px*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/16.*.82,1.);}`, { t: null, px: new T.Vector2() });
  mUp.blending = T.AdditiveBlending; mUp.transparent = true;
  const mRay = pass(`uniform sampler2D t,dep;uniform vec2 at;void main(){vec2 d=(at-u)/28.;vec2 q=u+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 s=vec3(0.);float k=1.;for(int i=0;i<28;i++){vec3 c=min(texture2D(t,q).rgb,vec3(5.));s+=c*step(.99999,texture2D(dep,q).r)*smoothstep(.55,.0,distance(q,at))*k;k*=.955;q+=d;}gl_FragColor=vec4(s/28.,1.);}`, { t: main.texture, dep: main.depthTexture, at: new T.Vector2() });
  const mOut = pass(POS + `uniform sampler2D t,bl,ao,ry;uniform vec2 px;uniform float aoK,ryK,dofK,foc,slow,time;
    vec3 aces(vec3 c){c*=1.12;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    float coc(vec2 q){float z=-at(q).z;return z<1.25?0.:clamp(abs(1./foc-1./z)*(z<foc?1.6:2.4),0.,1.);}
    void main(){vec2 e=u-.5;float r2=dot(e,e);vec3 c=texture2D(t,u).rgb;
      if(slow>.01){vec2 o=e*r2*.05*slow;c.r=texture2D(t,u+o).r;c.b=texture2D(t,u-o).b;}
      if(dofK>.01){float k=coc(u)*dofK;if(k>.04){vec3 s=c;float w=1.,a=0.;for(int i=1;i<22;i++){a+=2.399963;float f=sqrt(float(i)/22.);vec2 q=u+vec2(cos(a),sin(a))*f*k*9.*px;float m=coc(q)*dofK+.06;vec3 v=min(texture2D(t,q).rgb,vec3(6.));m=min(m/k,1.);s+=v*m;w+=m;}c=s/w;}}
      else{vec3 b=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c=max(vec3(0.),c+clamp(c-b,-.15,.15)*.35);}
      if(aoK>.5)c*=mix(vec3(.30,.16,.15),vec3(1.),texture2D(ao,u).r);
      c+=texture2D(bl,u).rgb*.085;if(ryK>.001)c+=texture2D(ry,u).rgb*vec3(1.,.72,.48)*ryK;
      c=aces(c);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,.96-slow*.45);c=mix(c,c*c*(3.-2.*c),.22);c+=mix(vec3(-.012,.010,.018),vec3(.016,.004,-.012),smoothstep(.1,.8,l));
      c*=1.-r2*(.62+slow*.5);c+=(fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(c,1.);}`,
    { t: main.texture, bl: mips[0].texture, ao: ao2.texture, ry: ray.texture, dep: main.depthTexture, inv: new T.Matrix4(), px: new T.Vector2(), aoK: 0, ryK: 0, dofK: 0, foc: 5, slow: 0, time: 0 });
  const draw = (m, to, keep) => { quad.material = m; renderer.setRenderTarget(to); const a = renderer.autoClear; renderer.autoClear = !keep; renderer.render(quad, flat); renderer.autoClear = a; };

  // the glazed tiles' mirror: the yard drawn from under the floor
  const vc = new T.PerspectiveCamera(), mm = new T.Matrix4(), uni = { mir: { value: mir.texture }, mm: { value: mm }, mOn: { value: 0 }, det: { value: null } }, dir = V(), up = V(), tgt = V();
  const mirror = (hide) => { camera.updateMatrixWorld(); camera.getWorldPosition(vc.position); camera.getWorldDirection(dir); up.set(0, 1, 0).transformDirection(camera.matrixWorld); vc.position.y *= -1; dir.y *= -1; up.y *= -1;
    vc.up.copy(up); vc.lookAt(tgt.copy(vc.position).add(dir)); vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix); vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse); vc.near = camera.near; vc.far = camera.far;
    mm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    const vis = hide.map((o) => o.visible), sh = renderer.shadowMap.autoUpdate; hide.forEach((o) => { o.visible = false; }); renderer.shadowMap.autoUpdate = !sun.shadow.map; renderer.setRenderTarget(mir); renderer.clear(); renderer.render(scene, vc); renderer.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = vis[i]; }); };
  const floor = (m, detail) => { uni.det.value = detail; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform sampler2D mir,det;uniform mat4 mm;uniform float mOn;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat dt=texture2D(det,vWp.xz*.42).r;float d2=texture2D(det,vWp.zx*.09).r;diffuseColor.rgb*=clamp(.12+dt*.62+d2*.38,.4,1.2);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(.84-dt)*.9,.06,1.);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif(mOn>.5){vec4 q=mm*vec4(vWp,1.);vec3 nw=inverseTransformDirection(normal,viewMatrix);vec2 mu=q.xy/q.w+nw.xz*.09;float fr=.045+.955*pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.);float gl=1.-smoothstep(.12,.92,roughnessFactor);vec3 rf=min(textureLod(mir,mu,roughnessFactor*7.).rgb,vec3(8.));reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,rf*fr*1.25,gl*.95);}'); }; };

  const L = { level: 'full', q: LEVELS.full, floor, foc: 5, slow: 0, w: 0, h: 0,
    size(w, h) { renderer.setPixelRatio(Math.min(devicePixelRatio, L.q.dpr)); renderer.setSize(w, h); const d = renderer.getDrawingBufferSize(new T.Vector2()); L.w = d.x; L.h = d.y; const at = (t, k) => t.setSize(Math.max(2, d.x * k | 0), Math.max(2, d.y * k | 0));
      main.samples = L.q.msaa; main.dispose(); at(main, 1); at(ao, .5); at(ao2, .5); at(ray, .25); if (L.q.mirror) at(mir, L.q.mirror); mips.forEach((m, i) => at(m, .5 ** (i + 1))); PX.set(1 / ao.width, 1 / ao.height); mOut.uniforms.px.value.set(1.5 / d.x, 1.5 / d.y); },
    set(name, w, h) { L.level = name; L.q = LEVELS[name]; if (sun.shadow.mapSize.x !== L.q.shadow) { sun.shadow.mapSize.setScalar(L.q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; } L.size(w, h); },
    draw(dt, hide, st) { const q = L.q, k = 1 - Math.exp(-6 * dt); L.foc += (st.focus - L.foc) * k; L.slow += ((st.slow ? 1 : 0) - L.slow) * k; uni.mOn.value = 0;
      if (q.mirror) { mirror(hide); uni.mOn.value = 1; } renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
      const inv = camera.projectionMatrixInverse; mAo.uniforms.inv.value = mOut.uniforms.inv.value = inv;
      if (q.ao) { draw(mAo, ao); mBlur.uniforms.t.value = ao.texture; draw(mBlur, ao2); }
      mips.forEach((m, i) => { const s = i ? mips[i - 1] : main; mDown.uniforms.t.value = s.texture; mDown.uniforms.first.value = i ? 0 : 1; mDown.uniforms.px.value.set(1 / s.width, 1 / s.height); draw(mDown, m); });
      for (let i = mips.length - 1; i; i--) { mUp.uniforms.t.value = mips[i].texture; mUp.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); draw(mUp, mips[i - 1], true); }
      let ry = 0; if (q.shafts) { camera.getWorldDirection(dir); tgt.copy(sun.userData.disc); ry = Math.max(0, dir.dot(tgt)); tgt.multiplyScalar(100).add(camera.getWorldPosition(up)).project(camera); mRay.uniforms.at.value.set(tgt.x * .5 + .5, tgt.y * .5 + .5); if (ry > .15) draw(mRay, ray); ry = T.MathUtils.smoothstep(ry, .15, .8) * .13; }
      Object.entries({ aoK: q.ao, ryK: ry, dofK: Math.max(q.dof * (st.title ? .7 : .22), q.dof && L.slow), foc: L.foc, slow: L.slow, time: st.time % 10 }).forEach(([n, v]) => { mOut.uniforms[n].value = v; });
      draw(mOut, null); },
    headset() { uni.mOn.value = 0; renderer.setRenderTarget(null); } };
  return L;
}
