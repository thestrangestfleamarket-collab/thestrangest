// CONTRACT: a target in a night harbour against two hitmen, three players, one life each; the page: loading, the renderer and its shadows, the lobby by a room code, the loop, ENTER VR for the hitmen
import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { World } from './world.js';
import { Net } from './net.js';
import { HostGame } from './host.js';
import { ClientGame } from './game.js';
import { HUD } from './hud.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation?.(1);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 600);
scene.add(camera);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const net = new Net(), input = new Input(renderer.domElement), hud = new HUD(), audio = new Sfx();
const ctx = { renderer, scene, camera, net, input, hud, audio, world: null };
let world = null, game = null, host = null, lobby = [], inMatch = false;

// ---------- lobby, on the host ----------
function assignRole(want, id) {
  const others = lobby.filter((p) => p.id !== id), tTaken = others.some((p) => p.role === 'target'), hm = others.filter((p) => p.role === 'hitman').length;
  if (want === 'target' && !tTaken) return 'target';
  if (hm < 2) return 'hitman';
  return tTaken ? null : 'target';
}
const pushLobby = () => net.broadcast({ t: 'lobby', players: lobby, inMatch });
function onHostMsg(from, m) {
  if (m.t === 'hello') {
    if (inMatch) { net.sendTo(from, { t: 'reject', reason: 'A match is on. Try again when it ends.' }); return net.kick(from); }
    const role = assignRole(m.role, from);
    if (!role) { net.sendTo(from, { t: 'reject', reason: 'The room is full: one target and two hitmen.' }); return net.kick(from); }
    lobby.push({ id: from, name: String(m.name || 'Player').replace(/[<>&"]/g, '').slice(0, 16) || 'Player', role }); pushLobby();
  } else if (m.t === 'role') { const p = lobby.find((q) => q.id === from); if (p && !inMatch) { const r = assignRole(m.role, from); if (r) p.role = r; pushLobby(); } }
  else if (m.t === 'bye') { lobby = lobby.filter((p) => p.id !== from); host?.onMsg(from, m); pushLobby(); }
  else host?.onMsg(from, m);
}
function startMatch() {
  if (!lobby.some((p) => p.role === 'target') || !lobby.some((p) => p.role === 'hitman')) return err('A match needs the target and at least one hitman.');
  inMatch = true; host = new HostGame(net, world, lobby); net.broadcast(host.startMsg()); pushLobby();
}

// ---------- every page ----------
function onClientMsg(m) {
  if (m.t === 'lobby') { lobby = m.players; renderLobby(); }
  else if (m.t === 'reject') err(m.reason);
  else if (m.t === 'start') { $('menu').style.display = 'none'; $('end').style.display = 'none'; game.begin(m, net.id); vrButton(game.role === 'hitman'); }
  else game.onMsg(m);
}
ctx.onEnd = (m, won) => {
  if (document.pointerLockElement) document.exitPointerLock();
  $('end').style.display = 'flex'; $('end-title').textContent = won ? 'CONTRACT ' + (game.role === 'target' ? 'SURVIVED' : 'COMPLETE') : 'CONTRACT ' + (game.role === 'target' ? 'FULFILLED' : 'FAILED');
  $('end-title').style.color = won ? '#7dff9a' : '#ff6a50';
  $('end-reason').textContent = `${m.winner === 'target' ? 'The target wins' : 'The hitmen win'}: ${m.reason}`;
  $('again').style.display = net.isHost ? 'inline-block' : 'none'; $('end-wait').style.display = net.isHost ? 'none' : 'block';
};
$('again').onclick = () => { inMatch = false; host = null; startMatch(); };
$('leave').onclick = () => location.reload();

const code4 = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
const myRole = () => document.querySelector('input[name=role]:checked').value;
function err(t) { $('err').textContent = t || ''; }
const qs = new URLSearchParams(location.search);
$('name').value = localStorage.getItem('contract-name') || '';
if (qs.get('room')) $('code').value = qs.get('room');
if (qs.has('local')) $('local').checked = true;
if (qs.get('role') === 'hitman') document.querySelector('input[value=hitman]').checked = true;

async function connect(asHost) {
  err(''); localStorage.setItem('contract-name', $('name').value.trim());
  const local = $('local').checked, code = asHost ? code4() : $('code').value.trim().toUpperCase();
  if (!asHost && code.length !== 4) return err('Enter the four-letter room code.');
  $('connect').style.display = 'none'; $('status').textContent = asHost ? 'Opening a room…' : 'Joining…';
  net.onClient = onClientMsg;
  net.onDisconnect = () => { $('end').style.display = 'flex'; $('end-title').textContent = 'DISCONNECTED'; $('end-reason').textContent = 'The host left.'; $('again').style.display = 'none'; $('end-wait').style.display = 'none'; };
  try { if (asHost) { net.onHost = onHostMsg; await net.host(code, local); addEventListener('beforeunload', () => net.closeRoom()); } else await net.join(code, local); }
  catch (e) { $('connect').style.display = 'block'; $('status').textContent = ''; return err(e.message); }
  $('room').style.display = 'block'; $('room-code').textContent = code;
  const link = `${location.origin}${location.pathname}?room=${code}${local ? '&local' : ''}`; $('link').textContent = link; $('link').href = link; $('status').textContent = '';
  net.toHost({ t: 'hello', name: $('name').value.trim() || 'Agent ' + (10 + Math.random() * 89 | 0), role: myRole() });
}
function renderLobby() {
  const label = { target: 'Target (screen)', hitman: 'Hitman (headset)' };
  $('players').innerHTML = lobby.map((p) => `<li class="${p.role}">${p.name}${p.id === net.id ? ' (you)' : ''} · ${label[p.role]}</li>`).join('');
  const t = lobby.some((p) => p.role === 'target'), hm = lobby.filter((p) => p.role === 'hitman').length;
  $('hint').textContent = !t ? 'Waiting for the target…' : !hm ? 'Waiting for a hitman…' : `Ready: the target against ${hm === 1 ? 'one hitman' : 'two hitmen'}.`;
  $('start').style.display = net.isHost && !inMatch ? 'inline-block' : 'none'; $('waiting').style.display = net.isHost ? 'none' : 'block';
  const me = lobby.find((p) => p.id === net.id); if (me) document.querySelector(`input[name=role][value=${me.role}]`).checked = true;
}
$('host').onclick = () => connect(true);
$('join').onclick = () => connect(false);
$('start').onclick = () => startMatch();
for (const r of document.querySelectorAll('input[name=role]')) r.onchange = () => { if (net.id) net.toHost({ t: 'role', role: r.value }); };

async function vrButton(show) {
  const b = $('vr'); b.style.display = 'none';
  if (!show || !navigator.xr || !(await navigator.xr.isSessionSupported('immersive-vr').catch(() => false))) return;
  b.style.display = 'block';
  b.onclick = async () => {
    if (renderer.xr.isPresenting) return renderer.xr.getSession().end();
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await renderer.xr.setSession(s); b.textContent = 'EXIT VR'; s.addEventListener('end', () => (b.textContent = 'ENTER VR'));
  };
}

// ---------- start ----------
(async () => {
  try { await loadAssets((f) => { $('bar').style.width = (f * 100).toFixed(0) + '%'; }); }
  catch (e) { $('status').textContent = e.message; return; }
  world = ctx.world = new World(scene, renderer); game = new ClientGame(ctx); audio.start();
  $('loading').style.display = 'none'; $('connect').style.display = 'block';
  window.__contract.ready = true;
})();
let last = performance.now(), elapsed = 0, frames = 0, hostT = performance.now();
// the match runs on real time, not on frames: a slow or hidden page still keeps the clock
setInterval(() => { const n = performance.now(), d = Math.min((n - hostT) / 1000, 1); hostT = n; if (host) host.update(d); }, 25);
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05); last = now; elapsed += dt; const t = elapsed;
  if (world) world.moon.shadow.needsUpdate = (++frames & 1) === 1; // the moon's shadow is drawn every other frame
  if (game?.active) game.update(dt, t);
  else if (world) { camera.position.set(Math.sin(t * 0.04) * 50, 16, 8 + Math.cos(t * 0.04) * 40); camera.lookAt(0, 0, -6); world.update(dt, t); world.shadowsNear(camera.position); }
  input.endFrame();
  if (world) renderer.render(scene, camera);
});
window.__contract = { ready: false, net, renderer, scene, camera, get world() { return world; }, get game() { return game; }, get host() { return host; }, get lobby() { return lobby; },
  stats: () => ({ draws: renderer.info.render.calls, tris: renderer.info.render.triangles, lights: scene.children.filter((o) => o.isLight).length }) };
