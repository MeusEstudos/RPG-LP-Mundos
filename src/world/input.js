// Entrada: teclado (WASD/setas, espaço, Q/E), mouse (arrastar para girar, roda para zoom)
// e toque (joystick virtual + botão de pulo + arrastar à direita para girar).
export class Input {
  constructor(el) {
    this.keys = new Set();
    this.lookDelta = 0;
    this.pitchDelta = 0;
    this.zoom = 0;
    this.joy = { x: 0, y: 0 };
    this.jumpPressed = false;
    this.enabled = true;

    window.addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        this.jumpPressed = true;
        if (this.enabled) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    let dragging = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || e.clientX > window.innerWidth * 0.4) {
        dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || dragging.id !== e.pointerId) return;
      this.lookDelta += e.clientX - dragging.x;
      this.pitchDelta += e.clientY - dragging.y;
      dragging.x = e.clientX;
      dragging.y = e.clientY;
    });
    window.addEventListener('pointerup', (e) => dragging?.id === e.pointerId && (dragging = null));
    el.addEventListener('wheel', (e) => (this.zoom += e.deltaY), { passive: true });
  }

  /** Liga o joystick virtual e o botão de pulo do HUD (telas de toque). */
  bindTouch(joyEl, knobEl, jumpEl) {
    let id = null, cx = 0, cy = 0;
    const R = 50;
    joyEl.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      const r = joyEl.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      try {
        joyEl.setPointerCapture(e.pointerId);
      } catch {
        /* ponteiro sintético ou já liberado */
      }
      move(e);
    });
    const move = (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) ((dx *= R / d), (dy *= R / d));
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy = { x: dx / R, y: -dy / R };
    };
    joyEl.addEventListener('pointermove', move);
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.joy = { x: 0, y: 0 };
      knobEl.style.transform = '';
    };
    joyEl.addEventListener('pointerup', end);
    joyEl.addEventListener('pointercancel', end);
    jumpEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.jumpPressed = true;
    });
  }

  read() {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    x += this.joy.x;
    y += this.joy.y;
    const out = {
      x, y,
      jump: this.jumpPressed || k.has('Space'),
      look: (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0),
      lookDelta: this.lookDelta,
      pitchDelta: this.pitchDelta,
      zoom: this.zoom,
    };
    this.jumpPressed = false;
    this.lookDelta = this.pitchDelta = this.zoom = 0;
    return out;
  }
}
