// STATION's room rules, no network: one station for everyone at its address. The room owns the simulation (src/station/sim.js), steps it by the clock whether or not anyone is aboard, takes the crew's commands and sends everyone its state (the Station Durable Object in door.js is its line and its storage)
import * as SIM from "../src/station/sim.js";
const MAX = 12, RATES = [1, 10, 60], AWAY = 6 * 3600, CREW = [["Okafor", "ops"], ["Lindqvist", "eng"], ["Marek", "eng"], ["Sato", "life"], ["Ibarra", "hab"], ["Devlin", "hab"], ["Brandt", "med"]];
const num = (v, lo, hi, d = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const arg = v => (typeof v === "number" ? (Number.isFinite(v) ? v : 0) : typeof v === "boolean" ? v : typeof v === "string" ? v.slice(0, 40) : null);
const name = n => (typeof n === "string" ? n.replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 16) : "") || "Crew";

// out(msg, to, not): to one id, or to everyone but `not`
class Deck {
  constructor(out, now = () => Date.now(), rnd = Math.random) { Object.assign(this, { out, now, rnd }); this.who = new Map(); this.S = null; this.rate = 1; this.last = now(); this.next = 300; }
  fresh() { const S = SIM.create({ seed: (this.rnd() * 1e9) | 0, wear: true }); CREW.forEach(([n, c], i) => SIM.board(S, "a" + i, c, n)); return S; }
  load(kept) { const ok = kept && kept.S && kept.S.v === 1 && kept.S.orb && kept.S.comp && kept.S.comp.ops && "filter" in kept.S.comp.ops; this.S = ok ? kept.S : this.fresh(); this.last = ok && kept.at ? kept.at : this.now(); for (const id in this.S.crew) if (id[0] === "p") SIM.leave(this.S, id); }
  keep() { return { S: this.S, at: this.last }; }
  snap() { return { ...this.S, log: this.S.log.slice(-60) }; }
  list() { return [...this.who.entries()].map(([id, w]) => ({ id: "p" + id, name: w.name })); }
  // the station runs by the clock: however long since it was last stepped, at the crew's chosen rate; nobody aboard for more than six hours and the rest is let go
  tick() { if (!this.S) this.load(null); const now = this.now(), dt = Math.min(AWAY, Math.max(0, (now - this.last) / 1000 * (this.who.size ? this.rate : 1))); this.last = now; if (dt <= 0) return 0; SIM.step(this.S, dt);
    if (this.who.size) { this.next -= dt; if (this.next <= 0) { this.next = 300 + this.rnd() * 420; SIM.trouble(this.S, this.rnd); } } return dt; }
  state(to) { this.out({ t: "s", S: this.snap(), rate: this.rate, n: this.who.size }, to); }
  join(id, n) { this.tick(); if (this.who.size >= MAX) { this.out({ t: "full" }, id); return false; } const w = { name: name(n), zone: "ops" }; this.who.set(id, w); SIM.board(this.S, "p" + id, "ops", w.name);
    this.out({ t: "hello", me: "p" + id, S: this.snap(), rate: this.rate, who: this.list() }, id); this.out({ t: "who", who: this.list() }, null, id); return true; }
  leave(id) { if (!this.who.delete(id)) return; if (this.S) SIM.leave(this.S, "p" + id); this.out({ t: "who", who: this.list() }); this.out({ t: "gone", id: "p" + id }); if (!this.who.size) this.rate = 1; }
  message(id, m) { const w = this.who.get(id); if (!w || !m || typeof m !== "object") return;
    if (m.t === "cmd") { if (typeof m.id !== "string" || !Object.hasOwn(SIM.CMDS, m.id)) return; this.tick(); const r = SIM.cmd(this.S, m.id, ...(Array.isArray(m.a) ? m.a.slice(0, 4).map(arg) : [])); if (!r.ok) this.out({ t: "no", err: r.err }, id); this.state(); }
    else if (m.t === "pose") { const p = Array.isArray(m.p) && m.p.length === 3 ? m.p.map(v => num(v, -60, 60)) : null; if (!p) return; if (typeof m.zone === "string" && Object.hasOwn(SIM.COMPS, m.zone) && m.zone !== w.zone) { w.zone = m.zone; SIM.move(this.S, "p" + id, m.zone); } this.out({ t: "p", id: "p" + id, name: w.name, p, ry: num(m.ry, -10, 10), h: num(m.h, 0.3, 2.3, 1.7) }, null, id); }
    else if (m.t === "drill") { if (typeof m.k !== "string" || !Object.hasOwn(SIM.DRILLS, m.k)) return; this.tick(); SIM.DRILLS[m.k](this.S, this.rnd); this.state(); }
    else if (m.t === "rate") { if (!RATES.includes(m.n)) return; this.tick(); this.rate = m.n; this.state(); } }
}
export { Deck, MAX, RATES, AWAY };
