// Keyboard and mouse, normalised to the four things a pilot asks for:
// pitch, roll, throttle and flaps — plus the menu keys.
export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, active: false };
    this.onAction = onAction;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.onAction(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerdown', () => this.onAction('click'));
    canvas.addEventListener('pointerleave', () => { this.mouse.active = false; });
  }
  read() {
    const k = this.keys;
    let pitch = (k.has('arrowup') || k.has('w') ? 1 : 0) + (k.has('arrowdown') || k.has('s') ? -1 : 0);
    let roll = (k.has('arrowright') || k.has('d') ? 1 : 0) + (k.has('arrowleft') || k.has('a') ? -1 : 0);
    if (this.mouse.active && Math.abs(this.mouse.x) > 0.08) roll = Math.max(-1, Math.min(1, this.mouse.x * 1.5));
    if (this.mouse.active && Math.abs(this.mouse.y) > 0.12) pitch = Math.max(-1, Math.min(1, -this.mouse.y * 1.4));
    const throttle = (k.has('shift') || k.has('+') || k.has('=') ? 1 : 0) +
                     (k.has('control') || k.has('-') || k.has('_') ? -1 : 0);
    return { pitch, roll, throttle, flaps: k.has(' ') || k.has('f') };
  }
}
export const CONTROLS = [
  ['↑ ↓ / W S', 'climb and dive'], ['← → / A D', 'bank and turn'],
  ['Shift / Ctrl', 'throttle up / down'], ['Space / F', 'flaps and brake'],
  ['Mouse', 'steer by pointing'], ['P pause · M sound · R restart', ''],
];
