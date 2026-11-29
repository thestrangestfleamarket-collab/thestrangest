// Outside world: night sky, moon, moonlit terrain / ocean, cloud deck, and the autopilot flight model.
import { THREE, clamp, lerp, canvasTex, rnd } from './util.js';
import { state, updaters, emit, on } from './sys.js';

const NOISE = /* glsl */`
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; for(int i=0;i<6;i++){ if(i>=oct) break; s += a*vnoise(p); p = p*2.03 + vec2(17.1, 9.7); a *= 0.5; } return s; }
// terrain height in metres at geo position p (km)
float terrainH(vec2 p, int oct){
  float c = fbm(p*0.0035 + 3.0, 4);                       // continents
  float land = smoothstep(0.47, 0.56, c);
  float m = fbm(p*0.045, oct);                            // ranges
  float ridge = 1.0 - abs(2.0*fbm(p*0.02 + 40.0, oct) - 1.0);
  return land * (90.0 + 5200.0 * m * ridge * ridge * smoothstep(0.5, 0.64, c + 0.12*m));
}
float landMask(vec2 p){ return smoothstep(0.47, 0.5, fbm(p*0.0035 + 3.0, 4)); }
`;

function polarGrid(rings, sectors, r0, r1) {
  const pos = [], idx = [];
  for (let k = rings; k >= 0; k--) { const r = r0 * Math.pow(r1 / r0, k / rings); for (let s = 0; s < sectors; s++) { const a = s / sectors * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let k = 0; k < rings; k++) for (let s = 0; s < sectors; s++) { const a = k * sectors + s, b = k * sectors + (s + 1) % sectors, c = a + sectors, d = b + sectors; idx.push(a, b, d, a, d, c); }
  const n = pos.length / 3; pos.push(0, 0, 0); for (let s = 0; s < sectors; s++) idx.push(rings * sectors + s, rings * sectors + (s + 1) % sectors, n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

export async function init(app) {
  const { scene, camera } = app;
  camera.far = 700000; camera.updateProjectionMatrix();
  const world = new THREE.Group(); world.name = 'world'; scene.add(world);
  const azi = new THREE.Group(); world.add(azi);
  const moonGeo = new THREE.Vector3(0.55, 0.5, -0.67).normalize();       // geo frame: +x east, -z north
  const U = { uP: { value: new THREE.Vector2() }, uAlt: { value: 10668 }, uRot: { value: 0 }, uMoon: { value: new THREE.Vector3() }, uDay: { value: 0 }, uSun: { value: new THREE.Vector3(0, -1, 0) }, uCover: { value: 1 }, uDayT: { value: (() => { const t = new THREE.TextureLoader().load('/plane-assets/earth_day.jpg'); t.colorSpace = THREE.SRGBColorSpace; return t; })() }, uApT: { value: (() => { const t = new THREE.TextureLoader().load('/plane-assets/venice_day.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })() }, uTime: { value: 0 }, uConcT: { value: (() => { const t = new THREE.TextureLoader().load('/plane-assets/tex/ph_concrete_panels_diff.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })() }, uGrassT: { value: (() => { const t = new THREE.TextureLoader().load('/plane-assets/tex/ph_aerial_grass_rock_diff.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })() }, uGeoT: { value: (() => { const t = new THREE.TextureLoader().load('/plane-assets/earth_europe.png'); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; })() } };

  // --- sky dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uMoon: { value: moonGeo }, uDay: U.uDay, uSun: U.uSun },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uMoon, uSun; uniform float uDay; ${NOISE}
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 zen = vec3(0.005,0.009,0.022), hor = vec3(0.03,0.048,0.095);
        vec3 c = mix(hor, zen, pow(clamp(h*1.4+0.06,0.0,1.0), 0.55));
        c = mix(c, vec3(0.001,0.002,0.004), smoothstep(-0.02,-0.12,h));
        float md = max(dot(d,uMoon),0.0); c += vec3(0.10,0.13,0.2)*pow(md,40.0) + vec3(0.03,0.04,0.07)*pow(md,6.0);
        vec3 ax = normalize(vec3(0.35,0.5,0.8)); float band = exp(-pow(dot(d,ax)*4.2,2.0));       // milky way
        c += band * vec3(0.012,0.013,0.02) * (0.5 + fbm(d.xz*9.0 + d.y*5.0, 4)) * smoothstep(0.0,0.25,h);
        float sd = max(dot(d, normalize(uSun)), 0.0), low = 1.0 - smoothstep(0.0, 0.35, uSun.y);
        vec3 dc = mix(vec3(0.62,0.76,0.95), vec3(0.11,0.28,0.68), pow(clamp(h*1.3 + 0.04, 0.0, 1.0), 0.55));
        dc = mix(dc, vec3(1.0,0.55,0.25), low * pow(sd, 6.0) * 0.8 * (1.0 - smoothstep(0.0, 0.5, h))) + vec3(1.0,0.95,0.85) * (pow(sd, 900.0)*30.0 + pow(sd, 24.0)*0.35);
        dc = mix(dc, vec3(0.45,0.55,0.68), smoothstep(-0.01,-0.1,h));
        c = mix(c, dc, uDay);
        gl_FragColor = vec4(c,1.0);
#include <colorspace_fragment>
      }` }));
  dome.renderOrder = 90; dome.frustumCulled = false; azi.add(dome);

  // --- stars
  // real stars: the Yale Bright Star Catalogue, placed as seen from 45.5 N on a winter night (Orion to the south)
  let cat = null; try { const r = await fetch('/plane-assets/stars.json'); if (r.ok) cat = await r.json(); } catch (e) { }
  const R = rnd(1977), N = cat ? cat.length : 4200, sp = new Float32Array(N * 3), ss = new Float32Array(N), sc = new Float32Array(N * 3);
  if (cat) { const phi = 45.5 * Math.PI / 180, LST = 5.6 * 15 * Math.PI / 180, COL = { O: [0.62, 0.72, 1], B: [0.7, 0.8, 1], A: [0.9, 0.93, 1], F: [1, 0.98, 0.92], G: [1, 0.93, 0.78], K: [1, 0.8, 0.58], M: [1, 0.66, 0.46] };
    cat.forEach(([ra, dec, mag, spc], i) => { const Hh = LST - ra, e = -Math.cos(dec) * Math.sin(Hh), n = Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(Hh) * Math.sin(phi), u = Math.sin(dec) * Math.sin(phi) + Math.cos(dec) * Math.cos(Hh) * Math.cos(phi);
      sp.set([e * 8500, u * 8500, -n * 8500], i * 3); ss[i] = clamp(0.9 + (6.5 - mag) * 0.62, 0.9, 6.5); const c = COL[spc] || COL.A, k = clamp(0.35 + (6.5 - mag) * 0.2, 0.3, 1.6); sc.set([c[0] * k, c[1] * k, c[2] * k], i * 3); });
    app.starCount = N; }
  else { const ax = new THREE.Vector3(0.35, 0.5, 0.8).normalize();
  for (let i = 0; i < N; i++) {
    let v; do { v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); } while (v.lengthSq() > 1 || v.lengthSq() < 0.01 || (i > N * 0.55 && Math.abs(v.clone().normalize().dot(ax)) > 0.22));
    v.normalize().multiplyScalar(8500); sp.set([v.x, v.y, v.z], i * 3);
    const m = Math.pow(R(), 5.0); ss[i] = 1.1 + m * 3.4; const t = R(); sc.set([0.8 + 0.2 * t, 0.85 + 0.1 * R(), 1.0 - 0.25 * t], i * 3);
  } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('size', new THREE.BufferAttribute(ss, 1)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uPx: { value: 1 }, uDay: U.uDay },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uTime, uPx, uDay;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); float tw = 0.85 + 0.15*sin(uTime*3.0 + position.x*0.01 + position.z*0.013);
        vC = color * tw * smoothstep(-200.0, 900.0, w.y) * min(1.0, size*0.6) * (1.0 - uDay); gl_PointSize = max(1.5, size) * uPx; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vC * a, a);
#include <colorspace_fragment>
      }` }));
  stars.frustumCulled = false; stars.renderOrder = -9; azi.add(stars);
  stars.onBeforeRender = (r) => { stars.material.uniforms.uPx.value = r.xr.isPresenting ? 1.6 : r.getPixelRatio(); };

  // --- moon
  const moonTex = canvasTex(256, 256, (c) => {
    const g = c.createRadialGradient(118, 112, 10, 128, 128, 120); g.addColorStop(0, '#fffdf2'); g.addColorStop(0.85, '#e9e6d6'); g.addColorStop(1, '#cfcab8');
    c.fillStyle = g; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill();
    c.globalAlpha = 0.16; c.fillStyle = '#5c6270'; for (const [x, y, r] of [[95, 90, 34], [140, 80, 26], [160, 120, 30], [110, 150, 22], [80, 130, 16], [150, 165, 18]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.5, 0, 7); c.fill(); }
  });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(95, 40), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, depthWrite: false, toneMapped: false, color: 0xfff8e8 }));
  moon.position.copy(moonGeo).multiplyScalar(8300); moon.lookAt(0, 0, 0); moon.renderOrder = -8; azi.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(190,210,255,0.5)'); g.addColorStop(0.3, 'rgba(120,150,230,0.12)'); g.addColorStop(1, 'rgba(80,110,220,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(1500); halo.position.copy(moon.position).multiplyScalar(0.99); halo.renderOrder = -8; azi.add(halo);

  // --- terrain, water and settlements
  const COMMON = `uniform vec2 uP; uniform float uAlt, uRot; uniform vec3 uMoon; uniform float uTime; ${NOISE}
    vec2 geo(vec2 l){ float c = cos(uRot), s = sin(uRot); return vec2(l.x*c + l.y*s, -l.x*s + l.y*c) * 0.001 + uP; }
    float worley(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(hash(i + g), hash(i + g + 17.3)); vec2 r = g + o - f; m = min(m, dot(r, r)); } return sqrt(m); }
    // Real Earth: NASA night lights + open elevation data for Europe (R = elevation / 20 m, G = lights, B = land). Origin = 45.5 N, 12.5 E.
    uniform sampler2D uGeoT, uDayT, uApT, uConcT, uGrassT; uniform float uDay, uCover; uniform vec3 uSun;
    const vec2 RWA = vec2(-12.665, 0.6525), RWU = vec2(0.6712, -0.7413), RWN = vec2(0.7413, 0.6712);     // Venice LIPZ 04R threshold, runway direction, right-hand normal (km)
    vec2 lonlat(vec2 p){ float lat = 45.5 - p.y/110.57; return vec2(12.5 + p.x/(111.32*cos(radians(lat))), lat); }
    float apFlat(vec2 p){ return 1.0 - smoothstep(4.0, 9.0, length(p - vec2(-11.56, -0.57))); }
    vec3 earth(vec2 p){ float lat = 45.5 - p.y/110.57, lon = 12.5 + p.x/(111.32*cos(radians(lat))); return texture2D(uGeoT, clamp(vec2((lon + 15.0)/60.0, (lat - 30.0)/30.0), 0.001, 0.999)).rgb; }
    float terrainR(vec2 p, int oct){ vec3 e = earth(p); float base = e.r*5100.0, m = fbm(p*0.06, oct), ridge = 1.0 - abs(2.0*fbm(p*0.03 + 40.0, oct) - 1.0);
      return mix(smoothstep(0.3, 0.7, e.b) * (base*(0.62 + 0.8*m*ridge) + 25.0*m + 4.0), 2.1, apFlat(p)); }
    float landR(vec2 p){ return smoothstep(0.35, 0.65, earth(p).b); }
    float townDensity(vec2 p){ float g = earth(p).g; return clamp(pow(g, 7.0)*5.5, 0.0, 1.0) + smoothstep(0.1, 0.5, g)*0.012; }
    #define terrainH terrainR
    #define landMask landR
`;
  const terrain = new THREE.Mesh(polarGrid(84, 128, 400, 430000), new THREE.ShaderMaterial({
    depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `${COMMON} varying vec2 vG; varying float vDist;
      void main(){ vec2 g = geo(position.xz); float r = length(position.xz); float h = terrainH(g, 4);
        vG = g; vDist = r; vec3 p = vec3(position.x, h - uAlt - r*r/12742000.0, position.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `${COMMON} varying vec2 vG; varying float vDist;
      void main(){
        float e = 0.35 + vDist*0.00002; int oct = vDist < 60000.0 ? 5 : 4;
        float h = terrainH(vG, oct), hx = terrainH(vG + vec2(e,0.0), oct), hz = terrainH(vG + vec2(0.0,e), oct);
        vec3 n = normalize(vec3(-(hx-h)/(e*1000.0), 1.0, -(hz-h)/(e*1000.0)));
        float land = landMask(vG); vec3 L = normalize(uMoon);
        float lake = 0.0;
        float dif = max(dot(n, L), 0.0);
        // ground cover: forest, open country with a faint field patchwork, bare rock, snow
        float cover = fbm(vG*0.09 + 4.0, 3), fld = hash(floor(vG*1.3 + vec2(cover*2.0)));
        vec3 ground = mix(vec3(0.005,0.009,0.007), vec3(0.016,0.018,0.014), smoothstep(0.4, 0.62, cover)) * (0.93 + 0.14*fld*(1.0 - smoothstep(200.0, 700.0, h)));
        ground = mix(ground, vec3(0.03,0.031,0.036), smoothstep(700.0, 2100.0, h));
        ground = mix(ground, vec3(0.21,0.24,0.31), smoothstep(2300.0, 3200.0, h + 600.0*fbm(vG*0.4, 3)) * smoothstep(0.55,0.8,n.y));
        vec3 col = ground * (0.32 + 6.0*dif*dif);
        // settlements: street lights on a fine grid, brighter along arterial roads, mostly sodium orange with some white
        float dens = townDensity(vG) * land;
        float px = (fwidth(vG.x) + fwidth(vG.y)) * 12.0;
        vec2 dc = floor((vG + 1.6*vec2(fbm(vG*0.11 + 3.0, 2), fbm(vG*0.11 + 21.0, 2))) * 0.3); float da = hash(dc) * 1.5708, dca = cos(da), dsa = sin(da);     // each district has its own street direction
        vec2 sg = mat2(dca, dsa, -dsa, dca) * vG + 0.5*vec2(fbm(vG*0.3 + 3.0, 2), fbm(vG*0.3 + 21.0, 2));
        vec2 gp = sg*12.0, cell = floor(gp), f = fract(gp) - 0.5 - (vec2(hash(cell+3.0), hash(cell+5.0)) - 0.5)*0.6;
        vec2 art = abs(fract(sg*vec2(0.7, 1.3) + hash(dc + 4.0)) - 0.5); float blk = hash(floor(sg*vec2(1.4, 2.6)) + dc), blockOn = (0.3 + 0.7*smoothstep(0.08, 0.4, blk)) * (0.6 + 0.4*hash(floor(sg*vec2(2.8, 5.2))));
        float road = 1.0 - smoothstep(0.015, 0.04, min(art.x, art.y));
        float rnd = hash(cell), lit = step(1.0 - clamp(dens*max(0.85*blockOn, 0.9*road), 0.0, 0.97), rnd);
        float fine = exp(-dot(f,f)*34.0) * lit * (0.75 + 0.25*sin(uTime*2.3 + rnd*40.0));
        float avg = dens*(0.26*blockOn + 0.1*road);
        float lights = mix(fine, avg, smoothstep(0.25, 0.9, px));
        vec3 lamp = mix(vec3(1.0,0.56,0.2), vec3(0.86,0.93,1.0), clamp(step(0.8, hash(cell+1.7)) + 0.2*road, 0.0, 1.0));
        // roads between towns: winding lines of sparse lights
        float hw1 = abs(fbm(vG*0.007 + 31.0, 3) - 0.5), hw2 = abs(fbm(vG*0.009 + 57.0, 3) - 0.5);
        float hwy = max(1.0 - smoothstep(0.0, 0.0022, hw1), 1.0 - smoothstep(0.0, 0.0018, hw2)) * smoothstep(0.15, 0.45, earth(vG).g) * land;
        vec2 hc = floor(vG*7.0), hf = fract(vG*7.0) - 0.5; float hl = exp(-dot(hf,hf)*30.0) * step(0.45, hash(hc)) * hwy;
        // the airport: real runway 04R/22L at Venice (3,300 x 45 m), markings and lighting
        vec2 rp = (vG - RWA) * 1000.0; float al = dot(rp, RWU), cr = dot(rp, RWN), acr = abs(cr), fwm = max(fwidth(al), fwidth(cr));
        float onRw = step(0.0, al) * step(al, 3300.0) * step(acr, 22.5), nearAp = step(-1100.0, al) * step(al, 4400.0) * step(acr, 160.0);
        lights *= 1.0 - nearAp; dens *= 1.0 - nearAp;
        col += lamp * lights * 1.1 * (1.0 - uDay) + vec3(1.0,0.72,0.42) * mix(hl, hwy*0.12, smoothstep(0.3, 1.0, px*0.6)) * 1.6;
        col += vec3(0.5,0.27,0.09) * dens * 0.035;                                                   // sky-glow spilling onto the ground around towns
        // water: ocean and lakes take the moon
        vec2 dxy = (vG - uP)*1000.0; vec3 V = normalize(vec3(-dxy.x, uAlt, -dxy.y));
        vec2 wv = vG*6.0 + uTime*0.02; vec3 wn = normalize(vec3((vnoise(wv)-0.5)*0.16 + (vnoise(wv*5.3)-0.5)*0.08, 1.0, (vnoise(wv+31.0)-0.5)*0.16 + (vnoise(wv*5.3+7.0)-0.5)*0.08));
        float sheen = pow(max(dot(wn, normalize(L + V)), 0.0), 140.0);
        vec3 sea = vec3(0.008,0.015,0.03) + vec3(0.6,0.68,0.85) * sheen + vec3(0.02,0.03,0.05)*(0.5 + vnoise(vG*0.7));
        col = mix(sea, col, land * (1.0 - lake));
        // daylight: NASA Blue Marble everywhere, Sentinel-2 at 10 m around the airport
        vec2 ll = lonlat(vG); vec3 dayc = texture2D(uDayT, clamp(vec2((ll.x + 15.0)/60.0, (ll.y - 30.0)/30.0), 0.001, 0.999)).rgb;
        vec2 au = vec2((ll.x - 12.18)/0.35, (ll.y - 45.42)/0.18); float inAp = smoothstep(0.0, 0.06, au.x) * smoothstep(1.0, 0.94, au.x) * smoothstep(0.0, 0.06, au.y) * smoothstep(1.0, 0.94, au.y);
        if (inAp > 0.0) dayc = mix(dayc, texture2D(uApT, au).rgb * 1.15, inAp);
        vec3 S = normalize(uSun); float sdif = max(dot(n, S), 0.0), sun = smoothstep(-0.05, 0.25, S.y);
        dayc *= 0.92 + 0.16*vnoise(vG*900.0) * smoothstep(3000.0, 300.0, vDist);
        { vec2 gm = (vG - RWA) * 1000.0; float nearG = smoothstep(2500.0, 150.0, vDist) * land; if (nearG > 0.0) { vec3 gt = texture2D(uGrassT, gm/38.0).rgb * 0.6 + texture2D(uGrassT, gm/7.3 + 0.37).rgb * 0.4; dayc = mix(dayc, mix(dayc, vec3(0.2,0.26,0.1), 0.45) * (0.5 + gt * 1.5), nearG * 0.85); } }   // photographed ground (Poly Haven, CC0) breaks up the satellite pixels close to the ground
        vec3 dcol = dayc * (0.28 + 1.05*sdif) * mix(vec3(1.0,0.72,0.5), vec3(1.0), sun) * (0.35 + 0.65*sun);
        dcol += (1.0 - land) * vec3(1.0,0.95,0.85) * pow(max(dot(wn, normalize(S + V)), 0.0), 220.0) * 1.5 * sun;
        col = mix(col, dcol, uDay);
        if (onRw > 0.5) { // asphalt and paint
          float mk = step(acr, 0.45) * step(mod(al, 50.0), 30.0) * step(60.0, al) * step(al, 3240.0);                       // centreline
          mk = max(mk, step(21.0, acr) * step(acr, 21.9));                                                                   // edge lines
          mk = max(mk, step(6.0, al) * step(al, 36.0) * step(3.0, acr) * step(mod(acr - 3.0, 3.6), 1.8) * step(acr, 20.0));  // threshold bars
          mk = max(mk, step(3264.0, al) * step(al, 3294.0) * step(3.0, acr) * step(mod(acr - 3.0, 3.6), 1.8) * step(acr, 20.0));
          float tz = step(abs(mod(al - 150.0, 150.0) - 11.0), 11.0) * step(150.0, al) * step(al, 900.0) * step(abs(acr - 9.0), 4.5) * step(mod(acr, 3.0), 1.8); mk = max(mk, tz);
          mk = max(mk, step(abs(al - 400.0), 22.0) * step(abs(acr - 9.0), 4.0));                                              // aiming point
          vec3 asph = vec3(0.045,0.046,0.05) * (0.8 + 0.4*vnoise(rp*0.6)) * (1.0 - 0.45*exp(-acr*acr/30.0)*step(250.0, al)*step(al, 900.0));
          { float cf = smoothstep(4.0, 0.4, fwm); vec3 ct = texture2D(uConcT, vec2(al, cr)/9.0).rgb; asph *= mix(vec3(1.0), 0.35 + ct * 1.9, cf); mk *= mix(1.0, 0.72 + 0.5*ct.g, cf); }   // photographed concrete panels (Poly Haven, CC0) when close
          vec3 rw = mix(asph, vec3(0.75), mk * 0.85);
          col = rw * mix(0.02 + 0.35*max(dot(n, L), 0.0), 0.3 + 0.9*sdif, uDay);
        }
        if (nearAp > 0.5) { // lights: gaussian points widened to at least a pixel so they read from far out
          float sg = max(0.9, fwm*1.3), k = 1.0/(sg*sg), gain = min(1.0, 2.2/(sg*sg)) * 14.0 * (1.0 - 0.75*uDay); vec3 Lc = vec3(0.0);
          float ea = mod(al + 30.0, 60.0) - 30.0, ed = acr - 24.0; float inl = step(-1.0, al) * step(al, 3301.0);
          Lc += mix(vec3(1.0,0.95,0.85), vec3(1.0,0.75,0.2), step(2700.0, al)) * exp(-(ea*ea + ed*ed)*k) * inl;                                  // edge
          float ca = mod(al + 7.5, 15.0) - 7.5; Lc += mix(vec3(1.0,0.97,0.9), vec3(1.0,0.2,0.15), step(3000.0, al)*step(mod(al, 30.0), 15.0)) * exp(-(ca*ca + cr*cr)*k) * inl * 0.6;   // centreline
          float tc = mod(acr + 1.5, 3.0) - 1.5; Lc += vec3(0.1,1.0,0.3) * exp(-((al + 2.0)*(al + 2.0) + tc*tc)*k) * step(acr, 22.6) * 1.2;       // threshold greens
          Lc += vec3(1.0,0.1,0.08) * exp(-((al - 3302.0)*(al - 3302.0) + tc*tc)*k) * step(acr, 22.6) * 1.2;                                       // end reds
          float aa = mod(al + 15.0, 30.0) - 15.0, bc = mod(acr + 0.75, 1.5) - 0.75; Lc += vec3(1.0,0.97,0.9) * exp(-(aa*aa + bc*bc)*k) * step(al, -20.0) * step(-900.0, al) * step(acr, 2.3 + 11.0*step(abs(al + 300.0), 15.0)) * 1.3;  // approach bars
          vec2 pap = RWA + RWU*0.4 - RWN*0.052; float pd = length((uP - pap)*1000.0), ang = degrees(atan(max(uAlt - 7.1, 0.0), max(pd, 1.0)));
          for (int i = 0; i < 4; i++) { float off = -40.0 - 9.0*float(i), thr = 3.5 - 0.33*float(i); vec2 dq = vec2(al - 400.0, cr - off); Lc += mix(vec3(1.0,0.08,0.05), vec3(1.0), step(thr, ang)) * exp(-dot(dq,dq)*k*0.6) * 2.5; }   // PAPI
          col += Lc * gain;
        }
        float fog = 1.0 - exp(-vDist/150000.0); col = mix(col, mix(vec3(0.03,0.046,0.088), vec3(0.5,0.62,0.8), uDay), fog);
        gl_FragColor = vec4(col,1.0);
#include <colorspace_fragment>
      }` }));
  terrain.renderOrder = 91; terrain.frustumCulled = false; world.add(terrain);

  // --- clouds with depth: each cloud layer is a stack of slices through a 3D density field, so towers stand up from the
  // deck and shift against each other as you fly past. Layers drift on their own winds (shear) and slowly evolve.
  const uFl = { value: new THREE.Vector3(0, 0, 0) }, storm = new THREE.Vector2(1e9, 0), uStorm = { value: storm };
  const QUAL = app.Q.get('clouds') === 'low' ? 0.5 : 1;
  const slices = new THREE.Group(); world.add(slices);
  // coverage map for the cruise-level layer: a tiling noise image shared by the shaders and the flight model, so both agree on where the cloud is
  const CN = 256, covData = new Uint8Array(CN * CN * 4), COV_KM = 420;
  { const R2 = rnd(4242), oct = (n) => { const g = Array.from({ length: n * n }, () => R2()); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), at = (a, b) => g[((b % n + n) % n) * n + ((a % n + n) % n)]; return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy; }; };
    const o1 = oct(6), o2 = oct(13), o3 = oct(29);
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const v = 0.55 * o1(i / CN, j / CN) + 0.3 * o2(i / CN, j / CN) + 0.15 * o3(i / CN, j / CN); covData.set([v * 255, v * 255, v * 255, 255], (j * CN + i) * 4); } }
  const covTex = new THREE.DataTexture(covData, CN, CN, THREE.RGBAFormat); covTex.wrapS = covTex.wrapT = THREE.RepeatWrapping; covTex.magFilter = covTex.minFilter = THREE.LinearFilter; covTex.needsUpdate = true;
  const uCovT = { value: covTex }, sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const coverAt = (gx, gz) => { const u = ((gx / COV_KM) % 1 + 1) % 1 * CN - 0.5, v = ((gz / COV_KM) % 1 + 1) % 1 * CN - 0.5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, at = (a, b) => covData[(((b % CN) + CN) % CN * CN + ((a % CN) + CN) % CN) * 4] / 255;
    return U.uCover.value * sst(0.56, 0.7, (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy); };
  const HI0 = 9800, HI1 = 11400;
  if (!app.Q.get('pos')) { let n = 0; while (n++ < 200 && (coverAt(state.px, state.pz) > 0.01 || coverAt(state.px - 60, state.pz - 15) > 0.01)) state.px += 12; }   // start in clear air with cloud some way ahead
  const cloudLayer = (H, o) => {
    const n = Math.max(1, Math.round(o.n * QUAL)), geo = polarGrid(40, 64, 300, o.reach);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: Object.assign({ uH: { value: H + (n > 1 ? k / (n - 1) : 0) * o.thick }, uT: { value: n > 1 ? k / (n - 1) : 0.5 }, uF: { value: o.f }, uCov: { value: new THREE.Vector2(o.c0, o.c1) }, uSeed: { value: o.seed }, uOp: { value: o.op }, uSpread: { value: o.spread }, uGlow: { value: o.glow }, uWind: { value: new THREE.Vector2(...o.wind) }, uIsStorm: { value: o.storm ? 1 : 0 }, uUseTex: { value: o.tex ? 1 : 0 }, uCovT, uFl, uStorm }, U),
        vertexShader: `${COMMON} uniform float uH; varying vec2 vG; varying float vDist;
          void main(){ float r = length(position.xz); vG = geo(position.xz); vDist = r;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, uH - uAlt - r*r/12742000.0, position.z, 1.0); }`,
        fragmentShader: `${COMMON} uniform sampler2D uCovT; uniform float uUseTex; uniform float uH, uT, uF, uSeed, uOp, uSpread, uGlow, uIsStorm; uniform vec2 uCov, uWind, uStorm; uniform vec3 uFl; varying vec2 vG; varying float vDist;
          float dens(vec2 p){ vec2 w = vec2(fbm(p*uF*0.6 + 3.0, 3), fbm(p*uF*0.6 + 17.0, 3)); vec2 q = p*uF + 1.7*w; float b = fbm(q, 5), e = fbm(q*3.3 + 5.0 + uT*1.5, 4), f2 = vnoise(q*11.0 + uT*4.0); return b*0.86 + (e - 0.5)*0.24 + (f2 - 0.5)*0.05 + 0.115; }
          void main(){
            vec2 p = vG + uWind*uTime + uSeed;
            vec2 sd = vG - uStorm; float cover = uIsStorm > 0.5 ? exp(-dot(sd,sd)/(260.0 + 500.0*uT*uT*uT)) : uUseTex > 0.5 ? uCover*smoothstep(0.56, 0.7, texture2D(uCovT, vG/420.0).r) : uCover*smoothstep(uCov.x - (uCover - 1.0)*0.25, uCov.y - (uCover - 1.0)*0.25, fbm(p*0.0085 + 11.0, 3));
            if (cover < 0.02) discard;
            vec2 q = p + (0.05/uF) * vec2(vnoise(p*uF*0.7 + uTime*0.02), vnoise(p*uF*0.7 + 7.0 - uTime*0.02));        // slow billowing
            float d = dens(q), thr = 0.66 - 0.3*cover + uT*uSpread;
            float a = smoothstep(thr, thr + 0.13, d); a *= a;
            if (a < 0.02) discard;
            vec2 ml = normalize(uMoon.xz); float dm = dens(q + ml*(0.045/uF));
            float relief = clamp(0.5 + (d - dm)*6.0, 0.0, 1.2), core = smoothstep(thr, thr + 0.3, d);
            vec3 base = mix(vec3(0.016,0.021,0.04), vec3(0.15,0.17,0.23), uT*uT);                                      // shaded flanks, darker low down
            vec3 col = mix(base, vec3(0.44,0.49,0.6) * (0.55 + 0.45*uT), clamp(relief * (0.35 + 0.65*uT) * (0.6 + 0.4*core), 0.0, 1.0)) * (0.6 + 0.5*uMoon.y);
            col += vec3(0.55,0.3,0.1) * uGlow * townDensity(vG) * landMask(vG) * (1.0 - uT);
            { float sn = smoothstep(-0.05, 0.25, uSun.y); vec2 sl = normalize(uSun.xz + 1e-4); float ds = dens(q + sl*(0.045/uF)); float rl = clamp(0.55 + (d - ds)*6.0, 0.0, 1.2); vec3 dcl = mix(vec3(0.42,0.47,0.56), vec3(1.0), clamp(rl*(0.4 + 0.6*uT), 0.0, 1.0)) * mix(vec3(1.0,0.7,0.5), vec3(1.0), sn) * (0.3 + 0.7*sn); col = mix(col, dcl, uDay); }
            vec2 fd = vG - uFl.xy; col += vec3(0.75,0.8,1.0) * uFl.z * exp(-dot(fd,fd)/700.0) * (0.35 + 0.65*core) * 3.5;
            a *= exp(-vDist/(uH > uAlt ? 220000.0 : 130000.0)) * smoothstep(250.0, 1500.0, vDist) * uOp;
            gl_FragColor = vec4(col, a);
#include <colorspace_fragment>
          }` }));
      m.frustumCulled = false; m.renderOrder = o.order + k * 0.01; (o.keep ? world : slices).add(m);
    }
  };
  cloudLayer(2300, { n: 4, thick: 700, spread: 0.16, reach: 320000, f: 0.085, c0: 0.42, c1: 0.62, seed: 0, op: 0.8, glow: 0.3, wind: [0.004, 0.002], order: -9 });
  cloudLayer(5200, { n: 6, thick: 2600, spread: 0.24, reach: 300000, f: 0.11, c0: 0.44, c1: 0.62, seed: 40, op: 0.82, glow: 0.05, wind: [0.011, -0.003], order: -8 });
  cloudLayer(4000, { n: 7, thick: 7800, spread: 0.2, reach: 300000, f: 0.16, c0: 0, c1: 1, seed: 70, op: 0.9, glow: 0.0, wind: [0, 0], order: -7, storm: true });
  cloudLayer(12600, { n: 1, thick: 0, spread: 0, reach: 260000, f: 0.03, c0: 0.52, c1: 0.8, seed: 90, op: 0.3, glow: 0.0, keep: true, wind: [0.03, 0.012], order: -6 });
  cloudLayer(HI0, { n: 4, thick: HI1 - HI0 - 300, spread: 0.12, reach: 300000, f: 0.2, c0: 0, c1: 1, seed: 0, op: 0.85, glow: 0.0, wind: [0, 0], order: -6.5, tex: true });

  // --- full volume: every pixel marches a ray through the same cloud field in 3D. You can fly into it, through it and out the top.
  const UV = { uCamL: { value: new THREE.Vector3() }, uStrobe: { value: 0 }, uSteps: { value: +(app.Q.get('steps') || 110) }, uCovT, uFl, uStorm };
  const vol = new THREE.Mesh(new THREE.SphereGeometry(8000, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: Object.assign(UV, U),
    vertexShader: `uniform vec3 uCamL; varying vec3 vDir; void main(){ vDir = position - uCamL; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${COMMON} uniform sampler2D uCovT; uniform vec3 uCamL, uFl; uniform vec2 uStorm; uniform float uStrobe, uSteps; varying vec3 vDir;
      float hash3(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
      float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash3(i), hash3(i+vec3(1,0,0)), f.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y), f.z); }
      float gLod = 1.0;   // fine detail fades with distance so far cloud is not under-sampled into speckle
      float fbm3(vec3 p){ float v = 0.5*vn3(p) + 0.25*vn3(p*2.03 + 7.1); if (gLod > 0.05) v += gLod*(0.125*vn3(p*4.1 + 13.7) + 0.0625*vn3(p*8.3 + 3.1)); else v += 0.09; return v; }
      // density at geo position g (km) and altitude (m); hh returns height within the cloud (0 base .. 1 top)
      float cloud(vec2 g, float alt, out float hh){
        float d = 0.0; hh = 0.5;
        vec2 sd = g - uStorm; float s2 = dot(sd, sd);
        if (s2 < 3600.0 && alt > 4000.0 && alt < 11800.0) { float h = (alt - 4000.0)/7800.0, cov = exp(-s2/(260.0 + 500.0*h*h*h)), prof = smoothstep(0.0, 0.08, h)*smoothstep(1.0, 0.75, h);
          d = (fbm3(vec3(g*0.3, alt*0.0004)) - (0.66 - 0.5*cov) - (1.0 - prof)*0.4) * 3.0; hh = h; }
        float y0, y1, F, cov; vec2 w;
        if (alt > 2300.0 && alt < 3000.0) { y0 = 2300.0; y1 = 3000.0; F = 0.34; w = vec2(0.004, 0.002); cov = uCover*smoothstep(0.42 - (uCover - 1.0)*0.25, 0.62 - (uCover - 1.0)*0.25, fbm(g*0.0085 + w*uTime*0.0085 + 11.0, 3)); }
        else if (alt > 5200.0 && alt < 7800.0) { y0 = 5200.0; y1 = 7800.0; F = 0.22; w = vec2(0.011, -0.003); cov = uCover*smoothstep(0.44 - (uCover - 1.0)*0.25, 0.62 - (uCover - 1.0)*0.25, fbm((g + 40.0)*0.0085 + w*uTime*0.0085 + 11.0, 3)); }
        else if (alt > ${HI0}.0 && alt < ${HI1}.0) { y0 = ${HI0}.0; y1 = ${HI1}.0; F = 0.26; w = vec2(0.0); cov = uCover*smoothstep(0.56, 0.7, texture2D(uCovT, g/420.0).r); }
        else return max(d, 0.0);
        if (cov < 0.02) return max(d, 0.0);
        float h = (alt - y0)/(y1 - y0), prof = smoothstep(0.0, 0.12, h)*smoothstep(1.0, 0.45, h);
        vec3 q3 = vec3((g + w*uTime)*F, alt*0.001*F*1.6) + vec3(0.0, 0.0, uTime*0.004); q3.xy += 0.9*vec2(vn3(q3*0.5 + 4.0), vn3(q3*0.5 + 11.0));
        float n = fbm3(q3) - gLod*0.1*(1.0 - vn3(q3*5.5 + 2.0));
        float dd = (n - (0.68 - 0.36*cov) - (1.0 - prof)*0.36) * 1.5;
        if (dd > d) { d = dd; hh = h; }
        return max(d, 0.0);
      }
      void main(){
        vec3 d = normalize(vDir); float alt0 = uAlt + uCamL.y, hz2 = dot(d.xz, d.xz);
        vec2 G0 = geo(uCamL.xz), gd = geo(d.xz*1000.0) - uP; vec3 L = normalize(uDay > 0.5 ? uSun : uMoon); float dayK = mix(1.0, 2.3, uDay);
        float tMax = 260000.0; if (d.y < -0.015) tMax = min(tMax, alt0/(-d.y));
        float T = 1.0; vec3 C = vec3(0.0); float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), t = 20.0 + 60.0*jit;
        for (int i = 0; i < 110; i++) {
          if (float(i) >= uSteps || t > tMax || T < 0.03) break;
          gLod = exp(-t/22000.0); float dt = max(60.0, t*0.05) * (0.9 + 0.2*jit), alt = alt0 + d.y*t + hz2*t*t/12742000.0;
          if (alt < 2300.0 || alt > 11800.0) { if ((alt < 2300.0 && d.y <= 0.0) || (alt > 11800.0 && d.y >= 0.0)) break; t += dt; continue; }
          vec2 g = G0 + gd*(t*0.001); float hh, dens = cloud(g, alt, hh);
          if (dens > 0.003) {
            float h2, dl = cloud(g + L.xz*0.25, alt + L.y*250.0, h2), sh = exp(-dl*3.0) * (0.35 + 0.65*(1.0 - exp(-dens*5.0))) + 0.25*exp(-dens*6.0)*pow(max(dot(d, L), 0.0), 4.0);
            vec3 col = mix(vec3(0.016,0.021,0.04), vec3(0.06,0.072,0.11), hh) + vec3(0.5,0.56,0.7) * sh * (0.3 + 0.7*hh) * (0.6 + 0.5*L.y); col = col * dayK + vec3(0.3,0.34,0.42) * uDay;
            vec2 fd = g - uFl.xy; col += vec3(0.8,0.85,1.0) * uFl.z * exp(-dot(fd,fd)/500.0) * 2.5;
            col += vec3(1.0) * uStrobe * exp(-t/55.0) * 1.6 + vec3(0.25,0.02,0.02) * exp(-t/30.0) * 0.0;
            col = mix(vec3(0.03,0.046,0.088), col, exp(-t/140000.0));
            float a = 1.0 - exp(-dens*min(dt, 900.0)*0.011);
            C += T*a*col; T *= 1.0 - a;
          }
          t += dt;
        }
        float A = 1.0 - T; if (A < 0.004) discard;
        gl_FragColor = vec4(C/A, A);
#include <colorspace_fragment>
      }` }));
  vol.frustumCulled = false; vol.renderOrder = 92; world.add(vol);
  const cloudMode = () => { const q = app.Q.get('clouds'); return q === 'volume' ? 'volume' : q ? 'slices' : (app.renderer.xr.isPresenting ? 'slices' : 'volume'); };
  { const cw = new THREE.Vector3(); let said = false, cin = 0;
    updaters.push((dt, t) => {
      const volume = cloudMode() === 'volume'; vol.visible = volume; slices.visible = !volume;
      app.camera.getWorldPosition(cw); world.updateMatrixWorld(); UV.uCamL.value.copy(world.worldToLocal(cw));
      const ph = t % 1.25; UV.uStrobe.value = state.strobe && (ph < 0.05 || (ph > 0.14 && ph < 0.19)) ? 1 : 0;
      const altm = state.alt * 0.3048, h = (altm - HI0) / (HI1 - HI0), c = coverAt(state.px, state.pz) * sst(0, 0.15, h) * sst(1, 0.6, h);
      cin += (c - cin) * Math.min(1, dt * 1.5); app.cloudIn = cin;
      if (cin > 0.35 && !said) { said = true; emit('msg', 'Flying through cloud. Climb or descend with the altitude knob to get clear of it.'); } if (cin < 0.05) said = false;
    }); app.coverAt = coverAt; }

  // a thunderstorm cell: a real tower of cloud ahead of the track, lit from inside by lightning; the air is rough near it
  { let wait = 6, fl = 0, warned = false;
    updaters.push((dt) => {
      const dist = Math.hypot(storm.x - state.px, storm.y - state.pz);
      if (app.Q.get('storm') && !warned && dist > 1e6) { const v = app.Q.get('storm').split(',').map(Number); storm.set(state.px + v[0], state.pz + v[1]); return; }
      if (dist > 330 && state.stormOn) { const a = (state.hdg + (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 30)) * Math.PI / 180, d = 150 + Math.random() * 110; storm.set(state.px + Math.sin(a) * d, state.pz - Math.cos(a) * d); warned = false; }
      wait -= dt; if (wait <= 0) { wait = 4 + Math.random() * 14; fl = 0.45; const secs = Math.min(9, dist / 12); setTimeout(() => emit('sfx', { name: 'thunder', vol: Math.max(0.05, 0.4 - dist * 0.0022) }), 1000 + secs * 1000); }
      fl = Math.max(0, fl - dt); const e = fl > 0 ? (fl > 0.3 ? 1 : fl > 0.22 ? 0.15 : fl > 0.12 ? 0.8 : fl / 0.12 * 0.4) : 0;
      uFl.value.set(storm.x + Math.sin(wait * 7) * 6, storm.y + Math.cos(wait * 5) * 6, e); app.lightning = e;
      app.stormTurb = Math.max(0, Math.min(0.85, (48 - dist) / 30));
      if (app.stormTurb > 0.15 && !warned) { warned = true; emit('msg', 'Rough air near the storm cell. Turn away with the heading knob to get clear of it.'); if (!state.seatbelt) { state.seatbelt = true; emit('sfx', { name: 'chime', x: 20, vol: 0.9 }); } }
    }); app.storm = storm; }

  // --- flight model (autopilot)
  const D = Math.PI / 180; let turbT = 0, tNext = 90 + Math.random() * 90, tLeft = 0, tDur = 1, autoBelt = false, spell = 0; on('turbulence', () => { tNext = 0; });
  updaters.push((dt, t) => {
    if (state.ap) { state.tas += clamp(251 - state.tas, -1.5 * dt, 1.5 * dt);
    let diff = ((state.hdgSel - state.hdg + 540) % 360) - 180;
    const bankT = clamp(diff * 2.5, -25, 25); state.bank += clamp(bankT - state.bank, -4 * dt, 4 * dt);
    const V = state.tas; state.hdg = (state.hdg + Math.tan(state.bank * D) * 9.81 / V / D * dt + 360) % 360;
    const da = state.altSel - state.alt, vsT = clamp(da * 4, -1800, 1800); state.vs += clamp(vsT - state.vs, -300 * dt, 300 * dt); state.alt += state.vs / 60 * dt;
    }
    const V = state.tas, CG = state.ap ? 1 : Math.cos((state.gamma || 0));
    const psi = state.hdg * D; state.px += Math.sin(psi) * V * CG * dt * 0.001; state.pz -= Math.cos(psi) * V * CG * dt * 0.001;
    turbT += dt; const tb = Math.sin(turbT * 0.31) * 0.12 + Math.sin(turbT * 0.83 + 2) * 0.06, tp = Math.sin(turbT * 0.23 + 1) * 0.08 + Math.sin(turbT * 0.71) * 0.04;
    // light turbulence now and then: seatbelt sign comes on by itself, the world outside shudders, loose things move
    tNext -= dt; if (tNext <= 0 && tLeft <= 0) { tLeft = tDur = 18 + Math.random() * 8; tNext = 150 + Math.random() * 200; if (!state.seatbelt) { state.seatbelt = true; autoBelt = true; emit('sfx', { name: 'chime', x: 20, vol: 0.9 }); } emit('msg', 'Light turbulence. The seatbelt sign is on.'); }
    if (tLeft > 0) { tLeft -= dt; spell = Math.sin(Math.PI * Math.max(0, tLeft) / tDur) ** 0.7; if (tLeft <= 0) { spell = 0; if (autoBelt) { autoBelt = false; state.seatbelt = false; emit('sfx', { name: 'chime', x: 20, vol: 0.7 }); } } }
    state.turb = Math.max(spell, app.stormTurb || 0, 0.45 * (app.cloudIn || 0)) * state.turbScale; if (state.turb < 0.03) state.turb = 0;
    const k = state.turb, tb2 = tb + k * (0.3 * Math.sin(turbT * 5.1) + 0.18 * Math.sin(turbT * 8.7 + 1)), tp2 = tp + k * (0.22 * Math.sin(turbT * 6.3 + 2) + 0.14 * Math.sin(turbT * 10.1));
    // time of day: sun path, daylight level, light entering the cabin
    { const T = state.tod, el = Math.sin((T - 6) / 12 * Math.PI) * 58 * D, az = (90 + (T - 6) / 12 * 180) * D; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      const dl = clamp((el / D + 6) / 14, 0, 1); U.uDay.value = dl * dl * (3 - 2 * dl); moon.material.opacity = halo.material.opacity = 1 - 0.85 * U.uDay.value;
      if (app.setDaylight) app.setDaylight(U.uDay.value, clamp(el / D / 20, 0, 1)); U.uCover.value = state.cover; if (!state.stormOn) storm.set(state.px + 4000, state.pz); }
    world.rotation.set((state.bank + tb2) * D, 0, (state.pitch + state.vs / 900 + tp2) * D);
    world.position.y = Math.sin(turbT * 0.9) * 0.0;
    azi.rotation.y = psi + Math.PI / 2;
    U.uRot.value = -psi - Math.PI / 2; U.uP.value.set(state.px, state.pz); U.uAlt.value = state.alt * 0.3048; U.uTime.value = t;
    const a = -psi - Math.PI / 2; // geo -> local is rotation by -a about y
    U.uMoon.value.set(moonGeo.x, moonGeo.y, moonGeo.z);
  });
  app.world = { world, azi, moonGeo };
}
