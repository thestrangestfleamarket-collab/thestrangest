// THE VOICE CHECK: node tests/flybot.cjs [dist/market.html]. worker/flybot.js with a stand-in for Claude (no network, no key): a question and its answer, the memory, the day's limit, a refusal, a bad key. With the page: it starts without PIP, the companion drone (removed 29 Dec 2026).
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=flybot::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const fake = replies => { const sent = []; return { sent, messages: { create: async q => { sent.push(JSON.parse(JSON.stringify(q))); const r = replies.shift(); if (r instanceof Error) throw r; return r; } } }; };
const mem = () => { let v = null; return { get: async () => v && JSON.parse(JSON.stringify(v)), put: async x => { v = JSON.parse(JSON.stringify(x)); return true; }, peek: () => v }; };
(async () => {
  const { FLYBOT } = await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'flybot.js')).href);
  const M = { ask: FLYBOT.voice('You are ROSA, a regular.', 'ROSA') };
  const S = mem(), C = fake([
    { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'That bright one is **Jupiter**.' }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Four big ones.' }] },
    { stop_reason: 'refusal', content: [] }]);
  const a = await M.ask({}, S, { say: 'what is that bright star?', name: 'ROSA', state: 'the player is near THE PARK' }, C);
  ok(a.say === 'That bright one is Jupiter.' && a.left === FLYBOT.DAY - 1, 'a question is answered in plain words (' + a.say + ')');
  const q = C.sent[0];
  ok(q.model === 'claude-haiku-5-5' && !q.fallbacks && q.system[0].cache_control && /ROSA asks: what is that bright star\?/.test(q.messages[0].content) && /near THE PARK/.test(q.messages[0].content), 'Claude gets the question, who asked and where they are; who they are is cached');
  await M.ask({}, S, { say: 'how many moons?', name: 'ROSA' }, C);
  ok(C.sent[1].messages.length === 3 && C.sent[1].messages[1].content === 'That bright one is Jupiter.' && !/near THE PARK/.test(C.sent[1].messages[0].content), 'it remembers the talk (words only)');
  ok((await M.ask({}, S, { say: 'x' }, C)).say === "I can't help with that one.", 'a refusal is said plainly');
  const L = mem(); await L.put({ hist: [], day: new Date().toISOString().slice(0, 10), n: 3 });
  const lim = await M.ask({ BOT_DAILY: '3' }, L, { say: 'one more?' }, fake([]));
  ok(lim.why && /3 questions today/.test(lim.why), 'the day\'s limit stops it (' + lim.why + ')');
  const E = mem(), bad = await M.ask({}, E, { say: 'hi' }, fake([new Error('down')]));
  ok(bad.why === 'Claude could not be reached' && !E.peek(), 'a failed call says why and counts nothing');
  ok((await M.ask({}, E, { say: '  ' }, fake([]))).why === 'nothing to answer', 'an empty question is not sent');

  const page = process.argv[2] || 'dist/market.html';
  if (fs.existsSync(page)) {
    const { chromium } = require('playwright');
    const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const pg = await b.newPage({ viewport: { width: 960, height: 600 } }), errs = [];
    pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
    await pg.goto('file://' + path.resolve(page) + '?fresh=1&hour=13&at=49,10', { waitUntil: 'commit' });
    let st = false; for (let i = 0; i < 60 && !st; i++) { await pg.waitForTimeout(3000); st = await pg.evaluate(() => !!window.__started).catch(() => false); }
    ok(st, 'the page starts');
    if (st) {
      await pg.waitForTimeout(2000);
      const r = await pg.evaluate(() => { __dbg.ui(); return { bot: !!ONLINE.bot, row: !!document.querySelector('#dflybot'), pip: __dbg.ui().things.some(t => t.name === 'PIP'), chat: !!document.querySelector('#menu [data-p="chat"]') }; });
      ok(!r.bot && !r.row && !r.pip && r.chat, 'no companion drone: not in the world, not in the menu\'s CHAT (' + JSON.stringify(r) + ')');
    }
    ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await b.close();
  } else console.log('(no page at ' + page + ': the mind only)');
  console.log(fails.length ? fails.length + ' FAILED' : 'all good'); process.exit(fails.length ? 1 : 0);
})();
