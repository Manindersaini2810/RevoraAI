import { composeCardTexture } from "./compose";
import { HoloCardRenderer } from "./renderer";

export class HoloCardEngine {
  constructor(opts) {
    this.rafId = null;
    this.disposed = false;
    this.paused = false;
    this.targetX = 0;
    this.targetY = 0;
    this.curX = 0;
    this.curY = 0;
    this.startTs = performance.now();
    this.glowIntensity = opts.glowIntensity;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.renderer = new HoloCardRenderer(opts.canvas, opts.glowColor);
    this.renderer.resize(opts.canvas.clientWidth || 340, opts.canvas.clientHeight || 476);

    composeCardTexture({
      template: opts.template,
      art: opts.art,
      foil: opts.foil,
      glowColor: opts.glowColor,
      text: opts.text,
    }).then((texCanvas) => {
      if (this.disposed) return;
      this.renderer.setFaceCanvas(texCanvas);
      this.renderer.render(this.curX, this.curY, 0, this.glowIntensity);
      if (!this.reducedMotion) this.startLoop();
    });
  }

  async updateText(opts) {
    if (this.disposed) return;
    const texCanvas = await composeCardTexture({
      template: opts.template,
      art: opts.art,
      foil: opts.foil,
      glowColor: opts.glowColor,
      text: opts.text,
    });
    if (this.disposed) return;
    this.renderer.setFaceCanvas(texCanvas);
    if (this.reducedMotion || this.paused) {
      this.renderer.render(this.curX, this.curY, 0, this.glowIntensity);
    }
  }

  setPointer(normX, normY) {
    this.targetX = Math.max(-1, Math.min(1, normX));
    this.targetY = Math.max(-1, Math.min(1, normY));
    if (this.reducedMotion) {
      this.curX = this.targetX * 0.25;
      this.curY = this.targetY * 0.25;
      this.renderer.render(this.curX, this.curY, 0, this.glowIntensity);
    }
  }

  resize(width, height) {
    if (this.disposed) return;
    this.renderer.resize(width, height);
  }

  setPaused(paused) {
    this.paused = paused;
    if (!paused && !this.reducedMotion && this.rafId === null && !this.disposed) {
      this.startLoop();
    }
  }

  startLoop() {
    const tick = (now) => {
      if (this.disposed || this.paused) {
        this.rafId = null;
        return;
      }
      this.curX += (this.targetX - this.curX) * 0.08;
      this.curY += (this.targetY - this.curY) * 0.08;
      const elapsed = (now - this.startTs) / 1000;
      this.renderer.render(this.curX, this.curY, elapsed, this.glowIntensity);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.renderer.dispose();
  }
}
