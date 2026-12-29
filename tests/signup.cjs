// THE SIGN-UP CHECK: node tests/signup.cjs (after a build: dist/door.html). The website's own worker (wrangler dev) against a stand-in for Supabase: anyone makes an account with no invite and is a player; an account from before is let in at login; a banned one is not; a failed join leaves no account; too many tries are refused.
const http=require('http'), fs=require('fs'), path=require('path'), os=require('os'), {spawn}=require('child_process');
const PORT=8811, SB=8812, BASE='http://127.0.0.1:'+PORT; let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c)bad++; };
const users=new Map(), players=new Map(), codes=new Map(); let broke=false, n=0;
const uid=()=>'00000000-0000-4000-8000-'+String(++n).padStart(12,'0'), add=(email,password,o={})=>{ const u={id:uid(),email,password,created_at:'2026-12-29T00:00:00Z',...o}; users.set(u.id,u); return u; };
const srv=http.createServer((q,r)=>{ let b=''; q.on('data',d=>b+=d); q.on('end',()=>{ const u=new URL(q.url,'http://x'), p=u.pathname, J=b?JSON.parse(b):{}, me=users.get((q.headers.authorization||'').replace('Bearer t-','')), svc=q.headers.apikey==='svc';
  const out=(s,o)=>{ r.writeHead(s,{'content-type':'application/json'}); r.end(o===undefined?'':JSON.stringify(o)); };
  if(p==='/auth/v1/admin/users'&&q.method==='POST'){ if(!svc)return out(401,{}); if([...users.values()].some(x=>x.email===J.email))return out(422,{msg:'already registered'}); return out(200,add(J.email,J.password)); }
  if(p.startsWith('/auth/v1/admin/users/')&&q.method==='DELETE'){ if(!svc)return out(401,{}); users.delete(p.split('/').pop()); return out(200,{}); }
  if(p==='/auth/v1/token'){ const x=[...users.values()].find(x=>x.email===J.email&&x.password===J.password); return x?out(200,{access_token:'t-'+x.id,refresh_token:'r'}):out(400,{}); }
  if(p==='/auth/v1/user')return me?out(200,me):out(401,{});
  if(p==='/rest/v1/invite_codes'){ if(!svc)return out(403,{}); if(q.method==='POST'){ codes.set(J.code,J); return out(201); } if(q.method==='DELETE'){ const c=(u.searchParams.get('code')||'').slice(3); if(codes.has(c)&&!codes.get(c).uses)codes.delete(c); return out(204); } }
  if(p==='/rest/v1/rpc/join_beta'){ if(!me||broke)return out(500,{message:'down'}); const c=codes.get(J.invite); if(!c||c.uses>=c.max_uses)return out(400,{message:'invalid or used invite code'}); c.uses++; players.set(me.id,{id:me.id,apt:players.size+201}); return out(200,10011); }
  if(p==='/rest/v1/players')return out(200,me&&players.has(me.id)?[players.get(me.id)]:[]);
  out(404,{}); }); });
(async()=>{
  await new Promise(r=>srv.listen(SB,'127.0.0.1',r));
  const CFG=path.join(__dirname,'..','.signup-wrangler.jsonc'); fs.writeFileSync(CFG,fs.readFileSync(path.join(__dirname,'..','wrangler.jsonc'),'utf8').replace(/^\s*"ai"\s*:\s*\{[^}]*\},?\s*$/m,''));
  const w=spawn('npx',['wrangler','dev','-c',CFG,'--port',String(PORT),'--ip','127.0.0.1','--var','SUPABASE_URL:http://127.0.0.1:'+SB,'--var','SUPABASE_KEY:pub','--var','SUPABASE_SERVICE_KEY:svc','--show-interactive-dev-session=false','--persist-to',fs.mkdtempSync(path.join(os.tmpdir(),'signup-'))],{stdio:['ignore','pipe','pipe'],detached:true,env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
  let log=''; w.stdout.on('data',d=>log+=d); w.stderr.on('data',d=>log+=d); process.on('exit',()=>{ try{ process.kill(-w.pid,'SIGKILL'); }catch(e){} try{ fs.unlinkSync(CFG); }catch(e){} });
  let up=false; for(let i=0;i<90&&!up;i++){ await new Promise(r=>setTimeout(r,1000)); up=await fetch(BASE+'/').then(r=>r.ok).catch(()=>false); }
  if(!up){ console.log('FAIL the worker never started\n'+log.slice(-3000)); process.exit(1); }
  const post=(p,b,ip,t)=>fetch(BASE+p,{method:'POST',headers:{'content-type':'application/json',origin:BASE,'CF-Connecting-IP':ip,...(t?{authorization:'Bearer '+t}:{})},body:JSON.stringify(b||{})}).then(async r=>({s:r.status,...await r.json().catch(()=>({}))}));
  const html=await (await fetch(BASE+'/')).text(); ok(!/invite/i.test(html.replace(/base64,[^)]*/g,''))&&/make an account/.test(html),'the door says MAKE AN ACCOUNT and nothing of an invite');
  const a=await post('/join',{email:'New@Example.com',password:'longenough'},'10.0.0.1'); ok(a.ok&&a.access_token&&players.size===1,'an email and a password make a player, no invite '+JSON.stringify(a).slice(0,120));
  const e=await post('/enter',{},'10.0.0.1',a.access_token); ok(e.ok,'and the game lets them in');
  const pg=await fetch(BASE+'/',{headers:{cookie:'tsfm-pass='+a.access_token}}).then(r=>r.text()); ok(!/make an account/.test(pg),'/ is the game to them, not the door');
  const x=await post('/join',{email:'new@example.com',password:'longenough'},'10.0.0.2'); ok(x.why==='exists','the same email twice is refused ('+x.why+')');
  const s=await post('/join',{email:'b@example.com',password:'short'},'10.0.0.2'); ok(s.why==='short','a short password is refused');
  const old=add('old@example.com','longenough'), o=await post('/enter',{},'10.0.0.3','t-'+old.id); ok(o.ok&&players.has(old.id),'an account that never had an invite is let in at login '+JSON.stringify(o).slice(0,120));
  const c0=codes.size, o2=await post('/enter',{},'10.0.0.3','t-'+old.id); ok(o2.ok&&codes.size===c0,'the next login makes nothing new');
  const bn=add('ban@example.com','longenough',{banned_until:'2099-01-01T00:00:00Z'}), v=await post('/enter',{},'10.0.0.3','t-'+bn.id); ok(v.why==='login'&&!players.has(bn.id),'a banned account stays out');
  broke=true; const u0=users.size, f=await post('/join',{email:'c@example.com',password:'longenough'},'10.0.0.4'); broke=false; ok(!f.ok&&users.size===u0&&![...codes.values()].some(c=>!c.uses),'a join that fails leaves no account and no code ('+f.why+')');
  const T=[]; for(let i=0;i<7;i++)T.push((await post('/join',{email:'x',password:'y'},'10.0.0.5')).s); ok(T.includes(429),'too many tries from one address are refused ('+T.join(' ')+')');
  srv.close(); process.exit(bad?1:0); })();
