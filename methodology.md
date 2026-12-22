# TIDAL DRIFT GP — methodology

## Design target
A complete kart racer that reads in four screenshots: track with clear kerbed
edges, eight karts on a starting grid, items you pick up from `?` boxes, a lap
counter, and a finish you can cross first — then depth behind it (racing
lines, comeback items, one shortcut per track), feel (drift with intent,
boost that reads, hits that spin exactly once), original coastal art/names,
and single-job source files named for what they do.

## Tracks as data
Each circuit is 12–13 control points (`game/src/track-data.js`) expanded with a
closed Catmull-Rom spline into ~600 samples carrying position, heading,
cumulative arc length and curvature ahead. Progress is unwrapped arc length:
`locate()` searches a ±90-sample window around a kart's last sample, so a
parallel straight elsewhere can never steal its progress, and the shortcut is
a chord corridor whose progress interpolates between its two mouths. Laps,
checkpoints, wrong-way and live positions all derive from that one number.

## Handling model
Arcade velocity decomposition (`game/src/race-physics.js`): forward/lateral
split with grip bleeding lateral velocity (fast on asphalt, slow in a drift,
which is what makes the slide intentional). Holding drift while steering
charges a mini-turbo — blue at 0.65 charge, gold at 1.5 — banked on release.
Offroad (sand/mud/gravel by track) caps top speed at 52%. Boost pads, Gust
Boost and Starfruit Surge multiply top speed by 1.55 with flame/speed-line
feedback. A hit spins the kart through exactly one rotation over 0.95 s;
Aegis Shield eats one hit, surge ignores hits and shoves rivals.

## Items and comebacks
Six items with position-weighted draw tables: the leader can never draw
Seagull Strike or Starfruit Surge, while 8th place draws them often, so boxes
create comebacks instead of snowballs. The gull homes on the nearest kart
ahead; kelp slicks and bubble mines are dropped hazards with arm timers.

## Rivals
AI (`game/src/ai-racers.js`) follows the racing line (apex-side lane by
curvature sign), brakes by curvature ahead with a floored safe speed, drifts
hairpins with hysteresis so its mini-turbos actually bank, makes rarer
mistakes at the front, gambles on the shortcut when skilled, fires items by
context, and rubber-bands mildly (±7% by gap to the player in laps).

## Verification (tools/selftest.mjs, all passing)
- Full simulated 3-lap races, 8 AI karts with items live, on all 3 tracks:
  everyone finishes (winning times ~58–74 s, best laps ~18–28 s), positions
  1–8 unique, 24–46 items used and 9–12 spins per race.
- Drift charge builds past tier 1 and release banks the boost.
- Hit resolution: unshielded spins, second hit mid-spin ignored, exactly one
  rotation then control returns, shield pops once, surge shrugs off.
- Item weights: leader never draws gull/surge in 4,000 draws; 8th can.
- Seagull homes and spins its target; shortcut midpoint counts as road;
  far offroad is offroad and measurably slower (407 vs 231 units/s).
- `main.ts` run twice into two output dirs, byte-compared identical,
  `dossier.json` written both times.
- Screenshots are real headless-Chromium renders of deterministic `?shot=`
  stagings (`game/src/shot-staging.js`), each 1280×720 JPEG under 256 KiB,
  visually inspected for legibility before submission.

## Known limits
AI pace is tuned so a clean human run with drift-boosts wins; rubber-banding
keeps the pack close but cannot rescue a player who parks. Tracks are flat
2.5D (no elevation), and the shortcut is a single chord per circuit.
