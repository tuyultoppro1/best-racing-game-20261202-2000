// Tidebreak Circuit — game loop and race state: title, countdown, racing, results.
// Fixed 1/60 steps, a camera that follows the player, lap timing, live positions,
// and the ?shot= scenes (rendered once, deterministically, for screenshots).
import { PLAYER, RACE, RIVALS, VIEW, WORLD } from './config.js';
import { Car, separate } from './car.js';
import { driveAI } from './ai.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawHUD, drawResults, drawTitle, drawWorld } from './render.js';

const STEP = 1 / 60;

const PLAYER_SKILL = { maxSpeed: PLAYER.maxSpeed, accel: PLAYER.accel, lookahead: 34, wobble: 0.7, phase: 1.3 };

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = new Input(canvas);
  const sound = new SoundEngine();

  const game = {
    state: 'title',
    cars: [],
    player: null,
    positions: [],
    raceTime: 0,
    countdown: RACE.countdownSeconds,
    camera: { x: 720, y: 500 },
    flash: null,
    flashUntil: 0,
    autopilot: false,
    titleButton: { x: VIEW.width / 2 - 130, y: 380, w: 260, h: 56 },
    resultsButton: { x: VIEW.width / 2 - 130, y: 470, w: 260, h: 56 },
    overAt: 0,
    lastLapAnnounced: 0,
    muted: false,
  };

  function reset() {
    const playerCar = new Car(PLAYER, 3);
    playerCar.isPlayer = true;
    const rivals = RIVALS.map((spec, i) => {
      const car = new Car(spec, i);
      car.isPlayer = false;
      return car;
    });
    game.cars = [playerCar, ...rivals];
    game.player = playerCar;
    updatePositions();
    game.raceTime = 0;
    game.countdown = RACE.countdownSeconds;
    game.state = 'countdown';
    game.flash = null;
    game.overAt = 0;
    game.lastLapAnnounced = 0;
    snapCamera();
  }

  function snapCamera() {
    game.camera.x = clamp(game.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    game.camera.y = clamp(game.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  }

  function updatePositions() {
    game.positions = [...game.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  function step(dt) {
    if (game.state === 'title') return;
    if (game.state === 'countdown') {
      const prev = Math.ceil(game.countdown);
      game.countdown -= dt;
      const now = Math.ceil(game.countdown);
      if (now < prev && now >= 1) sound.countBeep(false);
      if (game.countdown <= 0) {
        game.state = 'racing';
        game.raceTime = 0;
        sound.countBeep(true);
        game.flash = 'GO!';
        game.flashUntil = 0.9;
      }
      return;
    }
    if (game.state === 'racing' || game.state === 'finished') {
      if (game.state === 'racing') {
        game.raceTime += dt;
        if (game.flash && game.raceTime > game.flashUntil) game.flash = null;
      }
      const driving = input.driving();
      for (const car of game.cars) {
        if (car.isPlayer) {
          // A finished player keeps circulating on autopilot behind the results.
          const ctrl = car.finished || game.autopilot
            ? driveAI(car, PLAYER_SKILL, game.raceTime, dt)
            : driving;
          car.step(dt, ctrl, game.raceTime);
        } else {
          const skill = RIVALS[car.slot];
          car.step(dt, driveAI(car, skill, game.raceTime, dt), game.raceTime);
        }
      }
      for (let i = 0; i < game.cars.length; i += 1) {
        for (let j = i + 1; j < game.cars.length; j += 1) separate(game.cars[i], game.cars[j]);
      }
      updatePositions();
      const player = game.player;
      if (player.lap > game.lastLapAnnounced && player.lap < RACE.laps) {
        game.lastLapAnnounced = player.lap;
        game.flash = player.lap === 1 ? 'LAP 2 — KEEP PUSHING' : 'FINAL LAP!';
        game.flashUntil = game.raceTime + 2.2;
        sound.lapChime();
      }
      if (game.state === 'racing' && player.finished) {
        game.state = 'finished';
        game.overAt = game.raceTime;
        sound.fanfare();
      }
      sound.setEngine(Math.min(1, player.speed / PLAYER.maxSpeed), game.state === 'racing');
      // Camera eases toward the player.
      const tx = clamp(player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
      const ty = clamp(player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
      game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 5);
      game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 5);
    }
  }

  function render() {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawWorld(ctx, game, game.camera);
    if (game.state === 'title') {
      drawTitle(ctx, game);
    } else {
      drawHUD(ctx, game);
      if (game.state === 'finished') drawResults(ctx, game);
    }
  }

  function handleClicks() {
    let click;
    while ((click = input.takeClick()) !== null) {
      sound.ensure();
      if (game.state === 'title' && inside(click, game.titleButton)) reset();
      else if (game.state === 'finished' && inside(click, game.resultsButton)) reset();
    }
  }

  // Real-time accumulator: step the fixed 1/60 simulation as many times as the
  // elapsed wall time needs, so the game runs at full speed even where
  // requestAnimationFrame fires slower than 60 Hz (headless browsers do).
  let lastNow = 0;
  let acc = 0;
  function frame(now) {
    if (lastNow === 0) lastNow = now;
    acc += Math.min(0.25, (now - lastNow) / 1000);
    lastNow = now;
    handleClicks();
    if (input.wasPressed('enter') && game.state === 'title') { sound.ensure(); reset(); }
    if (input.wasPressed('r') && (game.state === 'finished' || game.state === 'racing' || game.state === 'countdown')) reset();
    if (input.wasPressed('m')) {
      game.muted = !game.muted;
      sound.muted = game.muted;
    }
    if (input.wasPressed('enter') && game.state === 'finished') reset();
    let n = 0;
    while (acc >= STEP && n < 10) { step(STEP); acc -= STEP; n += 1; }
    if (n === 10) acc = 0;
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // --- public handles for the playtest (same code paths as real play) ---
  game.reset = reset;
  game.step = step;
  game.render = render;
  game.input = input;
  game.sound = sound;
  /** Step the world forward without rendering — used by ?shot= and the playtest. */
  game.simulate = (seconds) => {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i += 1) step(STEP);
  };
  game.start = () => requestAnimationFrame(frame);
  return game;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function inside(click, rect) {
  return click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

// --- boot ---
const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const game = createGame(canvas);

if (shot) {
  // Screenshot mode: stage one deterministic scene, render one frame, stop.
  game.autopilot = true;
  const seed = Number(params.get('seed') ?? '1');
  void seed;
  import('./shots.js').then(({ stageShot }) => {
    stageShot(shot, game);
    game.render();
    window.__shotDone = true;
  });
} else {
  game.start();
}

// Small read-only handle for the automated playtest.
window.__raceTest = {
  game,
  state: () => game.state,
  player: () => ({
    lap: game.player.lap,
    progress: game.player.progress,
    speed: game.player.speed,
    finished: game.player.finished,
    x: game.player.x,
    y: game.player.y,
  }),
  positions: () => game.positions.map((c) => ({ name: c.name, lap: c.lap, progress: Math.round(c.progress), finished: c.finished })),
  errors: [],
};
window.addEventListener('error', (e) => window.__raceTest.errors.push(String(e.message)));
