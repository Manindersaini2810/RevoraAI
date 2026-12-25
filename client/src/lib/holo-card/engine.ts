import { composeCardTexture, type HoloCardText } from "./compose";
import { HoloCardRenderer } from "./renderer";

export interface HoloCardEngineOptions {
  canvas: HTMLCanvasElement;
  template: "fullart";
  art: "sigil";
  foil: "guilloche";
  glowColor: string;
  glowIntensity: number;
  text: HoloCardText;
  reducedMotion?: boolean;
}

export class HoloCardEngine {
  private renderer: HoloCardRenderer;
  private rafId: number | null = null;
  private disposed = false;
  private paused = false;
  private targetX = 0;
  private targetY = 0;
  private curX = 0;
  private curY = 0;
  private startTs = performance.now();
  private glowIntensity: number;
  private reducedMotion: boolean;

  constructor(opts: HoloCardEngineOptions) {
    this.glowIntensity = opts.glowIntensity;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.renderer = new HoloCardRenderer(opts.canvas, opts.glowColor);
    this.renderer.resize(opts.canvas.clientWidth || 340, opts.canvas.clientHeight || 476);

    void composeCardTexture({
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

  async updateText(opts: Omit<HoloCardEngineOptions, "canvas" | "reducedMotion">) {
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

  setPointer(normX: number, normY: number) {
    this.targetX = Math.max(-1, Math.min(1, normX));
    this.targetY = Math.max(-1, Math.min(1, normY));
    if (this.reducedMotion) {
      this.curX = this.targetX * 0.25;
      this.curY = this.targetY * 0.25;
      this.renderer.render(this.curX, this.curY, 0, this.glowIntensity);
    }
  }

  resize(width: number, height: number) {
    if (this.disposed) return;
    this.renderer.resize(width, height);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused && !this.reducedMotion && this.rafId === null && !this.disposed) {
      this.startLoop();
    }
  }

  private startLoop() {
    const tick = (now: number) => {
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
