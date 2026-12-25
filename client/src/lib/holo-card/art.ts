/**
 * Draws the procedural sacred-geometric "sigil" emblem onto a 2D canvas context
 * in warm gold hairlines matching Revora's editorial aesthetic.
 */
export function drawSigilArt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accentColor = "#cf4500"
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Ambient soft flame-orange / red radial bloom behind the sigil
  const bloom = ctx.createRadialGradient(0, 0, radius * 0.05, 0, 0, radius * 1.35);
  bloom.addColorStop(0, "rgba(207, 69, 0, 0.34)");
  bloom.addColorStop(0.55, "rgba(154, 58, 10, 0.14)");
  bloom.addColorStop(1, "rgba(243, 139, 0, 0)");
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Concentric hairline guilloche rings
  const ringRadii = [1.0, 0.91, 0.72, 0.56, 0.34];
  ringRadii.forEach((mult, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius * mult, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? accentColor : "rgba(247, 158, 27, 0.5)";
    ctx.lineWidth = idx === 0 ? 1.8 : 1.0;
    ctx.globalAlpha = idx === 0 ? 0.85 : 0.48;
    ctx.stroke();
  });

  // 24 radial ticks
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? radius * 0.83 : radius * 0.87;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * radius * 0.91, Math.sin(a) * radius * 0.91);
    ctx.stroke();
  }

  // Two rotated interlocking squares (classic trust / guardian geometry)
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = "#F79E1B";
  ctx.lineWidth = 1.4;
  [0, Math.PI / 4].forEach((rot) => {
    ctx.save();
    ctx.rotate(rot);
    const s = radius * 0.51;
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  });

  // Subtle guilloche rosette curves
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) {
    const t = (i / 180) * Math.PI;
    const rr = radius * (0.48 + 0.2 * Math.cos(6 * t));
    const x = Math.cos(t) * rr;
    const y = Math.sin(t) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  // Center core diamond
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#cf4500";
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.12);
  ctx.lineTo(radius * 0.1, 0);
  ctx.lineTo(0, radius * 0.12);
  ctx.lineTo(-radius * 0.1, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}
