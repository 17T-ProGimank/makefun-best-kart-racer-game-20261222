// input-controls.js — keyboard + mouse state, translated into one physics
// input per frame. Edge-triggered actions (item, pause, mute) queue as taps.

export class InputControls {
  constructor(canvas) {
    this.keys = new Set();
    this.taps = [];
    this.mouse = { x: 0, y: 0, down: false, clicked: null };
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.taps.push(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const p = this.toGame(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const p = this.toGame(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = p;
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  // Canvas is a fixed 1280x720 stage scaled by CSS; map back to game coords.
  toGame(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * 1280,
      y: (e.clientY - r.top) / r.height * 720,
    };
  }

  held(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // Player driving input for this frame.
  drive() {
    return {
      throttle: (this.held('w', 'arrowup') ? 1 : 0) + (this.held('s', 'arrowdown') ? -1 : 0),
      steer: (this.held('d', 'arrowright') ? 1 : 0) + (this.held('a', 'arrowleft') ? -1 : 0),
      drift: this.held('shift', ' '),
    };
  }

  // Consume queued taps once per frame; returns the list.
  drainTaps() {
    const taps = this.taps;
    this.taps = [];
    return taps;
  }

  // Consume a mouse click once; returns {x, y} or null.
  drainClick() {
    const click = this.mouse.clicked;
    this.mouse.clicked = null;
    return click;
  }
}
