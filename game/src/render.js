// Tidebreak Circuit — all canvas drawing: the island track, the cars, the HUD,
// the minimap, the menus and the results table. No images anywhere; every pixel
// is drawn from the track data and the car states.
import { COLORS, TRACK, VIEW, kmh } from './config.js';
import { POINTS, pointAt } from './track.js';

const TAU = Math.PI * 2;

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(POINTS[0][0], POINTS[0][1]);
  for (let i = 1; i < POINTS.length; i += 1) ctx.lineTo(POINTS[i][0], POINTS[i][1]);
  ctx.closePath();
}

/** Deterministic trackside dressing: trees, tyre stacks and a grandstand by the straight. */
function decorations() {
  const items = [];
  let seed = 20261202;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) {
    const x = 120 + rnd() * 2160;
    const y = 120 + rnd() * 1360;
    // Keep dressing off the asphalt: only place it well clear of the centreline.
    let clear = true;
    for (let s = 0; s < POINTS.length; s += 12) {
      if (Math.hypot(POINTS[s][0] - x, POINTS[s][1] - y) < TRACK.halfWidth + 46) { clear = false; break; }
    }
    if (clear) items.push({ x, y, r: 9 + rnd() * 12, tree: rnd() > 0.3 });
  }
  return items;
}
const DECOR = decorations();

export function drawWorld(ctx, game, camera) {
  const { width, height } = VIEW;
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Island: water around the grass, then the grass itself.
  ctx.fillStyle = COLORS.water;
  ctx.fillRect(camera.x - 20, camera.y - 20, width + 40, height + 40);
  ctx.fillStyle = COLORS.grass;
  roundRect(ctx, 40, 40, 2320, 1520, 90);
  ctx.fill();
  // Mown patches for texture.
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.ellipse(300 + i * 260, 260 + ((i * 173) % 900), 190, 120, i * 0.4, 0, TAU);
    ctx.fill();
  }

  // Kerbs: a red stroke with white dashes over it, then the asphalt, then the centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx);
  ctx.strokeStyle = COLORS.kerbRed;
  ctx.lineWidth = TRACK.halfWidth * 2 + 14;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = COLORS.kerbWhite;
  ctx.setLineDash([30, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  trackPath(ctx);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = TRACK.halfWidth * 2 - 16;
  ctx.stroke();
  // Centre dashes.
  trackPath(ctx);
  ctx.strokeStyle = COLORS.lineWhite;
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.globalAlpha = 0.65;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);

  // Start/finish: a checkered band across the track at sample 0, drawn in the
  // start line's own frame (x = along track, y = across track).
  const s0 = pointAt(0);
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  for (let row = 0; row < 3; row += 1) {
    for (let k = -TRACK.halfWidth; k < TRACK.halfWidth; k += 12) {
      const even = ((row + Math.floor((k + TRACK.halfWidth) / 12)) % 2 + 2) % 2 === 0;
      ctx.fillStyle = even ? '#111' : '#fff';
      ctx.fillRect(-15 + row * 10, k, 10, 12);
    }
  }
  ctx.restore();

  // Trackside dressing.
  for (const d of DECOR) {
    if (d.x < camera.x - 40 || d.x > camera.x + width + 40 || d.y < camera.y - 40 || d.y > camera.y + height + 40) continue;
    if (d.tree) {
      ctx.fillStyle = '#2c6e35';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4caf5e';
      ctx.beginPath(); ctx.arc(d.x - 3, d.y - 3, d.r * 0.6, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.7, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ddd';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.35, 0, TAU); ctx.fill();
    }
  }
  // Grandstand by the start straight.
  ctx.fillStyle = '#8d99ae';
  roundRect(ctx, 560, 1330, 420, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#e9edf2';
  for (let i = 0; i < 14; i += 1) ctx.fillRect(574 + i * 29, 1342, 18, 22);

  // Cars, rivals first so the player draws on top.
  const cars = [...game.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of cars) drawCar(ctx, car);
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = 34;
  const W = 20;
  // Drift smoke when the tail is out (deterministic wobble, so screenshots repeat).
  if (car.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(-L / 2 - 6, Math.sin(car.sample * 0.31) * 10, 7, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 2, -W / 2 + 3, L, W, 6);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -L / 2, -W / 2, L, W, 6);
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 2;
  roundRect(ctx, -L / 2, -W / 2, L, W, 6);
  ctx.stroke();
  // Nose stripe (each rival's silhouette differs) + windshield + rear wing.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-L / 2 + 4, -2, 8, 4);
  ctx.fillStyle = '#1b2a3a';
  roundRect(ctx, -2, -W / 2 + 3, 10, W - 6, 3);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-L / 2 - 3, -W / 2 - 2, 5, W + 4);
  // Wheels.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-L / 2 + 3, -W / 2 - 3, 8, 4);
  ctx.fillRect(-L / 2 + 3, W / 2 - 1, 8, 4);
  ctx.fillRect(L / 2 - 11, -W / 2 - 3, 8, 4);
  ctx.fillRect(L / 2 - 11, W / 2 - 1, 8, 4);
  // Player marker: white ring + arrow so you never lose your car in the pack.
  if (car.isPlayer) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag above the car.
  ctx.fillStyle = 'rgba(12,16,24,0.75)';
  ctx.font = 'bold 11px sans-serif';
  const w = ctx.measureText(car.name).width + 10;
  roundRect(ctx, car.x - w / 2, car.y - 40, w, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.name, car.x, car.y - 31);
}

export function drawHUD(ctx, game) {
  const player = game.player;
  const pos = game.positions.indexOf(player) + 1;
  panel(ctx, 14, 12, 210, 86);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(player.lap + 1, 3)}/3`, 28, 44);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px sans-serif';
  ctx.fillText(`TIME ${formatTime(game.raceTime)}`, 28, 70);
  ctx.fillText(`BEST ${player.bestLap === null ? '--:--.---' : formatTime(player.bestLap)}`, 28, 90);

  panel(ctx, VIEW.width - 224, 12, 210, 86);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${pos}${ordinal(pos)}`, VIEW.width - 28, 50);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px sans-serif';
  const trackNote = game.state === 'finished' ? 'FINISHED' : player.offTrack ? 'OFF TRACK!' : 'ON TRACK';
  ctx.fillText(`of 4  ·  ${trackNote}`, VIEW.width - 28, 76);

  // Speed, bottom right.
  panel(ctx, VIEW.width - 190, VIEW.height - 78, 176, 64);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh(player.speed)}`, VIEW.width - 66, VIEW.height - 34);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#b9c2cf';
  ctx.fillText('km/h', VIEW.width - 28, VIEW.height - 34);

  drawMinimap(ctx, game);

  // Countdown lights.
  if (game.state === 'countdown') {
    const lit = 3 - Math.floor(game.countdown);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lit ? '#ff2e2e' : 'rgba(18, 18, 18, 0.65)';
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 - 52 + i * 52, 84, 20, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (game.state === 'racing' && game.raceTime < 0.9) {
    ctx.fillStyle = '#37e05a';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', VIEW.width / 2, 120);
  }
  if (game.state === 'racing' && game.flash) {
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.flash, VIEW.width / 2, 150);
  }
}

function drawMinimap(ctx, game) {
  const mw = 190;
  const mh = 128;
  const mx = 14;
  const my = VIEW.height - mh - 14;
  panel(ctx, mx, my, mw, mh);
  const sx = (mw - 16) / 2400;
  const sy = (mh - 16) / 1600;
  ctx.save();
  ctx.translate(mx + 8, my + 8);
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(POINTS[0][0] * sx, POINTS[0][1] * sy);
  for (let i = 1; i < POINTS.length; i += 1) ctx.lineTo(POINTS[i][0] * sx, POINTS[i][1] * sy);
  ctx.closePath();
  ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.isPlayer ? '#fff' : car.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car.isPlayer ? 5 : 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTitle(ctx, game) {
  dim(ctx);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIDEBREAK', VIEW.width / 2, 150);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillText('CIRCUIT', VIEW.width / 2, 212);
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '19px sans-serif';
  ctx.fillText('3 laps · 4 cars · one island circuit. Beat the pack.', VIEW.width / 2, 258);
  ctx.font = '16px sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake & reverse    ← → / A D steer    SPACE drift', VIEW.width / 2, 300);
  ctx.fillText('M mute    R restart    Stay on the asphalt — the grass is slow.', VIEW.width / 2, 326);
  button(ctx, game.titleButton, 'START RACE');
  ctx.fillStyle = '#9aa5b1';
  ctx.font = '14px sans-serif';
  ctx.fillText('or press ENTER', VIEW.width / 2, 486);
}

export function drawResults(ctx, game) {
  dim(ctx);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  const playerPos = game.positions.indexOf(game.player) + 1;
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : 'RACE OVER', VIEW.width / 2, 110);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = '20px sans-serif';
  ctx.fillText(`You finished ${playerPos}${ordinal(playerPos)} in ${formatTime(game.player.finishTime ?? game.raceTime)}`, VIEW.width / 2, 146);
  // Standings table.
  const x0 = VIEW.width / 2 - 260;
  const y0 = 190;
  panel(ctx, x0, y0, 520, 40 + game.positions.length * 38);
  ctx.textAlign = 'left';
  game.positions.forEach((car, i) => {
    const y = y0 + 30 + i * 38;
    ctx.fillStyle = car.isPlayer ? COLORS.hudAccent : COLORS.hudText;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${i + 1}${ordinal(i + 1)}`, x0 + 18, y);
    ctx.fillStyle = car.color;
    ctx.fillRect(x0 + 74, y - 13, 22, 14);
    ctx.fillStyle = car.isPlayer ? COLORS.hudAccent : COLORS.hudText;
    ctx.fillText(car.name, x0 + 110, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap + 1, 3)}/3`, x0 + 500, y);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#b9c2cf';
    ctx.fillText(car.bestLap === null ? '' : `best ${formatTime(car.bestLap)}`, x0 + 372, y);
    ctx.textAlign = 'left';
  });
  button(ctx, game.resultsButton, 'RACE AGAIN');
  ctx.fillStyle = '#9aa5b1';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('or press R', VIEW.width / 2, y0 + 40 + game.positions.length * 38 + 42);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function button(ctx, rect, label) {
  ctx.fillStyle = COLORS.hudAccent;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1405';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}
