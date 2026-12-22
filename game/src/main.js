// main.js — TIDAL DRIFT GP game loop and state machine: title/track-select,
// countdown on the grid, the race itself, pause, podium + cup standings.
// Wires physics, AI, items, rendering, HUD, input and synth audio together.
import { RACERS, TRACKS, buildTrack, mulberry32, pointAt } from './track-data.js';
import { collideKarts, createKart, rankKarts, respawn, stepKart } from './race-physics.js';
import { aiInput, aiWantsItem } from './ai-racers.js';
import { makeEffects, spawnParticles, stepEffects, stepPickups, useItem } from './items-and-effects.js';
import { drawWorld } from './render-track.js';
import { drawKarts } from './render-karts.js';
import { H, W, drawCountdown, drawFinish, drawHud, drawPause, drawTitle, ordinal } from './hud-and-screens.js';
import { AudioSynth } from './audio-synth.js';
import { InputControls } from './input-controls.js';
import { stageShot } from './shot-staging.js';

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const input = new InputControls(canvas);
const audio = new AudioSynth();
const statusEl = document.getElementById('status');

const state = {
  screen: 'title', time: 0, raceTime: 0, countdown: 0, lastCountBeep: 4,
  track: null, karts: [], standings: [], effects: makeEffects(),
  selectedTrack: 0, ticker: 'Welcome to TIDAL DRIFT GP — 3 tracks, 8 karts, one cup.',
  banner: '', bannerT: 0, buttons: [], muted: false, frozen: false,
  cam: { x: 0, y: 0 }, finishTimer: 0, pointsApplied: false,
  rng: mulberry32(20261223),
  cup: { raceIndex: 0, points: RACERS.map(() => 0), lastPoints: RACERS.map(() => 0) },
  storedBest: loadStored('tidal-best-lap'),
};
const trackCache = TRACKS.map((def) => buildTrack(def));

function loadStored(key) {
  try { const v = Number(localStorage.getItem(key)); return v > 0 ? v : null; }
  catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* private mode */ }
}

export function setupRace(trackIndex) {
  state.track = trackCache[trackIndex];
  state.selectedTrack = trackIndex;
  // Fresh item boxes every race; grid order rotates so the player starts 4th.
  for (const box of state.track.itemBoxes) box.taken = 0;
  const gridOrder = [3, 0, 1, 2, 4, 5, 6, 7];   // racer index -> grid slot
  state.karts = RACERS.map((def, i) => createKart(def, i, gridOrder[i], state.track));
  state.effects = makeEffects();
  state.raceTime = 0;
  state.finishTimer = 0;
  state.pointsApplied = false;
  state.standings = rankKarts(state.karts);
  const mid = pointAt(state.track, -180, 0);
  state.cam = { x: mid.x, y: mid.y };
  state.ticker = `${state.track.def.name}: ${state.track.def.tag}. Shortcut: ${state.track.def.shortcutName}.`;
}

export function startCountdown() {
  setupRace(state.cup.raceIndex);
  state.screen = 'countdown';
  state.countdown = 3.4;
  state.lastCountBeep = 4;
  announce(`${state.track.def.name}, 3 laps. Countdown started.`);
}

export function enterFinish() {
  if (!state.pointsApplied) {
    state.pointsApplied = true;
    state.standings = rankKarts(state.karts);
    state.standings.forEach((kart, i) => {
      state.cup.lastPoints[kart.index] = CUP_POINTS[i];
      state.cup.points[kart.index] += CUP_POINTS[i];
    });
    const player = state.karts[0];
    if (isFinite(player.bestLap) && (!state.storedBest || player.bestLap < state.storedBest)) {
      state.storedBest = player.bestLap;
      store('tidal-best-lap', player.bestLap);
    }
    store('tidal-cup-points', JSON.stringify(state.cup.points));
  }
  state.screen = 'finish';
  audio.play('finish');
  announce(`Race finished. You placed ${ordinal(state.karts[0].position)} of 8.`);
}

function announce(msg) { if (statusEl) statusEl.textContent = msg; }
function setTicker(msg) { state.ticker = msg; }
function showBanner(msg) { state.banner = msg; state.bannerT = 2.4; }

function handleEvents(events) {
  for (const ev of events) {
    const kart = ev.kart;
    switch (ev.type) {
      case 'drift-start': if (kart.isPlayer) audio.play('drift'); break;
      case 'drift-boost':
        if (kart.isPlayer) {
          audio.play('boost');
          setTicker(ev.tier === 2 ? '★ GOLD MINI-TURBO! That drift paid out.' : 'Mini-turbo banked — drift longer for gold.');
        }
        spawnParticles(state.effects, kart.x, kart.y, 12, ev.tier === 2 ? '#ffd166' : '#38b6ff', 200, 0.5, 5);
        break;
      case 'boost-pad': if (kart.isPlayer) { audio.play('boost'); setTicker('Boost pad! Orange chevrons = free speed.'); } break;
      case 'item-got':
        if (kart.isPlayer) { audio.play('pickup'); setTicker('Item drawn — press E or click to fire it.'); }
        break;
      case 'item-used':
        if (ev.item === 'gull') { audio.play('gull'); setTicker(`⌒ ${kart.def.name} launches a SEAGULL STRIKE!`); }
        else if (kart.isPlayer) audio.play(ev.item === 'aegis' ? 'shield' : 'boost');
        else setTicker(`${kart.def.name} fires ${ev.item.toUpperCase()}!`);
        break;
      case 'spin':
        audio.play('hit');
        setTicker(`💫 ${kart.def.name} spins on the ${ev.sourceName} — exactly once, then back in it.`);
        if (kart.isPlayer) showBanner('💫 YOU SPUN!');
        break;
      case 'shield-pop':
        audio.play('shield');
        setTicker(`◉ ${kart.def.name}'s AEGIS SHIELD eats the ${ev.sourceName}!`);
        break;
      case 'hit-blocked': setTicker(`★ ${kart.def.name}'s STARFRUIT SURGE shrugs off the hit!`); break;
      case 'bump': audio.play('bump'); break;
      case 'lap':
        if (kart.isPlayer) {
          audio.play('lap');
          showBanner(ev.lap >= 3 ? '🔔 FINAL LAP!' : `LAP ${ev.lap} / 3`);
          setTicker(ev.lap >= 3
            ? 'FINAL LAP — shortcut or safe line? The cup is watching.'
            : `Lap ${ev.lap} of 3. Best lap so far ${kart.bestLap === Infinity ? '—' : kart.bestLap.toFixed(1) + 's'}.`);
        } else if (ev.lap >= 3 && kart.position === 1) {
          setTicker(`🔔 ${kart.def.name} starts the FINAL LAP in the lead!`);
        }
        break;
      case 'finish':
        setTicker(`🏁 ${kart.def.name} crosses the line ${ordinal(kart.position)}!`);
        if (kart.isPlayer) {
          showBanner(kart.position === 1 ? '🏆 YOU WIN!' : `🏁 ${ordinal(kart.position).toUpperCase()} PLACE!`);
          audio.play('finish');
        }
        break;
    }
  }
}

function updateRace(dt) {
  state.raceTime += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  const events = [];
  const player = state.karts[0];
  const drive = player.finished
    ? aiInput(player, state.track, { playerTotal: player.total }, dt, state.rng)
    : input.drive();
  stepKart(player, drive, state.track, dt, state.raceTime, events);
  for (const kart of state.karts.slice(1)) {
    const ai = aiInput(kart, state.track, { playerTotal: player.total }, dt, state.rng);
    stepKart(kart, ai, state.track, dt, state.raceTime, events);
    if (aiWantsItem(kart, state.karts, dt, state.rng)) useItem(state, kart, events);
  }
  collideKarts(state.karts, events);
  stepPickups(state, dt, events);
  stepEffects(state, dt, events);
  state.standings = rankKarts(state.karts);
  handleEvents(events);
  // Exhaust puffs + drift smoke keep still frames alive.
  for (const kart of state.karts) {
    if (kart.exhaust > 1 && Math.abs(kart.speed) > 120) {
      kart.exhaust = 0;
      spawnParticles(state.effects,
        kart.x - Math.cos(kart.angle) * 38, kart.y - Math.sin(kart.angle) * 38,
        1, kart.drifting ? '#e8f4f8' : 'rgba(200,215,225,0.9)', 40, 0.55, kart.drifting ? 8 : 5);
    }
  }
  audio.setEngine(Math.min(1, Math.abs(player.speed) / 620), player.boostT > 0, true);
  if (player.finished) {
    state.finishTimer += dt;
    if (state.finishTimer > 3 || state.karts.every((k) => k.finished)) enterFinish();
  }
}

function update(dt) {
  state.time += dt;
  const taps = input.drainTaps();
  const click = input.drainClick();
  for (const tap of taps) {
    if (tap === 'm') { state.muted = audio.toggleMute(); setTicker(state.muted ? '🔇 Sound off.' : '🔊 Sound on.'); }
    if (state.screen === 'title') {
      if (tap === 'enter' || tap === ' ') { audio.ensure(); audio.play('click'); startCountdown(); }
      if (['1', '2', '3'].includes(tap)) {
        state.cup.raceIndex = Number(tap) - 1;
        state.selectedTrack = state.cup.raceIndex;
        setupRace(state.selectedTrack);
      }
    } else if (state.screen === 'race') {
      if (tap === 'e') useItem(state, state.karts[0], []);
      if (tap === 'r') { respawn(state.karts[0], state.track); setTicker('Back on the ribbon — go!'); }
      if (tap === 'p' || tap === 'escape') state.screen = 'pause';
    } else if (state.screen === 'pause') {
      if (tap === 'p' || tap === 'escape' || tap === 'enter') state.screen = 'race';
    } else if (state.screen === 'finish') {
      if (tap === 'enter' || tap === ' ') nextAfterFinish();
    }
  }
  if (click) handleClick(click);

  if (state.screen === 'countdown') {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown);
    if (beep < state.lastCountBeep && beep >= 1) { state.lastCountBeep = beep; audio.play('count'); }
    if (state.countdown <= 0) {
      state.screen = 'race';
      state.raceTime = 0;
      for (const kart of state.karts) kart.lapStart = 0;
      showBanner('🟢 GO!');
      setTicker('GO! First ? boxes are just past the beach straight — boxes favour the back of the pack.');
      audio.play('go');
      announce('Go! Race started.');
    }
  } else if (state.screen === 'race') {
    updateRace(dt);
  }
  // Camera: grid framing on title/countdown, chase cam in the race.
  const player = state.karts[0];
  let tx, ty;
  if (state.screen === 'race' || state.screen === 'pause' || state.screen === 'finish') {
    tx = player.x + Math.cos(player.angle) * 110 + player.vx * 0.22;
    ty = player.y + Math.sin(player.angle) * 110 + player.vy * 0.22;
  } else {
    const mid = pointAt(state.track, -180, 0);
    tx = mid.x; ty = mid.y;
  }
  const k = Math.min(1, dt * 4.5);
  state.cam.x += (tx - state.cam.x) * k;
  state.cam.y += (ty - state.cam.y) * k;
  if (state.screen !== 'race') audio.setEngine(0, false, false);
}

function nextAfterFinish() {
  if (state.cup.raceIndex >= 2) {
    state.cup = { raceIndex: 0, points: RACERS.map(() => 0), lastPoints: RACERS.map(() => 0) };
    state.screen = 'title';
    setupRace(0);
  } else {
    state.cup.raceIndex += 1;
    startCountdown();
  }
}

function handleClick(click) {
  audio.ensure();
  for (const btn of state.buttons) {
    if (click.x < btn.x || click.x > btn.x + btn.w || click.y < btn.y || click.y > btn.y + btn.h) continue;
    audio.play('click');
    if (btn.action.startsWith('track-')) {
      state.cup.raceIndex = Number(btn.action.slice(6));
      state.selectedTrack = state.cup.raceIndex;
      setupRace(state.selectedTrack);
    } else if (btn.action === 'start') startCountdown();
    else if (btn.action === 'next') nextAfterFinish();
    else if (btn.action === 'resume') state.screen = 'race';
    else if (btn.action === 'restart') startCountdown();
    else if (btn.action === 'title') { state.screen = 'title'; setupRace(state.cup.raceIndex); }
    return;
  }
  // Clicking the world in a race fires the held item.
  if (state.screen === 'race') useItem(state, state.karts[0], []);
}

function render() {
  state.buttons = [];
  const view = { x: state.cam.x - W / 2, y: state.cam.y - H / 2, w: W, h: H };
  ctx.save();
  ctx.translate(-view.x, -view.y);
  drawWorld(ctx, state, view);
  drawKarts(ctx, state);
  ctx.restore();
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'countdown') drawCountdown(ctx, state);
  else if (state.screen === 'pause') drawPause(ctx, state);
  else if (state.screen === 'finish') drawFinish(ctx, state);
  else drawHud(ctx, state);
}

// Boot: title over the staged grid, or a deterministic screenshot staging.
setupRace(0);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(state, shot, { setupRace, enterFinish, rankKarts });
  state.frozen = true;
}
window.__tidal = state;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    // Fixed substeps keep physics stable on slow frames.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) update(dt / steps);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
