// Mail routes: rings strung over landmarks so the course teaches the island.
import { MISSIONS, SCORE, WORLD } from './config.js';
import { makeRng } from './random.js';
import { terrainHeight } from './terrain.js';

const WAYPOINTS = [
  { x: 0, z: -1500, y: 430, label: 'over the airfield' },
  { x: 1250, z: -450, y: 520, label: 'past the harbour cranes' },
  { x: 2350, z: 650, y: 610, label: 'above the town clock' },
  { x: 1500, z: 1850, y: 700, label: 'over the east hills' },
  { x: 150, z: 2350, y: 640, label: 'across the north shore' },
  { x: -1450, z: 1950, y: 760, label: 'toward the lighthouse' },
  { x: -2850, z: 1050, y: 560, label: 'round the lighthouse' },
  { x: -2350, z: -350, y: 820, label: 'over the western fells' },
  { x: -1200, z: -1450, y: 620, label: 'down the river valley' },
  { x: 650, z: -2350, y: 480, label: 'lining up for home' },
  { x: 1850, z: -1750, y: 540, label: 'one last harbour turn' },
  { x: 900, z: 250, y: 580, label: 'over the patchwork fields' },
];

export function buildRoute(missionIndex, seed = 20261219) {
  const mission = MISSIONS[missionIndex];
  const rng = makeRng(seed + missionIndex * 7919);
  const rings = [];
  for (let i = 0; i < mission.rings; i++) {
    const w = WAYPOINTS[i % WAYPOINTS.length];
    const x = w.x + (rng() - 0.5) * 180;
    const z = w.z + (rng() - 0.5) * 180;
    const y = Math.max(w.y + (rng() - 0.5) * 90, terrainHeight(x, z) + 230);
    const next = WAYPOINTS[(i + 1) % WAYPOINTS.length];
    rings.push({ x, y, z, r: 118, label: w.label, taken: false,
      heading: Math.atan2(next.x - x, next.z - z) });
  }
  return rings;
}

export function objectiveText(state) {
  if (state.phase === 'land') return 'All delivered — land on runway 36.';
  const ring = state.rings[state.nextRing];
  return ring ? `Ring ${state.nextRing + 1} of ${state.rings.length}: ${ring.label}.` : 'Land on runway 36.';
}

export function ringScore(offset, radius) {
  const centred = Math.max(0, 1 - offset / radius);
  return SCORE.ring + Math.round(SCORE.centreBonus * centred * centred);
}

export function landingGrade(state) {
  const sink = Math.abs(state.plane.vy);
  if (sink < 7 && state.plane.speed < 78) return { word: 'Feather', bonus: SCORE.smoothLanding };
  if (sink < 13) return { word: 'Firm', bonus: Math.round(SCORE.smoothLanding / 2) };
  return { word: 'Heavy', bonus: 0 };
}

export function finalScore(state) {
  return state.score + Math.round(state.fuel * SCORE.fuelLeft) +
    Math.max(0, Math.round(state.timeLeft)) * SCORE.secondLeft;
}

export const runwayApproach = () => ({
  x: WORLD.runway.x, z: WORLD.runway.z - WORLD.runway.length / 2 - 900, y: 300,
});
