// Aurora Post — state machine: title, flying, pause, delivered, late.
// The loop is fixed-step so the flight model feels the same at any refresh.
import { MISSIONS } from './config.js';
import { buildScenery } from './terrain.js';
import { buildRoute } from './missions.js';
import { newPlane, stepFlight } from './physics.js';
import { renderEnd, renderPause, renderTitle, renderWorld } from './render.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';
import { applyShot } from './shots.js';
import { burst, makeParticles, ringTrail, stepParticles, touchdownSmoke } from './effects.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261219);
const audio = new FlightAudio();

function newState(missionIndex = 0) {
  const mission = MISSIONS[missionIndex];
  return {
    screen: 'title', phase: 'fly', missionIndex, mission,
    plane: newPlane(), rings: buildRoute(missionIndex, seed),
    nextRing: 0, score: 0, fuel: mission.fuel, timeLeft: mission.time,
    wind: mission.wind, windNow: { x: 0, z: 0 }, elapsed: 0,
    stalled: false, toast: null, landing: null, crashReason: '',
    scenery: buildScenery(seed), stallBeepAt: 0, particles: makeParticles(), trailAt: 0,
  };
}

let state = newState(0);
const shot = params.get('shot');
if (shot) { applyShot(state, shot); state.elapsed = 12.4; }

function start(missionIndex = state.missionIndex) {
  state = newState(missionIndex);
  state.screen = 'fly';
  state.toast = { text: `${state.mission.name} — ${state.mission.brief}`, until: 5 };
  audio.ensure();
}

function onAction(key) {
  audio.ensure();
  if (key === 'm') { audio.toggle(); return; }
  if (['1', '2', '3'].includes(key) && state.screen !== 'fly') {
    const idx = Number(key) - 1;
    const wasTitle = state.screen === 'title';
    state = newState(idx);
    state.screen = wasTitle ? 'title' : state.screen;
    if (!wasTitle) start(idx);
    return;
  }
  if (state.screen === 'title' && (key === 'enter' || key === 'click' || key === ' ')) start();
  else if (state.screen === 'fly' && (key === 'p' || key === 'escape')) state.screen = 'pause';
  else if (state.screen === 'pause' && (key === 'p' || key === 'enter' || key === 'escape')) state.screen = 'fly';
  else if ((state.screen === 'win' || state.screen === 'loss') && (key === 'r' || key === 'enter' || key === 'click')) start();
  else if (state.screen === 'fly' && key === 'r') start();
}

const input = new Input(canvas, onAction);

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') {
      audio.ring(e.centred);
      const taken = state.rings[state.nextRing - 1];
      if (taken) burst(state.particles, taken.x, taken.y, taken.z, 36, '123,241,211', 95, 12, state.nextRing * 17);
      state.toast = {
        text: e.centred ? `✉ Dead centre! +${e.gained}` : `✉ Ring threaded +${e.gained}`,
        until: state.elapsed + 2.6,
      };
      if (state.phase === 'land') {
        state.toast = { text: 'All mail delivered — land on runway 36.', until: state.elapsed + 4 };
      }
    } else if (e.type === 'landed') {
      audio.thump(); audio.fanfare(); touchdownSmoke(state.particles, state.plane); state.screen = 'win';
    } else if (e.type === 'crashed') {
      audio.crash(); state.screen = 'loss';
    } else if (e.type === 'timeout') {
      state.crashReason = 'Darkness caught you — the route took too long.';
      audio.crash(); state.screen = 'loss';
    } else if (e.type === 'touchdown-early') {
      state.toast = { text: 'Touchdown! But the mail is not delivered yet — climb away.', until: state.elapsed + 3 };
    }
  }
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.screen === 'fly' && !shot) {
    accumulator += dt;
    const step = 1 / 120;
    while (accumulator >= step) {
      const events = [];
      state.elapsed += step;
      stepFlight(state, input.read(), step, events);
      handleEvents(events);
      accumulator -= step;
      if (state.screen !== 'fly') break;
    }
    state.particles = stepParticles(state.particles, dt);
    if (state.phase === 'fly' && state.rings[state.nextRing] && state.elapsed > state.trailAt) {
      ringTrail(state.particles, state.rings[state.nextRing], state.elapsed);
      state.trailAt = state.elapsed + 0.09;
    }
    if (state.stalled && state.elapsed > state.stallBeepAt) {
      audio.stall(); state.stallBeepAt = state.elapsed + 0.85;
    }
  } else if (!shot) {
    state.elapsed += dt * 0.35; // title and end screens drift gently
    if (state.screen === 'title') {
      state.plane.heading += dt * 0.045;
      state.plane.x += Math.sin(state.plane.heading) * 26 * dt;
      state.plane.z += Math.cos(state.plane.heading) * 26 * dt;
      state.plane.roll = Math.sin(state.elapsed * 0.4) * 0.16;
    }
  }
  audio.setEngine(state.plane.throttle, state.plane.speed, state.screen === 'fly');
  if (state.screen === 'title') renderTitle(ctx, state);
  else if (state.screen === 'pause') renderPause(ctx, state);
  else if (state.screen === 'win' || state.screen === 'loss') renderEnd(ctx, state);
  else renderWorld(ctx, state, true);
  requestAnimationFrame(frame);
}
if (state.screen === 'title' && !shot) {
  Object.assign(state.plane, { x: -650, y: 560, z: -2600, heading: 0.32, roll: -0.18, speed: 124 });
}
requestAnimationFrame(frame);
