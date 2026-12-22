// tools/selftest.mjs — headless verification: simulates full 3-lap AI races
// on all three tracks plus unit checks for drift-boost, items, spin-once,
// shield, shortcut and position ranking. Run: node tools/selftest.mjs
import { RACERS, TRACKS, buildTrack, locate, mulberry32, pointAt, rollItem } from '../game/src/track-data.js';
import { collideKarts, createKart, rankKarts, stepKart } from '../game/src/race-physics.js';
import { aiInput, aiWantsItem } from '../game/src/ai-racers.js';
import { applyHit, makeEffects, stepEffects, stepPickups, useItem } from '../game/src/items-and-effects.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

// --- Full simulated races: 8 AI karts, items live, 3 laps each track. ---
for (const def of TRACKS) {
  const track = buildTrack(def);
  const rng = mulberry32(99);
  const gridOrder = [3, 0, 1, 2, 4, 5, 6, 7];
  const karts = RACERS.map((d, i) => createKart(d, i, gridOrder[i], track));
  const state = { track, karts, effects: makeEffects(), rng };
  const dt = 1 / 60;
  let t = 0, itemsUsed = 0, spins = 0, driftBoosts = 0;
  while (t < 900 && !karts.every((k) => k.finished)) {
    t += dt;
    const events = [];
    for (const kart of karts) {
      const input = aiInput(kart, track, { playerTotal: karts[0].total }, dt, rng);
      stepKart(kart, input, track, dt, t, events);
      if (aiWantsItem(kart, karts, dt, rng)) useItem(state, kart, events);
    }
    collideKarts(karts, events);
    stepPickups(state, dt, events);
    stepEffects(state, dt, events);
    rankKarts(karts);
    for (const ev of events) {
      if (ev.type === 'item-used') itemsUsed++;
      if (ev.type === 'spin') spins++;
      if (ev.type === 'drift-boost') driftBoosts++;
    }
  }
  const order = rankKarts(karts).map((k) => `${k.def.name} ${k.finishTime?.toFixed(1)}s`).join(', ');
  check(`${def.name}: all 8 karts finish 3 laps`, karts.every((k) => k.finished),
    `sim ${t.toFixed(0)}s, track ${(track.length / 1000).toFixed(1)}k units`);
  check(`${def.name}: 3 lap times each, sane best lap`,
    karts.every((k) => k.lapTimes.length === 3 && k.bestLap > 14 && k.bestLap < 240),
    `best laps ${karts.map((k) => k.bestLap.toFixed(1)).join('/')}`);
  check(`${def.name}: items + drift actually fire`, itemsUsed >= 8 && driftBoosts >= 1,
    `${itemsUsed} items used, ${spins} spins, ${driftBoosts} drift-boosts`);
  console.log(`      order: ${order}`);
  const positions = new Set(karts.map((k) => k.position));
  check(`${def.name}: positions 1-8 unique`, positions.size === 8);
}

// --- Drift: charge then release banks a mini-turbo. ---
{
  const track = buildTrack(TRACKS[0]);
  const kart = createKart(RACERS[0], 0, 0, track);
  kart.speed = 420;
  kart.vx = Math.cos(kart.angle) * 420; kart.vy = Math.sin(kart.angle) * 420;
  const events = [];
  for (let i = 0; i < 110; i++) {
    stepKart(kart, { throttle: 1, steer: 1, drift: true }, track, 1 / 60, i / 60, events);
  }
  const charged = kart.driftCharge;
  stepKart(kart, { throttle: 1, steer: 0, drift: false }, track, 1 / 60, 2, events);
  check('drift charge builds and release boosts', charged > 0.65 && kart.boostT > 0,
    `charge ${charged.toFixed(2)}, boost ${kart.boostT.toFixed(2)}s (${kart.boostKind})`);
}

// --- Hits: exactly one spin; shield eats one; surge ignores. ---
{
  const track = buildTrack(TRACKS[0]);
  const fx = makeEffects();
  const kart = createKart(RACERS[1], 1, 0, track);
  const startAngle = kart.angle;
  check('unshielded hit spins', applyHit(kart, fx, 'test') === 'spun' && kart.spinT > 0);
  check('second hit during spin is ignored', applyHit(kart, fx, 'test') === 'already');
  for (let i = 0; i < 70; i++) stepKart(kart, { throttle: 0, steer: 0, drift: false }, track, 1 / 60, i / 60, []);
  let turned = Math.abs(kart.angle - startAngle) % (Math.PI * 2);
  check('spin is exactly one rotation, control returns',
    kart.spinT <= 0 && (turned < 0.05 || turned > Math.PI * 2 - 0.05),
    `residual ${turned.toFixed(3)} rad`);
  kart.shieldT = 5;
  check('shield eats one hit', applyHit(kart, fx, 'test') === 'shielded' && kart.shieldT === 0 && kart.spinT <= 0);
  kart.surgeT = 3;
  check('surge shrugs off hits', applyHit(kart, fx, 'test') === 'surged' && kart.spinT <= 0);
}

// --- Item weights: leaders never draw comeback tools; tail-enders do. ---
{
  const rng = mulberry32(7);
  const leaderDraws = new Set(), tailDraws = new Set();
  for (let i = 0; i < 4000; i++) { leaderDraws.add(rollItem(1, rng)); tailDraws.add(rollItem(8, rng)); }
  check('leader never draws gull/surge', !leaderDraws.has('gull') && !leaderDraws.has('surge'),
    [...leaderDraws].join(','));
  check('8th place can draw surge + gull', tailDraws.has('surge') && tailDraws.has('gull'),
    [...tailDraws].join(','));
}

// --- Gull homes and spins its target; slick triggers once. ---
{
  const track = buildTrack(TRACKS[0]);
  const karts = RACERS.map((d, i) => createKart(d, i, i, track));
  const state = { track, karts, effects: makeEffects(), rng: mulberry32(3) };
  karts[0].total = 0; karts[1].total = 900;
  const ahead = pointAt(track, 500, 0);
  karts[1].x = ahead.x; karts[1].y = ahead.y; karts[1].sampleIndex = ahead.index;
  karts[0].item = 'gull';
  useItem(state, karts[0], []);
  let spun = false;
  for (let i = 0; i < 600 && !spun; i++) {
    const events = [];
    stepEffects(state, 1 / 60, events);
    spun = events.some((e) => e.type === 'spin' && e.kart === karts[1]);
  }
  check('seagull strike homes and spins target', spun);
}

// --- Shortcut corridor counts as road and advances progress. ---
{
  const track = buildTrack(TRACKS[0]);
  const kart = createKart(RACERS[0], 0, 0, track);
  const sc = track.shortcut;
  kart.x = (sc.a.x + sc.b.x) / 2; kart.y = (sc.a.y + sc.b.y) / 2;
  kart.sampleIndex = Math.floor(TRACKS[0].shortcut[0] * track.count);
  const loc = locate(track, kart);
  check('shortcut midpoint is on-road via corridor', loc.onRoad && loc.onShortcut,
    `s=${loc.s.toFixed(0)} between ${sc.a.s.toFixed(0)} and ${sc.b.s.toFixed(0)}`);
  const off = pointAt(track, 0.2 * track.length, 320);
  kart.x = off.x; kart.y = off.y; kart.sampleIndex = off.index;
  check('far offroad is offroad', !locate(track, kart).onRoad);
}

// --- Offroad drag: same kart is slower on sand than asphalt. ---
{
  const track = buildTrack(TRACKS[0]);
  const run = (lateral) => {
    const kart = createKart(RACERS[0], 0, 0, track);
    const spot = pointAt(track, 0.08 * track.length, lateral);
    kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle; kart.sampleIndex = spot.index;
    kart.s = 0.08 * track.length; kart.total = kart.s;
    for (let i = 0; i < 240; i++) {
      // Hold the racing line so only the surface differs.
      const target = pointAt(track, kart.s + 200, lateral);
      const want = Math.atan2(target.y - kart.y, target.x - kart.x);
      let err = want - kart.angle;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      stepKart(kart, { throttle: 1, steer: Math.max(-1, Math.min(1, err * 2.4)), drift: false },
        track, 1 / 60, i / 60, []);
    }
    return kart.speed;
  };
  const road = run(0), sand = run(230);
  check('offroad is slower than asphalt', sand < road * 0.85,
    `asphalt ${road.toFixed(0)} vs sand ${sand.toFixed(0)}`);
}

console.log(failures === 0 ? '\nALL SELFTESTS PASSED' : `\n${failures} SELFTEST(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
