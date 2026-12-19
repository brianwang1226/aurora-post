// The island of Vesper Cay: one height function drives the picture,
// the crash test and the altimeter, so what you see is what you hit.
import { WORLD } from './config.js';
import { clamp, hash2, makeRng, smoothstep } from './random.js';

function ridge(x, z, cx, cz, radius, height) {
  const d = Math.hypot(x - cx, z - cz) / radius;
  return height * Math.max(0, 1 - d * d) ** 1.6;
}

export function terrainHeight(x, z) {
  const coast = 1 - Math.hypot(x * 0.92, z) / WORLD.islandRadius;
  let h = -90 + 300 * smoothstep(-0.12, 0.55, coast);
  h += ridge(x, z, -1750, -650, 2100, 620);   // western fells
  h += ridge(x, z, -900, 1450, 1600, 430);    // northern shoulder
  h += ridge(x, z, 2100, 1850, 1500, 300);    // eastern hills
  h += 46 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013);
  h += 26 * Math.sin((x + z) * 0.0031);
  // Flatten the airfield shelf so the runway sits on honest ground.
  const r = WORLD.runway;
  const shelf = smoothstep(1150, 420, Math.hypot(x - r.x, (z - r.z) * 0.72));
  h = h * (1 - shelf) + 34 * shelf;
  // Flatten the town green and harbour apron a little.
  const town = smoothstep(850, 300, Math.hypot(x - WORLD.town.x, z - WORLD.town.z));
  h = h * (1 - town * 0.75) + 52 * town * 0.75;
  return h;
}

export function surfaceKind(x, z, h) {
  if (h < 4) return 'sea';
  if (h < 26) return 'sand';
  if (h > 560) return 'snow';
  if (h > 360) return 'rock';
  const cell = hash2(Math.floor(x / 520), Math.floor(z / 520));
  if (cell < 0.34) return 'forest';
  return (Math.floor(x / 520) + Math.floor(z / 520)) % 2 ? 'fieldA' : 'fieldB';
}

export function buildScenery(seed = 20261219) {
  const rng = makeRng(seed);
  const trees = [], houses = [], boats = [], clouds = [], lamps = [];
  for (let i = 0; i < 520; i++) {
    const x = (rng() - 0.5) * 9200, z = (rng() - 0.5) * 9200;
    const h = terrainHeight(x, z);
    if (h > 40 && h < 390 && surfaceKind(x, z, h) === 'forest') {
      trees.push({ x, z, h, s: 0.75 + rng() * 0.9, lean: rng() * 0.12 });
    }
  }
  for (let i = 0; i < 86; i++) {
    const a = rng() * Math.PI * 2, d = 90 + rng() * 720;
    const x = WORLD.town.x + Math.cos(a) * d, z = WORLD.town.z + Math.sin(a) * d * 0.78;
    houses.push({ x, z, h: terrainHeight(x, z), w: 46 + rng() * 46, tall: 34 + rng() * 58,
      roof: rng(), wall: rng() });
  }
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2, d = 4300 + rng() * 2600;
    boats.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, heading: rng() * Math.PI * 2, sail: rng() });
  }
  for (let i = 0; i < 34; i++) {
    clouds.push({ x: (rng() - 0.5) * 15000, z: (rng() - 0.5) * 15000,
      y: 980 + rng() * 720, s: 260 + rng() * 520, drift: 2 + rng() * 5 });
  }
  const r = WORLD.runway;
  for (let i = 0; i <= 10; i++) {
    const z = r.z - r.length / 2 + (r.length * i) / 10;
    lamps.push({ x: r.x - r.width / 2 - 26, z, h: 34 });
    lamps.push({ x: r.x + r.width / 2 + 26, z, h: 34 });
  }
  return { trees, houses, boats, clouds, lamps };
}

export function riverPoint(t) {
  // A lazy river from the fells to the harbour, drawn as a ribbon.
  return { x: -1500 + t * 3600 + Math.sin(t * 9.2) * 330, z: -250 + t * -950 + Math.sin(t * 5.1) * 260 };
}

export function onRunway(x, z, margin = 0) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.width / 2 + margin &&
         Math.abs(z - r.z) <= r.length / 2 + margin;
}

export const groundClearance = (plane) => plane.y - Math.max(terrainHeight(plane.x, plane.z), 0);
export const compassName = (headingDeg) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(headingDeg / 45) % 8];
export { clamp };
