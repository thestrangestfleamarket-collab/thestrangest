// HALCYON 747 (/plane): a full-size Boeing 747-400 to walk through and fly, for a headset or a screen; this file starts the renderer and each part in turn
import { THREE } from './util.js';
import { state, updaters, emit } from './sys.js';
import { makeMaterials } from './materials.js';
import { buildAirframe } from './airframe.js';
import * as SYS from './sys.js';
import * as lighting from './lighting.js';
import * as cabin from './cabin.js';
import * as cockpit from './cockpit.js';
import * as world from './world.js';
import * as audio from './audio.js';
import * as player from './player.js';
import * as flight from './flight.js';
import * as net from './net.js';
import * as perf from './perf.js';

const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x010206);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 20000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

const M = makeMaterials(renderer);
const air = buildAirframe(M);
M.fin.emissiveMap = M.fin.map; M.wing.emissiveMap = M.wing.map;
scene.add(air.root);
const app = { THREE, scene, camera, rig, renderer, M, air, Q, state };
window.__app = app;
window.__its = SYS.interactables; window.__sys = SYS;

async function boot() {
  for (const [p, m] of Object.entries({ lighting, cabin, cockpit, world, audio, player, flight, net, perf })) {
    try { if (m.init) await m.init(app); } catch (e) { console.error('module failed', p, e && e.stack || e); }
  }
  lighting.buildHeightMap();
  if (Q.get('cam')) { // debug: ?cam=x,y,z,tx,ty,tz[&mode=0..3]
    const v = Q.get('cam').split(',').map(Number); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]);
    if (Q.get('mode')) state.cabinMode = +Q.get('mode');
    if (Q.get('pos')) { const v = Q.get('pos').split(',').map(Number); state.px = v[0]; state.pz = v[1]; }
    if (Q.get('fov')) { camera.fov = +Q.get('fov'); camera.updateProjectionMatrix(); }
    if (Q.get('open')) { const k = Q.get('open').split(','); for (const n in app.cabin.sets) if (k.includes(n) || k.includes('all')) { const st = app.cabin.sets[n]; st.items.forEach((it, i) => st.toggle(i, 1)); } window.__sys.settle(); }
    if (Q.get('mir')) { for (let i = 0; i < 3; i++) for (const u of updaters) u(0.3, i); app.captureMirrors(); }
    if (Q.get('use')) { for (const it of window.__its) if (it.label === Q.get('use')) it.use({}); window.__sys.settle(); }
    $('overlay')?.remove();
  }
  addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  const overlay = $('overlay'), vrBtn = $('vr'), startBtn = $('start');
  startBtn?.addEventListener('click', () => { overlay.classList.add('off'); emit('gesture'); canvas.requestPointerLock?.()?.catch?.(() => { }); });
  if (vrBtn) {
    const ok = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
    if (!ok) { vrBtn.disabled = true; vrBtn.textContent = 'VR not available in this browser'; }
    vrBtn.addEventListener('click', async () => {
      try {
        const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
        renderer.xr.setFramebufferScaleFactor(+(Q.get('scale') || 0.8)); await renderer.xr.setSession(s); overlay.classList.add('off'); emit('gesture');
        s.addEventListener('end', () => { overlay.classList.remove('off'); camera.position.set(0, 1.62, 0); camera.quaternion.identity(); });
      } catch (e) { vrBtn.textContent = 'Could not start VR here. Open this page directly in the headset browser.'; console.warn(e); }
    });
  }
  $('loading')?.remove(); overlay?.classList.add('ready');

  const clock = new THREE.Clock(); let t = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1); t += dt; state.time = t;
    for (const u of updaters) u(dt, t);
    renderer.render(scene, camera);
    window.__frames = (window.__frames || 0) + 1;
  });
}
boot();
