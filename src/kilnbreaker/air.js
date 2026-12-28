// KILNBREAKER's moving air and light: chimney smoke, embers, dust in the sun, puffs off a blow, lamp glows, cloth, the trail of a blade, the fire in the kilns
import * as T from 'three';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const soft = 'float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,r);a*=a;';
export const wind = { value: 0 };
const scale = { value: 600 };
export const setScale = (h) => { scale.value = h; };
const cloud = (n, attr, vert, frag, add) => { const g = new T.BufferGeometry(); for (const [k, s, f] of attr) { const a = new Float32Array(n * s); for (let i = 0; i < n; i++) { const v = f(i); for (let j = 0; j < s; j++) a[i * s + j] = s > 1 ? v[j] : v; } g.setAttribute(k, new T.BufferAttribute(a, s)); }
  const p = new T.Points(g, new T.ShaderMaterial({ uniforms: { t: wind, sc: scale, eye: { value: new T.Vector3() } }, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'uniform float t,sc;uniform vec3 eye;varying vec4 c;' + vert, fragmentShader: `varying vec4 c;void main(){${soft}${frag}${END}}` })); p.frustumCulled = false; return p; };
const PUT = 'vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(s*sc/max(.1,-mv.z),900.);';

export const smoke = (tops) => cloud(tops.length * 14, [['position', 3, (i) => tops[i / 14 | 0]], ['k', 1, (i) => (i % 14) / 14 + (i / 14 | 0) * .37]],
  `attribute float k;void main(){float a=fract(t*.035+k);vec3 p=position+vec3(a*a*7.+sin(a*9.+k*20.)*.4,a*11.,a*a*4.+cos(a*8.+k*31.)*.4);float s=1.2+a*5.;c=vec4(mix(vec3(.55,.24,.16),vec3(.42,.26,.28),a),smoothstep(0.,.08,a)*(1.-a)*.34);${PUT}}`, 'gl_FragColor=vec4(c.rgb,c.a*a);');
export const embers = (doors) => cloud(doors.length * 16, [['position', 3, (i) => doors[i / 16 | 0]], ['k', 1, () => Math.random()]],
  `attribute float k;void main(){float a=fract(t*(.09+k*.07)+k*7.);vec3 p=position+vec3(sin(k*91.+t*.7+a*5.)*(.5+a*1.6),.2+a*4.6,cos(k*57.+t*.5+a*4.)*(.5+a*1.6));float s=.03+k*.035;c=vec4(vec3(5.,1.5,.25)*(1.-a*.7),smoothstep(0.,.05,a)*(1.-a));${PUT}}`, 'gl_FragColor=vec4(c.rgb*c.a*a,1.);', true);
export const dust = () => cloud(420, [['position', 3, () => [Math.random() * 14, Math.random() * 5, Math.random() * 14]], ['k', 1, () => Math.random()]],
  `attribute float k;void main(){vec3 p=position+vec3(t*.16+sin(t*.3+k*40.)*.3,sin(t*.22+k*50.)*.25,t*.07+cos(t*.26+k*30.)*.3);p.xz=mod(p.xz-eye.xz,14.)-7.+eye.xz;float s=.012+k*.02;float d=distance(p,eye);c=vec4(vec3(1.5,.9,.55),(.25+.35*k)*smoothstep(7.,4.,d)*smoothstep(.4,1.2,d));${PUT}}`, 'gl_FragColor=vec4(c.rgb*c.a*a,1.);', true);
export const glows = (list) => cloud(list.length, [['position', 3, (i) => list[i].p], ['k', 1, (i) => list[i].s], ['q', 3, (i) => list[i].c]],
  `attribute float k;attribute vec3 q;void main(){vec3 p=position;float s=k;c=vec4(q,.5);${PUT}}`, 'gl_FragColor=vec4(c.rgb*c.a*a*a,1.);', true);

export function puffs(n = 90) { const st = Array.from({ length: n }, () => ({ p: new T.Vector3(0, -9, 0), v: new T.Vector3(), t: 0, l: 1, s: 1 })); let at = 0;
  const o = cloud(n, [['position', 3, () => [0, -9, 0]], ['k', 2, () => [0, 0]], ['q', 3, () => [1, 1, 1]]], `attribute vec2 k;attribute vec3 q;void main(){vec3 p=position;float s=k.x;c=vec4(q,k.y);${PUT}}`, 'gl_FragColor=vec4(c.rgb,c.a*a);'), P = o.geometry.attributes, C = new T.Color();
  o.add_ = (p, m, color, spread, size, life) => { for (let i = 0; i < m; i++) { const s = st[at]; s.p.copy(p); s.v.randomDirection().multiplyScalar(spread * (.3 + Math.random())); s.v.y = Math.abs(s.v.y) * .6; s.l = s.t = life * (.6 + Math.random() * .7); s.s = size * (.6 + Math.random() * .8); C.set(color).lerp(new T.Color('#e0a184'), .35).multiplyScalar(.7).toArray(P.q.array, at * 3); at = (at + 1) % n; } P.q.needsUpdate = true; };
  o.step = (dt) => { st.forEach((s, i) => { s.t -= dt; const a = Math.max(0, s.t / s.l); s.v.multiplyScalar(Math.exp(-3 * dt)); s.p.addScaledVector(s.v, dt); s.p.toArray(P.position.array, i * 3); P.k.array[i * 2] = s.s * (2.2 - a * 1.5); P.k.array[i * 2 + 1] = a * a * .42; }); P.position.needsUpdate = P.k.needsUpdate = true; }; return o; }

export const fire = () => new T.ShaderMaterial({ uniforms: { t: wind }, vertexShader: 'varying vec2 q;varying float w;void main(){q=position.xy;\n#include <begin_vertex>\n#ifdef USE_INSTANCING\nw=instanceMatrix[3].x;\n#endif\n#include <project_vertex>\n}',
  fragmentShader: `uniform float t;varying vec2 q;varying float w;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=q*vec2(2.6,1.7)+w;float f=n(p-vec2(0.,t*.9))*.6+n(p*2.3-vec2(sin(t*.3)*.4,t*1.7))*.3+n(p*5.-vec2(0.,t*2.6))*.14;float y=q.y/2.05;f=f*1.25-y*.62+.18;float coal=smoothstep(.34,.0,y)*(.55+.45*n(q*9.+w));
  vec3 c=mix(vec3(.10,.015,.008),vec3(2.4,.42,.05),smoothstep(.1,.5,f));c=mix(c,vec3(4.6,2.,.45),smoothstep(.45,.85,f));c+=vec3(3.4,.7,.1)*coal;c*=smoothstep(1.02,.55,abs(q.x)/.72*(.6+y*.4))*.8+.2;gl_FragColor=vec4(c,1.);${END}}` });

export const cloth = (m) => { m.onBeforeCompile = (s) => { s.uniforms.wt = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fa=(1.-uv.y);fa*=fa;float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z;transformed.z+=(sin(wt*1.7+ph+uv.y*5.)*.12+sin(wt*2.9+ph*2.+uv.y*9.+uv.x*2.)*.035+.1)*fa;transformed.x+=sin(wt*1.1+ph)*.05*fa;'); }; return m; };

export function trail(n = 14) { const g = new T.BufferGeometry(), pos = new Float32Array(n * 6), al = new Float32Array(n * 2), ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1));
  const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { c: { value: new T.Color('#ffe2c4') } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c*a,1.);${END}}` })); o.frustumCulled = false; const h = [];
  o.push = (a, b, speed, color, hot) => { h.unshift([a.x, a.y, a.z, b.x, b.y, b.z, Math.min(1, Math.max(0, speed - 3.2) / 6)]); if (h.length > n) h.pop(); o.material.uniforms.c.value.set(color).multiplyScalar(hot ? 1.5 : .32); let on = 0;
    for (let i = 0; i < n; i++) { const q = h[Math.min(i, h.length - 1)]; pos.set(q.slice(0, 6), i * 6); const k = q[6] * (1 - i / n) ** 2; al[i * 2] = 0; al[i * 2 + 1] = k; on += k; } o.visible = on > .01; g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; };
  o.clear_ = () => { h.length = 0; o.visible = false; }; return o; }
