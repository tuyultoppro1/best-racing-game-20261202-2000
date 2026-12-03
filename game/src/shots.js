// Tidebreak Circuit — the deterministic screenshot scenes behind ?shot=.
// Each one plays the real rules forward from a fresh race with the autopilot
// driving the player, so the frame is what a short game really looks like, and
// the same scene always gives the same frame (no wall clock, no Math.random).
import { hairpinSample } from './track.js';
import { TRACK } from './config.js';

const STEP = 1 / 60;

/**
 * Set the game to the named scene. The game is left in the state the screenshot
 * needs (countdown lights, mid-race, corner, or the results table).
 */
export function stageShot(name, game) {
  game.autopilot = true;
  game.reset();
  if (name === 'start') {
    // Grid + lights: 1.4s into the 3s countdown, two red lights lit.
    game.simulate(1.4);
    return;
  }
  if (name === 'race') {
    // Mid-race action: past the lights, ~24s in, pack still bunched.
    game.simulate(3.2);
    game.simulate(24);
    return;
  }
  if (name === 'corner') {
    // Tight hairpin on lap 2, when the pack has spread and speeds are up.
    game.simulate(3.2);
    const hairpin = hairpinSample();
    for (let t = 0; t < 120; t += STEP) {
      game.simulate(STEP);
      const near = Math.abs(((game.player.sample - hairpin) % TRACK.samples + TRACK.samples * 1.5) % TRACK.samples - TRACK.samples / 2);
      if (game.player.lap >= 1 && near < 26 && game.player.speed > 120) break;
    }
    return;
  }
  if (name === 'finish') {
    // Full race: run until the player crosses the line after lap 3, then the
    // results table is up.
    game.simulate(3.2);
    for (let t = 0; t < 240; t += STEP) {
      game.simulate(STEP);
      if (game.state === 'finished') break;
    }
    // If the autopilot somehow did not finish, force the line so the scene is
    // still the results table (the race itself was already simulated).
    if (game.state !== 'finished') {
      game.player.progress = TRACK.samples * 3 + 1;
      game.player.lap = 3;
      game.player.finished = true;
      game.player.finishTime = game.raceTime;
      game.state = 'finished';
    }
    return;
  }
  // Unknown name: the grid.
  game.simulate(1.4);
}
