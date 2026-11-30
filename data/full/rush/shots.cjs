// scratch: renders data/rush/cars/<id>.glb as loaded (no transform) -> shots/<id>.png (3/4, side, front, top), and sheets of 4
const { chromium } = require('/home/user/thestrangest/node_modules/playwright'), fs = require('fs'), path = require('path'), http = require('http'), sharp = require('/home/user/thestrangest/node_modules/sharp');
const ROOT = '/home/user/thestrangest', W = +process.env.W || 400, H = +process.env.H || 250;
const PAGE = `<canvas id=c width=${W} height=${H}></canvas><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});r.setSize(${W},${H},false);r.toneMapping=THREE.ACESFilmicToneMapping;
window.shoot=async(url)=>{const s=new THREE.Scene();s.background=new THREE.Color(0x8c8c8c);s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.6;
 s.add(new THREE.HemisphereLight(0xffffff,0x444444,1.2));const d=new THREE.DirectionalLight(0xffffff,2.2);d.position.set(3,6,-4);s.add(d);
 const g=new THREE.GridHelper(12,12,0x333333,0x777777);s.add(g);const nose=new THREE.Mesh(new THREE.BoxGeometry(.25,.02,.6),new THREE.MeshBasicMaterial({color:0xff0000}));nose.position.set(0,.01,-3.4);s.add(nose);
 const gl=await new GLTFLoader().loadAsync(url);s.add(gl.scene);const b=new THREE.Box3().setFromObject(gl.scene),sz=b.getSize(new THREE.Vector3()),ce=b.getCenter(new THREE.Vector3());
 const out=[];const R=Math.max(sz.z,sz.x,2)*.62,a=${W}/${H};
 const shot=(cam)=>{r.render(s,cam);out.push(r.domElement.toDataURL('image/png'));};const turn=(on)=>gl.scene.traverse(n=>{if(/^wheel_/.test(n.name)){n.rotation.order='YXZ';n.rotation.x=on?1.1:0;n.rotation.y=on&&/_f/.test(n.name)?-.3:0;}});turn(1);
 const p=new THREE.PerspectiveCamera(32,a,.1,200);p.position.set(sz.z*.9,sz.z*.45,-sz.z*1.15);p.lookAt(0,sz.y*.4,0);shot(p);
 const p2=new THREE.PerspectiveCamera(32,a,.1,200);p2.position.set(-sz.z*.9,sz.z*.35,sz.z*1.15);p2.lookAt(0,sz.y*.4,0);shot(p2);turn(0);
 const o=(pos,up)=>{const c=new THREE.OrthographicCamera(-R*1.15,R*1.15,R*1.15/a,-R*1.15/a,.1,200);c.position.copy(pos);c.up.copy(up);c.lookAt(0,pos.y>50?0:R*.5,0);if(pos.y<50)c.position.y=R*.5;return c;};
 shot(o(new THREE.Vector3(50,R*.5,0),new THREE.Vector3(0,1,0)));shot(o(new THREE.Vector3(0,R*.5,-50),new THREE.Vector3(0,1,0)));{const c=o(new THREE.Vector3(0,100,0),new THREE.Vector3(0,0,-1));const k=Math.max(1,sz.z*1.1/(2*R*1.15/a));c.left*=k;c.right*=k;c.top*=k;c.bottom*=k;c.updateProjectionMatrix();shot(c);}
 let names=[];gl.scene.traverse(n=>names.push(n.name));return{out,size:sz.toArray(),min:b.min.toArray(),names};};window.ready=1;</script>`;
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/_p.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); } const f = path.join(ROOT, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': /\.m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let ids = process.argv.slice(2).filter(a=>!a.startsWith('--')); const sheet = process.argv.find(a => a.startsWith('--sheet='));
  if (!ids.length) ids = fs.readdirSync(ROOT + '/data/rush/cars').filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4));
  const strips = [];
  for (const id of ids) { const pg = await b.newPage(); pg.on('pageerror', e => console.log(id, e.message)); await pg.goto('http://127.0.0.1:' + srv.address().port + '/_p.html'); await pg.waitForFunction(() => window.ready);
    const r = await pg.evaluate(u => shoot(u), '/data/rush/cars/' + id + '.glb').catch(e => console.log(id, 'FAILED', e.message.slice(0, 200))); await pg.close(); if (!r) continue;
    const comp = r.out.map((d, i) => ({ input: Buffer.from(d.split(',')[1], 'base64'), left: i * W, top: 0 })); comp.push({ input: Buffer.from(`<svg width="${W}" height="22"><rect width="100%" height="100%" fill="#000"/><text x="4" y="16" font-size="15" font-family="sans-serif" fill="#fff">${id}  ${r.size.map(v => v.toFixed(2)).join(' x ')}</text></svg>`), left: 0, top: 0 });
    const strip = await sharp({ create: { width: W * 5, height: H, channels: 3, background: '#000' } }).composite(comp).png().toBuffer(); fs.writeFileSync(__dirname + '/shots/' + id + '.png', strip); strips.push(strip); console.log(id, r.size.map(v => v.toFixed(2)).join(' x '), 'minY', r.min[1].toFixed(3)); }
  if (sheet) for (let i = 0; i * 4 < strips.length; i++) await sharp({ create: { width: W * 5, height: H * 4, channels: 3, background: '#000' } }).composite(strips.slice(i * 4, i * 4 + 4).map((s, k) => ({ input: s, left: 0, top: k * H }))).jpeg({ quality: 82 }).toFile(__dirname + '/shots/' + sheet.slice(8) + i + '.jpg');
  await b.close(); srv.close();
})();
