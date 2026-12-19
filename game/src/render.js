// Chase-view renderer: a hand-rolled perspective projection over a
// polygon island. No library, no images — every pixel is drawn here.
import { PALETTE, VIEW, WORLD } from './config.js';
import { clamp, hash2, lerp } from './random.js';
import { riverPoint, surfaceKind, terrainHeight } from './terrain.js';
import { drawHud, panel, text } from './hud.js';
import { CONTROLS } from './input.js';
import { MISSIONS } from './config.js';
import { finalScore } from './missions.js';

const W = VIEW.width, H = VIEW.height;

export function project(state, x, y, z) {
  const p = state.plane;
  const dx = x - p.x, dz = z - p.z;
  const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
  const forward = dx * sin + dz * cos + 170;
  const right = dx * cos - dz * sin;
  if (forward < 30) return null;
  const camY = p.y + 62;
  return {
    x: W / 2 + (right / forward) * VIEW.focal,
    y: VIEW.horizon - ((y - camY) / forward) * VIEW.focal + p.pitch * 210,
    forward, scale: VIEW.focal / forward,
  };
}

function poly(ctx, points, fill) {
  if (points.some((q) => !q)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * f, 0, 255) | 0;
  const b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.38, '#7a6a9a');
  g.addColorStop(0.52, PALETTE.skyMid); g.addColorStop(0.62, PALETTE.skyLow);
  g.addColorStop(0.66, PALETTE.sea); g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun low over the western fells, with a halo.
  const sun = project(state, state.plane.x - 9000, 1500, state.plane.z + 6500);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
    halo.addColorStop(0, 'rgba(255,243,196,0.95)');
    halo.addColorStop(0.25, 'rgba(255,190,110,0.55)');
    halo.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
  }
  // Distant birds, two strokes each.
  ctx.strokeStyle = 'rgba(28,36,54,0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 173 + state.elapsed * 14) % (W + 120)) - 60;
    const by = 92 + (i % 4) * 34 + Math.sin(state.elapsed * 2 + i) * 5;
    const flap = Math.sin(state.elapsed * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap); ctx.stroke();
  }
}

function drawTerrain(ctx, state) {
  const step = WORLD.gridStep, extent = 5900;
  const quads = [];
  const p = state.plane;
  const x0 = Math.floor((p.x - extent) / step) * step;
  const z0 = Math.floor((p.z - extent) / step) * step;
  for (let x = x0; x < p.x + extent; x += step) {
    for (let z = z0; z < p.z + extent; z += step) {
      const corners = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]];
      const pts = corners.map(([cx, cz]) => project(state, cx, Math.max(terrainHeight(cx, cz), -4), cz));
      if (pts.some((q) => !q)) continue;
      const fwd = (pts[0].forward + pts[2].forward) / 2;
      if (fwd > WORLD.viewDistance) continue;
      if (pts.every((q) => q.x < -160 || q.x > W + 160)) continue;
      const cx = x + step / 2, cz = z + step / 2;
      const h = terrainHeight(cx, cz);
      quads.push({ pts, fwd, kind: surfaceKind(cx, cz, h), h, cx, cz });
    }
  }
  quads.sort((a, b) => b.fwd - a.fwd);
  for (const q of quads) {
    const fog = clamp(1 - q.fwd / 11500, 0.45, 1);
    let colour = PALETTE[q.kind] || PALETTE.fieldA;
    if (q.kind === 'sea') {
      const sparkle = hash2(Math.floor(q.cx / step), Math.floor(q.cz / step) + Math.floor(state.elapsed * 0.7));
      colour = sparkle > 0.86 ? '#3d93a0' : PALETTE.sea;
    }
    // Lit and shaded faces: slope toward the low western sun brightens,
    // away slopes fall into blue shadow; the shore gets a pale surf edge.
    const slope = (terrainHeight(q.cx - 130, q.cz) - terrainHeight(q.cx + 130, q.cz)) / 260;
    let f = fog * (0.92 + clamp(q.h, 0, 700) / 700 * 0.22) * (1 + clamp(slope, -0.55, 0.55) * 0.5);
    if (q.kind === 'sand') f *= 1.12;
    if (q.kind === 'sea' && q.h > -34) colour = '#2b8aa5'; // shallow surf over the shelf
    poly(ctx, q.pts, shade(colour, f));
  }
  // River ribbon from the fells to the harbour.
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = riverPoint(i / 26), b = riverPoint((i + 1) / 26);
    const pa = project(state, a.x, Math.max(terrainHeight(a.x, a.z), 2) + 3, a.z);
    const pb = project(state, b.x, Math.max(terrainHeight(b.x, b.z), 2) + 3, b.z);
    if (!pa || !pb) continue;
    ctx.strokeStyle = 'rgba(94,178,196,0.78)';
    ctx.lineWidth = Math.max(1.2, 30 * pa.scale);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
}

function drawRunway(ctx, state) {
  const r = WORLD.runway;
  // Drawn in segments so the strip stays visible right through touchdown,
  // when its near end is already behind the camera.
  for (let i = 0; i < 15; i++) {
    const z0 = r.z - r.length / 2 + (r.length * i) / 15;
    const z1 = r.z - r.length / 2 + (r.length * (i + 1)) / 15;
    const corners = [
      [r.x - r.width / 2, z0], [r.x + r.width / 2, z0],
      [r.x + r.width / 2, z1], [r.x - r.width / 2, z1],
    ].map(([x, z]) => project(state, x, 37, z));
    poly(ctx, corners, i % 2 ? '#3a3f4a' : '#404654');
  }
  // Threshold bars and centreline dashes.
  for (let i = 0; i < 12; i++) {
    const z = r.z - r.length / 2 + 90 + i * 118;
    const a = project(state, r.x - 9, 39, z), b = project(state, r.x + 9, 39, z + 58);
    if (a && b) poly(ctx, [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], '#f5efdc');
  }
  for (const end of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const x = r.x + i * 26, z = r.z + end * (r.length / 2 - 46);
      const a = project(state, x - 7, 39, z - 30), b = project(state, x + 7, 39, z + 30);
      if (a && b) poly(ctx, [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], '#f5efdc');
    }
  }
  // Edge lamps, lit amber.
  for (const lamp of state.scenery.lamps) {
    const q = project(state, lamp.x, lamp.h + 14, lamp.z);
    if (!q || q.forward > 5200) continue;
    const rad = clamp(9 * q.scale, 1.4, 7);
    const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad * 3.2);
    glow.addColorStop(0, 'rgba(255,209,102,0.95)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(q.x, q.y, rad * 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // Runway numbers, painted big at the threshold, and approach lights
  // marching out over the water toward a pilot on final.
  const num = project(state, r.x, 40, r.z - r.length / 2 + 210);
  if (num && num.forward < 4200) {
    ctx.save(); ctx.translate(num.x, num.y);
    ctx.scale(1, clamp(900 / num.forward, 0.28, 0.62));
    text(ctx, '36', 0, 0, clamp(15000 / num.forward, 15, 64), 'rgba(245,239,220,0.92)', 'center', 'system-ui');
    ctx.restore();
  }
  for (let i = 1; i <= 6; i++) {
    const q = project(state, r.x, 26, r.z - r.length / 2 - i * 190);
    if (!q || q.forward > 5200) continue;
    const rad = clamp(11 * q.scale, 1.6, 8);
    const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad * 3.4);
    glow.addColorStop(0, 'rgba(255,255,255,0.98)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(q.x, q.y, rad * 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Windsack and hangar beside the strip.
  const hangar = project(state, r.x + 330, 34, r.z - 260);
  if (hangar) {
    const s = hangar.scale;
    ctx.fillStyle = '#8a4b38';
    ctx.fillRect(hangar.x - 90 * s, hangar.y - 95 * s, 180 * s, 95 * s);
    ctx.fillStyle = '#5d4a42';
    ctx.beginPath();
    ctx.moveTo(hangar.x - 102 * s, hangar.y - 95 * s);
    ctx.quadraticCurveTo(hangar.x, hangar.y - 168 * s, hangar.x + 102 * s, hangar.y - 95 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c3444';
    ctx.fillRect(hangar.x - 58 * s, hangar.y - 78 * s, 116 * s, 78 * s);
  }
}

function drawScenery(ctx, state) {
  const items = [];
  for (const t of state.scenery.trees) items.push({ kind: 'tree', ...t });
  for (const h of state.scenery.houses) items.push({ kind: 'house', ...h });
  for (const b of state.scenery.boats) items.push({ kind: 'boat', ...b, h: 0 });
  const withDist = items.map((it) => ({ it, q: project(state, it.x, it.h, it.z) }))
    .filter((e) => e.q && e.q.forward < 7600 && e.q.x > -120 && e.q.x < W + 120)
    .sort((a, b) => b.q.forward - a.q.forward);
  for (const { it, q } of withDist) {
    const s = q.scale;
    if (it.kind === 'tree') {
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(q.x - 3 * s, q.y - 26 * s, 6 * s, 26 * s);
      ctx.fillStyle = shade(PALETTE.forest, 0.85 + hash2(it.x | 0, it.z | 0) * 0.45);
      for (let i = 0; i < 3; i++) {
        const w = (44 - i * 11) * s * it.s, y = q.y - (22 + i * 30) * s * it.s;
        ctx.beginPath();
        ctx.moveTo(q.x - w / 2, y); ctx.lineTo(q.x + it.lean * 30 * s, y - 44 * s * it.s);
        ctx.lineTo(q.x + w / 2, y); ctx.closePath(); ctx.fill();
      }
    } else if (it.kind === 'house') {
      const w = it.w * s, tall = it.tall * s;
      ctx.fillStyle = ['#e8dcc0', '#d9b48f', '#c9d4d8', '#e3c8b8'][Math.floor(it.wall * 4) % 4];
      ctx.fillRect(q.x - w / 2, q.y - tall, w, tall);
      ctx.fillStyle = ['#a44a3a', '#7a4a52', '#4a6a7a'][Math.floor(it.roof * 3) % 3];
      ctx.beginPath();
      ctx.moveTo(q.x - w / 2 - 5 * s, q.y - tall);
      ctx.lineTo(q.x, q.y - tall - w * 0.42);
      ctx.lineTo(q.x + w / 2 + 5 * s, q.y - tall);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.95)';
      const cols = Math.max(1, Math.floor(it.w / 26));
      for (let i = 0; i < cols; i++) {
        ctx.fillRect(q.x - w / 2 + (i + 0.35) * (w / cols), q.y - tall * 0.62, Math.max(1.4, 7 * s), Math.max(1.8, 10 * s));
      }
    } else {
      ctx.fillStyle = '#4a3527';
      ctx.beginPath();
      ctx.moveTo(q.x - 34 * s, q.y); ctx.lineTo(q.x + 34 * s, q.y);
      ctx.lineTo(q.x + 20 * s, q.y + 11 * s); ctx.lineTo(q.x - 20 * s, q.y + 11 * s);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(1, 2.4 * s);
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - 62 * s); ctx.stroke();
      ctx.fillStyle = it.sail > 0.5 ? '#fff4d6' : '#e8836b';
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - 62 * s); ctx.lineTo(q.x, q.y - 4 * s); ctx.lineTo(q.x + 30 * s, q.y - 4 * s);
      ctx.closePath(); ctx.fill();
    }
  }
  drawLighthouse(ctx, state);
}

function drawLighthouse(ctx, state) {
  const l = WORLD.lighthouse;
  const baseH = terrainHeight(l.x, l.z);
  const q = project(state, l.x, baseH, l.z);
  if (!q || q.forward > 9000) return;
  const s = q.scale, tall = 300 * s, w = 62 * s;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c94f42' : '#f5efdc';
    const y0 = q.y - (tall * i) / 5, y1 = q.y - (tall * (i + 1)) / 5;
    const w0 = w * (1 - i * 0.07), w1 = w * (1 - (i + 1) * 0.07);
    ctx.beginPath();
    ctx.moveTo(q.x - w0 / 2, y0); ctx.lineTo(q.x + w0 / 2, y0);
    ctx.lineTo(q.x + w1 / 2, y1); ctx.lineTo(q.x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  const lampY = q.y - tall - 18 * s;
  ctx.fillStyle = '#2c3444'; ctx.fillRect(q.x - w * 0.34, lampY - 16 * s, w * 0.68, 34 * s);
  const sweep = Math.sin(state.elapsed * 0.55) * 0.9;
  const glow = ctx.createRadialGradient(q.x, lampY, 0, q.x, lampY, 130 * s + 18);
  glow.addColorStop(0, 'rgba(255,243,196,0.95)'); glow.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(q.x, lampY, 130 * s + 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.20)';
  ctx.beginPath();
  ctx.moveTo(q.x, lampY);
  ctx.lineTo(q.x + Math.sin(sweep) * 620 * s, lampY + 90 * s);
  ctx.lineTo(q.x + Math.sin(sweep) * 620 * s, lampY + 210 * s);
  ctx.closePath(); ctx.fill();
}

function drawClouds(ctx, state) {
  const sorted = state.scenery.clouds
    .map((c) => ({ c, q: project(state, c.x + state.elapsed * c.drift, c.y, c.z) }))
    .filter((e) => e.q && e.q.forward < 11000)
    .sort((a, b) => b.q.forward - a.q.forward);
  for (const { c, q } of sorted) {
    const w = c.s * q.scale;
    if (w < 14) continue;
    ctx.fillStyle = 'rgba(255,226,198,0.82)';
    for (const [ox, oy, r] of [[-0.42, 0.08, 0.34], [-0.12, -0.1, 0.46], [0.24, -0.04, 0.4], [0.52, 0.1, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(q.x + ox * w, q.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,131,107,0.35)';
    ctx.beginPath(); ctx.ellipse(q.x, q.y + w * 0.13, w * 0.52, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRings(ctx, state) {
  const ordered = state.rings.map((ring, i) => ({ ring, i, q: project(state, ring.x, ring.y, ring.z) }))
    .filter((e) => e.q && e.q.forward < 9000)
    .sort((a, b) => b.q.forward - a.q.forward);
  for (const { ring, i, q } of ordered) {
    if (ring.taken) continue;
    const next = i === state.nextRing && state.phase === 'fly';
    const radius = ring.r * q.scale;
    if (radius < 3) continue;
    const pulse = next ? 1 + Math.sin(state.elapsed * 4) * 0.045 : 1;
    ctx.save();
    ctx.translate(q.x, q.y);
    const facing = Math.abs(Math.cos(state.plane.heading - ring.heading));
    ctx.scale(clamp(facing, 0.22, 1), 1);
    ctx.strokeStyle = next ? PALETTE.ringNext : 'rgba(255,209,102,0.78)';
    ctx.lineWidth = clamp(13 * q.scale, 2, 15);
    ctx.shadowColor = next ? PALETTE.ringNext : PALETTE.ring;
    ctx.shadowBlur = next ? 26 : 10;
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = clamp(3.5 * q.scale, 1, 4);
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse * 0.9, 0, Math.PI * 2); ctx.stroke();
    // Mail pennants around the rim.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + state.elapsed * 0.35;
      const fx = Math.cos(a) * radius * pulse, fy = Math.sin(a) * radius * pulse;
      ctx.fillStyle = k % 2 ? PALETTE.red : PALETTE.paper;
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + 15 * q.scale, fy + 5 * q.scale); ctx.lineTo(fx, fy + 11 * q.scale);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (next && radius > 16) {
      text(ctx, `✉ ${i + 1}`, q.x, q.y - radius - 20, 17, PALETTE.ringNext, 'center', 'system-ui');
    }
  }
}

export function drawAircraft(ctx, state) {
  const p = state.plane;
  const cx = W / 2, cy = 468 - p.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.64, 0.64);
  ctx.rotate(p.roll * 0.82);
  const bob = Math.sin(state.elapsed * 9) * (state.stalled ? 3.2 : 1.1);
  ctx.translate(0, bob);
  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = '#b8433a';
  ctx.beginPath();
  ctx.moveTo(-118, 58); ctx.lineTo(-30, 34); ctx.lineTo(30, 34); ctx.lineTo(118, 58);
  ctx.lineTo(96, 78); ctx.lineTo(-96, 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f42';
  ctx.beginPath();
  ctx.moveTo(-13, 52); ctx.lineTo(0, -34); ctx.lineTo(17, 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath(); ctx.arc(1, 8, 10, 0, Math.PI * 2); ctx.fill();
  text(ctx, '✉', 1, 9, 13, PALETTE.red, 'center', 'system-ui');
  // Main wing, swept and striped, ailerons hinted by the bank.
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#a83e35'); wingGrad.addColorStop(0.5, '#e8dcc0'); wingGrad.addColorStop(1, '#a83e35');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, 6); ctx.quadraticCurveTo(-180, -26, -38, -14);
  ctx.lineTo(38, -14); ctx.quadraticCurveTo(180, -26, 338, 6);
  ctx.quadraticCurveTo(190, 34, 40, 30); ctx.lineTo(-40, 30);
  ctx.quadraticCurveTo(-190, 34, -338, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(28,36,54,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(-338, 0, 54, 13); ctx.fillRect(284, 0, 54, 13);
  // Navigation lights: red left, green right, both lit.
  for (const [lx, colour] of [[-336, '#ff5544'], [336, '#44ff99']]) {
    const glow = ctx.createRadialGradient(lx, 7, 0, lx, 7, 26);
    glow.addColorStop(0, colour); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, 7, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Fuselage: a teardrop from tail to cowling.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, '#9a3a32'); body.addColorStop(0.38, '#e8836b');
  body.addColorStop(0.62, '#f2a183'); body.addColorStop(1, '#9a3a32');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.quadraticCurveTo(-30, 58, -42, 6);
  ctx.quadraticCurveTo(-48, -52, -30, -96);
  ctx.quadraticCurveTo(-14, -122, 0, -124);
  ctx.quadraticCurveTo(14, -122, 30, -96);
  ctx.quadraticCurveTo(48, -52, 42, 6);
  ctx.quadraticCurveTo(30, 58, 0, 92);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(28,36,54,0.4)'; ctx.stroke();
  // Cream cheatline and registration.
  ctx.strokeStyle = PALETTE.paper; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-40, 22); ctx.quadraticCurveTo(0, 34, 40, 22); ctx.stroke();
  text(ctx, 'VP-POST', 0, 58, 13, PALETTE.paper, 'center', 'system-ui');
  // Canopy with a pilot silhouette and a glint.
  const canopy = ctx.createLinearGradient(-26, -96, 26, -30);
  canopy.addColorStop(0, '#bfe6f2'); canopy.addColorStop(0.55, '#4a7a9a'); canopy.addColorStop(1, '#2c4a66');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(0, -62, 27, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4a3a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#2c2436';
  ctx.beginPath(); ctx.arc(0, -66, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-13, -58, 26, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-17, -88); ctx.quadraticCurveTo(-6, -98, 8, -96); ctx.stroke();
  // Cowling, exhausts and the spinning propeller disc.
  ctx.fillStyle = '#6a3a34';
  ctx.beginPath(); ctx.ellipse(0, -112, 31, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(0, -126);
  ctx.fillStyle = 'rgba(240,230,210,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(p.prop) * 0.16);
  ctx.fillStyle = 'rgba(58,42,32,0.82)';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 62, 0, 62, 8.5, dir * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Fixed gear with spats, and the mail sack slung beneath.
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 26, 34); ctx.lineTo(dir * 66, 82); ctx.stroke();
    ctx.fillStyle = '#22262f';
    ctx.beginPath(); ctx.ellipse(dir * 70, 92, 15, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c94f42';
    ctx.beginPath(); ctx.ellipse(dir * 70, 84, 16, 13, 0, Math.PI, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7a5a38';
  ctx.beginPath(); ctx.ellipse(0, 88, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
  text(ctx, '✉', 0, 89, 16, PALETTE.paper, 'center', 'system-ui');
  ctx.restore();
}

function vignette(ctx, state) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, state.missionIndex === 2 ? 'rgba(16,18,40,0.42)' : 'rgba(28,20,40,0.28)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function drawParticles(ctx, state) {
  const sorted = (state.particles || [])
    .map((p) => ({ p, q: project(state, p.x, p.y, p.z) }))
    .filter((e) => e.q && e.q.forward < 6000)
    .sort((a, b) => b.q.forward - a.q.forward);
  for (const { p, q } of sorted) {
    const alpha = clamp(1 - p.life / p.maxLife, 0, 1) * 0.75;
    const rad = clamp(p.size * q.scale * 2.2, 1.5, 42);
    const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad);
    glow.addColorStop(0, `rgba(${p.colour},${alpha})`);
    glow.addColorStop(1, `rgba(${p.colour},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(q.x, q.y, rad, 0, Math.PI * 2); ctx.fill();
  }
}

export function renderWorld(ctx, state, withHud = true) {
  drawSky(ctx, state);
  ctx.save();
  ctx.translate(W / 2, VIEW.horizon);
  ctx.rotate(-state.plane.roll * 0.34);
  ctx.translate(-W / 2, -VIEW.horizon);
  drawTerrain(ctx, state);
  drawRunway(ctx, state);
  drawScenery(ctx, state);
  drawRings(ctx, state);
  drawParticles(ctx, state);
  drawClouds(ctx, state);
  ctx.restore();
  drawAircraft(ctx, state);
  vignette(ctx, state);
  if (withHud) drawHud(ctx, state);
}

export function renderTitle(ctx, state) {
  renderWorld(ctx, state, false);
  panel(ctx, W / 2 - 430, 54, 860, 612, 24);
  text(ctx, '✉  AURORA POST  ✉', W / 2, 118, 54, PALETTE.ring, 'center');
  text(ctx, 'Golden-hour mail over Vesper Cay — thread the rings, mind the fuel, land her gently.', W / 2, 162, 18, PALETTE.paper, 'center');
  MISSIONS.forEach((m, i) => {
    const y = 212 + i * 78;
    const selected = state.missionIndex === i;
    ctx.beginPath(); ctx.roundRect(W / 2 - 360, y - 32, 720, 64, 14);
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.92)' : 'rgba(255,244,214,0.10)'; ctx.fill();
    if (selected) { ctx.strokeStyle = PALETTE.paper; ctx.lineWidth = 2; ctx.stroke(); }
    text(ctx, m.name, W / 2 - 332, y - 12, 22, selected ? PALETTE.ink : PALETTE.paper);
    text(ctx, m.brief, W / 2 - 332, y + 16, 15, selected ? '#4a3a28' : 'rgba(255,244,214,.8)');
    text(ctx, `${m.rings} rings · fuel ${m.fuel}`, W / 2 + 332, y, 15, selected ? PALETTE.ink : PALETTE.ring, 'right', 'system-ui');
  });
  text(ctx, 'Press 1–3 to choose a route · Enter or click to take off', W / 2, 472, 20, PALETTE.ringNext, 'center');
  CONTROLS.forEach(([key, what], i) => {
    const x = W / 2 - 330 + (i % 2) * 360, y = 512 + Math.floor(i / 2) * 34;
    text(ctx, key, x, y, 15, PALETTE.ring, 'left', 'system-ui');
    text(ctx, what, x + 158, y, 15, 'rgba(255,244,214,.88)');
  });
  text(ctx, 'Altitude, speed and heading live on the panel. Stall her and she will tell you.', W / 2, 632, 15, 'rgba(255,244,214,.75)', 'center');
}

export function renderEnd(ctx, state) {
  renderWorld(ctx, state, true);
  // A card to the right, so the touchdown and the island stay in frame.
  panel(ctx, W - 492, 118, 452, 452, 24);
  const cx = W - 266;
  if (state.screen === 'win') {
    text(ctx, '✉ MAIL DELIVERED ✉', cx, 172, 34, PALETTE.ringNext, 'center');
    text(ctx, `${state.landing?.word || 'Safe'} landing on runway 36.`,
      cx, 212, 18, PALETTE.paper, 'center');
    text(ctx, 'The island gets its letters tonight.', cx, 240, 16, 'rgba(255,244,214,.85)', 'center');
  } else {
    text(ctx, 'THE POST IS LATE', cx, 172, 34, '#ff9d8a', 'center');
    text(ctx, state.crashReason || 'The sortie ended early.', cx, 216, 17, PALETTE.paper, 'center');
  }
  const rows = [
    ['Rings threaded', `${state.rings.filter((r) => r.taken).length} / ${state.rings.length}`],
    ['Flying score', String(state.score)],
    ['Fuel remaining', `${Math.round(state.fuel)}`],
    ['Time remaining', `${Math.max(0, Math.round(state.timeLeft))} s`],
    ['Final score', String(state.screen === 'win' ? finalScore(state) : state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 292 + i * 42;
    text(ctx, label, cx - 188, y, 18, 'rgba(255,244,214,.85)');
    text(ctx, value, cx + 188, y, 20, i === rows.length - 1 ? PALETTE.ring : PALETTE.paper, 'right', 'system-ui');
  });
  text(ctx, 'R / Enter: fly again · 1–3: another route', cx, 532, 16, PALETTE.ringNext, 'center');
}

export function renderPause(ctx, state) {
  renderWorld(ctx, state, true);
  ctx.fillStyle = 'rgba(16,19,31,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 260, 238, 520, 220, 20);
  text(ctx, 'PAUSED', W / 2, 302, 42, PALETTE.ring, 'center');
  text(ctx, 'The mail can wait a moment.', W / 2, 348, 18, PALETTE.paper, 'center');
  text(ctx, 'P or Enter to resume · R to restart', W / 2, 398, 16, PALETTE.ringNext, 'center');
}
export { lerp };
