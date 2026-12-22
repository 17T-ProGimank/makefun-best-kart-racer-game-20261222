// hud-and-screens.js — every pixel that is not the world: dense race HUD
// (position, lap, standings, minimap, item slot, drift meter, ticker),
// title/track-select, countdown, pause and the podium/cup results.
import { LAPS, TRACKS, fmtTime, itemById } from './track-data.js';
import { roundRect } from './render-track.js';

export const W = 1280, H = 720;
const INK = '#14202b', PAPER = '#ffffff', GOLD = '#ffcf3f';

function panel(ctx, x, y, w, h, alpha = 0.86) {
  ctx.fillStyle = `rgba(20,32,43,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = PAPER, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(ctx, state, x, y, w, h, label, action, hot = false) {
  ctx.fillStyle = hot ? GOLD : 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = hot ? '#ffffff' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 22, hot ? INK : PAPER, 'center', 900);
  state.buttons.push({ x, y, w, h, action });
}

export function drawHud(ctx, state) {
  const player = state.karts[0];
  // Top bar: position and lap huge — the two facts a screenshot must prove.
  panel(ctx, 0, -14, W, 82, 0.92);
  text(ctx, 'POS', 22, 20, 17, '#9fd8e8');
  text(ctx, `${player.position}`, 22, 50, 44, GOLD, 'left', 900);
  text(ctx, '/ 8', 66, 54, 24, PAPER);
  text(ctx, 'LAP', 150, 20, 17, '#9fd8e8');
  text(ctx, `${Math.min(player.lap, LAPS)} / ${LAPS}`, 150, 50, 38, PAPER, 'left', 900);
  if (player.lap === LAPS && !player.finished) text(ctx, 'FINAL LAP!', 262, 50, 24, '#ff8c42', 'left', 900);
  text(ctx, state.track.def.name, W / 2, 22, 25, PAPER, 'center', 900);
  text(ctx, `TIME ${fmtTime(state.raceTime)}   ·   BEST LAP ${fmtTime(player.bestLap)}   ·   CUP RACE ${state.cup.raceIndex + 1}/3`,
    W / 2, 52, 20, '#cfe8f2', 'center');
  text(ctx, state.muted ? '🔇 M' : '🔊 M', W - 24, 24, 20, PAPER, 'right');
  text(ctx, player.onShortcut ? '➤ SHORTCUT!' : player.onRoad ? 'ON TRACK' : `OFFROAD ${state.track.def.offroad.toUpperCase()}!`,
    W - 24, 52, 20, player.onRoad ? '#7ee8c7' : '#ff8c42', 'right', 900);
  // Commentary ticker.
  panel(ctx, 0, 68, W, 30, 0.72);
  text(ctx, '📣 ' + state.ticker, 18, 84, 19, '#ffe9a8');
  drawStandings(ctx, state);
  drawMinimap(ctx, state);
  drawItemSlot(ctx, state);
  drawSpeedo(ctx, state);
  // Footer: controls always visible, never buried in a menu.
  panel(ctx, 0, H - 34, W, 48, 0.9);
  text(ctx, 'W/↑ drive · S/↓ brake · A D steer · SHIFT/SPACE drift → release for mini-turbo · E / click item · R respawn · P pause · M mute',
    W / 2, H - 16, 18, '#cfe8f2', 'center');
  if (player.wrongWay) banner(ctx, '⚠ WRONG WAY!', '#e63946');
  else if (state.banner && state.bannerT > 0) banner(ctx, state.banner, GOLD, INK);
}

function banner(ctx, str, bg, fg = PAPER) {
  ctx.fillStyle = bg;
  roundRect(ctx, W / 2 - 260, 128, 520, 62, 16); ctx.fill();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, str, W / 2, 160, 36, fg, 'center', 900);
}

function drawStandings(ctx, state) {
  panel(ctx, 12, 108, 248, 292);
  text(ctx, 'STANDINGS', 26, 130, 18, '#9fd8e8', 'left', 900);
  text(ctx, 'CUP PTS', 246, 130, 15, '#9fd8e8', 'right', 900);
  state.standings.forEach((kart, i) => {
    const y = 158 + i * 30;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.28)';
      roundRect(ctx, 18, y - 13, 236, 27, 8); ctx.fill();
    }
    ctx.fillStyle = kart.def.color;
    roundRect(ctx, 24, y - 9, 26, 18, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${i + 1}`, 58, y + 1, 19, PAPER, 'left', 900);
    text(ctx, kart.def.name, 80, y + 1, 16, kart.isPlayer ? GOLD : PAPER, 'left', 900);
    const gap = kart.finished ? fmtTime(kart.finishTime)
      : i === 0 ? 'LEADER' : `-${((state.standings[0].total - kart.total) / 430).toFixed(1)}s`;
    text(ctx, gap, 204, y + 1, 15, '#cfe8f2', 'right');
    text(ctx, `${state.cup.points[kart.index]}`, 246, y + 1, 16, '#ffe9a8', 'right', 900);
  });
}

function drawMinimap(ctx, state) {
  const x = W - 232, y = 108, w = 220, h = 220;
  panel(ctx, x, y, w, h);
  text(ctx, 'TRACK MAP', x + 14, y + 20, 16, '#9fd8e8', 'left', 900);
  const samples = state.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of samples) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = Math.min((w - 28) / (maxX - minX), (h - 52) / (maxY - minY));
  const ox = x + w / 2 - (minX + maxX) / 2 * scale;
  const oy = y + h / 2 + 14 - (minY + maxY) / 2 * scale;
  const px = (p) => [ox + p.x * scale, oy + p.y * scale];
  ctx.strokeStyle = '#e8f4f8'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((p, i) => { const [a, b] = px(p); i === 0 ? ctx.moveTo(a, b) : ctx.lineTo(a, b); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4; ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const [ax, ay] = px(state.track.shortcut.a), [bx, by] = px(state.track.shortcut.b);
  ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
  const [sx, sy] = px(samples[0]);
  text(ctx, '🏁', sx, sy - 12, 17, PAPER, 'center');
  for (const kart of [...state.karts].reverse()) {
    const [kx, ky] = px(kart);
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(kx, ky, kart.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? GOLD : INK; ctx.lineWidth = kart.isPlayer ? 3.5 : 2; ctx.stroke();
  }
  text(ctx, '┄ shortcut', x + w - 14, y + h - 16, 15, '#ffe66d', 'right');
}

function drawItemSlot(ctx, state) {
  const player = state.karts[0];
  const x = 12, y = H - 156, w = 268, h = 112;
  panel(ctx, x, y, w, h, 0.92);
  text(ctx, 'ITEM  [E / CLICK]', x + 16, y + 20, 16, '#9fd8e8', 'left', 900);
  if (player.item) {
    const item = itemById(player.item);
    ctx.fillStyle = item.color;
    roundRect(ctx, x + 16, y + 36, 62, 62, 14); ctx.fill();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, item.icon, x + 47, y + 68, 40, INK, 'center', 900);
    text(ctx, item.name, x + 92, y + 54, 21, PAPER, 'left', 900);
    wrapText(ctx, item.blurb, x + 92, y + 80, 164, 15, '#cfe8f2');
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    roundRect(ctx, x + 16, y + 36, 62, 62, 14); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, '?', x + 47, y + 68, 38, 'rgba(255,255,255,0.55)', 'center', 900);
    text(ctx, 'EMPTY SLOT', x + 92, y + 54, 21, PAPER, 'left', 900);
    text(ctx, 'Drive through a ? box', x + 92, y + 80, 16, '#cfe8f2');
    text(ctx, 'to draw one of 6 items', x + 92, y + 98, 16, '#cfe8f2');
  }
  if (player.shieldT > 0) text(ctx, `◉ SHIELD ${player.shieldT.toFixed(0)}s`, x + w - 14, y + 20, 16, '#7ee8c7', 'right', 900);
  if (player.surgeT > 0) text(ctx, `★ SURGE ${player.surgeT.toFixed(1)}s`, x + w - 14, y + 20, 16, GOLD, 'right', 900);
}

function drawSpeedo(ctx, state) {
  const player = state.karts[0];
  const x = W / 2 - 190, y = H - 132, w = 380, h = 88;
  panel(ctx, x, y, w, h, 0.88);
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  text(ctx, `${kmh}`, x + 26, y + 44, 52, player.boostT > 0 ? GOLD : PAPER, 'left', 900);
  text(ctx, 'km/h', x + 118, y + 56, 19, '#9fd8e8');
  text(ctx, player.boostT > 0 ? `🔥 ${player.boostKind}` : player.drifting ? 'DRIFTING…' : '—',
    x + w - 18, y + 24, 19, player.boostT > 0 ? '#ffb703' : '#cfe8f2', 'right', 900);
  // Drift charge meter: blue at tier 1, gold at tier 2.
  text(ctx, 'DRIFT', x + 196, y + 52, 15, '#9fd8e8', 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 196, y + 62, 164, 14, 7); ctx.fill();
  const frac = Math.min(1, player.driftCharge / 1.5);
  if (frac > 0) {
    ctx.fillStyle = player.driftTier === 2 ? GOLD : player.driftTier === 1 ? '#38b6ff' : '#e8f4f8';
    roundRect(ctx, x + 196, y + 62, 164 * frac, 14, 7); ctx.fill();
  }
  for (const mark of [0.65 / 1.5, 1]) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(x + 196 + 164 * mark - 1.5, y + 59, 3, 20);
  }
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color);
      line = ''; yy += size + 4;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
}

export function drawCountdown(ctx, state) {
  drawHud(ctx, state);
  const n = Math.ceil(state.countdown);
  const label = state.countdown > 0.15 ? `${Math.min(3, n)}` : 'GO!';
  ctx.fillStyle = 'rgba(20,32,43,0.22)';
  ctx.fillRect(0, 98, W, H - 132);
  text(ctx, `${state.track.def.name} — ${LAPS} LAPS · 8 KARTS ON THE GRID`, W / 2, 140, 30, PAPER, 'center', 900);
  // Compact disc up top so all eight gridded karts stay visible below it.
  ctx.save();
  ctx.translate(W / 2, 232);
  const pop = 1 + (state.countdown % 1) * 0.18;
  ctx.scale(pop, pop);
  ctx.fillStyle = label === 'GO!' ? '#2fbf71' : GOLD;
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 7; ctx.stroke();
  text(ctx, label, 0, 3, label === 'GO!' ? 42 : 64, INK, 'center', 900);
  ctx.restore();
  // Start lights flanking the disc.
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = state.countdown <= 3 - i ? '#e63946' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(W / 2 + side * (120 + i * 58), 232, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAPER; ctx.lineWidth = 4; ctx.stroke();
    }
  }
}

export function drawTitle(ctx, state) {
  // Dim the staged grid behind, then the full pitch in one legible frame.
  ctx.fillStyle = 'rgba(13,27,42,0.78)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '🌊 TIDAL DRIFT GP', W / 2, 74, 72, GOLD, 'center', 900);
  text(ctx, '3 tracks · 8 karts · 6 items · drift-boost · shortcuts · 3-lap cup',
    W / 2, 128, 27, PAPER, 'center', 900);
  text(ctx, 'Drift the hairpins, bank a gold mini-turbo, thread the shortcut, and let a seagull settle first place.',
    W / 2, 162, 20, '#cfe8f2', 'center');
  TRACKS.forEach((def, i) => {
    const x = 70 + i * 390, y = 196, w = 360, h = 218;
    const selected = state.selectedTrack === i;
    ctx.fillStyle = selected ? 'rgba(255,207,63,0.22)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = selected ? 5 : 2.5; ctx.stroke();
    text(ctx, `RACE ${i + 1}`, x + 22, y + 34, 18, '#9fd8e8', 'left', 900);
    wrapText(ctx, def.name, x + 22, y + 68, w - 44, 27, PAPER);
    text(ctx, def.tag, x + 22, y + 128, 18, '#ffe9a8');
    text(ctx, `➤ ${def.shortcutName} · boost pads ×6 · ? boxes ×12`, x + 22, y + 158, 17, '#cfe8f2');
    const pts = state.cup.points[0];
    text(ctx, i === state.cup.raceIndex ? '▶ NEXT IN CUP' : i < state.cup.raceIndex ? '✓ RACED' : 'LATER IN CUP',
      x + 22, y + 190, 18, selected ? GOLD : '#9fd8e8', 'left', 900);
    if (i === 0) text(ctx, `your cup pts: ${pts}`, x + w - 22, y + 190, 17, '#ffe9a8', 'right');
    state.buttons.push({ x, y, w, h, action: `track-${i}` });
  });
  // Item legend: all six, named, before the first box is ever touched.
  panel(ctx, 70, 436, 1140, 108, 0.9);
  text(ctx, 'THE 6 ITEMS — boxes favour whoever is behind', 94, 462, 19, '#9fd8e8', 'left', 900);
  const legend = [
    ['»', 'GUST BOOST', '#38b6ff'], ['◉', 'AEGIS SHIELD', '#7ee8c7'],
    ['≋', 'KELP SLICK', '#57c84b'], ['✸', 'BUBBLE MINE', '#ff5d8f'],
    ['⌒', 'SEAGULL STRIKE', '#ffffff'], ['★', 'STARFRUIT SURGE', '#ffd166'],
  ];
  legend.forEach(([icon, name, color], i) => {
    const x = 94 + (i % 3) * 380, y = 496 + Math.floor(i / 3) * 36;
    ctx.fillStyle = color;
    roundRect(ctx, x, y - 15, 32, 32, 8); ctx.fill();
    text(ctx, icon, x + 16, y + 2, 22, INK, 'center', 900);
    text(ctx, name, x + 44, y + 1, 20, PAPER, 'left', 900);
  });
  button(ctx, state, W / 2 - 230, 566, 460, 66,
    state.cup.raceIndex === 0 ? '🏁 START THE CUP — RACE 1' : `🏁 RACE ${state.cup.raceIndex + 1} OF 3`, 'start', true);
  text(ctx, 'WASD / arrows drive · SHIFT drift · E item · mouse works too · best lap & cup saved locally',
    W / 2, 662, 19, '#cfe8f2', 'center');
  if (state.storedBest) {
    text(ctx, `🏆 Stored best lap: ${fmtTime(state.storedBest)}`, W / 2, 692, 18, GOLD, 'center', 900);
  }
}

export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(13,27,42,0.82)';
  ctx.fillRect(0, 0, W, H);
  const player = state.karts[0];
  const place = player.position;
  const headline = place === 1 ? '🏆 YOU WIN THE RACE!' : place <= 3 ? `🏁 PODIUM — ${ordinal(place)} PLACE` : `🏁 ${ordinal(place)} PLACE`;
  text(ctx, headline, W / 2, 62, 54, place === 1 ? GOLD : PAPER, 'center', 900);
  text(ctx, `${state.track.def.name} · your time ${fmtTime(player.finishTime ?? state.raceTime)} · best lap ${fmtTime(player.bestLap)}`,
    W / 2, 106, 22, '#cfe8f2', 'center');
  // Podium blocks for the top three.
  const podium = [state.standings[1], state.standings[0], state.standings[2]];
  const heights = [104, 148, 76], labels = ['2nd', '1st', '3rd'];
  podium.forEach((kart, i) => {
    if (!kart) return;
    const x = W / 2 - 270 + i * 190, base = 360, h = heights[i];
    ctx.fillStyle = ['#c0c8d4', GOLD, '#e0a370'][i];
    roundRect(ctx, x, base - h, 170, h, 12); ctx.fill();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, labels[i], x + 85, base - h / 2, 40, INK, 'center', 900);
    // Mini kart on top of each block.
    ctx.fillStyle = kart.def.color;
    roundRect(ctx, x + 38, base - h - 46, 94, 40, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 78, base - h - 26, 17, 0, Math.PI * 2);
    ctx.fillStyle = kart.def.color; ctx.fill(); ctx.stroke();
    text(ctx, kart.def.name, x + 85, base - h - 70, 22, kart.isPlayer ? GOLD : PAPER, 'center', 900);
  });
  // Full results + cup table side by side.
  panel(ctx, 120, 378, 500, 252, 0.94);
  text(ctx, 'RACE RESULTS', 144, 404, 20, '#9fd8e8', 'left', 900);
  state.standings.forEach((kart, i) => {
    const y = 434 + i * 24;
    ctx.fillStyle = kart.def.color;
    roundRect(ctx, 144, y - 8, 24, 16, 4); ctx.fill();
    text(ctx, `${i + 1}. ${kart.def.name}`, 180, y, 19, kart.isPlayer ? GOLD : PAPER, 'left', 900);
    text(ctx, kart.finished ? fmtTime(kart.finishTime) : `+${((state.standings[0].total - kart.total) / 430).toFixed(1)}s`,
      470, y, 18, '#cfe8f2', 'right');
    text(ctx, `+${state.cup.lastPoints[kart.index]} pts`, 596, y, 18, '#ffe9a8', 'right', 900);
  });
  panel(ctx, 660, 378, 500, 252, 0.94);
  text(ctx, `CUP STANDINGS — AFTER RACE ${state.cup.raceIndex + 1}/3`, 684, 404, 20, '#9fd8e8', 'left', 900);
  const cupOrder = [...state.karts].sort((a, b) => state.cup.points[b.index] - state.cup.points[a.index]);
  cupOrder.forEach((kart, i) => {
    const y = 434 + i * 24;
    ctx.fillStyle = kart.def.color;
    roundRect(ctx, 684, y - 8, 24, 16, 4); ctx.fill();
    text(ctx, `${i + 1}. ${kart.def.name}`, 720, y, 19, kart.isPlayer ? GOLD : PAPER, 'left', 900);
    text(ctx, `${state.cup.points[kart.index]} pts`, 1136, y, 19, '#ffe9a8', 'right', 900);
  });
  const last = state.cup.raceIndex >= 2;
  button(ctx, state, W / 2 - 250, 646, 500, 58,
    last ? '🏆 CUP COMPLETE — BACK TO TITLE' : `➤ NEXT: ${TRACKS[state.cup.raceIndex + 1].name}`, 'next', true);
}

export function drawPause(ctx, state) {
  drawHud(ctx, state);
  ctx.fillStyle = 'rgba(13,27,42,0.72)';
  ctx.fillRect(0, 98, W, H - 132);
  text(ctx, '⏸ PAUSED', W / 2, 250, 56, PAPER, 'center', 900);
  text(ctx, `${state.track.def.name} · lap ${Math.min(state.karts[0].lap, LAPS)}/${LAPS} · pos ${state.karts[0].position}/8`,
    W / 2, 304, 24, '#cfe8f2', 'center');
  button(ctx, state, W / 2 - 170, 350, 340, 58, '▶ RESUME (P)', 'resume', true);
  button(ctx, state, W / 2 - 170, 426, 340, 58, '↺ RESTART RACE', 'restart');
  button(ctx, state, W / 2 - 170, 502, 340, 58, '⌂ TITLE / TRACK SELECT', 'title');
}

export const ordinal = (n) => ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] ?? `${n}th`;
