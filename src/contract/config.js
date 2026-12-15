// CONTRACT: the match's numbers and the harbour's points, the same file on every page
export const GAME = {
  duration: 360,       // the target wins if alive when this runs out
  hp: { target: 150, hitman: 100 },
  dmg: { head: 100, body: 34, legs: 22 },
  mag: 12, reload: 1.6, cooldown: 0.24, range: 120,
  walk: 2.2, run: 4.6, crouch: 1.1, vrSpeed: 2.6,
  stun: 5, takedownCd: 25, use: 1.8,
};
export const BOUNDS = { x0: -41, x1: 41, z0: -29.4, z1: 36.5 };
export const SWITCH = { x: 13.2, z: 24.6, label: 'the breaker in the guard hut' };
export const TARGET_SPAWNS = [{ x: -24, z: -16, ry: Math.PI }, { x: 24, z: -16, ry: Math.PI }, { x: 11, z: 23, ry: Math.PI }];
export const HITMAN_SPAWNS = [{ x: -2.5, z: 33, ry: Math.PI }, { x: 2.5, z: 33, ry: Math.PI }];
export const AV = { target: 'Security_Male_01', hitman: ['Business_Male_01', 'Business_Male_05'] };
