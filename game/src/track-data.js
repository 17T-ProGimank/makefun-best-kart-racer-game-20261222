// track-data.js — the three TIDAL DRIFT GP circuits, the eight racers, the six
// items, and the geometry that turns control points into a drivable ribbon.
// Pure data + maths: no DOM, so tools/selftest.mjs can import it in Node.

export const ROAD_HALF = 96;          // half the asphalt width, world units
export const LAPS = 3;

// Eight racers, distinct colours so every kart reads at a glance in a shot.
export const RACERS = [
  { name: 'YOU',    driver: 'You',    color: '#ffcf3f', trim: '#20303c', skill: 1.00 },
  { name: 'MARINA', driver: 'Marina', color: '#ef476f', trim: '#ffffff', skill: 0.995 },
  { name: 'KOBALT', driver: 'Kobalt', color: '#2f7fe0', trim: '#ffffff', skill: 0.985 },
  { name: 'VERDE',  driver: 'Verde',  color: '#2fbf71', trim: '#123524', skill: 0.975 },
  { name: 'SOLANA', driver: 'Solana', color: '#ff8c42', trim: '#4a2408', skill: 0.965 },
  { name: 'VIOLET', driver: 'Violet', color: '#8b5cf6', trim: '#ffffff', skill: 0.955 },
  { name: 'PEARL',  driver: 'Pearl',  color: '#f4f1ea', trim: '#b03060', skill: 0.945 },
  { name: 'BASALT', driver: 'Basalt', color: '#3b4252', trim: '#ffd166', skill: 0.935 },
];

// Six items. `weight(position)` makes boxes kind to whoever is behind:
// leaders mostly draw defence, tail-enders draw the comeback tools.
export const ITEMS = [
  { id: 'gust',   name: 'GUST BOOST',     icon: '»', color: '#38b6ff',
    blurb: 'Tailwind: +55% speed, 2.2s.',
    weight: (p) => [2, 4, 6, 8, 10, 12, 13, 14][p - 1] },
  { id: 'aegis',  name: 'AEGIS SHIELD',   icon: '◉', color: '#7ee8c7',
    blurb: 'Bubble eats one hit.',
    weight: (p) => [10, 9, 7, 5, 4, 3, 2, 2][p - 1] },
  { id: 'kelp',   name: 'KELP SLICK',     icon: '≋', color: '#57c84b',
    blurb: 'Drop a spin slick behind.',
    weight: (p) => [8, 8, 7, 6, 5, 4, 3, 3][p - 1] },
  { id: 'mine',   name: 'BUBBLE MINE',    icon: '✸', color: '#ff5d8f',
    blurb: 'Drop a popping mine.',
    weight: (p) => [6, 6, 6, 5, 5, 4, 3, 3][p - 1] },
  { id: 'gull',   name: 'SEAGULL STRIKE', icon: '⌒', color: '#ffffff',
    blurb: 'Homes ahead, spins it once.',
    weight: (p) => [0, 3, 5, 7, 9, 11, 12, 12][p - 1] },
  { id: 'surge',  name: 'STARFRUIT SURGE', icon: '★', color: '#ffd166',
    blurb: '4s speed + invincible.',
    weight: (p) => [0, 0, 1, 2, 4, 6, 8, 10][p - 1] },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);

export function rollItem(position, rng = Math.random) {
  const weights = ITEMS.map((i) => i.weight(Math.max(1, Math.min(8, position))));
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < ITEMS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return ITEMS[i].id;
  }
  return 'gust';
}

// Control points are [x, y] around a closed loop, start line at point 0.
// shortcut: [fromFraction, toFraction] — a chord that cuts one corner.
export const TRACKS = [
  {
    id: 'coral', name: 'CORAL COVE CIRCUIT', tag: 'Beach straights · pier shortcut',
    sky: '#8fd8e8', ground: '#f2ddae', groundAlt: '#e8cf96', water: '#2ea8c9',
    road: '#4a5568', kerbA: '#e63946', kerbB: '#f8f9fa', offroad: 'sand',
    shortcutName: 'PIER SHORTCUT', scenery: 'beach',
    points: [[0, 700], [520, 640], [900, 380], [860, -60], [1120, -420],
      [760, -760], [240, -640], [-120, -880], [-620, -700], [-880, -300],
      [-640, 60], [-900, 420], [-520, 720]],
    shortcut: [0.30, 0.42], boostAt: [0.10, 0.55, 0.82], boxesAt: [0.06, 0.18, 0.47, 0.72],
  },
  {
    id: 'mangrove', name: 'MANGROVE SWITCHBACKS', tag: 'Hairpins · boardwalk cut-through',
    sky: '#a8d8b9', ground: '#5d9c68', groundAlt: '#4e8a59', water: '#3d7f8c',
    road: '#55504a', kerbA: '#f4a259', kerbB: '#fdf6ec', offroad: 'mud',
    shortcutName: 'BOARDWALK CUT', scenery: 'jungle',
    points: [[0, 760], [620, 700], [980, 320], [520, 60], [900, -260],
      [560, -620], [60, -420], [-300, -760], [-820, -560], [-560, -160],
      [-940, 220], [-560, 560]],
    shortcut: [0.16, 0.27], boostAt: [0.38, 0.66, 0.90], boxesAt: [0.08, 0.33, 0.58, 0.84],
  },
  {
    id: 'lighthouse', name: 'LIGHTHOUSE LOOP', tag: 'Cliff sweepers · ramp over the rocks',
    sky: '#f6c177', ground: '#c9b8a3', groundAlt: '#b7a48d', water: '#277da1',
    road: '#434a5a', kerbA: '#277da1', kerbB: '#ffffff', offroad: 'gravel',
    shortcutName: 'ROCK RAMP', scenery: 'cliff',
    points: [[0, 720], [700, 560], [1040, 60], [760, -420], [1080, -780],
      [420, -920], [-160, -680], [-700, -900], [-1020, -420], [-720, 40],
      [-980, 480], [-460, 760]],
    shortcut: [0.58, 0.69], boostAt: [0.14, 0.44, 0.78], boxesAt: [0.24, 0.50, 0.74, 0.95],
  },
];

// Deterministic RNG so scenery, shots and self-tests are stable run to run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const catmull = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t +
    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
    (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
};

// Build the sampled centerline: ~48 samples per control segment, each with
// position, heading, cumulative arc length and curvature ahead.
export function buildTrack(def) {
  const pts = def.points, n = pts.length, per = 48, samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      samples.push({ x, y, s: 0, angle: 0, curve: 0 });
    }
  }
  const m = samples.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[i], b = samples[(i + 1) % m];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < m; i++) {
    let turn = 0;
    for (let k = 0; k < 26; k += 5) {
      const a = samples[(i + k) % m].angle, b = samples[(i + k + 5) % m].angle;
      let d = b - a;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += Math.abs(d);
    }
    samples[i].curve = turn;
  }
  const at = (frac) => samples[Math.floor(((frac % 1) + 1) % 1 * m) % m];
  const scA = at(def.shortcut[0]), scB = at(def.shortcut[1]);
  const track = {
    def, samples, length, count: m,
    shortcut: { a: { x: scA.x, y: scA.y, s: scA.s }, b: { x: scB.x, y: scB.y, s: scB.s },
      half: 62, name: def.shortcutName },
    boostPads: def.boostAt.flatMap((f) => [-46, 46].map((lat) => ({ ...pointAtRaw(samples, length, f * length, lat), s: f * length, lat }))),
    itemBoxes: def.boxesAt.flatMap((f) => [-58, 0, 58].map((lat) => ({ ...pointAtRaw(samples, length, f * length, lat), s: f * length, lat, taken: 0 }))),
    scenery: scatterScenery(def, samples),
  };
  return track;
}

function pointAtRaw(samples, length, s, lateral = 0) {
  const m = samples.length;
  const wrapped = ((s % length) + length) % length;
  let lo = 0, hi = m - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (samples[mid].s <= wrapped) lo = mid; else hi = mid - 1; }
  const a = samples[lo], b = samples[(lo + 1) % m];
  const segLen = Math.max(1, ((b.s - a.s) + length) % length || 1);
  const t = Math.min(1, (wrapped - a.s) / segLen);
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const nx = -Math.sin(a.angle), ny = Math.cos(a.angle);
  return { x: x + nx * lateral, y: y + ny * lateral, angle: a.angle, curve: a.curve, index: lo };
}

export function pointAt(track, s, lateral = 0) {
  return pointAtRaw(track.samples, track.length, s, lateral);
}

// Where is a kart on the ribbon? Search a window around its last sample so a
// parallel straight elsewhere on the circuit can never steal its progress.
export function locate(track, kart) {
  const m = track.count, samples = track.samples;
  let best = kart.sampleIndex ?? 0, bestD = Infinity;
  for (let k = -90; k <= 90; k++) {
    const i = ((kart.sampleIndex ?? 0) + k + m * 2) % m;
    const dx = kart.x - samples[i].x, dy = kart.y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const c = samples[best];
  const nx = -Math.sin(c.angle), ny = Math.cos(c.angle);
  const lateral = (kart.x - c.x) * nx + (kart.y - c.y) * ny;
  const along = (kart.x - c.x) * Math.cos(c.angle) + (kart.y - c.y) * Math.sin(c.angle);
  let s = c.s + along;
  let onShortcut = false;
  // Shortcut corridor: progress interpolates along the chord instead.
  const sc = track.shortcut;
  const abx = sc.b.x - sc.a.x, aby = sc.b.y - sc.a.y;
  const abLen2 = abx * abx + aby * aby;
  const t = ((kart.x - sc.a.x) * abx + (kart.y - sc.a.y) * aby) / abLen2;
  if (t > -0.05 && t < 1.05) {
    const px = sc.a.x + abx * t, py = sc.a.y + aby * t;
    const dist = Math.hypot(kart.x - px, kart.y - py);
    if (dist < sc.half && Math.abs(lateral) > ROAD_HALF - 10) {
      onShortcut = true;
      const span = ((sc.b.s - sc.a.s) + track.length) % track.length;
      s = sc.a.s + Math.max(0, Math.min(1, t)) * span;
    }
  }
  return { index: best, s: ((s % track.length) + track.length) % track.length,
    lateral, dist: Math.sqrt(bestD), onRoad: Math.abs(lateral) <= ROAD_HALF || onShortcut,
    onShortcut, curve: c.curve, angle: c.angle };
}

function scatterScenery(def, samples) {
  const rng = mulberry32(def.id.length * 7919 + def.points.length * 131);
  const kinds = { beach: ['palm', 'palm', 'umbrella', 'rock', 'boat', 'stand'],
    jungle: ['tree', 'tree', 'tree', 'rock', 'hut', 'stand'],
    cliff: ['rock', 'pine', 'pine', 'boat', 'lighthouse', 'stand'] }[def.scenery];
  const out = [];
  let guard = 0;
  while (out.length < 130 && guard++ < 4000) {
    const c = samples[Math.floor(rng() * samples.length)];
    const side = rng() < 0.5 ? -1 : 1;
    const dist = ROAD_HALF + 70 + rng() * 520;
    const x = c.x - Math.sin(c.angle) * side * dist + (rng() - 0.5) * 120;
    const y = c.y + Math.cos(c.angle) * side * dist + (rng() - 0.5) * 120;
    let clear = true;
    for (let i = 0; i < samples.length; i += 6) {
      const dx = x - samples[i].x, dy = y - samples[i].y;
      if (dx * dx + dy * dy < (ROAD_HALF + 55) ** 2) { clear = false; break; }
    }
    if (clear) out.push({ kind: kinds[Math.floor(rng() * kinds.length)], x, y,
      scale: 0.55 + rng() * 0.55, flip: rng() < 0.5 ? -1 : 1, seed: rng() });
  }
  // One hero landmark per track, parked outside the start straight.
  const start = samples[0];
  const hero = def.scenery === 'cliff' ? 'lighthouse' : def.scenery === 'beach' ? 'stand' : 'hut';
  out.push({ kind: hero, x: start.x - Math.sin(start.angle) * -340, y: start.y + Math.cos(start.angle) * -340,
    scale: 1.35, flip: 1, seed: 0.5, hero: true });
  return out;
}

export const fmtTime = (t) => {
  if (!isFinite(t) || t == null) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
