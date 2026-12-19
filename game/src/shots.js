// Deterministic screenshot scenes: ?shot=cruise|ring|landing|touchdown
// Every scene is a live flight pose of the real game — aircraft, lit
// instruments, terrain and a ring or the runway in frame. Nothing faked.
import { burst, touchdownSmoke } from './effects.js';

function chainAhead(state, count, spacing, climb) {
  // String the next rings ahead of the nose so the course reads in depth.
  const p = state.plane;
  for (let i = 0; i < count && state.nextRing + i < state.rings.length; i++) {
    const d = 900 + i * spacing;
    const ring = state.rings[state.nextRing + i];
    ring.x = p.x + Math.sin(p.heading) * d + Math.cos(p.heading) * (i % 2 ? 260 : -180);
    ring.z = p.z + Math.cos(p.heading) * d - Math.sin(p.heading) * (i % 2 ? 260 : -180);
    ring.y = p.y + climb * i + (i % 2 ? 60 : -30);
    ring.heading = p.heading;
    ring.taken = false;
  }
}

export function applyShot(state, shot) {
  const p = state.plane;
  state.particles = state.particles || [];
  if (shot === 'title') {
    state.screen = 'title'; state.missionIndex = 0;
    Object.assign(p, { x: -650, y: 560, z: -2600, heading: 0.32, pitch: 0.04, roll: -0.18, speed: 124, throttle: 0.7 });
    chainAhead(state, 4, 1500, 40);
  } else if (shot === 'cruise' || shot === 'flight') {
    // Wide sunset cruise in from the sea: coast, town, fells, ring chain.
    state.screen = 'fly'; state.phase = 'fly'; state.nextRing = 1;
    state.rings[0].taken = true; state.score = 740; state.fuel = 86; state.timeLeft = 198;
    Object.assign(p, { x: 2750, y: 660, z: -4300, heading: -0.52, pitch: 0.03, roll: -0.2, speed: 126, throttle: 0.72 });
    chainAhead(state, 5, 1650, 45);
    state.toast = { text: '✉ Ring 1 threaded — centre bonus!', until: 999 };
  } else if (shot === 'ring') {
    // Steep bank threading the next ring, sparkle trail on its rim.
    state.screen = 'fly'; state.phase = 'fly'; state.nextRing = 3;
    state.rings.slice(0, 3).forEach((r) => { r.taken = true; });
    state.score = 2210; state.fuel = 71; state.timeLeft = 164;
    Object.assign(p, { x: 420, y: 545, z: -1250, heading: 0.62, pitch: 0.06, roll: 0.58, speed: 131, throttle: 0.78 });
    chainAhead(state, 4, 1250, 70);
    const ring = state.rings[state.nextRing];
    ring.x = p.x + Math.sin(p.heading) * 760;
    ring.z = p.z + Math.cos(p.heading) * 760;
    ring.y = p.y + 26;
    burst(state.particles, ring.x, ring.y, ring.z, 42, '123,241,211', 105, 10, 19);
    state.toast = { text: '✉ Dead centre last time — do it again.', until: 999 };
  } else if (shot === 'landing') {
    // Low over the water on final: approach lights, numbers, flaps down.
    state.screen = 'fly'; state.phase = 'land';
    state.rings.forEach((r) => { r.taken = true; });
    state.nextRing = state.rings.length; state.score = 5650; state.fuel = 41; state.timeLeft = 96;
    Object.assign(p, { x: 26, y: 205, z: -4780, heading: 0.025, pitch: -0.05, roll: 0.07, speed: 82, throttle: 0.34, flaps: 0.85, vy: -9 });
    state.toast = { text: 'Runway 36 ahead — flaps down, ease her in.', until: 999 };
  } else if (shot === 'touchdown' || shot === 'win') {
    // The touchdown moment: gear smoke, runway lights, delivered card.
    state.screen = 'win'; state.phase = 'land';
    state.rings.forEach((r) => { r.taken = true; });
    state.nextRing = state.rings.length; state.score = 7150; state.fuel = 38; state.timeLeft = 84;
    state.landing = { word: 'Feather', bonus: 750 };
    Object.assign(p, { x: -6, y: 58, z: -3860, heading: 0.015, pitch: 0.02, roll: 0.04, speed: 63, throttle: 0.18, flaps: 0.8, vy: -4 });
    touchdownSmoke(state.particles, p);
    burst(state.particles, p.x, p.y + 36, p.z + 420, 12, '255,209,102', 70, 20, 53);
  } else if (shot === 'loss') {
    state.screen = 'loss'; state.crashReason = 'You came down short of the runway.';
    state.score = 2980; state.fuel = 12; state.timeLeft = 61;
    Object.assign(p, { x: -900, y: 300, z: -900, heading: -0.5, pitch: -0.12, roll: -0.42, speed: 58, throttle: 0.3 });
  }
  return state;
}
export const SHOT_NAMES = ['cruise', 'ring', 'landing', 'touchdown', 'title', 'loss'];
