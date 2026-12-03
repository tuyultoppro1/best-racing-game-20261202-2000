// Tidebreak Circuit — the track: a closed Catmull-Rom spline through the control
// points, resampled to evenly spaced points so lap progress is just "how many
// samples have I passed". All lookups are pure geometry; no DOM here, so the same
// code runs in the browser and in a node sanity check.
import { TRACK } from './config.js';

const CONTROL = TRACK.control;
const N = TRACK.samples;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const raw = [];
  const spans = CONTROL.length;
  const per = 24;
  for (let i = 0; i < spans; i += 1) {
    const p0 = CONTROL[(i - 1 + spans) % spans];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % spans];
    const p3 = CONTROL[(i + 2) % spans];
    for (let k = 0; k < per; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Resample to N evenly spaced points by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = total / N;
  const out = [];
  let j = 0;
  for (let i = 0; i < N; i += 1) {
    const target = i * step;
    while (j < raw.length - 1 && cum[j + 1] < target) j += 1;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const segLen = cum[j + 1] - cum[j] || 1;
    const t = (target - cum[j]) / segLen;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  // Rotate so sample 0 sits at the start/finish line (nearest control point 0).
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < N; i += 1) {
    const d = (out[i][0] - CONTROL[0][0]) ** 2 + (out[i][1] - CONTROL[0][1]) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const rotated = out.slice(best).concat(out.slice(0, best));
  return { points: rotated, length: total, spacing: total / N };
}

const built = buildSamples();
export const POINTS = built.points;
export const TRACK_LENGTH = built.length;
export const SPACING = built.spacing;

function wrap(i) {
  return ((i % N) + N) % N;
}

/** Point + tangent angle at a float sample position (wraps around the loop). */
export function pointAt(s) {
  const i = wrap(Math.floor(s));
  const j = wrap(i + 1);
  const t = s - Math.floor(s);
  const a = POINTS[i];
  const b = POINTS[j];
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

/** Nearest sample to (x, y), searching a window around `hint` (a float sample position). */
export function nearest(x, y, hint) {
  const centre = Math.round(hint);
  const WINDOW = 70;
  let best = centre;
  let bestD = Infinity;
  for (let k = -WINDOW; k <= WINDOW; k += 1) {
    const i = wrap(centre + k);
    const p = POINTS[i];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Full-scan nearest sample (used once at spawn and for the hairpin lookup). */
export function nearestFull(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < N; i += 1) {
    const p = POINTS[i];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Signed smallest difference between two sample positions, in samples. */
export function sampleDelta(from, to) {
  let d = (to - from) % N;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  return d;
}

/** Is the point off the asphalt? (beyond the kerb line) */
export function isOffTrack(x, y, hint) {
  return nearest(x, y, hint).dist > TRACK.halfWidth - 6;
}

/** Sample index nearest the hairpin apex (control point 12) — used by the corner shot. */
export function hairpinSample() {
  return nearestFull(CONTROL[12][0], CONTROL[12][1]).index;
}
