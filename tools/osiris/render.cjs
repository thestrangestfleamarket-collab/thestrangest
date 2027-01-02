// node render.cjs k n : frames k, k+n, k+2n... at 24 a second; a frame already there is kept
const{chromium}=require('playwright');const fs=require('fs');
(async()=>{const k=+process.argv[2],n=+process.argv[3];const b=await chromium.launch({args:['--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack));await p.goto('file://'+__dirname+'/page.html');
await p.evaluate(async()=>{await document.fonts.load('40px Glyph','𓊨');await document.fonts.load('40px Caption')});
for(let i=k;i<2880;i+=n){const f=`${process.argv[4]||'f'}/${String(i).padStart(4,'0')}.jpg`;if(fs.existsSync(f))continue;const d=await p.evaluate(t=>{draw(t);return cv.toDataURL('image/jpeg',.95)},i/24);fs.writeFileSync(f+'.tmp',Buffer.from(d.split(',')[1],'base64'));fs.renameSync(f+'.tmp',f)}await b.close();console.log('done',k)})()
