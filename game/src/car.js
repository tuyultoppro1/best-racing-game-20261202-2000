// Tidebreak Circuit — one racing car: arcade physics with a drift feel.
// Velocity is a real vector; steering rotates the heading, and lateral velocity is
// bled off by "grip" — hard with the handbrake, which is what makes the tail step out.
import { TRACK } from './config.js';
import { nearest, pointAt, sampleDelta } from './track.js';

export class Car {
  constructor(spec, slot) {
    this.name = spec.name;
    this.color = spec.color;
    this.dark = spec.dark;
    this.maxSpeed = spec.maxSpeed;
    this.accel = spec.accel;
    this.radius = 14;
    this.slot = slot;
    this.reset();
  }

  reset() {
    // Grid slots behind the start/finish line (sample 0), staggered left/right.
    const back = 34 + this.slot * 46;
    const lateral = this.slot % 2 === 0 ? -34 : 34;
    const p = pointAt(-back);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    this.x = p.x + nx * lateral;
    this.y = p.y + ny * lateral;
    this.angle = p.angle;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.sample = -back;
    this.progress = -back;
    this.lap = 0;
    this.lapStart = 0;
    this.lapTimes = [];
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offTrack = false;
    this.drifting = false;
    this.steerVis = 0;
  }

  /** input: { throttle 0..1, brake 0..1, steer -1..1, handbrake bool }. dt in seconds. */
  step(dt, input, raceTime) {
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const px = -fy;
    const py = fx;
    let vf = this.vx * fx + this.vy * fy;
    let vl = this.vx * px + this.vy * py;

    const near = nearest(this.x, this.y, this.sample);
    this.offTrack = near.dist > TRACK.halfWidth - 6;
    const top = this.offTrack ? this.maxSpeed * 0.55 : this.maxSpeed;

    if (input.throttle > 0) vf += this.accel * input.throttle * dt;
    if (input.brake > 0) {
      if (vf > 5) vf -= 980 * input.brake * dt;
      else vf -= 320 * input.brake * dt; // reverse
    }
    // Drag + rolling resistance; grass drags much harder.
    vf -= vf * (this.offTrack ? 1.5 : 0.22) * dt;
    if (vf > top) vf = top;
    if (vf < -150) vf = -150;

    // Steering bites harder the faster you go (up to a point), and sharper in a drift.
    const steerAuthority = Math.min(1, Math.abs(vf) / 140);
    const steerRate = 3.1 * (input.handbrake ? 1.45 : 1);
    this.angle += input.steer * steerRate * steerAuthority * dt * (vf >= 0 ? 1 : -1);
    this.steerVis = input.steer;

    // Lateral grip: normal driving kills sideways slide fast; handbrake lets it live.
    const grip = input.handbrake ? 2.4 : 9.0;
    vl *= Math.exp(-grip * dt);
    this.drifting = input.handbrake && Math.abs(vl) > 40;

    const nfx = Math.cos(this.angle);
    const nfy = Math.sin(this.angle);
    const npx = -nfy;
    const npy = nfx;
    this.vx = nfx * vf + npx * vl;
    this.vy = nfy * vf + npy * vl;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.speed = Math.hypot(this.vx, this.vy);

    // Lap progress: how many samples forward along the centreline we moved.
    const now = nearest(this.x, this.y, this.sample);
    const moved = sampleDelta(this.sample, now.index);
    // Ignore absurd jumps (teleport across the map) — a car cannot gain a lap that way.
    if (Math.abs(moved) < 40) {
      this.progress += moved;
      this.sample = now.index;
    } else {
      this.sample = now.index;
    }
    const lapNow = Math.floor(this.progress / TRACK.samples);
    if (lapNow > this.lap) {
      const lapTime = raceTime - this.lapStart;
      if (this.lap > 0 || this.progress > TRACK.samples * 0.5) {
        this.lapTimes.push(lapTime);
        if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
      }
      this.lap = lapNow;
      this.lapStart = raceTime;
      if (this.lap >= 3 && !this.finished) {
        this.finished = true;
        this.finishTime = raceTime;
      }
    }
    // Keep cars inside the island.
    this.x = Math.max(40, Math.min(2360, this.x));
    this.y = Math.max(40, Math.min(1560, this.y));
  }
}

/** Push two overlapping cars apart (simple circle collision). */
export function separate(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = a.radius + b.radius + 2;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const ux = dx / d;
    const uy = dy / d;
    a.x -= ux * push;
    a.y -= uy * push;
    b.x += ux * push;
    b.y += uy * push;
    // Scrub a little speed off both — bumping costs momentum.
    a.vx *= 0.985; a.vy *= 0.985;
    b.vx *= 0.985; b.vy *= 0.985;
  }
}
