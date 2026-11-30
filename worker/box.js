// RING FIGHTER's room rules, no network: two fighters (BLUE, RED) and spectators; the room keeps each fighter's health, judges every hit a page claims and calls the knockout and the next round (the Box Durable Object in door.js is its line)
const HP = 100, HIT_GAP = 150, NEXT_ROUND = 4500, ZONES = ["body", "head"];
const num = (v, lo, hi, d = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const vec = (a, n, r) => (Array.isArray(a) && a.length === n ? a.map(v => num(v, -r, r)) : null);
const pose = p => { if (!p || typeof p !== "object") return null;
  const o = { hPos: vec(p.hPos, 3, 50), hQuat: vec(p.hQuat, 4, 1), lPos: vec(p.lPos, 3, 50), lQuat: vec(p.lQuat, 4, 1), rPos: vec(p.rPos, 3, 50), rQuat: vec(p.rQuat, 4, 1) };
  return Object.values(o).every(Boolean) ? o : null; };

// out(msg, to, not): to one id, or to everyone but `not`; later(fn, ms) returns what cancel takes
class Ring {
  constructor(out, later = (f, ms) => setTimeout(f, ms), cancel = t => clearTimeout(t), now = () => Date.now()) { Object.assign(this, { out, later, cancel, now }); this.players = new Map(); this.active = false; this.timer = null; }
  fighters() { const a = []; for (const p of this.players.values()) if (p.slot >= 0) a.push({ id: p.id, slot: p.slot, hp: p.hp, wins: p.wins }); return a; }
  stop() { if (this.timer != null) { this.cancel(this.timer); this.timer = null; } }
  start() { this.stop(); this.active = true; for (const p of this.players.values()) if (p.slot >= 0) p.hp = HP; this.out({ type: "round_start", players: this.fighters() }); }
  join(id, roomId) {
    const used = this.fighters().map(f => f.slot), slot = !used.includes(0) ? 0 : !used.includes(1) ? 1 : -1, role = slot < 0 ? "spectator" : "fighter";
    this.players.set(id, { id, slot, hp: HP, wins: 0, hitAt: 0 });
    this.out({ type: "init", id, role, slot, roomId, fighters: this.fighters(), roundActive: this.active }, id);
    this.out({ type: "player_joined", id, role, slot, fighters: this.fighters() }, null, id);
    if (this.fighters().length === 2 && !this.active) this.start(); }
  leave(id) {
    const p = this.players.get(id); if (!p) return; this.players.delete(id);
    if (p.slot >= 0) { this.active = false; this.stop(); }
    this.out({ type: "player_left", id, fighters: this.fighters() }); }
  message(id, m) {
    const p = this.players.get(id); if (!p || p.slot < 0 || !m || typeof m !== "object") return;
    if (m.type === "pose") { const ps = pose(m.pose); if (ps) this.out({ type: "pose", id, slot: p.slot, pose: ps }, null, id); return; }
    if (m.type !== "hit" || !this.active) return;
    const t = this.players.get(m.targetId), now = this.now(); if (!t || t.slot < 0 || t === p || now - t.hitAt < HIT_GAP) return;
    t.hitAt = now; const damage = Math.round(num(m.damage, 1, 35, 10)); t.hp = Math.max(0, t.hp - damage);
    this.out({ type: "hit_confirmed", attackerId: id, targetId: t.id, damage, blocked: !!m.blocked, zone: ZONES.includes(m.zone) ? m.zone : "body", hitPos: vec(m.hitPos, 3, 50) || [0, 1.4, 0], targetHp: t.hp });
    if (t.hp > 0) return;
    this.active = false; p.wins++; this.out({ type: "ko", winnerId: id, loserId: t.id, fighters: this.fighters() });
    this.timer = this.later(() => { this.timer = null; if (this.fighters().length === 2) this.start(); }, NEXT_ROUND); }
}
const BOX = { Ring, HP, HIT_GAP, NEXT_ROUND };
export { BOX };
