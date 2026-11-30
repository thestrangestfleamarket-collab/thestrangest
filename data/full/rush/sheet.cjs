const fs=require('fs'),sharp=require('/home/user/thestrangest/node_modules/sharp'),{execFileSync}=require('child_process');
const C=JSON.parse(fs.readFileSync(process.argv[2]||'cands.json')),from=+process.argv[3]||0,to=+process.argv[4]||240,pre=process.argv[5]||'s';
(async()=>{const L=C.slice(from,to);
 fs.writeFileSync('th/urls.txt',L.filter(c=>c.th&&!fs.existsSync('th/'+c.uid+'.jpg')).map(c=>`url = "${c.th}"\noutput = "th/${c.uid}.jpg"`).join('\n'));
 try{execFileSync('curl',['-sS','-Z','--parallel-max','12','-K','th/urls.txt'],{stdio:'ignore'});}catch(e){}
 const W=256,H=144,cols=6,rows=7,per=cols*rows;
 for(let s=0;s*per<L.length;s++){const comp=[];for(let i=0;i<per&&s*per+i<L.length;i++){const c=L[s*per+i],n=from+s*per+i,f='th/'+c.uid+'.jpg';const x=(i%cols)*W,y=Math.floor(i/cols)*(H+16);
   if(fs.existsSync(f)&&fs.statSync(f).size>200)try{comp.push({input:await sharp(f).resize(W,H,{fit:'cover'}).toBuffer(),left:x,top:y});}catch(e){}
   const t=(n+' '+Math.round(c.fc/1000)+'k '+c.name).replace(/[<&>]/g,'').slice(0,38);comp.push({input:Buffer.from(`<svg width="${W}" height="16"><rect width="100%" height="100%" fill="#000"/><text x="2" y="12" font-size="12" font-family="sans-serif" fill="#fff">${t}</text></svg>`),left:x,top:y+H});}
  await sharp({create:{width:W*cols,height:(H+16)*rows,channels:3,background:'#333'}}).composite(comp).jpeg({quality:80}).toFile(`sheets/${pre}${s}.jpg`);}
})();
