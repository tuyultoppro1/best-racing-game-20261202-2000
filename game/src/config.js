// Tidebreak Circuit — all tunable constants in one place.
// World units are pixels on a 2400 x 1600 island circuit; the camera shows 960 x 600 of it.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 960, height: 600 };

export const TRACK = {
  halfWidth: 74,
  samples: 720,
  // Control points of the closed circuit, in order of travel. Shape: a long bottom
  // straight, a fast right sweeper, an S-curve pair across the top, then a tight
  // hairpin down the left side back onto the straight.
  control: [
    [340, 1180],
    [760, 1260],
    [1240, 1270],
    [1700, 1240],
    [2030, 1120],
    [2140, 820],
    [2060, 560],
    [1820, 420],
    [1560, 520],
    [1360, 330],
    [980, 330],
    [720, 470],
    [470, 620],
    [380, 880],
    [300, 1050],
  ],
};

export const RACE = { laps: 3, countdownSeconds: 3 };

export const PLAYER = {
  accel: 560,
  brake: 980,
  reverseAccel: 320,
  maxSpeed: 480,
  maxReverse: 150,
  steerRate: 3.1,
  grip: 9.0,
  driftGrip: 2.4,
  drag: 0.22,
  offTrackDrag: 1.5,
  offTrackMax: 0.55,
  radius: 14,
  color: '#ffd23e',
  dark: '#c79a12',
  name: 'YOU',
};

// Three rivals: distinct colours, silhouettes (different roof stripe / wing) and skill.
export const RIVALS = [
  { color: '#ff4d4d', dark: '#a91f1f', name: 'SCARLET', maxSpeed: 452, accel: 540, lookahead: 30, wobble: 0.9, phase: 0.0 },
  { color: '#3fa7ff', dark: '#1c5fa8', name: 'AZURE', maxSpeed: 438, accel: 530, lookahead: 26, wobble: 1.2, phase: 2.1 },
  { color: '#7dff5e', dark: '#3d9c22', name: 'VERDANT', maxSpeed: 424, accel: 520, lookahead: 22, wobble: 1.5, phase: 4.2 },
];

export const COLORS = {
  grass: '#3f8f4f',
  grassDark: '#377f45',
  sand: '#c9b078',
  asphalt: '#3c4048',
  asphaltEdge: '#2e323a',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2f2f2',
  lineWhite: '#e8e8e8',
  water: '#2f7fb8',
  hudBg: 'rgba(12, 16, 24, 0.72)',
  hudText: '#f5f7fa',
  hudAccent: '#ffd23e',
};

export function kmh(pxPerSecond) {
  return Math.round(pxPerSecond * 0.55);
}
