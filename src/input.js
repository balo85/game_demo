const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Enter: 'a', NumpadEnter: 'a', Space: 'a', KeyZ: 'a',
  Escape: 'b', KeyX: 'b', Backspace: 'b',
  KeyV: 'speed',
};
const DIRECTIONS = ['up', 'down', 'left', 'right'];

export class Input {
  constructor({ canvas, pad, onGesture }) {
    this.held = [];
    this.queue = [];
    this.pressed = null;
    this.tap = null;
    this.pendingTap = null;

    window.addEventListener('keydown', (e) => {
      const action = KEYS[e.code];
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      onGesture();
      if (!e.repeat) this.press(action);
    });
    window.addEventListener('keyup', (e) => KEYS[e.code] && this.release(KEYS[e.code]));
    window.addEventListener('blur', () => { this.held = []; });

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onGesture();
      const box = canvas.getBoundingClientRect();
      this.pendingTap = {
        x: ((e.clientX - box.left) * canvas.width) / box.width,
        y: ((e.clientY - box.top) * canvas.height) / box.height,
      };
    });

    for (const button of pad.querySelectorAll('[data-action]')) {
      const { action } = button.dataset;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        onGesture();
        this.press(action);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, () => this.release(action));
      }
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  press(action) {
    this.queue.push(action);
    if (DIRECTIONS.includes(action)) this.held = [action, ...this.held.filter((d) => d !== action)];
  }

  release(action) {
    this.held = this.held.filter((d) => d !== action);
  }

  // One press per frame, so a fast double press is never merged into one.
  poll() {
    this.pressed = this.queue.shift() ?? null;
    this.tap = this.pendingTap;
    this.pendingTap = null;
  }

  // Direction to walk in: a short tap counts even if the key is already up.
  get direction() {
    return this.held[0] ?? (DIRECTIONS.includes(this.pressed) ? this.pressed : null);
  }
}
