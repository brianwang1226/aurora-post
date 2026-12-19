// Flight model: forgiving arcade physics with honest stall, wind and sink.
// Throttle buys speed, pitch trades speed for height, bank turns the nose.
import { PLANE, WORLD } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { groundClearance, onRunway, terrainHeight } from './terrain.js';
import { landingGrade, ringScore } from './missions.js';

export function newPlane() {
  return { x: 0, y: PLANE.startAltitude, z: -4700, heading: 0, pitch: 0.02,
    roll: 0, speed: 112, throttle: 0.62, vy: 0, prop: 0, gear: 1, flaps: 0 };
}

export function stepFlight(state, input, dt, events) {
  const p = state.plane;
  const missionWind = state.wind;
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  p.flaps = clamp(p.flaps + (input.flaps ? dt * 2.2 : -dt * 2.2), 0, 1);

  const targetPitch = input.pitch * PLANE.maxPitch;
  const targetRoll = input.roll * PLANE.maxRoll;
  p.pitch += (targetPitch - p.pitch) * (1 - Math.exp(-3.4 * dt));
  p.roll += (targetRoll - p.roll) * (1 - Math.exp(-3.1 * dt));

  const thrust = p.throttle * 58;
  const drag = 0.0016 * p.speed * p.speed + p.flaps * 9 + Math.abs(p.roll) * 4;
  const gravityTrade = -Math.sin(p.pitch) * 34;
  p.speed = clamp(p.speed + (thrust - drag + gravityTrade) * dt, PLANE.minSpeed, PLANE.maxSpeed);

  const lift = clamp((p.speed - PLANE.stallSpeed) / 55, 0, 1.25);
  state.stalled = p.speed < PLANE.stallSpeed + 4;
  p.heading = wrapAngle(p.heading + Math.sin(p.roll) * PLANE.turnRate * lift * dt *
    clamp(118 / Math.max(p.speed, 60), 0.72, 1.35));

  const climb = Math.sin(p.pitch) * p.speed * 0.62 * lift - (1 - lift) * 26 - p.flaps * 2;
  p.vy += (climb - p.vy) * (1 - Math.exp(-2.6 * dt));
  p.y += p.vy * dt;
  const windX = Math.sin(state.elapsed * 0.11) * missionWind;
  const windZ = Math.cos(state.elapsed * 0.07) * missionWind * 0.45;
  state.windNow = { x: windX, z: windZ };
  p.x += (Math.sin(p.heading) * p.speed + windX) * dt;
  p.z += (Math.cos(p.heading) * p.speed + windZ) * dt;
  p.prop = (p.prop + dt * (6 + p.throttle * 46)) % (Math.PI * 2);

  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - PLANE.fuelBurn * (0.35 + p.throttle) * dt);
  else p.throttle = Math.max(0, p.throttle - dt * 0.4);
  state.timeLeft -= dt;

  checkRing(state, events);
  checkGround(state, events);
  if (state.timeLeft <= 0 && state.phase !== 'done') events.push({ type: 'timeout' });
}

function checkRing(state, events) {
  if (state.phase !== 'fly') return;
  const ring = state.rings[state.nextRing];
  if (!ring) return;
  const p = state.plane;
  const along = (p.x - ring.x) * Math.sin(ring.heading) + (p.z - ring.z) * Math.cos(ring.heading);
  const side = (p.x - ring.x) * Math.cos(ring.heading) - (p.z - ring.z) * Math.sin(ring.heading);
  const offset = Math.hypot(side, p.y - ring.y);
  if (Math.abs(along) < 46 && offset < ring.r) {
    ring.taken = true;
    const gained = ringScore(offset, ring.r);
    state.score += gained;
    state.nextRing += 1;
    if (state.nextRing >= state.rings.length) state.phase = 'land';
    events.push({ type: 'ring', gained, centred: offset < ring.r * 0.4 });
  }
}

function checkGround(state, events) {
  const p = state.plane;
  const ground = Math.max(terrainHeight(p.x, p.z), 0);
  if (p.y > ground + 16) return;
  const overRunway = onRunway(p.x, p.z, 18);
  const aligned = Math.abs(wrapAngle(p.heading - WORLD.runway.heading)) < 0.34 ||
                  Math.abs(wrapAngle(p.heading - WORLD.runway.heading - Math.PI)) < 0.34;
  if (overRunway && aligned && state.phase === 'land' && p.speed < 104 && p.vy > -22) {
    p.y = ground + 16;
    const grade = landingGrade(state);
    state.score += 1500 + grade.bonus;
    state.landing = grade;
    state.phase = 'done';
    events.push({ type: 'landed', grade });
  } else if (overRunway && state.phase !== 'land' && p.vy > -16 && p.speed < 104) {
    p.y = ground + 16; p.vy = 0; p.speed *= 0.985;
    events.push({ type: 'touchdown-early' });
  } else {
    state.crashReason = ground <= 2 ? 'You ditched in the sea.' :
      overRunway ? 'Too fast or too steep for the runway.' :
      state.phase === 'land' ? 'You came down short of the runway.' : 'You flew into the island.';
    state.phase = 'done';
    events.push({ type: 'crashed' });
  }
}

export function distanceToObjective(state) {
  const p = state.plane;
  const t = state.phase === 'land'
    ? { x: WORLD.runway.x, z: WORLD.runway.z, y: 60 }
    : state.rings[state.nextRing] || { x: 0, z: 0, y: 400 };
  return Math.hypot(t.x - p.x, t.z - p.z, (t.y - p.y) * 0.6);
}

export function bearingToObjective(state) {
  const p = state.plane;
  const t = state.phase === 'land'
    ? { x: WORLD.runway.x, z: WORLD.runway.z }
    : state.rings[state.nextRing] || { x: 0, z: 0 };
  return wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - p.heading);
}

export { groundClearance };
