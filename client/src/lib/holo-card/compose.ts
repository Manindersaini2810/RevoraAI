import { drawSigilArt } from "./art";

export interface HoloCardText {
  eyebrow: string;
  title: string;
  subtitle: string;
  number: string;
}

export interface HoloCardComposeOptions {
  template: "fullart";
  art: "sigil";
  foil: "guilloche";
  glowColor: string;
  text: HoloCardText;
}

/**
 * Composes the high-DPI front card texture on an offscreen canvas after fonts are ready.
 */
export async function composeCardTexture(opts: HoloCardComposeOptions): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading timeout
    }
  }

  const width = 750;
  const height = 1050;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Deep charcoal fullart ground with warm ember tint
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#1D1614");
  bg.addColorStop(0.45, "#141413");
  bg.addColorStop(1, "#1F1610");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle top flame-red highlight wash
  const wash = ctx.createRadialGradient(width * 0.25, height * 0.12, 10, width * 0.25, height * 0.12, 540);
  wash.addColorStop(0, "rgba(207, 69, 0, 0.28)");
  wash.addColorStop(0.5, "rgba(243, 115, 56, 0.14)");
  wash.addColorStop(1, "rgba(207, 69, 0, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  // Fine horizontal grain lines
  ctx.strokeStyle = "rgba(247, 158, 27, 0.035)";
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Outer frame
  ctx.strokeStyle = "rgba(207, 69, 0, 0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, width - 60, height - 60);

  ctx.strokeStyle = "rgba(247, 158, 27, 0.24)";
  ctx.lineWidth = 1;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  // Eyebrow top left
  ctx.fillStyle = "#f38b00";
  ctx.font = '500 22px "Inter", system-ui, sans-serif';
  ctx.textBaseline = "top";
  ctx.fillText(opts.text.eyebrow.toUpperCase(), 68, 72);

  // Top right micro tag
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(247, 247, 244, 0.48)";
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText("REVORA · PASS", width - 68, 74);
  ctx.textAlign = "left";

  // Top hairline divider
  ctx.strokeStyle = "rgba(210, 154, 74, 0.35)";
  ctx.beginPath();
  ctx.moveTo(68, 116);
  ctx.lineTo(width - 68, 116);
  ctx.stroke();

  // Centerpiece procedural Sigil art
  drawSigilArt(ctx, width * 0.5, height * 0.44, 215, opts.glowColor);

  // Bottom hairline divider
  ctx.strokeStyle = "rgba(210, 154, 74, 0.35)";
  ctx.beginPath();
  ctx.moveTo(68, 720);
  ctx.lineTo(width - 68, 720);
  ctx.stroke();

  // Title in Plus Jakarta Sans geometric display
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 88px "Plus Jakarta Sans", "Inter", sans-serif';
  ctx.fillText(opts.text.title, 66, 750);

  // Subtitle
  ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
  ctx.font = '400 27px "Inter", system-ui, sans-serif';
  ctx.fillText(opts.text.subtitle, 68, 858);

  // Bottom bar: serial / metric number + Guardian mark
  ctx.strokeStyle = "rgba(255, 95, 0, 0.28)";
  ctx.beginPath();
  ctx.moveTo(68, 926);
  ctx.lineTo(width - 68, 926);
  ctx.stroke();

  ctx.fillStyle = "#f38b00";
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.fillText(opts.text.number, 68, 946);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(247, 247, 244, 0.5)";
  ctx.font = '500 18px "Inter", system-ui, sans-serif';
  ctx.fillText("AI → GUARDIAN → EXECUTOR", width - 68, 956);
  ctx.textAlign = "left";

  return canvas;
}
