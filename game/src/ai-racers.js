// ai-racers.js — rival drivers: racing-line following, braking for curvature,
// mild rubber-banding, human mistakes, shortcut gambles and item use.
import { pointAt } from './track-data.js';
import { angleDelta } from './race-physics.js';

// Returns a physics input { throttle, steer, drift } for one AI kart.
// `field` gives the rubber-band reference (the player's progress).
export function aiInput(kart, track, field, dt, rng = Math.random) {
  const lookahead = 150 + Math.abs(kart.speed) * 0.42;
  // Aim at the apex side of the coming bend, in the kart's own lane.
  const ahead = pointAt(track, kart.s + lookahead, 0);
  const bendSide = Math.sign(angleDelta(
    pointAt(track, kart.s + lookahead + 160, 0).angle, ahead.angle)) || 1;
  let lane = kart.aiLane * 0.55 - bendSide * Math.min(52, ahead.curve * 130);

  // Shortcut gamble: skilled rivals sometimes dive for the cut.
  const sc = track.shortcut;
  const toShortcut = ((sc.a.s - kart.s) + track.length) % track.length;
  if (toShortcut < 420 && kart.def.skill > 0.96 && kart.aiLane > 0) {
    const t = 1 - toShortcut / 420;
    const tx = sc.a.x + (sc.b.x - sc.a.x) * 0.25;
    const ty = sc.a.y + (sc.b.y - sc.a.y) * 0.25;
    const target = { x: kart.x + (tx - kart.x) * t, y: kart.y + (ty - kart.y) * t };
    return steerToward(kart, target, 1, false);
  }

  // Mistakes: a brief wander or lift, rarer for the front-runners.
  kart.aiMistakeT -= dt;
  if (kart.aiMistakeT < -6 && rng() < dt * 0.05 * (1.02 - kart.def.skill) * 30) {
    kart.aiMistakeT = 0.7 + rng() * 0.8;
  }
  const mistaken = kart.aiMistakeT > 0;
  if (mistaken) lane += Math.sin(kart.index * 7.3) * 74;

  const target = pointAt(track, kart.s + lookahead, lane);
  // Brake by curvature ahead; drift the sharp ones like the player can.
  const curve = Math.max(ahead.curve, pointAt(track, kart.s + lookahead * 0.5, 0).curve);
  let throttle = 1;
  // Floored: a hairpin still rolls at 165, never brakes to a standstill.
  const safeSpeed = Math.max(165, 485 - curve * 195);
  if (kart.speed > safeSpeed) throttle = kart.speed > safeSpeed + 80 ? -0.55 : 0.2;
  if (mistaken && rng() < 0.5) throttle = Math.min(throttle, 0.35);
  if (!kart.onRoad) throttle = 1;                 // fight back to the asphalt

  // Mild rubber-banding keeps the pack honest without feeling scripted:
  // far behind the player they find a few percent, far ahead they ease off.
  const gap = (field.playerTotal - kart.total) / track.length;   // in laps
  kart.rubberBand = Math.max(0.94, Math.min(1.07, 1 + gap * 0.55));

  const steer = steerToward(kart, target, throttle, false);
  // Drift with hysteresis: commit for ~0.95s so the charge actually banks
  // as a mini-turbo on release instead of flickering frame to frame.
  kart.aiDriftT = Math.max(0, (kart.aiDriftT ?? 0) - dt);
  if (kart.aiDriftT === 0 && curve > 1.0 && kart.speed > 300 && Math.abs(steer.steer) > 0.4) {
    kart.aiDriftT = 0.95;
  }
  steer.drift = kart.aiDriftT > 0 && kart.speed > 200;
  if (steer.drift) steer.throttle = Math.max(steer.throttle, 0.85);
  return steer;
}

function steerToward(kart, target, throttle, drift) {
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const err = angleDelta(want, kart.angle);
  return {
    throttle,
    steer: Math.max(-1, Math.min(1, err * 2.4)),
    drift,
  };
}

// When should a rival fire its item? Returns true once, then clears the slot
// via the caller's useItem. Defensive items wait for company; the gull waits
// until someone is actually ahead to chase.
export function aiWantsItem(kart, karts, dt, rng = Math.random) {
  if (!kart.item || kart.spinT > 0) return false;
  kart.aiItemT -= dt;
  if (kart.aiItemT > 0) return false;
  const near = karts.some((o) => o !== kart &&
    Math.hypot(o.x - kart.x, o.y - kart.y) < 260);
  const ahead = karts.some((o) => o !== kart && o.total > kart.total &&
    o.total - kart.total < 1600);
  let want = false;
  switch (kart.item) {
    case 'gust': want = kart.onRoad && Math.abs(kart.lateral) < 70; break;
    case 'aegis': want = near || kart.position <= 2; break;
    case 'kelp': case 'mine': want = near; break;
    case 'gull': want = ahead; break;
    case 'surge': want = near || kart.position >= 5; break;
  }
  if (want && rng() < 0.75) { kart.aiItemT = 2.5 + rng() * 3; return true; }
  kart.aiItemT = 0.4;
  return false;
}
