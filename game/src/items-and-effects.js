// items-and-effects.js — the six pickups, dropped hazards, the homing gull,
// hit resolution (shield eats one, surge ignores, otherwise exactly one
// spin) and the particle/floater effects that make every hit read.
import { itemById, rollItem } from './track-data.js';

export function makeEffects() {
  return { slicks: [], mines: [], gulls: [], particles: [], floaters: [] };
}

export function spawnParticles(fx, x, y, n, color, speed = 160, life = 0.6, size = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random()), maxLife: life, color, size: size * (0.6 + Math.random()) });
  }
  if (fx.particles.length > 700) fx.particles.splice(0, fx.particles.length - 700);
}

export function floater(fx, x, y, text, color = '#ffffff') {
  fx.floaters.push({ x, y, text, color, life: 1.6 });
}

// One hit, resolved once: surge shrugs it off, a shield pops, anything else
// spins the kart through exactly one rotation. Returns what happened.
export function applyHit(kart, fx, sourceName, events = []) {
  if (kart.spinT > 0 || kart.finished) return 'already';
  if (kart.surgeT > 0) {
    floater(fx, kart.x, kart.y - 46, 'SURGE SHRUGS IT OFF!', '#ffd166');
    events.push({ type: 'hit-blocked', kart, sourceName });
    return 'surged';
  }
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    spawnParticles(fx, kart.x, kart.y, 22, '#7ee8c7', 220, 0.7, 6);
    floater(fx, kart.x, kart.y - 46, 'SHIELD POPPED!', '#7ee8c7');
    events.push({ type: 'shield-pop', kart, sourceName });
    return 'shielded';
  }
  kart.spinT = 0.95;
  kart.spinFrom = kart.angle;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boostT = 0;
  spawnParticles(fx, kart.x, kart.y, 18, '#ffe66d', 190, 0.8, 6);
  floater(fx, kart.x, kart.y - 46, `${kart.def.name} SPINS!`, '#ffe66d');
  events.push({ type: 'spin', kart, sourceName });
  return 'spun';
}

// Fire the held item. `state` carries karts + effects; returns the item id.
export function useItem(state, kart, events = []) {
  if (!kart.item || kart.spinT > 0) return null;
  const id = kart.item;
  kart.item = null;
  kart.itemCooldown = 0.6;
  const fx = state.effects;
  const behindX = kart.x - Math.cos(kart.angle) * 52;
  const behindY = kart.y - Math.sin(kart.angle) * 52;
  switch (id) {
    case 'gust':
      kart.boostT = Math.max(kart.boostT, 2.2);
      kart.boostKind = 'GUST BOOST';
      spawnParticles(fx, kart.x, kart.y, 26, '#38b6ff', 260, 0.6, 6);
      floater(fx, kart.x, kart.y - 46, 'GUST BOOST!', '#38b6ff');
      break;
    case 'aegis':
      kart.shieldT = 14;
      floater(fx, kart.x, kart.y - 46, 'AEGIS UP', '#7ee8c7');
      break;
    case 'kelp':
      fx.slicks.push({ x: behindX, y: behindY, r: 40, owner: kart.index, armT: 1.2, life: 26 });
      floater(fx, behindX, behindY - 30, 'KELP SLICK!', '#57c84b');
      break;
    case 'mine':
      fx.mines.push({ x: behindX, y: behindY, r: 30, owner: kart.index, armT: 1.2, life: 30, pulse: 0 });
      floater(fx, behindX, behindY - 30, 'BUBBLE MINE!', '#ff5d8f');
      break;
    case 'gull': {
      // Chase the nearest kart ahead; if none, circle the leader anyway.
      const ahead = state.karts.filter((o) => o !== kart && !o.finished && o.total > kart.total)
        .sort((a, b) => a.total - b.total)[0]
        ?? [...state.karts].filter((o) => o !== kart).sort((a, b) => b.total - a.total)[0];
      fx.gulls.push({ x: kart.x, y: kart.y - 30, vx: Math.cos(kart.angle) * 300,
        vy: Math.sin(kart.angle) * 300, target: ahead, owner: kart.index, life: 9, flap: 0 });
      floater(fx, kart.x, kart.y - 52, 'SEAGULL AWAY!', '#ffffff');
      break;
    }
    case 'surge':
      kart.surgeT = 4;
      kart.boostT = Math.max(kart.boostT, 4);
      kart.boostKind = 'STARFRUIT SURGE';
      spawnParticles(fx, kart.x, kart.y, 34, '#ffd166', 300, 0.9, 7);
      floater(fx, kart.x, kart.y - 46, 'STARFRUIT SURGE!', '#ffd166');
      break;
  }
  events.push({ type: 'item-used', kart, item: id });
  return id;
}

// Item boxes + boost pads: proximity triggers with respawn timers.
export function stepPickups(state, dt, events = []) {
  const { track, karts, effects: fx } = state;
  for (const box of track.itemBoxes) {
    box.taken = Math.max(0, box.taken - dt);
    if (box.taken > 0) continue;
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 46) {
        kart.item = rollItem(kart.position, state.rng);
        box.taken = 6;
        spawnParticles(fx, box.x, box.y, 16, itemById(kart.item).color, 200, 0.6, 6);
        if (kart.isPlayer) {
          floater(fx, kart.x, kart.y - 56, itemById(kart.item).name + '!', itemById(kart.item).color);
        }
        events.push({ type: 'item-got', kart, item: kart.item });
        break;
      }
    }
  }
  for (const pad of track.boostPads) {
    for (const kart of karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 54 && kart.boostT < 0.4) {
        kart.boostT = Math.max(kart.boostT, 1.15);
        kart.boostKind = 'BOOST PAD';
        spawnParticles(fx, kart.x, kart.y, 14, '#ffb703', 240, 0.5, 6);
        events.push({ type: 'boost-pad', kart });
      }
    }
  }
}

// Hazards, gull homing, particles and floaters, one tick.
export function stepEffects(state, dt, events = []) {
  const fx = state.effects;
  for (const list of [fx.slicks, fx.mines]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      h.life -= dt; h.armT -= dt; h.pulse = (h.pulse ?? 0) + dt * 6;
      if (h.life <= 0) { list.splice(i, 1); continue; }
      if (h.armT > 0) continue;
      for (const kart of state.karts) {
        if (kart.index === h.owner && h.life > 24) continue;
        if (Math.hypot(kart.x - h.x, kart.y - h.y) < h.r + 20) {
          const what = applyHit(kart, fx, list === fx.slicks ? 'Kelp Slick' : 'Bubble Mine', events);
          if (what !== 'already') {
            spawnParticles(fx, h.x, h.y, 20, list === fx.slicks ? '#57c84b' : '#ff5d8f', 230, 0.7, 6);
            list.splice(i, 1);
          }
          break;
        }
      }
    }
  }
  for (let i = fx.gulls.length - 1; i >= 0; i--) {
    const g = fx.gulls[i];
    g.life -= dt; g.flap += dt * 22;
    const t = g.target;
    if (!t || g.life <= 0) { fx.gulls.splice(i, 1); continue; }
    const want = Math.atan2(t.y - g.y, t.x - g.x);
    const have = Math.atan2(g.vy, g.vx);
    let d = want - have;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const turn = Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
    const speed = Math.min(640, Math.hypot(g.vx, g.vy) + 420 * dt);
    g.vx = Math.cos(have + turn) * speed;
    g.vy = Math.sin(have + turn) * speed;
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (Math.hypot(t.x - g.x, t.y - g.y) < 42) {
      applyHit(t, fx, 'Seagull Strike', events);
      spawnParticles(fx, g.x, g.y, 20, '#ffffff', 220, 0.7, 6);
      fx.gulls.splice(i, 1);
    }
  }
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-2.4 * dt); p.vy *= Math.exp(-2.4 * dt);
    if (p.life <= 0) fx.particles.splice(i, 1);
  }
  for (let i = fx.floaters.length - 1; i >= 0; i--) {
    const f = fx.floaters[i];
    f.life -= dt; f.y -= 34 * dt;
    if (f.life <= 0) fx.floaters.splice(i, 1);
  }
  return events;
}
