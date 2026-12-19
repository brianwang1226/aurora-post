// Particles: ring sparkle trails, wingtip vapour and touchdown smoke.
// World-space points, projected by the renderer like everything else.
import { makeRng } from './random.js';

export function makeParticles() { return []; }

export function burst(particles, x, y, z, count, colour, spread = 26, rise = 14, seed = 7) {
  const rng = makeRng(seed + particles.length * 131);
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (rng() - 0.5) * spread * 2, y: y + (rng() - 0.5) * spread,
      z: z + (rng() - 0.5) * spread * 2,
      vx: (rng() - 0.5) * 30, vy: rng() * rise, vz: (rng() - 0.5) * 30,
      life: 0, maxLife: 1.1 + rng() * 1.6, size: 5 + rng() * 11, colour,
    });
  }
}

export function ringTrail(particles, ring, elapsed) {
  // A slow halo of motes drifting off the next ring's rim.
  const a = elapsed * 2.4;
  particles.push({
    x: ring.x + Math.cos(a) * ring.r * 0.92, y: ring.y + Math.sin(a) * ring.r * 0.92,
    z: ring.z, vx: 0, vy: 7, vz: 0, life: 0, maxLife: 1.4, size: 6, colour: '123,241,211',
  });
}

export function touchdownSmoke(particles, plane) {
  burst(particles, plane.x - 14, plane.y - 12, plane.z - 30, 26, '240,238,230', 16, 22, 41);
  burst(particles, plane.x + 14, plane.y - 12, plane.z - 30, 26, '225,222,214', 16, 22, 97);
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy += 4 * dt; p.size += 7 * dt;
  }
  return particles.filter((p) => p.life < p.maxLife);
}
