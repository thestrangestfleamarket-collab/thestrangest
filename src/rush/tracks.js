// SODIUM RUSH's roads: each a closed line of points [x, z, height] that SODIUM LOOP's own street builder makes into a street, with the wards it passes through (fractions of the lap) and where its quay runs
const TRACKS = [
  { id: 'loop', name: 'THE LOOP', ward: 'Halden, the relay loop', laps: 3, blurb: 'The relay drivers\' own round: Market Row, up the terraces to the mast, down through the sheds and home along the quay.' },
  { id: 'grid', name: 'TALLOW GRID', ward: 'Old Halden', laps: 2, blurb: 'The old town\'s square corners, shop to shop. Nothing here is taken flat.',
    path: [[0, 0, 2], [160, 0, 2], [205, -45, 2.4], [205, -155, 3.4], [250, -200, 4], [360, -200, 5], [405, -245, 5.6], [405, -335, 6.4], [360, -380, 6.8], [250, -380, 6.2], [205, -425, 5.6], [205, -495, 4.6], [160, -540, 4], [0, -540, 3], [-45, -495, 2.6], [-45, -405, 2.2], [-90, -360, 2], [-180, -360, 1.8], [-225, -315, 1.6], [-225, -205, 1.6], [-180, -160, 1.7], [-90, -160, 1.8], [-45, -115, 1.9], [-45, -45, 2]],
    wards: [{ name: 'Market Row', from: 0.93, to: 0.2 }, { name: 'Stair Terraces', from: 0.2, to: 0.45 }, { name: 'Market Row', from: 0.45, to: 0.62 }, { name: 'Cannery Sheds', from: 0.62, to: 0.8 }, { name: 'Stair Terraces', from: 0.8, to: 0.93 }], quay: [2, 2.001] },
  { id: 'harbour', name: 'HARBOUR RUN', ward: 'Saltgate', laps: 2, blurb: 'Out past the sheds, the whole length of the wave wall, and back through the Row. The fastest road in Halden.',
    path: [[0, 0, 2], [300, 0, 2], [520, -20, 2.6], [640, -120, 4], [660, -300, 6], [560, -420, 7], [380, -440, 6], [300, -380, 5], [200, -400, 4], [60, -480, 3], [-140, -470, 2], [-260, -360, 1.6], [-280, -180, 1.5], [-200, -60, 1.6], [-100, -10, 1.8]],
    wards: [{ name: 'Market Row', from: 0.94, to: 0.16 }, { name: 'Cannery Sheds', from: 0.16, to: 0.42 }, { name: 'Stair Terraces', from: 0.42, to: 0.58 }, { name: 'Weir Quay', from: 0.58, to: 0.94 }], quay: [0.6, 0.92] },
  { id: 'climb', name: 'RELAY CLIMB', ward: 'Relay Hill', laps: 2, blurb: 'From the Row to the mast and over the top: forty metres up, the lamps of the town below, and all of it back down.',
    path: [[0, 0, 2], [120, -10, 2], [240, 10, 4], [330, 80, 9], [360, 190, 16], [310, 290, 24], [200, 340, 31], [80, 330, 36], [-20, 270, 38], [-60, 170, 34], [-120, 100, 27], [-220, 90, 19], [-300, 40, 12], [-310, -60, 6], [-240, -130, 3], [-130, -120, 2], [-60, -60, 2]],
    wards: [{ name: 'Market Row', from: 0.93, to: 0.1 }, { name: 'Stair Terraces', from: 0.1, to: 0.3 }, { name: 'Relay Hill', from: 0.3, to: 0.62 }, { name: 'Stair Terraces', from: 0.62, to: 0.78 }, { name: 'Cannery Sheds', from: 0.78, to: 0.93 }], quay: [2, 2.001] },
  { id: 'oval', name: 'CANNERY OVAL', ward: 'The Sheds', laps: 4, blurb: 'Round the cannery and back: two straights, two long bends, and nowhere to hide a slow car.',
    path: [[0, 0, 2], [200, 0, 2], [300, -30, 2.2], [350, -110, 2.6], [300, -190, 3], [200, -220, 3], [0, -220, 3], [-100, -190, 2.6], [-150, -110, 2.2], [-100, -30, 2]],
    wards: [{ name: 'Cannery Sheds', from: 0.9, to: 0.45 }, { name: 'Weir Quay', from: 0.45, to: 0.9 }], quay: [0.5, 0.82] },
  { id: 'night', name: 'THE LONG NIGHT', ward: 'All of Halden', laps: 1, blurb: 'Every ward in one lap: the Row, the wave wall, over the hill and home through the sheds. Three and a half kilometres.',
    path: [[0, 0, 2], [220, 0, 2], [420, -40, 3], [560, -160, 6], [600, -340, 12], [520, -500, 20], [360, -580, 26], [180, -560, 22], [60, -460, 16], [-80, -420, 10], [-240, -480, 6], [-400, -440, 3], [-480, -300, 2], [-440, -140, 1.6], [-300, -60, 1.6], [-140, -20, 1.8]],
    wards: [{ name: 'Market Row', from: 0.95, to: 0.1 }, { name: 'Stair Terraces', from: 0.1, to: 0.26 }, { name: 'Relay Hill', from: 0.26, to: 0.52 }, { name: 'Cannery Sheds', from: 0.52, to: 0.7 }, { name: 'Weir Quay', from: 0.7, to: 0.95 }], quay: [0.72, 0.93] },
];
export { TRACKS };
