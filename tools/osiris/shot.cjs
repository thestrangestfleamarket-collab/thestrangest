// node shot.cjs out.png t1 t2 ...   (a sheet of stills)
const{chromium}=require('playwright');const fs=require('fs');
(async()=>{const[pre,...ts]=process.argv.slice(2);const b=await chromium.launch({args:['--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('console',m=>m.text().includes('ReadPixels')||console.log(m.text()));p.on('pageerror',e=>console.log('ERR',e.stack));await p.goto('file://'+__dirname+'/page.html');
await p.evaluate(async()=>{await document.fonts.load('40px Glyph','𓊨');await document.fonts.load('40px Caption')});
for(const t of ts){const s=Date.now();const d=await p.evaluate(t=>{draw(t);return cv.toDataURL('image/jpeg',.92)},+t);fs.writeFileSync(`${pre}-${t}.jpg`,Buffer.from(d.split(',')[1],'base64'));console.log(t,Date.now()-s,'ms')}await b.close()})()
