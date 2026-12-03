// Tidebreak Circuit — keyboard + mouse input. Keyboard state is polled each frame;
// clicks are queued with canvas coordinates so menus can answer them.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.canvas = canvas;
    this.muted = false;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.clicks.push({ x, y });
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  wasPressed(...names) {
    return names.some((n) => this.pressed.has(n));
  }

  /** Driving input for this frame: arrows or WASD, Space to drift. */
  driving() {
    return {
      throttle: this.down('arrowup', 'w') ? 1 : 0,
      brake: this.down('arrowdown', 's') ? 1 : 0,
      steer: (this.down('arrowleft', 'a') ? -1 : 0) + (this.down('arrowright', 'd') ? 1 : 0),
      handbrake: this.down(' '),
    };
  }

  /** Take one queued click, if any. */
  takeClick() {
    return this.clicks.shift() ?? null;
  }

  /** Clear edge-triggered state at the end of the frame. */
  endFrame() {
    this.pressed.clear();
  }
}
