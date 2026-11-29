// HALCYON 747's room (the Plane Durable Object): how many may board and what one person may tell the others
const num = (v, a, b) => typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null;
const FS_NUM = ["px", "pz", "alt", "hdg", "bank", "pitch", "vs", "tas", "gamma", "throttle", "flaps", "spoilers", "hdgSel", "altSel", "tod", "cover", "turbScale", "cabinMode", "park"];
const FS_BOOL = ["gear", "onGround", "ap", "stormOn", "seatbelt"];
const SCEN = ["cruise", "takeoff", "approach"];
export const PLANE = {
  MAX: 16,
  // where someone stands, which way they face, sitting or outside, their colour, and (from the pilot flying) the aircraft's state
  clean(s) {
    if (!s || typeof s !== "object" || Array.isArray(s)) return null;
    const out = { st: s.st ? 1 : 0, out: !!s.out, fs: null };
    if (Array.isArray(s.p) && s.p.length === 3) { const p = s.p.map(v => num(v, -100000, 100000)); if (p.every(v => v !== null)) out.p = p; }
    const yw = num(s.yw, -1000, 1000); if (yw !== null) out.yw = yw;
    const hue = num(s.hue, 0, 1); if (hue !== null) out.hue = hue;
    if (s.fs && typeof s.fs === "object" && !Array.isArray(s.fs)) { const f = {};
      for (const k of FS_NUM) { const v = num(s.fs[k], -1e7, 1e7); if (v !== null) f[k] = v; }
      for (const k of FS_BOOL) if (typeof s.fs[k] === "boolean" || typeof s.fs[k] === "number") f[k] = typeof s.fs[k] === "boolean" ? s.fs[k] : num(s.fs[k], -1e7, 1e7);
      if (SCEN.includes(s.fs.scen)) f.scen = s.fs.scen; out.fs = f; }
    return out; } };
