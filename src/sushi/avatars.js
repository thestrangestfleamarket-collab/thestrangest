// the people: Polyfork's, as New Yorkers of 1985 round Market St and the park, and THE MARKET's own people (folk.js) (pf.js, cast.js, data/sushi/cast.json): walking, standing, sitting at the counter, eating
import * as THREE from 'three';
import { makePerson as makeFallback } from './people.js';
import { mat } from './ctx.js';
import { PF, loadCast, pfPerson, hasBody, needBody } from './pf.js';
import { BODIES, CUSTOMERS } from './cast.js';

Object.assign(PF, BODIES);

import { hasFolk, makeFolk, needFolk } from './folk.js';
const BASE = '/sushi-assets/';
const lib = { ready: false, next: (Math.random() * 30) | 0 };
export const avatarsReady = () => lib.ready;

export async function loadAvatars(onProgress = () => { }) {
  try { await loadCast(`${BASE}cast.json`); onProgress(1); lib.ready = true; needBody('carving_chef'); ahead(); } catch (e) { console.warn('the people did not load, using fallback figures:', e); lib.ready = false; }
  return lib.ready;
}

let stickGeo, stickMat;
const stickSet = () => { stickGeo ||= new THREE.CylinderGeometry(0.0028, 0.0018, 0.22, 5).rotateX(Math.PI / 2).translate(0, 0, 0.07); stickMat ||= mat({ color: 0xd8c49a, roughness: 0.6 });
  const g = new THREE.Group(); g.visible = false; for (const s of [-1, 1]) { const m = new THREE.Mesh(stickGeo, stickMat); m.position.x = s * 0.006; m.rotation.y = s * 0.04; g.add(m); } return g; };
// each body is fetched when someone first needs it: is this one here, and a promise of it
export const ready = (style) => (style.startsWith('m:') ? hasFolk(style.slice(2)) : hasBody(style));
export const want = (style) => (style.startsWith('m:') ? needFolk(style.slice(2)) : needBody(style));
// the passers-by come in turn: the next few are kept ready, and whoever is not here yet lets the next one go first
const AHEAD = 3, ahead = () => { for (let i = 0; i < AHEAD; i++) needBody(CUSTOMERS[(lib.next + i) % CUSTOMERS.length]); };
const passer = () => { for (let i = 0; i < CUSTOMERS.length; i++) { const k = CUSTOMERS[(lib.next + i) % CUSTOMERS.length]; if (hasBody(k)) { lib.next += i + 1; return k; } } return null; };
// a person by Polyfork's name (cast.js), or one of the passers-by in turn
export function makePerson(seed, style) {
  if (style && style.startsWith('m:')) { if (hasFolk(style.slice(2))) return makeFolk(style.slice(2), seed); style = 'trucker'; }   // one of THE MARKET's own (folk.js); a stand-in if it did not come
  if (!lib.ready) return makeFallback(seed);
  if (style && !hasBody(style)) { needBody(style); style = null; }   // (not here yet: a passer-by stands in, and it is here for the next time)
  const key = style || passer(); ahead(); if (!key) return makeFallback(seed);
  const sticks = stickSet(), P = pfPerson(key, sticks, { cart: true }); P.seed = seed; P.root.add(sticks); return P;
}
