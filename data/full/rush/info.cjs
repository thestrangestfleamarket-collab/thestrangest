const fs=require('fs');const S=JSON.parse(fs.readFileSync('short.json'));const only=process.argv.slice(2);
for(const o of S){if(only.length&&!only.some(k=>o.uid.startsWith(k)||String(o.i)===k))continue;const buf=fs.readFileSync('src/'+o.uid+'.glb');const jl=buf.readUInt32LE(12),j=JSON.parse(buf.subarray(20,20+jl).toString());
 let tris=0;for(const n of j.nodes||[])if(n.mesh!==undefined)for(const p of j.meshes[n.mesh].primitives){const a=j.accessors[p.indices!==undefined?p.indices:p.attributes.POSITION];tris+=a.count/3;}
 const names=(j.nodes||[]).map(n=>n.name||'');const wh=names.filter(n=>/wheel|tire|tyre|rim|koleso|roda|rueda/i.test(n));
 console.log(`\n#${o.i} ${o.uid.slice(0,8)} "${o.name}" ${o.user} ${o.lic} ${(buf.length/1e6).toFixed(1)}MB tris=${Math.round(tris)} nodes=${j.nodes.length} meshes=${j.meshes.length} mats=${(j.materials||[]).length} imgs=${(j.images||[]).length} ext=${(j.extensionsUsed||[]).join(',')} skins=${(j.skins||[]).length} anim=${(j.animations||[]).length}`);
 console.log('  mats:',(j.materials||[]).map(m=>m.name).join(', ').slice(0,400));
 console.log('  wheelish:',wh.length,wh.slice(0,14).join(' | ').slice(0,500));
 if(only.length){const pr=(i,d)=>{const n=j.nodes[i];if(d>(+process.env.D||5))return;console.log('   '+'  '.repeat(d)+i+' '+(n.name||'')+(n.mesh!==undefined?' [m'+n.mesh+' '+j.meshes[n.mesh].primitives.map(p=>(j.materials[p.material]||{}).name).join('/')+']':''));(n.children||[]).forEach(c=>pr(c,d+1));};j.scenes[j.scene||0].nodes.forEach(r=>pr(r,0));}
}
