// RING FIGHTER: one-on-one VR boxing in a ring for a Quest 3 or a screen (the owner's page, 29 Nov 2026); the ring's room judges the hits (worker/box.js)
import * as THREE from 'three';

class SoundFX {
  constructor() {
    this.ctx = null;
  }
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  punch(heavy = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 170 : 130, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.14);
    gain.gain.setValueAtTime(heavy ? 0.6 : 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }
  block() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.09);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }
  bell() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [660, 990, 1320].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22 / (i + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.45);
    });
  }
}
const sfx = new SoundFX();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b14);
scene.fog = new THREE.FogExp2(0x090b14, 0.045);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Lighting
const hemi = new THREE.HemisphereLight(0xaec6ff, 0x1a1a2e, 0.8);
scene.add(hemi);

const spot = new THREE.SpotLight(0xffffff, 80, 25, Math.PI / 4, 0.5, 1.5);
spot.position.set(0, 7.5, 0);
spot.castShadow = true;
scene.add(spot);

const blueLight = new THREE.PointLight(0x3742fa, 12, 12);
blueLight.position.set(0, 3, 4);
scene.add(blueLight);

const redLight = new THREE.PointLight(0xff4757, 12, 12);
redLight.position.set(0, 3, -4);
scene.add(redLight);

// Boxing Ring Floor & Canvas
const arenaGroup = new THREE.Group();
scene.add(arenaGroup);

const matGeo = new THREE.BoxGeometry(6, 0.4, 6);
const matMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
const ringMat = new THREE.Mesh(matGeo, matMat);
ringMat.position.y = -0.2;
ringMat.receiveShadow = true;
arenaGroup.add(ringMat);

// Outer floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.4;
arenaGroup.add(floor);

// Corner Posts & Ropes
const corners = [
  [-2.85, -2.85, 0xff4757],
  [2.85, -2.85, 0xff4757],
  [-2.85, 2.85, 0x3742fa],
  [2.85, 2.85, 0x3742fa]
];
const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 12);
corners.forEach(([x, z, col]) => {
  const post = new THREE.Mesh(postGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
  post.position.set(x, 0.75, z);
  arenaGroup.add(post);
});

const ropeHeights = [0.45, 0.85, 1.25];
const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
ropeHeights.forEach((y) => {
  const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.7, 8), ropeMat);
  r1.rotation.z = Math.PI / 2;
  r1.position.set(0, y, 2.85);
  arenaGroup.add(r1);

  const r2 = r1.clone();
  r2.position.set(0, y, -2.85);
  arenaGroup.add(r2);

  const r3 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.7, 8), ropeMat);
  r3.rotation.x = Math.PI / 2;
  r3.position.set(2.85, y, 0);
  arenaGroup.add(r3);

  const r4 = r3.clone();
  r4.position.set(-2.85, y, 0);
  arenaGroup.add(r4);
});

const playerRig = new THREE.Group();
scene.add(playerRig);
playerRig.add(camera);

// VR-safe Damage Red Vignette Sphere attached to camera
const damageOverlay = new THREE.Mesh(
  new THREE.SphereGeometry(0.35, 16, 16),
  new THREE.MeshBasicMaterial({
    color: 0xff0000,
    transparent: true,
    opacity: 0,
    side: THREE.BackSide,
    depthTest: false
  })
);
camera.add(damageOverlay);

function createGloveMesh(colorHex) {
  const group = new THREE.Group();
  const main = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 14),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.1 })
  );
  main.scale.set(0.95, 0.9, 1.15);
  group.add(main);

  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.07, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = 0.1;
  group.add(cuff);
  return group;
}

const hands = {
  left: {
    grip: null,
    mesh: createGloveMesh(0x3742fa),
    gamepad: null,
    prevPos: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    speed: 0,
    lastPunchTime: 0
  },
  right: {
    grip: null,
    mesh: createGloveMesh(0x3742fa),
    gamepad: null,
    prevPos: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    speed: 0,
    lastPunchTime: 0
  }
};

// Setup WebXR Controllers & Grips
for (let i = 0; i < 2; i++) {
  const controller = renderer.xr.getController(i);
  const grip = renderer.xr.getControllerGrip(i);
  playerRig.add(controller);
  playerRig.add(grip);

  controller.addEventListener('connected', (e) => {
    const handedness = e.data.handedness;
    if (handedness === 'left' || handedness === 'right') {
      const h = hands[handedness];
      h.grip = grip;
      h.gamepad = e.data.gamepad;
      grip.add(h.mesh);
    }
  });

  controller.addEventListener('disconnected', () => {
    ['left', 'right'].forEach((side) => {
      if (hands[side].grip === grip) {
        grip.remove(hands[side].mesh);
        hands[side].grip = null;
        hands[side].gamepad = null;
      }
    });
  });
}

function pulseHaptics(side, intensity = 0.8, duration = 80) {
  const gp = hands[side]?.gamepad;
  if (gp && gp.hapticActuators && gp.hapticActuators.length > 0) {
    gp.hapticActuators[0].pulse(intensity, duration);
  }
}

const boardCanvas = document.createElement('canvas');
boardCanvas.width = 512;
boardCanvas.height = 160;
const boardCtx = boardCanvas.getContext('2d');
const boardTex = new THREE.CanvasTexture(boardCanvas);
const scoreboardMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2.6, 0.8),
  new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })
);
scoreboardMesh.position.set(0, 2.7, -3.5);
scene.add(scoreboardMesh);

const scoreboardBack = scoreboardMesh.clone();
scoreboardBack.position.set(0, 2.7, 3.5);
scoreboardBack.rotation.y = Math.PI;
scene.add(scoreboardBack);

function updateScoreboard3D(p1Hp, p2Hp, bannerText) {
  const ctx = boardCtx;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 156);

  // Blue HP
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`BLUE: ${p1Hp}`, 24, 34);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 44, 210, 22);
  ctx.fillStyle = '#3742fa';
  ctx.fillRect(24, 44, 210 * (p1Hp / 100), 22);

  // Red HP
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`RED: ${p2Hp}`, 278, 34);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(278, 44, 210, 22);
  ctx.fillStyle = '#ff4757';
  ctx.fillRect(278, 44, 210 * (p2Hp / 100), 22);

  // Center Banner
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(bannerText, 256, 125);
  ctx.textAlign = 'left';

  boardTex.needsUpdate = true;
}

function createOpponentAvatar() {
  const group = new THREE.Group();

  // Head + VR Visor
  const head = new THREE.Group();
  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  head.add(skull);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.08, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 })
  );
  visor.position.set(0, 0.02, -0.11);
  head.add(visor);
  group.add(head);

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.15, 0.55, 14),
    new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.5 })
  );
  group.add(torso);

  // Gloves
  const leftGlove = createGloveMesh(0xff4757);
  const rightGlove = createGloveMesh(0xff4757);
  group.add(leftGlove);
  group.add(rightGlove);

  // Floating Health Bar above head
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide })
  );
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.045),
    new THREE.MeshBasicMaterial({ color: 0x2ed573, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.002;
  hpBg.add(hpFill);
  group.add(hpBg);

  group.visible = false;
  scene.add(group);

  return {
    id: null,
    slot: 1,
    group,
    head,
    torso,
    leftGlove,
    rightGlove,
    hpBg,
    hpFill,
    targetHeadPos: new THREE.Vector3(0, 1.6, -1.5),
    targetHeadQuat: new THREE.Quaternion(),
    targetLPos: new THREE.Vector3(-0.3, 1.3, -1.2),
    targetLQuat: new THREE.Quaternion(),
    targetRPos: new THREE.Vector3(0.3, 1.3, -1.2),
    targetRQuat: new THREE.Quaternion(),
    flashTimer: 0
  };
}
const opponent = createOpponentAvatar();

// Spark Particles
const sparks = [];
const sparkGeo = new THREE.SphereGeometry(0.025, 6, 6);
function spawnSparks(pos, colorHex) {
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(pos);
    scene.add(m);
    sparks.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        Math.random() * 3,
        (Math.random() - 0.5) * 4
      ),
      life: 0.35
    });
  }
}

const keys = {};
let pcYaw = 0;
let pcPitch = 0;
let pcLeftPunch = 0;
let pcRightPunch = 0;
let pcGuard = false;

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') pcGuard = true;
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') pcGuard = false;
});
renderer.domElement.addEventListener('click', () => {
  sfx.init();
  if (!renderer.xr.isPresenting && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
  }
});
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement) {
    pcYaw -= e.movementX * 0.0025;
    pcPitch = Math.max(-1.2, Math.min(1.2, pcPitch - e.movementY * 0.0025));
  }
});
window.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  if (e.button === 0) pcLeftPunch = 1.0;
  if (e.button === 2) pcRightPunch = 1.0;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

let ws = null;
let myId = null;
let myRole = 'spectator';
let mySlot = -1;
let roundActive = false;
let fightersState = { 0: 100, 1: 100 };

const uiStatus = document.getElementById('status-banner');
const uiConn = document.getElementById('conn-info');
const roomInput = document.getElementById('room-input');
const joinBtn = document.getElementById('join-btn');

function updateHUD(banner) {
  const hp0 = fightersState[0] ?? 100;
  const hp1 = fightersState[1] ?? 100;
  document.getElementById('p1-hp').style.width = `${hp0}%`;
  document.getElementById('p1-hp-text').textContent = hp0;
  document.getElementById('p2-hp').style.width = `${hp1}%`;
  document.getElementById('p2-hp-text').textContent = hp1;
  if (banner) uiStatus.textContent = banner;
  updateScoreboard3D(hp0, hp1, banner || uiStatus.textContent);
}

function setCornerColors(slot) {
  const myCol = slot === 0 ? 0x3742fa : 0xff4757;
  const oppCol = slot === 0 ? 0xff4757 : 0x3742fa;
  hands.left.mesh.children[0].material.color.setHex(myCol);
  hands.right.mesh.children[0].material.color.setHex(myCol);
  opponent.torso.material.color.setHex(oppCol);
  opponent.leftGlove.children[0].material.color.setHex(oppCol);
  opponent.rightGlove.children[0].material.color.setHex(oppCol);
}

function spawnAtCorner(slot) {
  if (slot === 0) {
    playerRig.position.set(0, 0, 1.8);
    playerRig.rotation.set(0, 0, 0);
    pcYaw = 0;
  } else if (slot === 1) {
    playerRig.position.set(0, 0, -1.8);
    playerRig.rotation.set(0, Math.PI, 0);
    pcYaw = Math.PI;
  } else {
    playerRig.position.set(3.5, 0.5, 0);
    playerRig.rotation.set(0, Math.PI / 2, 0);
  }
}

function connectToRoom(roomId) {
  roomId = (roomId || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32) || 'public';
  roomInput.value = roomId;
  if (ws) { ws.onclose = null; ws.close(); }
  opponent.group.visible = false;
  opponent.id = null;

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}/parties/box/${roomId}`);

  ws.onopen = () => {
    uiConn.textContent = `Connected to room: "${roomId}"`;
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);

    if (msg.type === 'init') {
      myId = msg.id;
      myRole = msg.role;
      mySlot = msg.slot;
      roundActive = msg.roundActive;

      spawnAtCorner(mySlot);
      if (myRole === 'fighter') {
        setCornerColors(mySlot);
        uiConn.textContent = `Room "${msg.roomId}" | You are ${mySlot === 0 ? 'BLUE' : 'RED'} Corner`;
      } else {
        uiConn.textContent = `Room "${msg.roomId}" | Spectator Mode (Ring full)`;
      }

      syncFighters(msg.fighters);
      if (msg.fighters.length < 2) {
        updateHUD('WAITING FOR OPPONENT...');
      } else {
        updateHUD('FIGHT!');
      }
    }

    if (msg.type === 'player_joined') {
      syncFighters(msg.fighters);
      if (msg.role === 'fighter' && msg.id !== myId) {
        opponent.id = msg.id;
        opponent.slot = msg.slot;
      }
    }

    if (msg.type === 'round_start') {
      roundActive = true;
      syncFighters(msg.players);
      spawnAtCorner(mySlot);
      sfx.bell();
      updateHUD('ROUND START - FIGHT!');
    }

    if (msg.type === 'pose') {
      if (msg.id !== myId) {
        opponent.id = msg.id;
        opponent.slot = msg.slot;
        opponent.group.visible = true;
        const p = msg.pose;
        opponent.targetHeadPos.fromArray(p.hPos);
        opponent.targetHeadQuat.fromArray(p.hQuat);
        opponent.targetLPos.fromArray(p.lPos);
        opponent.targetLQuat.fromArray(p.lQuat);
        opponent.targetRPos.fromArray(p.rPos);
        opponent.targetRQuat.fromArray(p.rQuat);
      }
    }

    if (msg.type === 'hit_confirmed') {
      const targetSlot = msg.targetId === myId ? mySlot : opponent.slot;
      fightersState[targetSlot] = msg.targetHp;
      updateHUD(msg.blocked ? 'BLOCKED!' : (msg.zone === 'head' ? 'HEADSHOT!' : 'HIT!'));

      const sparkPos = new THREE.Vector3().fromArray(msg.hitPos);
      spawnSparks(sparkPos, msg.blocked ? 0x38bdf8 : 0xfbbf24);

      if (msg.blocked) sfx.block();
      else sfx.punch(msg.zone === 'head');

      if (msg.targetId === myId) {
        damageOverlay.material.opacity = msg.blocked ? 0.25 : 0.65;
        pulseHaptics('left', msg.blocked ? 0.4 : 0.9, 120);
        pulseHaptics('right', msg.blocked ? 0.4 : 0.9, 120);
      } else {
        opponent.flashTimer = 0.15;
      }
    }

    if (msg.type === 'ko') {
      roundActive = false;
      syncFighters(msg.fighters);
      sfx.bell();
      const iWon = msg.winnerId === myId;
      updateHUD(myRole === 'fighter' ? (iWon ? 'KNOCKOUT! YOU WIN!' : 'KNOCKOUT! YOU LOSE!') : 'KNOCKOUT!');
    }

    if (msg.type === 'player_left') {
      if (msg.id === opponent.id) {
        opponent.group.visible = false;
        opponent.id = null;
        roundActive = false;
        updateHUD('OPPONENT LEFT - WAITING...');
      }
      syncFighters(msg.fighters);
    }
  };

  ws.onclose = () => {
    uiConn.textContent = 'Disconnected from server.';
  };
}

function syncFighters(fighters) {
  fightersState = { 0: 100, 1: 100 };
  fighters.forEach((f) => {
    fightersState[f.slot] = f.hp;
    if (f.id !== myId) {
      opponent.id = f.id;
      opponent.slot = f.slot;
    }
  });
  updateHUD();
}

const initialRoom = new URLSearchParams(location.search).get('room') || 'public';
roomInput.value = initialRoom;
connectToRoom(initialRoom);

joinBtn.addEventListener('click', () => {
  connectToRoom(roomInput.value.trim());
});

const vrBtn = document.getElementById('vr-btn');
if ('xr' in navigator) {
  navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
    if (supported) {
      vrBtn.disabled = false;
      vrBtn.textContent = 'ENTER VR FIGHT';
      vrBtn.onclick = async () => {
        sfx.init();
        const session = await navigator.xr.requestSession('immersive-vr', {
          optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
        });
        renderer.xr.setSession(session);
      };
    } else {
      vrBtn.textContent = 'VR Not Supported Here (Use PC Mode)';
    }
  });
} else {
  vrBtn.textContent = 'HTTPS Required for Quest WebXR';
}

// Attach desktop virtual gloves to camera when not in VR
const pcLeftGlove = createGloveMesh(0x3742fa);
const pcRightGlove = createGloveMesh(0x3742fa);
camera.add(pcLeftGlove);
camera.add(pcRightGlove);

const clock = new THREE.Clock();
let lastNetSend = 0;

// Scratch vectors to avoid GC stutter
const tmpHeadPos = new THREE.Vector3();
const tmpHeadQuat = new THREE.Quaternion();
const tmpLPos = new THREE.Vector3();
const tmpLQuat = new THREE.Quaternion();
const tmpRPos = new THREE.Vector3();
const tmpRQuat = new THREE.Quaternion();
const tmpDir = new THREE.Vector3();

function clampToRing(pos) {
  pos.x = Math.max(-2.55, Math.min(2.55, pos.x));
  pos.z = Math.max(-2.55, Math.min(2.55, pos.z));
}

function checkPunch(side, handPos, speed, now) {
  if (!roundActive || myRole !== 'fighter' || !opponent.id || !opponent.group.visible) return;
  if (speed < 1.65) return; // Minimum swing velocity (m/s)
  if (now - hands[side].lastPunchTime < 320) return;

  // Check distance to opponent Head or Torso
  const oppHeadPos = opponent.head.position;
  const oppTorsoPos = opponent.torso.position;

  const distHead = handPos.distanceTo(oppHeadPos);
  const distTorso = handPos.distanceTo(oppTorsoPos);

  let zone = null;
  if (distHead < 0.25) zone = 'head';
  else if (distTorso < 0.34) zone = 'body';
  if (!zone) return;

  hands[side].lastPunchTime = now;
  pulseHaptics(side, 1.0, 95);

  // Check if opponent is blocking (either glove close to the hit zone)
  const blockDistL = opponent.leftGlove.position.distanceTo(handPos);
  const blockDistR = opponent.rightGlove.position.distanceTo(handPos);
  const blocked = blockDistL < 0.32 || blockDistR < 0.32;

  let baseDamage = Math.min(26, Math.max(8, speed * (zone === 'head' ? 4.8 : 3.2)));
  if (blocked) baseDamage = Math.max(2, baseDamage * 0.2);

  if (ws.readyState !== 1) return;
  ws.send(JSON.stringify({
    type: 'hit',
    targetId: opponent.id,
    damage: Math.round(baseDamage),
    blocked,
    zone,
    hitPos: handPos.toArray()
  }));
}

renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  const now = performance.now();
  const inVR = renderer.xr.isPresenting;

  pcLeftGlove.visible = !inVR && myRole === 'fighter';
  pcRightGlove.visible = !inVR && myRole === 'fighter';

  // 1. Locomotion (VR Thumbsticks OR PC WASD)
  if (inVR) {
    const leftGp = hands.left.gamepad;
    const rightGp = hands.right.gamepad;

    // Left thumbstick: Move relative to HMD look direction
    if (leftGp && leftGp.axes.length >= 4) {
      const stickX = Math.abs(leftGp.axes[2]) > 0.15 ? leftGp.axes[2] : 0;
      const stickY = Math.abs(leftGp.axes[3]) > 0.15 ? leftGp.axes[3] : 0;
      if (stickX !== 0 || stickY !== 0) {
        camera.getWorldDirection(tmpDir);
        tmpDir.y = 0;
        tmpDir.normalize();
        const rightDir = new THREE.Vector3().crossVectors(tmpDir, new THREE.Vector3(0, 1, 0));
        playerRig.position.addScaledVector(tmpDir, -stickY * 2.2 * dt);
        playerRig.position.addScaledVector(rightDir, stickX * 2.2 * dt);
        if (myRole === 'fighter') clampToRing(playerRig.position);
      }
    }

    // Right thumbstick: Smooth turn
    if (rightGp && rightGp.axes.length >= 3) {
      const turnX = Math.abs(rightGp.axes[2]) > 0.2 ? rightGp.axes[2] : 0;
      if (turnX !== 0) {
        playerRig.rotation.y -= turnX * 2.1 * dt;
      }
    }
  } else {
    // PC Movement
    camera.position.set(0, 1.65, 0);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = pcYaw - playerRig.rotation.y;
    camera.rotation.x = pcPitch;

    const moveFwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
    const moveSide = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
    if (moveFwd !== 0 || moveSide !== 0) {
      camera.getWorldDirection(tmpDir);
      tmpDir.y = 0;
      tmpDir.normalize();
      const rightDir = new THREE.Vector3().crossVectors(tmpDir, new THREE.Vector3(0, 1, 0));
      playerRig.position.addScaledVector(tmpDir, moveFwd * 2.6 * dt);
      playerRig.position.addScaledVector(rightDir, moveSide * 2.6 * dt);
      if (myRole === 'fighter') clampToRing(playerRig.position);
    }

    // PC Virtual Punch Animation
    pcLeftPunch = Math.max(0, pcLeftPunch - dt * 4.5);
    pcRightPunch = Math.max(0, pcRightPunch - dt * 4.5);
    const guardZ = pcGuard ? -0.32 : -0.4;
    const guardY = pcGuard ? -0.05 : -0.22;
    pcLeftGlove.position.set(pcGuard ? -0.13 : -0.24, guardY, guardZ - Math.sin(pcLeftPunch * Math.PI) * 0.55);
    pcRightGlove.position.set(pcGuard ? 0.13 : 0.24, guardY, guardZ - Math.sin(pcRightPunch * Math.PI) * 0.55);
  }

  playerRig.updateMatrixWorld(true);

  // 2. Track World Transforms & Punch Velocities
  camera.getWorldPosition(tmpHeadPos);
  camera.getWorldQuaternion(tmpHeadQuat);

  if (inVR) {
    if (hands.left.grip) {
      hands.left.grip.getWorldPosition(tmpLPos);
      hands.left.grip.getWorldQuaternion(tmpLQuat);
    }
    if (hands.right.grip) {
      hands.right.grip.getWorldPosition(tmpRPos);
      hands.right.grip.getWorldQuaternion(tmpRQuat);
    }
  } else {
    pcLeftGlove.getWorldPosition(tmpLPos);
    pcLeftGlove.getWorldQuaternion(tmpLQuat);
    pcRightGlove.getWorldPosition(tmpRPos);
    pcRightGlove.getWorldQuaternion(tmpRQuat);
  }

  // Compute hand speeds & check hits
  if (dt > 0) {
    hands.left.speed = tmpLPos.distanceTo(hands.left.prevPos) / dt;
    hands.right.speed = tmpRPos.distanceTo(hands.right.prevPos) / dt;
    hands.left.prevPos.copy(tmpLPos);
    hands.right.prevPos.copy(tmpRPos);

    checkPunch('left', tmpLPos, hands.left.speed, now);
    checkPunch('right', tmpRPos, hands.right.speed, now);
  }

  // 3. Send Pose to Multiplayer Server (~45Hz)
  if (ws && ws.readyState === 1 && myRole === 'fighter' && now - lastNetSend > 22) {
    lastNetSend = now;
    ws.send(JSON.stringify({
      type: 'pose',
      pose: {
        hPos: tmpHeadPos.toArray().map((n) => +n.toFixed(3)),
        hQuat: tmpHeadQuat.toArray().map((n) => +n.toFixed(3)),
        lPos: tmpLPos.toArray().map((n) => +n.toFixed(3)),
        lQuat: tmpLQuat.toArray().map((n) => +n.toFixed(3)),
        rPos: tmpRPos.toArray().map((n) => +n.toFixed(3)),
        rQuat: tmpRQuat.toArray().map((n) => +n.toFixed(3))
      }
    }));
  }

  // 4. Interpolate Remote Opponent Avatar
  if (opponent.group.visible) {
    const lerpAmt = Math.min(1, dt * 18);
    opponent.head.position.lerp(opponent.targetHeadPos, lerpAmt);
    opponent.head.quaternion.slerp(opponent.targetHeadQuat, lerpAmt);
    opponent.torso.position.set(opponent.head.position.x, opponent.head.position.y - 0.42, opponent.head.position.z);

    opponent.leftGlove.position.lerp(opponent.targetLPos, lerpAmt);
    opponent.leftGlove.quaternion.slerp(opponent.targetLQuat, lerpAmt);
    opponent.rightGlove.position.lerp(opponent.targetRPos, lerpAmt);
    opponent.rightGlove.quaternion.slerp(opponent.targetRQuat, lerpAmt);

    // Floating HP Bar above opponent
    opponent.hpBg.position.set(opponent.head.position.x, opponent.head.position.y + 0.34, opponent.head.position.z);
    opponent.hpBg.lookAt(tmpHeadPos);
    const oppHp = fightersState[opponent.slot] ?? 100;
    opponent.hpFill.scale.x = Math.max(0.001, oppHp / 100);
    opponent.hpFill.position.x = -0.24 * (1 - oppHp / 100);

    // Hit flash
    if (opponent.flashTimer > 0) {
      opponent.flashTimer -= dt;
      opponent.torso.material.emissive.setHex(0xffffff);
    } else {
      opponent.torso.material.emissive.setHex(0x000000);
    }
  }

  // 5. Fade Damage Vignette & Update Sparks
  if (damageOverlay.material.opacity > 0) {
    damageOverlay.material.opacity = Math.max(0, damageOverlay.material.opacity - dt * 1.8);
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    s.vel.y -= 9.8 * dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.scale.setScalar(Math.max(0.01, s.life / 0.35));
    if (s.life <= 0) {
      scene.remove(s.mesh);
      sparks.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.__box = {
  THREE, renderer, camera, rig: playerRig, hands, opponent,
  get id() { return myId; }, get role() { return myRole; }, get slot() { return mySlot; }, get round() { return roundActive; },
  get hp() { return fightersState; }, get banner() { return uiStatus.textContent; }, get open() { return !!ws && ws.readyState === 1; },
  place(x, z, yaw) { playerRig.position.set(x, 0, z); pcYaw = yaw; pcPitch = 0; },
  punch(side) { if (side === 'left') pcLeftPunch = 1; else pcRightPunch = 1; },
  guard(on) { pcGuard = !!on; }
};
