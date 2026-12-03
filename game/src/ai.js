// Tidebreak Circuit — rival drivers: follow the racing line (the centreline, with a
// small per-driver wobble), brake for corners by looking at how much the line bends
// ahead, and drive the same physics as the player. The same driver also autopilots
// the player car for screenshots and for the playtest fast-forward.
import { TRACK } from './config.js';
import { pointAt } from './track.js';

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive `car` for one step. `skill` is one of the RIVALS entries (or a player-like
 * skill object). `time` is the race clock — the wobble is a function of it, so a
 * replayed race is deterministic.
 */
export function driveAI(car, skill, time, dt) {
  void dt;
  const ahead = car.sample + skill.lookahead;
  const wobble = Math.sin(time * 0.6 + skill.phase) * 14 * skill.wobble;
  const target = pointAt(ahead);
  const tx = target.x + Math.cos(target.angle + Math.PI / 2) * wobble;
  const ty = target.y + Math.sin(target.angle + Math.PI / 2) * wobble;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(car.angle, want);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // How much does the line bend in the next stretch? Brake for a bend, flat out
  // on the straight. The bend is the angle change between a near and a far sample.
  const nearAngle = pointAt(car.sample + 8).angle;
  const farAngle = pointAt(car.sample + 55).angle;
  const bend = Math.abs(angleDiff(nearAngle, farAngle));
  const cornerFactor = Math.max(0.42, 1 - bend * 1.15);
  const targetSpeed = skill.maxSpeed * cornerFactor;

  let throttle = 0;
  let brake = 0;
  if (car.speed < targetSpeed) throttle = 1;
  else if (car.speed > targetSpeed + 45) brake = 1;
  return { throttle, brake, steer, handbrake: false };
}

export { angleDiff };
