// SKIRMISH TABLE's battlefields as data, shared by the server's rules and the page's picture: the grid, each tile's ground and height, where each side sets out, what stands on it and its light
// A tile's letter names its ground (TERRAIN below); `high` is its level, one digit a tile. Player 2 is player 1 turned half round, so every map reads the same from both seats.

// What ground does, for every unit and every attack (resolved in game.js):
//   solid  nothing stands or walks there
//   wall   a straight strike (the Berserker's axe) stops at it
//   cost   move points to step in (1 where not given)
//   cover  a shot (the Archer's) does this share of its damage to whoever stands there
//   slip   whoever stands there blocks at this share of their block
// `foot` is what a step on it sounds like (the page's; a map's `look.foot` says what its own bare ground is)
export const TERRAIN = {
  '.': { name: 'Grass', foot: 'grass' },
  d: { name: 'Dirt', foot: 'dirt' },
  b: { name: 'Bridge', foot: 'wood' },
  s: { name: 'Shallows', foot: 'water', cost: 2, slip: 0.5, info: 'Two move points to wade in; poor footing halves block.' },
  f: { name: 'Forest', foot: 'leaves', cost: 2, cover: 0.5, info: 'Two move points to enter; arrows do half damage to whoever is inside.' },
  j: { name: 'Jungle', foot: 'leaves', cost: 2, cover: 0.5, info: 'Two move points to push through; arrows do half damage to whoever is inside.' },
  w: { name: 'Deep water', solid: true, info: 'Cannot be crossed.' },
  r: { name: 'Rock', solid: true, wall: true, info: 'Cannot be crossed; stops the axe.' },
  p: { name: 'Pillar', solid: true, wall: true, info: 'Cannot be crossed; stops the axe.' },
  x: { name: 'Ruined wall', solid: true, wall: true, info: 'Cannot be crossed; stops the axe.' },
  i: { name: 'Ice', slip: 0.5, foot: 'ice', info: 'A frozen river bears your weight at walking pace; poor footing halves block.' },
  n: { name: 'Deep snow', cost: 2, foot: 'snow', info: 'Two move points to wade in.' },
  m: { name: 'Giant fungus', cost: 2, cover: 0.5, foot: 'moss', info: 'Two move points to enter; arrows do half damage to whoever is under the caps.' },
  c: { name: 'Crystal', solid: true, wall: true, info: 'Cannot be crossed; stops the axe.' },
  l: { name: 'Lava', solid: true, info: 'Cannot be crossed.' },
  a: { name: 'Ash drift', cost: 2, foot: 'ash', info: 'Two move points to wade in.' },
  k: { name: 'Cinder', foot: 'cinder' },
  v: { name: 'Steam vent', cover: 0.5, foot: 'cinder', info: 'Arrows do half damage to whoever stands in the steam.' },
};
// What is poured or lit on a tile for a while lies over its ground (game.js `ground`): the same properties as above, and
//   burn   whoever stands there when their side's turn ends takes this much, through no armour (nothing, if spells do not touch them)
export const POOLS = {
  fire: { name: 'Burning ground', burn: 6, info: 'Whoever stands here when their turn ends takes 6 damage.' },
  pitch: { name: 'Burning pitch', burn: 6, cost: 2, slip: 0.5, info: 'Whoever stands here when their turn ends takes 6 damage; two move points to enter; poor footing halves block.' },
};
// Height: stepping up a level costs one more move point, two levels at once cannot be climbed,
// and anything that works at range reaches one tile further at targets below it.
export const CLIMB = 1, REACH = 1;

// A map's `look.base` is its bare ground ('grass' where not given, 'flag', 'forest' or 'cave'), `grow` how overgrown its stone is `ivy` whether vines hang on what stands there, `shade` how much of the light what stands on it is in, `place` what is round the table (the hall where not given, 'jungle': jungle.js, 'cavern': cavern.js or 'meadow': meadow.js, with `variant` its kind; a table with a place has no board: its ground lies on the place's); `budget` and `team` are a small table's own points and standing line-up; `mode: 'horde'` a stand against waves of the computer's goblins (game.js `wave`).
export const MAPS = {
  board: {
    name: 'The Green', info: 'Open grass: no ground rules, nine by eleven.',
    cols: 9, rows: 11, zone: 3, look: { place: 'meadow' },
  },
  firebreak: {
    name: 'The Firebreak', info: 'Deep in the cave a channel of lava cuts the field in two: three stone bridges, scorched banks, a steam vent at the middle crossing.',
    cols: 9, rows: 11, zone: 3, look: { base: 'cave', place: 'cavern', shade: 0.5, foot: { '.': 'stone', b: 'stone' } },
    tiles: ['.........', '.........', '.........', '.........', 'kkkkvkkkk', 'lbllbllbl', 'kkkkvkkkk', '.........', '.........', '.........', '.........'],
  },
  hall: {
    name: 'The Pillared Hall', info: 'A ruined hall floor in the jungle and seven broken pillars: nothing passes them, and they stop the axe.',
    cols: 9, rows: 11, zone: 3, look: { base: 'flag', grow: 3, ivy: true, place: 'jungle', foot: { '.': 'stone' } },
    tiles: ['.........', '.........', '.........', '.p..p..p.', '.........', '..p...p..', '.........', '.p..p..p.', '.........', '.........', '.........'],
  },
  ford: {
    name: 'Mirewater Ford', info: 'A slow river across the middle: wade it, or take one of the two dry causeways; brush on each bank, a rock midstream.',
    cols: 9, rows: 11, zone: 3, look: { place: 'meadow', variant: 'river' },
    tiles: ['.........', '.........', '.........', 'ffd...dff', 'ssdsssdss', 'ssdsrsdss', 'ssdsssdss', 'ffd...dff', '.........', '.........', '.........'],
  },
  temple: {
    name: 'The Vinefall Catacomb', info: 'A sunken temple the jungle has taken back: great trees all round, thick growth to push through, vine-hung pillars, walls and rocks round a flooded stair.',
    cols: 9, rows: 11, zone: 3, look: { base: 'forest', ivy: true, place: 'jungle', foot: { '.': 'leaves' } },
    tiles: ['r.......r', 'j.......j', 'rj.....jr', 'jx.j.j.xj', 'rj.p.p.jr', 'xj.sss.jx', 'rj.p.p.jr', 'jx.j.j.xj', 'rj.....jr', 'j.......j', 'r.......r'],
  },
  deep: {
    name: 'Blackwater Deep', info: 'A shelf of rock far underground: boulders, crystals that stop the axe, black water to wade on both flanks, fungus for cover.',
    cols: 9, rows: 11, zone: 3, look: { base: 'cave', place: 'cavern', shade: 0.5, foot: { '.': 'stone' } },
    tiles: ['.........', '.........', 'r.......r', '.m.c.c.m.', '..r...r..', 'sss.c.sss', '..r...r..', '.m.c.c.m.', 'r.......r', '.........', '.........'],
  },
  halls: {
    name: 'Hollowdeep', info: 'A stand against the horde in the great under-hall: goblins come in waves from the far end, each larger than the last, and they move as many. Hold as long as you can.',
    cols: 9, rows: 11, zone: 3, mode: 'horde', look: { base: 'flag', place: 'halls', shade: 0.6, foot: { '.': 'stone' } },
    tiles: ['.........', '.........', '.........', '..p...p..', '.........', 'x.......x', '.........', '..p...p..', '.........', '.........', '.........'],
  },
  pit: {
    name: 'The Pit', info: 'A small table for a short match: seven by seven, twenty points, a fire pit in the middle.',
    cols: 7, rows: 7, zone: 2, budget: 20, look: { place: 'meadow' },
    team: [['bulwark', 3, 5], ['lancer', 2, 5], ['strider', 4, 5], ['slinger', 2, 6], ['mender', 4, 6]],
    tiles: ['.......', '.......', 'x.....x', '...l...', 'x.....x', '.......', '.......'],
  },
};

export const mapOf = id => MAPS[id] || MAPS.board;
export const groundAt = (m, x, y) => TERRAIN[m.tiles ? m.tiles[y][x] : '.'];
export const highAt = (m, x, y) => (m.high ? +m.high[y][x] : 0);
