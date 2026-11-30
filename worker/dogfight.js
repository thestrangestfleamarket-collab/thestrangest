// SPACE ACES' room rules: eight pilots at most, and what one may send the others (the Dogfight Durable Object in door.js relays only what passes here). The one who has been in longest runs the fight and sends its state; the rest send their own ship's pose
const MAX = 8, fin = v => typeof v === "number" && Number.isFinite(v);
const DOG = {
  MAX,
  slot: used => { let s = 0; while (used.includes(s)) s++; return s; },
  clean: m => {
    if (!m || typeof m !== "object") return null;
    if (m.t === "s") return m.s && typeof m.s === "object" && Array.isArray(m.s.S) && m.s.S.length <= 24 && Array.isArray(m.s.sc) ? { t: "s", s: m.s } : null;
    if (m.t === "p") return Array.isArray(m.p) && (m.p.length === 14 || m.p.length === 15) && m.p.every(fin) ? { t: "p", p: m.p.map(v => Math.max(-2000, Math.min(2000, v))) } : null;
    return null; },
};
export { DOG };
