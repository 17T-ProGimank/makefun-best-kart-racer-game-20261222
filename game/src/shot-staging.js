// shot-staging.js — deterministic ?shot= scenes for the dossier screenshots.
// Each stages a real race state (positions, items, effects, HUD data) and
// freezes it, so screenshots are honest renders of the game's own code.
import { mulberry32, pointAt } from './track-data.js';
import { floater } from './items-and-effects.js';

// Park a kart at a track fraction with race bookkeeping to match.
function place(state, kart, frac, lateral, lap = 2) {
  const track = state.track;
  const s = frac * track.length;
  const spot = pointAt(track, s, lateral);
  kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle;
  kart.sampleIndex = spot.index;
  kart.s = s; kart.lateral = lateral; kart.onRoad = true; kart.onShortcut = false;
  kart.total = (lap - 1) * track.length + s;
  kart.lap = lap;
  kart.speed = 430;
  kart.vx = Math.cos(spot.angle) * 430;
  kart.vy = Math.sin(spot.angle) * 430;
  return kart;
}

function confetti(state, x, y, n, seed) {
  const rng = mulberry32(seed);
  const colors = ['#ffcf3f', '#38b6ff', '#ef476f', '#2fbf71', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = 40 + rng() * 190;
    state.effects.particles.push({
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7,
      vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30,
      life: 0.9, maxLife: 1, color: colors[i % colors.length], size: 4 + rng() * 5,
    });
  }
}

export function stageShot(state, shot, api) {
  state.time = 42.5;
  state.muted = false;
  if (shot === 'grid') {
    api.setupRace(0);
    state.screen = 'countdown';
    state.countdown = 2.4;
    state.raceTime = 0;
    state.ticker = 'Eight karts on the grid at CORAL COVE — pole for MARINA, you start 4th with a clear run to turn 1.';
    const mid = pointAt(state.track, -180, 0);
    state.cam = { x: mid.x, y: mid.y };
    return;
  }
  if (shot === 'items') {
    api.setupRace(0);
    state.screen = 'race';
    state.raceTime = 58.2;
    const [player, marina, kobalt, verde, solana, violet, pearl, basalt] = state.karts;
    // Final lap at the pier shortcut mouth: shield up, gull away, slick down.
    place(state, marina, 0.330, -30, 3);
    place(state, kobalt, 0.318, 44, 3);
    place(state, player, 0.304, -18, 3);
    place(state, verde, 0.288, 52, 3);
    place(state, solana, 0.274, -52, 3);
    place(state, violet, 0.258, 20, 3);
    place(state, pearl, 0.242, -34, 3);
    place(state, basalt, 0.226, 48, 3);
    player.item = 'kelp';
    player.shieldT = 9;
    player.boostT = 1.4; player.boostKind = 'GUST BOOST';
    player.bestLap = 20.9;
    marina.item = 'aegis';
    kobalt.shieldT = 6;
    verde.spinT = 0.62; verde.spinFrom = verde.angle - 1.9; verde.angle += 1.1;
    verde.speed = 90;
    const slickAt = pointAt(state.track, 0.291 * state.track.length, 6);
    state.effects.slicks.push({ x: slickAt.x, y: slickAt.y, r: 40, owner: 0, armT: 0, life: 20 });
    const mineAt = pointAt(state.track, 0.306 * state.track.length, -58);
    state.effects.mines.push({ x: mineAt.x, y: mineAt.y, r: 30, owner: 2, armT: 0, life: 20, pulse: 2 });
    state.effects.gulls.push({
      x: player.x + Math.cos(player.angle) * 150, y: player.y + Math.sin(player.angle) * 150 - 40,
      vx: Math.cos(player.angle) * 560, vy: Math.sin(player.angle) * 560,
      target: marina, owner: 0, life: 6, flap: 3.2,
    });
    floater(state.effects, verde.x, verde.y - 60, 'VERDE SPINS!', '#ffe66d');
    floater(state.effects, player.x, player.y - 120, 'AEGIS UP', '#7ee8c7');
    confetti(state, player.x, player.y, 26, 77);
    state.banner = '';
    state.bannerT = 0;
    state.ticker = 'FINAL LAP at the PIER SHORTCUT: your seagull is hunting MARINA, VERDE spun on the kelp!';
    state.cup.points = [12, 15, 10, 8, 6, 4, 2, 1];
    state.standings = api.rankKarts(state.karts);
    state.cam = { x: player.x + Math.cos(player.angle) * 90, y: player.y + Math.sin(player.angle) * 90 };
    return;
  }
  if (shot === 'finish') {
    api.setupRace(0);
    state.raceTime = 64.8;
    const times = [64.8, 66.1, 67.4, 68.3, 69.6, 70.8, 72.2, 74.0];
    state.karts.forEach((kart, i) => {
      place(state, kart, 0.012 - i * 0.004, (i % 2 ? 44 : -44), 3);
      kart.finished = true;
      kart.finishTime = times[i];
      kart.bestLap = 20.4 + i * 0.4;
      kart.lap = 4;
    });
    state.karts[0].bestLap = 20.4;
    state.cup.raceIndex = 0;
    state.cup.points = [0, 0, 0, 0, 0, 0, 0, 0];
    state.ticker = '🏁 YOU cross first at CORAL COVE — 15 cup points and the podium top step!';
    api.enterFinish();
    const mid = pointAt(state.track, -60, 0);
    state.cam = { x: mid.x, y: mid.y };
    return;
  }
  // Default cover shot: mid-race, lap 2, second place, everything on screen.
  api.setupRace(0);
  state.screen = 'race';
  state.raceTime = 41.7;
  const [player, marina, kobalt, verde, solana, violet, pearl, basalt] = state.karts;
  place(state, marina, 0.462, -26, 2);
  place(state, player, 0.442, 18, 2);
  place(state, kobalt, 0.422, -48, 2);
  place(state, verde, 0.406, 40, 2);
  place(state, solana, 0.390, -14, 2);
  place(state, violet, 0.374, 54, 2);
  place(state, pearl, 0.358, -40, 2);
  place(state, basalt, 0.342, 12, 2);
  player.item = 'gull';
  player.drifting = true;
  player.driftDir = 1;
  player.driftCharge = 1.5;
  player.driftTier = 2;
  player.boostT = 1.1;
  player.boostKind = 'GOLD MINI-TURBO';
  player.bestLap = 21.2;
  player.speed = 612;
  marina.item = 'kelp';
  kobalt.item = 'aegis';
  verde.shieldT = 8;
  solana.boostT = 0.9; solana.boostKind = 'BOOST PAD';
  floater(state.effects, player.x, player.y - 128, '★ GOLD MINI-TURBO!', '#ffd166');
  floater(state.effects, marina.x, marina.y - 96, '? BOX AHEAD', '#7ee8fa');
  confetti(state, player.x, player.y, 30, 1234);
  state.ticker = 'Lap 2/3: MARINA leads, you hold a SEAGULL STRIKE in 2nd — item boxes dead ahead!';
  state.cup.points = [0, 0, 0, 0, 0, 0, 0, 0];
  state.standings = api.rankKarts(state.karts);
  state.cam = { x: player.x + Math.cos(player.angle) * 40, y: player.y + Math.sin(player.angle) * 40 };
}
