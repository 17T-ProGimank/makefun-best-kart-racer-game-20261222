// race-physics.js — arcade kart handling: grip, drift with intent, mini-turbo
// tiers, offroad drag, lap/checkpoint progress and live race positions.
// DOM-free so the self-test can simulate whole races in Node.
import { LAPS, ROAD_HALF, locate, pointAt } from './track-data.js';

export const BASE_TOP_SPEED = 430;   // world units per second on asphalt
export const BOOST_MULT = 1.55;

export function createKart(def, index, gridSlot, track) {
  // Two-column starting grid behind the line, pole on the inside.
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const s = -40 - row * 84 - col * 30;   // staggered, so slot order = rank order
  const spot = pointAt(track, s, col === 0 ? -46 : 46);
  return {
    def, index, isPlayer: index === 0,
    x: spot.x, y: spot.y, angle: spot.angle, vx: 0, vy: 0, speed: 0,
    steerVisual: 0, sampleIndex: spot.index, s: ((s % track.length) + track.length) % track.length,
    lateral: col === 0 ? -46 : 46, onRoad: true, onShortcut: false,
    total: s, lap: 1, checkpoint: 0, position: gridSlot + 1,
    lapStart: 0, lapTimes: [], bestLap: Infinity, finished: false, finishTime: null,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    boostT: 0, boostKind: '', spinT: 0, spinFrom: 0, shieldT: 0, surgeT: 0,
    item: null, itemCooldown: 0, offroadT: 0, wrongWay: false,
    aiLane: (index % 3 - 1) * 38, aiMistakeT: 0, aiItemT: 0, bumpT: 0,
    wheelSpin: 0, exhaust: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const angleDelta = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};

// input: { throttle:-1..1, steer:-1..1, drift:boolean }
// events: array the caller drains for sound/particles ('drift-boost', 'lap', …)
export function stepKart(kart, input, track, dt, raceTime, events = []) {
  const spinning = kart.spinT > 0;
  if (spinning) {
    kart.spinT -= dt;
    // Exactly one full rotation across the spin, then control returns.
    const p = 1 - Math.max(0, kart.spinT) / 0.95;
    kart.angle = kart.spinFrom + p * Math.PI * 2;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
  }
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.shieldT = Math.max(0, kart.shieldT - dt);
  kart.surgeT = Math.max(0, kart.surgeT - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);
  kart.bumpT = Math.max(0, kart.bumpT - dt);

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;

  const wantDrift = !spinning && input.drift && Math.abs(input.steer) > 0.15 && fwd > 190;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
    events.push({ type: 'drift-start', kart });
  }
  if (kart.drifting) {
    if (!input.drift || fwd < 120 || spinning) {
      // Release: bank the charge as a mini-turbo. Tier 1 blue, tier 2 gold.
      const tier = kart.driftCharge >= 1.5 ? 2 : kart.driftCharge >= 0.65 ? 1 : 0;
      if (tier > 0 && !spinning) {
        kart.boostT = Math.max(kart.boostT, tier === 2 ? 1.5 : 0.85);
        kart.boostKind = tier === 2 ? 'GOLD MINI-TURBO' : 'MINI-TURBO';
        events.push({ type: 'drift-boost', kart, tier });
      }
      kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
    } else {
      kart.driftCharge += dt * (0.75 + Math.abs(lat) / 260);
      kart.driftTier = kart.driftCharge >= 1.5 ? 2 : kart.driftCharge >= 0.65 ? 1 : 0;
    }
  }

  // Steering: gentle at speed, eager in a drift, dead while spinning.
  const speedFactor = clamp(Math.abs(fwd) / 240, 0, 1);
  if (!spinning) {
    const turn = kart.drifting
      ? kart.driftDir * (1.55 + 0.55 * input.steer * kart.driftDir)
      : input.steer * 2.05 * (0.35 + 0.65 * speedFactor);
    kart.angle += turn * dt * (fwd < -5 ? -1 : 1);
  }
  kart.steerVisual += ((input.steer || 0) - kart.steerVisual) * Math.min(1, dt * 10);

  // Grip: lateral velocity bleeds off fast on asphalt, slowly in a drift,
  // which is what makes the kart slide wide with intent instead of snapping.
  const grip = kart.drifting ? 2.1 : kart.onRoad ? 9.5 : 6.0;
  lat *= Math.exp(-grip * dt);

  const boosting = kart.boostT > 0 || kart.surgeT > 0;
  let top = BASE_TOP_SPEED * (kart.def.skill ?? 1) * (kart.rubberBand ?? 1);
  if (boosting) top *= BOOST_MULT;
  if (!kart.onRoad) top *= 0.52;                       // sand / mud / gravel drag
  if (kart.drifting) top *= 0.94;

  if (!spinning) {
    if (input.throttle > 0) {
      const accel = boosting ? 560 : 380;
      fwd += accel * input.throttle * dt * clamp(1 - fwd / (top * 1.12), 0, 1);
    } else if (input.throttle < 0) {
      fwd += (fwd > 30 ? -620 : -260) * dt;            // brake, then reverse
      fwd = Math.max(fwd, -130);
    }
  }
  // Rolling drag toward the (possibly lowered) top speed.
  const drag = kart.onRoad ? 0.55 : 1.6;
  if (fwd > top) fwd += (top - fwd) * Math.min(1, drag * 2.2 * dt);
  else fwd -= fwd * 0.12 * dt;
  if (Math.abs(fwd) < 2 && input.throttle === 0) fwd = 0;

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwd;
  kart.wheelSpin += fwd * dt * 0.06;
  kart.exhaust += dt * (2 + Math.abs(fwd) / 60);

  updateProgress(kart, track, raceTime, events);
  return events;
}

// Lap + checkpoint bookkeeping from unwrapped progress along the ribbon.
export function updateProgress(kart, track, raceTime, events = []) {
  const before = kart.total;
  const loc = locate(track, kart);
  kart.sampleIndex = loc.index;
  kart.lateral = loc.lateral;
  kart.onRoad = loc.onRoad;
  kart.onShortcut = loc.onShortcut;
  let delta = loc.s - kart.s;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  // Ignore impossible teleports (respawn handles those explicitly).
  if (Math.abs(delta) < 900) kart.total += delta;
  kart.s = loc.s;
  kart.wrongWay = delta < -2 && kart.speed > 60;

  const quarter = Math.floor((((kart.total % track.length) + track.length) % track.length) / (track.length / 4));
  if (quarter === (kart.checkpoint + 1) % 4) kart.checkpoint = quarter;

  const lapNow = Math.floor(kart.total / track.length) + 1;
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = raceTime - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 5) {
      kart.lapTimes.push(lapTime);
      kart.bestLap = Math.min(kart.bestLap, lapTime);
    }
    kart.lapStart = raceTime;
    kart.lap = lapNow;
    if (lapNow > LAPS) {
      kart.finished = true;
      kart.finishTime = raceTime;
      events.push({ type: 'finish', kart });
    } else {
      events.push({ type: 'lap', kart, lap: lapNow, lapTime });
    }
  }
  if (before < 0 && kart.total >= 0) kart.lapStart = raceTime;
  return kart;
}

// Rank by finish time, then by unwrapped progress. Ties keep grid order.
export function rankKarts(karts) {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total || a.index - b.index;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// Soft kart-to-kart bumps: separate overlapping karts, surge karts shove.
export function collideKarts(karts, events = []) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      const aSurge = a.surgeT > 0, bSurge = b.surgeT > 0;
      if (aSurge && !bSurge) { b.vx += ux * 260; b.vy += uy * 260; b.bumpT = 0.4; }
      else if (bSurge && !aSurge) { a.vx -= ux * 260; a.vy -= uy * 260; a.bumpT = 0.4; }
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      if ((a.isPlayer || b.isPlayer) && Math.abs(a.speed - b.speed) > 90) {
        events.push({ type: 'bump', kart: a.isPlayer ? a : b });
      }
    }
  }
  return events;
}

// Put a lost kart back on the ribbon, facing the racing direction.
export function respawn(kart, track) {
  const spot = pointAt(track, kart.s, 0);
  kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle;
  kart.vx = 0; kart.vy = 0; kart.speed = 0;
  kart.drifting = false; kart.driftCharge = 0; kart.spinT = 0;
  kart.sampleIndex = spot.index;
}
