// Three holes round one garden, each longer and harder than the last: beside the dry garden, down the stream's far bank, and along the south edge to the plunge pool.
// Paths are [x, y, z, width] control points in hole-local space, tee end first.
export const COURSES = [
  {
    name: 'Hollowmere', blurb: 'Three holes in a misty vale at dusk, by the stream and the falls.', difficulty: 'Par 12',
    env: { kind: 'dusk', green: 0x3a6040, wall: 0xb4a796, under: 0x9a9184, accent: 0x7a3a2a, flag: 0x9e2a22 },
    holes: [
      { name: 'The Meander', par: 3, at: [0, 0, 0], rot: 0,
        path: [[0, 0, 5.2, 1.4], [0, 0, 2.6, 1.4], [1.3, 0.16, 0.7, 1.7], [1.6, 0, -1.3, 1.8], [0.2, 0, -3.2, 1.5], [0, 0, -5.2, 1.7]],
        obstacles: [{ type: 'rock', t: 0.47, v: -0.3, r: 0.2 }, { type: 'rock', t: 0.72, v: 0.45, r: 0.15 }, { type: 'rock', t: 0.86, v: -0.5, r: 0.12 }] },
      { name: 'The Far Bank', par: 4, at: [0, 0, 0], rot: 0,
        path: [[11.2, 0, 7.6, 1.4], [11.3, 0, 5.4, 1.4], [12.5, 0.2, 3.2, 1.6], [12.9, 0, 0.6, 1.7], [11.6, 0.12, -1.8, 1.6], [11.0, 0, -3.2, 1.7], [10.9, 0, -4.6, 1.9]],
        obstacles: [{ type: 'rock', t: 0.22, v: 0.4, r: 0.17 }, { type: 'rock', t: 0.4, v: -0.45, r: 0.21 }, { type: 'rock', t: 0.55, v: 0.1, r: 0.15 }, { type: 'rock', t: 0.7, v: 0.5, r: 0.18 }, { type: 'rock', t: 0.84, v: -0.35, r: 0.13 }] },
      { name: 'The Long Way Round', par: 5, at: [0, 0, 0], rot: 0,
        path: [[-0.9, 0, -10.9, 1.4], [-0.7, 0, -12.2, 1.4], [0.2, 0.22, -13.5, 1.6], [1.3, 0, -12.6, 1.5], [2.3, 0, -11.7, 1.6], [3.3, 0.18, -12.8, 1.5], [4.4, 0, -13.9, 1.7], [6.6, 0.1, -14.3, 1.6], [8.7, 0, -13.5, 2.0]],
        obstacles: [{ type: 'rock', t: 0.14, v: -0.4, r: 0.16 }, { type: 'rock', t: 0.3, v: 0.45, r: 0.2 }, { type: 'rock', t: 0.42, v: -0.2, r: 0.14 }, { type: 'rock', t: 0.55, v: 0.5, r: 0.19 }, { type: 'rock', t: 0.66, v: -0.5, r: 0.17 }, { type: 'rock', t: 0.78, v: 0.15, r: 0.15 }, { type: 'rock', t: 0.9, v: -0.55, r: 0.14 }] },
    ],
  },
];
