// GIANT's Manhattan as data: the shoreline, the street grid, the parks, how tall each neighbourhood builds, the landmark towers and the bridges (from memory of the map: right to a block or two, not surveyed)
const LAT0 = 40.7484, LON0 = -73.985, C = Math.cos(29 * Math.PI / 180), S = Math.sin(29 * Math.PI / 180);
// a place on the map -> the city's own frame in metres: x across town (east +), z down town (+); 5th Avenue is x = 0, 34th Street z = 0
export const at = (lat, lon) => { const e = (lon - LON0) * 84330, n = (lat - LAT0) * 111320; return [e * C - n * S, -e * S - n * C]; };
export const GRID = 29 * Math.PI / 180, PITCH = 80.4;
export const streetOf = (z) => 34 - z / PITCH, zOf = (n) => (34 - n) * PITCH;

// the shore, clockwise from the Battery up the Hudson and back down the Harlem and East rivers: [lat, lon, how wide the water is off it]
export const SHORE = [[40.7005, -74.015, 4500], [40.7065, -74.019, 2200], [40.718, -74.0165, 1500], [40.726, -74.0115, 1400], [40.7325, -74.0105, 1300], [40.742, -74.009, 1300], [40.749, -74.008, 1300], [40.7575, -74.005, 1300], [40.7625, -74.0015, 1300], [40.7715, -73.995, 1300],
  [40.781, -73.989, 1300], [40.797, -73.977, 1300], [40.818, -73.962, 1300], [40.83, -73.953, 1300], [40.851, -73.944, 1300], [40.868, -73.933, 1300], [40.878, -73.927, 900], [40.879, -73.918, 160], [40.8735, -73.911, 160],
  [40.864, -73.915, 180], [40.858, -73.921, 180], [40.844, -73.93, 180], [40.828, -73.9345, 180], [40.8195, -73.934, 180], [40.8125, -73.9335, 200], [40.802, -73.93, 350], [40.795, -73.93, 420], [40.788, -73.937, 500], [40.782, -73.943, 600], [40.7745, -73.9425, 650],
  [40.7655, -73.948, 700], [40.7585, -73.9585, 750], [40.7495, -73.968, 800], [40.7435, -73.9715, 800], [40.7355, -73.974, 800], [40.729, -73.9715, 750], [40.7195, -73.9735, 700], [40.7105, -73.9765, 600], [40.709, -73.991, 550], [40.7075, -73.999, 520], [40.705, -74.003, 700], [40.703, -74.0075, 1500], [40.701, -74.0115, 3500]];

// the avenues' centre lines (x) from the Hudson to the East River, and their names where they have one
export const AVES = [-2740, -2470, -2200, -1930, -1660, -1385, -1110, -835, -560, -285, 0, 130, 260, 385, 515, 715, 915, 1115, 1315, 1515, 1715, 1915, 2115, 2315, 2515, 2715];
const NAMES = { '-1930': '12 AV', '-1660': '11 AV', '-1385': '10 AV', '-1110': '9 AV', '-835': '8 AV', '-560': '7 AV', '-285': '6 AV', 0: '5 AV', 130: 'MADISON AV', 260: 'PARK AV', 385: 'LEXINGTON AV', 515: '3 AV', 715: '2 AV', 915: '1 AV', 1115: 'YORK AV', 1315: 'AV A', 1515: 'AV B', 1715: 'AV C', 1915: 'AV D' };
export const aveName = (x) => { let b = AVES[0]; for (const a of AVES) if (Math.abs(a - x) < Math.abs(b - x)) b = a; return NAMES[b] || ''; };

// parks, as street numbers and avenue lines: [name, from street, to street, from x, to x, trees]
export const PARKS = [['CENTRAL PARK', 59, 110, -835, 0, 1], ['BRYANT PARK', 40, 42, -285, 0, 1], ['UNION SQUARE', 14, 17, 130, 385, 1], ['WASHINGTON SQUARE', 5, 8, -285, 130, 1], ['MADISON SQUARE', 23, 26, 0, 130, 1], ['THE BATTERY', -41, -37, -200, 700, 1],
  ['RIVERSIDE PARK', 72, 125, -2300, -1930, 1], ['MORNINGSIDE PARK', 110, 123, -1110, -960, 1], ['MARCUS GARVEY PARK', 120, 124, 0, 130, 1], ['TOMPKINS SQUARE', 7, 10, 1315, 1515, 1], ['CITY HALL PARK', -21, -19, 260, 515, 1],
  ['INWOOD HILL PARK', 203, 225, -3000, -2330, 1], ['FORT TRYON PARK', 188, 202, -3000, -2470, 1], ['HIGHBRIDGE PARK', 160, 195, -1500, -1385, 1], ['EAST RIVER PARK', -8, 12, 2115, 2900, 1], ['ST NICHOLAS PARK', 128, 141, -1110, -960, 1]];
export const WATERS = [[86, 96, -600, -180], [72, 78, -640, -330], [106, 110, -260, -60]];   // in Central Park: the reservoir, the lake, the meer
export const parkAt = (n, x) => { for (const p of PARKS) if (n >= p[1] && n < p[2] && x >= p[3] && x < p[4]) return p; return null; };

const T = { brick: [[.55, .33, .27], [.6, .4, .32], [.5, .3, .26], [.66, .5, .4], [.45, .3, .28]], stone: [[.78, .74, .66], [.72, .7, .64], [.82, .78, .7], [.66, .62, .56]], grey: [[.62, .63, .65], [.5, .52, .55], [.7, .7, .7], [.44, .46, .5]], glass: [[.4, .52, .62], [.34, .46, .56], [.46, .56, .6], [.3, .38, .46], [.5, .6, .66], [.2, .22, .26], [.56, .5, .42], [.64, .7, .72], [.28, .42, .4], [.36, .4, .5], [.7, .72, .7]] };
// a neighbourhood by street number and x: [name, lowest and highest roof in metres, the chance of a tower and how tall, what it is built of, how much of it is glass]
export function hood(n, x) {
  if (n < -19) return ['FINANCIAL DISTRICT', 45, 150, .28, 260, 'stone', .45];
  if (n < -8) return x < 250 ? ['TRIBECA', 20, 45, .06, 150, 'brick', .15] : x < 1100 ? ['CHINATOWN', 16, 30, .03, 90, 'brick', .05] : ['LOWER EAST SIDE', 16, 34, .06, 70, 'brick', .08];
  if (n < 1) return x < 0 ? ['SOHO', 18, 34, .03, 90, 'stone', .1] : x < 1100 ? ['NOLITA', 16, 30, .03, 80, 'brick', .05] : ['LOWER EAST SIDE', 16, 36, .08, 75, 'brick', .08];
  if (n < 14) return x < -285 ? ['WEST VILLAGE', 13, 26, .02, 70, 'brick', .04] : x < 515 ? ['GREENWICH VILLAGE', 15, 34, .05, 90, 'brick', .08] : ['EAST VILLAGE', 15, 28, .03, 70, 'brick', .05];
  if (n < 30) return x < -560 ? ['CHELSEA', 18, 50, .1, 120, 'brick', .25] : x < 385 ? ['FLATIRON', 30, 75, .15, 180, 'stone', .25] : x < 915 ? ['GRAMERCY', 22, 60, .08, 110, 'brick', .1] : ['STUYVESANT TOWN', 36, 42, 0, 0, 'brick', 0];
  if (n < 59) { if (x < -1385) return n < 35 ? ['HUDSON YARDS', 120, 300, .4, 380, 'glass', .95] : ["HELL'S KITCHEN", 16, 45, .1, 140, 'brick', .2]; if (x < -835) return ["HELL'S KITCHEN", 20, 70, .15, 180, 'brick', .3];
    if (x < 600) return n < 40 ? ['GARMENT DISTRICT', 50, 120, .2, 230, 'stone', .3] : n > 55 && x > -700 ? ["BILLIONAIRES' ROW", 90, 220, .3, 330, 'glass', .7] : x < -285 ? ['TIMES SQUARE', 70, 190, .3, 250, 'glass', .65] : ['MIDTOWN', 90, 210, .35, 270, 'grey', .6];
    return n < 42 ? ['MURRAY HILL', 30, 90, .15, 160, 'brick', .3] : ['TURTLE BAY', 40, 120, .2, 190, 'stone', .4]; }
  if (n < 96) return x >= 0 ? (x < 420 ? ['UPPER EAST SIDE', 45, 70, .1, 110, 'stone', .1] : ['YORKVILLE', 20, 60, .2, 130, 'brick', .2]) : x > -1700 ? ['UPPER WEST SIDE', 22, 70, .12, 130, 'brick', .12] : ['RIVERSIDE DRIVE', 40, 60, .03, 90, 'stone', .05];
  if (n < 125) return x >= 0 ? ['EAST HARLEM', 16, 30, .14, 55, 'brick', .03] : x < -960 ? ['MORNINGSIDE HEIGHTS', 22, 50, .08, 90, 'stone', .08] : ['HARLEM', 15, 28, .06, 50, 'brick', .03];
  if (n < 155) return x < -1300 ? ['HAMILTON HEIGHTS', 16, 30, .04, 60, 'brick', .03] : ['HARLEM', 15, 28, .08, 55, 'brick', .04];
  if (n < 190) return ['WASHINGTON HEIGHTS', 18, 32, .04, 70, 'brick', .03];
  return ['INWOOD', 16, 26, .02, 50, 'brick', .02];
}
export const tone = (kind, r) => { const a = T[kind] || T.brick; return a[Math.floor(r * a.length) % a.length]; };

// the towers everyone knows: [name, lat, lon, roof height, tone, glass, tapers]
export const TOWERS = [['ONE WORLD TRADE', 40.7127, -74.0134, 417, [.46, .58, .66], 1, 1], ['EMPIRE STATE', 40.7484, -73.9857, 381, [.74, .7, .62], 0, 1], ['CHRYSLER', 40.7516, -73.9755, 282, [.7, .7, .72], 0, 1], ['BANK OF AMERICA', 40.7553, -73.9843, 288, [.44, .56, .62], 1, 1],
  ['30 ROCK', 40.7587, -73.9787, 260, [.76, .72, .64], 0, 1], ['ONE VANDERBILT', 40.753, -73.9785, 397, [.5, .6, .64], 1, 1], ['432 PARK', 40.7616, -73.9719, 426, [.8, .8, .78], 0, 0], ['CENTRAL PARK TOWER', 40.7663, -73.981, 472, [.42, .54, .62], 1, 0],
  ['111 WEST 57', 40.7648, -73.9777, 435, [.62, .56, .46], 1, 1], ['CITIGROUP', 40.7584, -73.9703, 279, [.72, .74, .76], 1, 0], ['METLIFE', 40.7534, -73.9766, 246, [.66, .66, .64], 0, 0], ['WOOLWORTH', 40.7124, -74.0083, 241, [.82, .8, .72], 0, 1],
  ['40 WALL', 40.7069, -74.0107, 283, [.72, .7, .64], 0, 1], ['70 PINE', 40.7065, -74.0077, 290, [.74, .72, .66], 0, 1], ['30 HUDSON YARDS', 40.754, -74.0007, 387, [.4, .52, .6], 1, 0], ['NEW YORK TIMES', 40.7562, -73.9901, 319, [.6, .64, .66], 1, 0],
  ['FLATIRON', 40.7411, -73.9897, 87, [.76, .7, .6], 0, 0], ['UNITED NATIONS', 40.7489, -73.968, 155, [.5, .64, .66], 1, 0], ['TRUMP WORLD', 40.7523, -73.9677, 262, [.3, .32, .34], 1, 0], ['8 SPRUCE', 40.7108, -74.0056, 265, [.7, .72, .74], 1, 0],
  ['3 WORLD TRADE', 40.711, -74.0116, 329, [.46, .56, .62], 1, 0], ['RIVERSIDE CHURCH', 40.8119, -73.9632, 120, [.74, .7, .62], 0, 1], ['53 WEST 53', 40.7616, -73.9785, 320, [.34, .38, .42], 1, 1], ['50 HUDSON YARDS', 40.7548, -73.9995, 308, [.44, .54, .6], 1, 0]];

// the crossings: [name, the Manhattan end, the far end, tower height, deck height]
export const BRIDGES = [['BROOKLYN BRIDGE', [40.7095, -74.002], [40.7005, -73.9895], 84, 41], ['MANHATTAN BRIDGE', [40.712, -73.994], [40.7025, -73.9865], 102, 41], ['WILLIAMSBURG BRIDGE', [40.7165, -73.981], [40.7105, -73.963], 102, 41],
  ['QUEENSBORO BRIDGE', [40.761, -73.964], [40.7525, -73.9435], 107, 40], ['GEORGE WASHINGTON BRIDGE', [40.85, -73.9415], [40.8535, -73.964], 184, 65], ['TRIBOROUGH BRIDGE', [40.8, -73.931], [40.7975, -73.9215], 60, 30]];
// the far shores' tall parts: [lat, lon, radius, height]
export const FAR = [[40.717, -74.036, 900, 220], [40.693, -73.987, 900, 180], [40.746, -73.942, 800, 190], [40.727, -74.032, 600, 150], [40.7, -73.992, 500, 110]];
export const LIBERTY = [40.6892, -74.0445], GOVERNORS = [40.6895, -74.0168], ROOSEVELT = [[40.7515, -73.9605], [40.772, -73.941]];
export const STARTS = { midtown: [42, -430, 2.6], battery: [-36, 380, .2], wtc: [-22, -160, 2.2], park: [60, -420, 2.9], harlem: [125, -560, 2.9], inwood: [205, -2000, 2.9], village: [9, -40, 0], chelsea: [20, -1150, .9], lawn: [68, -430, 3.14] };
