// render-karts.js — big readable karts: body, helmeted driver, wheels that
// steer, name tags, drift sparks, boost flames, shield bubble, surge aura,
// spin stars and the homing gull. Readability beats realism at thumbnail size.
import { roundRect } from './render-track.js';

const TAU = Math.PI * 2;

export function drawKarts(ctx, state) {
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);
  for (const g of state.effects.gulls) drawGull(ctx, g);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
}

function drawKart(ctx, kart, time) {
  const { color, trim } = kart.def;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow + player ring + position badge: who is who, instantly.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(4, 14, 38, 17, 0, 0, TAU); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = `rgba(255,207,63,${0.75 + 0.25 * Math.sin(time * 6)})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 6, 52, 34, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    const bob = Math.sin(time * 6) * 4;
    ctx.moveTo(0, -66 + bob); ctx.lineTo(-13, -86 + bob); ctx.lineTo(13, -86 + bob);
    ctx.closePath(); ctx.fill();
  }
  ctx.rotate(kart.angle);
  // Boost flames behind, tier-coloured: blue mini-turbo, gold surge/gust.
  if (kart.boostT > 0 || kart.surgeT > 0) {
    const gold = kart.surgeT > 0 || kart.boostKind.includes('GOLD') || kart.boostKind.includes('SURGE');
    const len = 44 + Math.sin(time * 34 + kart.index) * 12 + Math.abs(kart.speed) * 0.05;
    for (const off of [-13, 13]) {
      const grad = ctx.createLinearGradient(-30, off, -30 - len, off);
      grad.addColorStop(0, gold ? '#fff3b0' : '#caf0f8');
      grad.addColorStop(0.45, gold ? '#ffb703' : '#38b6ff');
      grad.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-28, off - 9); ctx.lineTo(-30 - len, off); ctx.lineTo(-28, off + 9);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels (front pair steers), body, nose, seat, spoiler.
  ctx.fillStyle = '#1b1e24';
  for (const [wx, wy, front] of [[24, -24, 1], [24, 24, 1], [-24, -25, 0], [-24, 25, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVisual * 0.45);
    roundRect(ctx, -13, -8, 26, 16, 6); ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b1e24';
    ctx.restore();
  }
  ctx.fillStyle = color;
  roundRect(ctx, -34, -22, 72, 44, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(12, -15); ctx.lineTo(12, 15); ctx.closePath(); ctx.fill();
  roundRect(ctx, -38, -27, 12, 54, 5); ctx.fill();           // rear wing
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, -6, -19, 26, 7, 3); ctx.fill();             // side stripe
  roundRect(ctx, -6, 12, 26, 7, 3); ctx.fill();
  // Driver: suit, arms to the wheel, big helmet with visor + stripe.
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.ellipse(-8, 0, 17, 15, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = trim; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -11); ctx.lineTo(13, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 11); ctx.lineTo(13, 8); ctx.stroke();
  ctx.strokeStyle = '#20303c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(15, 0, 9, 0, TAU); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(-9, 0, 16, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.ellipse(-9, 0, 16, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#14202b';
  ctx.beginPath(); ctx.ellipse(1, 0, 8, 11, 0, -1.2, 1.2); ctx.fill();  // visor
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-15, -8, 4.5, 0, TAU); ctx.fill();           // helmet shine
  ctx.restore();

  // Unrotated overlays: shield, surge aura, drift sparks, spin stars, tag.
  ctx.save();
  ctx.translate(kart.x, kart.y);
  if (kart.shieldT > 0) {
    ctx.strokeStyle = 'rgba(126,232,199,0.95)'; ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(126,232,199,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 50 + Math.sin(time * 5) * 3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9fff2'; ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('◉ SHIELD', 0, -58);
  }
  if (kart.surgeT > 0) {
    ctx.strokeStyle = `rgba(255,209,102,${0.7 + 0.3 * Math.sin(time * 12)})`;
    ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.arc(0, 0, 56, time * 3, time * 3 + TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (kart.drifting) {
    const spark = kart.driftTier === 2 ? '#ffd166' : kart.driftTier === 1 ? '#38b6ff' : '#ffffff';
    ctx.fillStyle = spark;
    for (let i = 0; i < 7; i++) {
      const a = kart.angle + Math.PI + (Math.sin(time * 40 + i * 2.4) * 0.7);
      const d = 34 + ((time * 260 + i * 17) % 34);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8 + 10, 4.5 - i * 0.35, 0, TAU);
      ctx.fill();
    }
    ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = spark;
    ctx.fillText(kart.driftTier === 2 ? '★ GOLD DRIFT!' : kart.driftTier === 1 ? 'DRIFT BOOST READY' : 'DRIFTING…', 0, 52);
  }
  if (kart.spinT > 0) {
    ctx.fillStyle = '#ffe66d'; ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * TAU / 3;
      ctx.fillText('★', Math.cos(a) * 30, -38 + Math.sin(a) * 9);
    }
  }
  if (kart.item && !kart.isPlayer) {
    ctx.fillStyle = 'rgba(32,48,60,0.85)';
    roundRect(ctx, 26, -52, 30, 30, 8); ctx.fill();
    ctx.strokeStyle = '#7ee8fa'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('?', 41, -29);
  }
  // Name tag with live position — rivals are named, not anonymous dots.
  ctx.font = '900 16px system-ui, sans-serif';
  const label = `${kart.position} ${kart.def.name}`;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,207,63,0.95)' : 'rgba(20,32,43,0.82)';
  roundRect(ctx, -w / 2, -104, w, 24, 8); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#20303c' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -91);
  ctx.restore();
}

function drawGull(ctx, g) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(Math.atan2(g.vy, g.vx));
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(3, 26, 26, 8, 0, 0, TAU); ctx.fill();
  const flap = Math.sin(g.flap) * 20;
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, side * (26 + flap), -30, side * (40 + flap));
    ctx.quadraticCurveTo(-16, side * 12, 6, side * 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 24, 11, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(20, 0, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.moveTo(28, -4); ctx.lineTo(44, 0); ctx.lineTo(28, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#14202b';
  ctx.beginPath(); ctx.arc(23, -3, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = '#e63946'; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('⌒ SEAGULL!', 0, -52);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.effects.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Speed lines around a boosting player sell the velocity in a still.
  const player = state.karts[0];
  if (player && (player.boostT > 0 || player.surgeT > 0) && state.screen === 'race') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = player.angle + Math.PI + (i - 4.5) * 0.16;
      const d = 90 + ((state.time * 700 + i * 53) % 130);
      const x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(player.angle) * 56, y - Math.sin(player.angle) * 56);
      ctx.stroke();
    }
  }
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of state.effects.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,32,43,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
