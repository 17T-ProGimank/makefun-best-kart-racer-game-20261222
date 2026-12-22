// render-track.js — paints the circuit: water/ground, kerbed asphalt with
// clear edges, start line, boost pads, item boxes, the marked shortcut and
// scenery. Camera transform is applied by the caller.
import { ROAD_HALF } from './track-data.js';

const TAU = Math.PI * 2;

export function drawWorld(ctx, state, view) {
  const { track } = state, def = track.def;
  // Ground: two-tone mow/sand bands + a water frame so the island reads.
  ctx.fillStyle = def.water;
  ctx.fillRect(view.x - 40, view.y - 40, view.w + 80, view.h + 80);
  ctx.fillStyle = def.ground;
  roundRect(ctx, -1650, -1350, 3300, 2700, 420); ctx.fill();
  ctx.save();
  roundRect(ctx, -1650, -1350, 3300, 2700, 420); ctx.clip();
  ctx.fillStyle = def.groundAlt;
  for (let i = -8; i < 8; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 220, -1350, 220, 2700);
  }
  // Deterministic speckle so flat ground still has texture in a still shot.
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let i = 0; i < 260; i++) {
    const x = -1600 + ((i * 733) % 3200), y = -1300 + ((i * 389) % 2600);
    if (x > view.x - 60 && x < view.x + view.w + 60 && y > view.y - 60 && y < view.y + view.h + 60) {
      ctx.beginPath(); ctx.arc(x, y, 4 + (i % 5), 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  drawShortcut(ctx, state);
  drawRoad(ctx, state, view);
  drawStartLine(ctx, state);
  drawBoostPads(ctx, state);
  drawItemBoxes(ctx, state);
  drawHazards(ctx, state);
  for (const s of track.scenery) {
    if (s.x < view.x - 160 || s.x > view.x + view.w + 160 ||
        s.y < view.y - 160 || s.y > view.y + view.h + 160) continue;
    drawScenery(ctx, s, state.time);
  }
}

function roadPath(ctx, track, view) {
  const samples = track.samples, m = track.count;
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= m; i++) {
    const p = samples[i % m];
    const near = p.x > view.x - 260 && p.x < view.x + view.w + 260 &&
      p.y > view.y - 260 && p.y < view.y + view.h + 260;
    if (near) {
      if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
    } else pen = false;
  }
}

function drawRoad(ctx, state, view) {
  const { track } = state, def = track.def;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Kerb bed, then alternating kerb blocks, then asphalt, then edge lines:
  // four passes are what make the track edge unmistakable in a thumbnail.
  roadPath(ctx, track, view);
  ctx.strokeStyle = def.kerbB; ctx.lineWidth = ROAD_HALF * 2 + 34; ctx.stroke();
  const samples = track.samples, m = track.count;
  for (let i = 0; i < m; i += 6) {
    const a = samples[i], b = samples[(i + 6) % m];
    if (a.x < view.x - 280 || a.x > view.x + view.w + 280 ||
        a.y < view.y - 280 || a.y > view.y + view.h + 280) continue;
    ctx.strokeStyle = (i / 6) % 2 === 0 ? def.kerbA : def.kerbB;
    ctx.lineWidth = ROAD_HALF * 2 + 30;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  roadPath(ctx, track, view);
  ctx.strokeStyle = def.road; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  roadPath(ctx, track, view);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = ROAD_HALF * 1.2; ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 7;
  ctx.setLineDash([34, 40]);
  roadPath(ctx, track, view); ctx.stroke();
  ctx.setLineDash([]);
}

function drawShortcut(ctx, state) {
  const { track } = state, sc = track.shortcut;
  ctx.save();
  ctx.lineCap = 'round';
  // Plank/pier deck with posts, visibly different from asphalt.
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = sc.half * 2 + 16;
  ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
  ctx.strokeStyle = '#c68b4e'; ctx.lineWidth = sc.half * 2;
  ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,55,25,0.55)'; ctx.lineWidth = 5;
  const dx = sc.b.x - sc.a.x, dy = sc.b.y - sc.a.y, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  for (let d = 30; d < len; d += 46) {
    const x = sc.a.x + dx * d / len, y = sc.a.y + dy * d / len;
    ctx.beginPath();
    ctx.moveTo(x - nx * sc.half, y - ny * sc.half);
    ctx.lineTo(x + nx * sc.half, y + ny * sc.half);
    ctx.stroke();
  }
  // Chevrons + a named sign at the mouth: "shortcut you find by trying",
  // but labelled once you are looking at it.
  const ang = Math.atan2(dy, dx);
  ctx.fillStyle = '#ffe66d';
  for (let d = 90; d < len - 40; d += 130) {
    const x = sc.a.x + dx * d / len, y = sc.a.y + dy * d / len;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-16, -26); ctx.lineTo(-4, 0); ctx.lineTo(-16, 26);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const sx = sc.a.x + nx * (sc.half + 44), sy = sc.a.y + ny * (sc.half + 44);
  ctx.fillStyle = '#20303c';
  roundRect(ctx, sx - 108, sy - 26, 216, 52, 10); ctx.fill();
  ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffe66d';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('➤ ' + sc.name, sx, sy + 1);
  ctx.restore();
}

function drawStartLine(ctx, state) {
  const start = state.track.samples[0];
  ctx.save();
  ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  const cell = 24, rows = 2, cols = Math.floor(ROAD_HALF * 2 / cell);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-cell / 2 + r * cell - cell / 2, -ROAD_HALF + c * cell, cell, cell);
    }
  }
  // Gantry posts + banner so the finish reads from across the track.
  ctx.fillStyle = '#20303c';
  ctx.fillRect(-10, -ROAD_HALF - 66, 20, 66);
  ctx.fillRect(-10, ROAD_HALF, 20, 66);
  ctx.restore();
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.fillStyle = 'rgba(32,48,60,0.92)';
  roundRect(ctx, -170, -ROAD_HALF - 118, 340, 52, 12); ctx.fill();
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏁 START / FINISH', 0, -ROAD_HALF - 91);
  ctx.restore();
}

function drawBoostPads(ctx, state) {
  for (const pad of state.track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 7 + pad.s);
    ctx.fillStyle = `rgba(255,140,0,${0.85 * pulse})`;
    roundRect(ctx, -44, -34, 88, 68, 12); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const off of [-22, 6]) {
      ctx.beginPath();
      ctx.moveTo(off + 22, 0); ctx.lineTo(off - 8, -22); ctx.lineTo(off + 2, 0); ctx.lineTo(off - 8, 22);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, state) {
  for (const box of state.track.itemBoxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(state.time * 4 + box.s * 0.01 + box.lat) * 6;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 30 - bob, 30, 10, 0, 0, TAU); ctx.fill();
    const grad = ctx.createLinearGradient(-30, -30, 30, 30);
    grad.addColorStop(0, '#7ee8fa'); grad.addColorStop(0.5, '#38b6ff'); grad.addColorStop(1, '#8b5cf6');
    ctx.fillStyle = grad;
    roundRect(ctx, -30, -30, 60, 60, 12); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 3);
    ctx.restore();
  }
}

function drawHazards(ctx, state) {
  const fx = state.effects;
  for (const s of fx.slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(46,139,60,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 0, s.r, s.r * 0.72, 0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b7f0a8'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#eaffea'; ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('≋ KELP', 0, 1);
    ctx.restore();
  }
  for (const m of fx.mines) {
    ctx.save(); ctx.translate(m.x, m.y);
    const r = m.r * (1 + 0.12 * Math.sin(m.pulse ?? 0));
    ctx.fillStyle = 'rgba(255,93,143,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✸', 0, 2);
    ctx.restore();
  }
}

function drawScenery(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(s.flip * s.scale, s.scale);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(8, 14, 44, 14, 0, 0, TAU); ctx.fill();
  switch (s.kind) {
    case 'palm': case 'tree': {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(10, -30, 22, -58); ctx.stroke();
      ctx.fillStyle = s.kind === 'palm' ? '#2f9e5f' : '#1f7a45';
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + s.seed;
        ctx.save(); ctx.translate(22, -58); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(34, 0, 38, 11, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath(); ctx.arc(16, -48, 8, 0, TAU); ctx.arc(30, -46, 8, 0, TAU); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(-6, -6, 12, 26);
      ctx.fillStyle = '#276749';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -86 + i * 26); ctx.lineTo(38 - i * 7, -18 + i * 22); ctx.lineTo(-38 + i * 7, -18 + i * 22);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.moveTo(-44, 16); ctx.lineTo(-26, -26); ctx.lineTo(8, -42); ctx.lineTo(42, -12); ctx.lineTo(48, 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#aebacd';
      ctx.beginPath(); ctx.moveTo(-26, -26); ctx.lineTo(8, -42); ctx.lineTo(16, -6); ctx.lineTo(-12, 2);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -34); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ef476f';
        ctx.beginPath(); ctx.moveTo(0, -52);
        ctx.arc(0, -34, 54, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'boat': {
      ctx.fillStyle = '#b5651d';
      ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(34, 26); ctx.lineTo(-34, 26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -72); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(4, -70); ctx.lineTo(4, -6); ctx.lineTo(44, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ef476f';
      ctx.beginPath(); ctx.moveTo(-4, -62); ctx.lineTo(-4, -8); ctx.lineTo(-34, -8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'hut': {
      ctx.fillStyle = '#c68b4e'; ctx.fillRect(-46, -26, 92, 52);
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath(); ctx.moveTo(-58, -24); ctx.lineTo(0, -72); ctx.lineTo(58, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a2f18'; ctx.fillRect(-14, -8, 28, 34);
      ctx.fillStyle = '#ffe66d'; ctx.fillRect(-38, -14, 16, 16); ctx.fillRect(22, -14, 16, 16);
      break;
    }
    case 'stand': {
      ctx.fillStyle = '#33566e'; ctx.fillRect(-92, -10, 184, 44);
      const cols = ['#ef476f', '#ffd166', '#38b6ff', '#2fbf71', '#ffffff', '#ff8c42'];
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = cols[(i + r * 2) % cols.length];
          ctx.beginPath();
          ctx.arc(-80 + i * 12.5, -22 - r * 17 + Math.sin(time * 5 + i) * 2, 6, 0, TAU);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#20303c'; ctx.fillRect(-98, -84, 196, 16);
      ctx.fillStyle = '#ffcf3f'; ctx.font = '900 17px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillText('TIDAL DRIFT GP', 0, -71);
      break;
    }
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#e63946';
        const w = 46 - i * 5;
        ctx.fillRect(-w / 2, -i * 34 - 34, w, 34);
      }
      ctx.fillStyle = '#20303c'; ctx.fillRect(-16, -196, 32, 26);
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath(); ctx.arc(0, -183, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,109,0.30)';
      ctx.beginPath(); ctx.moveTo(0, -183);
      const sweep = Math.sin(time * 0.7) * 0.9;
      ctx.lineTo(Math.cos(sweep) * 260, -183 + Math.sin(sweep) * 260 - 60);
      ctx.lineTo(Math.cos(sweep) * 260, -183 + Math.sin(sweep) * 260 + 60);
      ctx.closePath(); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
