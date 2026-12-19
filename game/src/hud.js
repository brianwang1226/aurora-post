// The instrument panel: lit brass gauges, tapes and a compass strip.
// Altitude, speed and heading are always on screen, big enough to read.
import { PALETTE, VIEW, WORLD } from './config.js';
import { clamp, deg } from './random.js';
import { bearingToObjective, distanceToObjective } from './physics.js';
import { compassName, terrainHeight } from './terrain.js';
import { objectiveText } from './missions.js';

const W = VIEW.width, H = VIEW.height;
export function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(24,30,46,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}
export function text(ctx, s, x, y, size = 16, colour = PALETTE.paper, align = 'left', font = 'Georgia') {
  ctx.fillStyle = colour; ctx.font = `${size}px ${font}, serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

function compassStrip(ctx, headingDeg) {
  panel(ctx, W / 2 - 230, 14, 460, 44, 12);
  for (let d = -60; d <= 60; d += 5) {
    const value = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.55;
    const major = value % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.ring : 'rgba(255,244,214,.5)';
    ctx.beginPath(); ctx.moveTo(x, major ? 40 : 46); ctx.lineTo(x, 54); ctx.stroke();
    if (major) text(ctx, compassName(value) === 'N' && value === 0 ? 'N' :
      value % 90 === 0 ? compassName(value) : String(value / 10).padStart(2, '0'),
      x, 29, 13, value === 0 ? PALETTE.ring : PALETTE.paper, 'center', 'system-ui');
  }
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 58); ctx.lineTo(W / 2 + 7, 58); ctx.lineTo(W / 2, 68); ctx.fill();
  text(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, W / 2 + 268, 36, 22, PALETTE.ring, 'left', 'system-ui');
}

function tape(ctx, x, label, value, unit, step, colour, top = 196, height = 252) {
  panel(ctx, x, top, 92, height, 12);
  text(ctx, label, x + 46, top + 20, 12, 'rgba(255,244,214,.75)', 'center', 'system-ui');
  const centre = top + height / 2 + 8;
  for (let i = -5; i <= 5; i++) {
    const v = Math.round(value / step) * step + i * step;
    if (v < 0) continue;
    const y = centre - (v - value) * (step === 10 ? 1.15 : 0.115);
    if (y < top + 42 || y > top + height - 34 || Math.abs(y - centre) < 26) continue;
    ctx.strokeStyle = 'rgba(255,244,214,.55)';
    ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + (i === 0 ? 34 : 24), y); ctx.stroke();
    text(ctx, String(v), x + 76, y, 13, 'rgba(255,244,214,.85)', 'right', 'system-ui');
  }
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 8, centre - 19, 76, 38, 8); ctx.fill();
  text(ctx, `${Math.round(value)}`, x + 46, centre - 3, 23, PALETTE.ink, 'center', 'system-ui');
  text(ctx, unit, x + 46, top + height - 16, 11, 'rgba(255,244,214,.8)', 'center', 'system-ui');
}

function gauge(ctx, x, y, r, label, frac, colour, valueText) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#141a2b'; ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? PALETTE.red : 'rgba(255,244,214,.7)';
    ctx.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 15), y + Math.sin(a) * (r - 15)); ctx.stroke();
  ctx.fillStyle = PALETTE.brass; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, x, y + r - 7, 9, 'rgba(255,244,214,.8)', 'center', 'system-ui');
  if (valueText) text(ctx, valueText, x, y + 14, 12, PALETTE.paper, 'center', 'system-ui');
}

function artificialHorizon(ctx, x, y, r, pitch, roll) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-roll); ctx.translate(0, pitch * 92);
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r - 8, -r - 60, 2 * r + 16, r + 60);
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-r - 8, 0, 2 * r + 16, r + 60);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  for (const d of [-30, -15, 15, 30]) {
    ctx.beginPath(); ctx.moveTo(-16, d * 1.15); ctx.lineTo(16, d * 1.15); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = PALETTE.ring; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 30, y); ctx.lineTo(x - 9, y); ctx.lineTo(x, y + 7); ctx.lineTo(x + 9, y); ctx.lineTo(x + 30, y);
  ctx.stroke();
  text(ctx, 'ATTITUDE', x, y + r - 11, 9, 'rgba(255,244,214,.85)', 'center', 'system-ui');
}

function minimap(ctx, state) {
  const x = W - 188, y = 76, s = 158, scale = s / 11000;
  panel(ctx, x, y, s + 14, s + 34, 12);
  const cx = x + 7 + s / 2, cy = y + 7 + s / 2;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 7, y + 7, s, s, 9); ctx.clip();
  ctx.fillStyle = PALETTE.sea; ctx.fillRect(x + 7, y + 7, s, s);
  ctx.fillStyle = '#6f9a52';
  ctx.beginPath(); ctx.ellipse(cx, cy, 4300 * scale, 4700 * scale, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4c7350';
  ctx.beginPath(); ctx.ellipse(cx - 1500 * scale, cy + 500 * scale, 1500 * scale, 1300 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + WORLD.runway.x * scale, cy - (WORLD.runway.z - 750) * scale);
  ctx.lineTo(cx + WORLD.runway.x * scale, cy - (WORLD.runway.z + 750) * scale); ctx.stroke();
  state.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.taken ? 'rgba(255,255,255,.35)' : i === state.nextRing ? PALETTE.ringNext : PALETTE.ring;
    ctx.beginPath(); ctx.arc(cx + ring.x * scale, cy - ring.z * scale, i === state.nextRing ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
  });
  const p = state.plane;
  ctx.save(); ctx.translate(cx + p.x * scale, cy - p.z * scale); ctx.rotate(p.heading);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  text(ctx, 'VESPER CAY', cx, y + s + 22, 11, 'rgba(255,244,214,.8)', 'center', 'system-ui');
}

export function drawHud(ctx, state) {
  const p = state.plane;
  const headingDeg = deg(p.heading);
  compassStrip(ctx, headingDeg);
  tape(ctx, 18, 'SPEED', p.speed, 'km/h', 10, p.speed < 50 ? '#ff9d8a' : PALETTE.ring);
  tape(ctx, W - 110, 'ALTITUDE', p.y * 3.28, 'feet', 100, PALETTE.ringNext, 316, 196);
  minimap(ctx, state);

  // Objective card, top-left.
  panel(ctx, 18, 76, 330, 104, 12);
  text(ctx, state.mission.name.toUpperCase(), 34, 98, 13, PALETTE.ring, 'left', 'system-ui');
  text(ctx, objectiveText(state), 34, 124, 16, PALETTE.paper);
  const dist = Math.round(distanceToObjective(state));
  text(ctx, `${dist} m to go · score ${state.score}`, 34, 150, 14, 'rgba(255,244,214,.85)', 'left', 'system-ui');
  const bearing = bearingToObjective(state);
  ctx.save(); ctx.translate(316, 128); ctx.rotate(bearing);
  ctx.fillStyle = PALETTE.ringNext;
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(8, 10); ctx.lineTo(0, 4); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Bottom instrument panel.
  const py = H - 118;
  panel(ctx, W / 2 - 392, py, 784, 104, 18);
  artificialHorizon(ctx, W / 2 - 300, py + 52, 43, p.pitch, p.roll);
  gauge(ctx, W / 2 - 188, py + 52, 43, 'THROTTLE', p.throttle, PALETTE.ring, `${Math.round(p.throttle * 100)}%`);
  gauge(ctx, W / 2 - 84, py + 52, 43, 'FUEL', state.fuel / 100, state.fuel < 22 ? PALETTE.red : PALETTE.teal, `${Math.round(state.fuel)}`);
  gauge(ctx, W / 2 + 20, py + 52, 43, 'CLIMB', clamp(0.5 + p.vy / 90, 0, 1), PALETTE.ringNext,
    `${p.vy >= 0 ? '+' : ''}${Math.round(p.vy * 3.28)}`);
  gauge(ctx, W / 2 + 124, py + 52, 43, 'FLAPS', p.flaps, PALETTE.paper, p.flaps > 0.5 ? 'DOWN' : 'UP');
  const agl = Math.max(0, Math.round((p.y - Math.max(terrainHeight(p.x, p.z), 0)) * 3.28));
  text(ctx, `HDG ${String(Math.round(headingDeg)).padStart(3, '0')}° ${compassName(headingDeg)}`, W / 2 + 232, py + 30, 19, PALETTE.paper, 'left', 'system-ui');
  text(ctx, `${agl} ft above ground`, W / 2 + 232, py + 58, 14, agl < 180 ? '#ff9d8a' : 'rgba(255,244,214,.85)', 'left', 'system-ui');
  const mins = Math.max(0, Math.floor(state.timeLeft / 60));
  const secs = Math.max(0, Math.floor(state.timeLeft % 60));
  text(ctx, `⏱ ${mins}:${String(secs).padStart(2, '0')} · wind ${Math.round(Math.hypot(state.windNow?.x || 0, state.windNow?.z || 0))}`,
    W / 2 + 232, py + 84, 14, 'rgba(255,244,214,.85)', 'left', 'system-ui');

  if (state.stalled) {
    panel(ctx, W / 2 - 150, 150, 300, 46, 12);
    text(ctx, '⚠ STALL — nose down, add power', W / 2, 173, 17, '#ff9d8a', 'center', 'system-ui');
  }
  if (state.toast && state.toast.until > state.elapsed) {
    panel(ctx, W / 2 - 210, 208, 420, 44, 12);
    text(ctx, state.toast.text, W / 2, 230, 18, PALETTE.ringNext, 'center');
  }
}
