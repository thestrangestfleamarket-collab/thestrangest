// CINDERWAR: the two sides, their units and buildings as data (a unit or building is a row; a side's own numbers are in `side`)
const WAR = { HALF: 44, N: 88, TICK: 1 / 30, CAP: 70, NEAR: 15 };
const SIDES = [
  { key: 'watch', name: 'The Watch', hex: '#6fb0ff', ring: [.5, 1.1, 2.4] },
  { key: 'horde', name: 'The Horde', hex: '#ff6a48', ring: [2.4, .6, .3] },
];
const UNITS = {
  worker: { name: ['Peasant', 'Thrall'], from: 'keep', cost: 50, time: 8, hp: 45, spd: 2.5, dmg: 3, rate: 1.2, range: 0, rad: .3, carry: 10, mineT: 2.2, tip: 'Digs gold and carries it home.' },
  sword: { name: ['Footman', 'Skeleton'], from: 'barracks', cost: 60, time: 9, hp: 100, spd: 2.4, dmg: 10, rate: 1.0, range: 0, rad: .32, tip: 'Cheap and steady in a melee.' },
  archer: { name: ['Archer', 'Bone archer'], from: 'barracks', cost: 75, time: 11, hp: 55, spd: 2.4, dmg: 9, rate: 1.5, range: 6.5, rad: .3, proj: 'arrow', tip: 'Shoots from range. Frail up close.' },
  knight: { name: ['Knight', 'Ogre'], from: 'hall', cost: 150, time: 17, hp: 270, spd: 2.7, dmg: 24, rate: 1.3, range: 0, rad: .42, tip: 'Heavy, hard to stop.' },
  siege: {
    name: ['Bombard', 'Golem'], from: 'hall', cost: 220, time: 24, rad: .55, tip: 'Breaks walls and keeps.',
    side: [{ hp: 180, spd: 1.5, dmg: 46, rate: 3.2, range: 9.5, minRange: 2.5, splash: 1.9, bld: 2.6, proj: 'shell' }, { hp: 460, spd: 1.5, dmg: 15, rate: 1.8, range: 0, bld: 7 }],
  },
};
const UNIT_KEYS = ['worker', 'sword', 'archer', 'knight', 'siege'];
const BUILDS = {
  keep: { name: ['Keep', 'Black keep'], size: 5, cost: 0, time: 0, hp: 2600, drop: true, trains: ['worker'], dmg: 12, rate: 1.1, range: 8, proj: 'arrow', tip: 'Lose it and the war is lost.' },
  barracks: { name: ['Barracks', 'Bone pit'], size: 3, cost: 150, time: 18, hp: 850, trains: ['sword', 'archer'], tip: 'Trains footmen and archers.' },
  hall: { name: ['War hall', 'Forge'], size: 4, cost: 260, time: 28, hp: 1100, trains: ['knight', 'siege'], needs: 'barracks', tip: 'Trains knights and siege.' },
  tower: { name: ['Watchtower', 'Spike tower'], size: 2, cost: 120, time: 14, hp: 520, dmg: 12, rate: .85, range: 8.5, proj: 'arrow', needs: 'barracks', tip: 'Shoots anything that comes near.' },
  depot: { name: ['Storehouse', 'Hoard'], size: 3, cost: 110, time: 12, hp: 600, drop: true, tip: 'A second place to bring gold.' },
};
const BUILD_KEYS = ['barracks', 'hall', 'tower', 'depot'];
const DEFS = [{}, {}];
for (let s = 0; s < 2; s++) {
  for (const k in UNITS) { const d = UNITS[k]; DEFS[s][k] = Object.assign({ key: k, unit: true, bld: 1, minRange: 0, splash: 0 }, d, d.side ? d.side[s] : null, { name: d.name[s] }); }
  for (const k in BUILDS) { const d = BUILDS[k]; DEFS[s][k] = Object.assign({ key: k, unit: false }, d, { name: d.name[s] }); }
}
