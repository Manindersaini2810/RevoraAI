import React, { useEffect, useRef, useState } from "react";
import { HoloCardEngine } from "../lib/holo-card/engine";
import { REVORA_HOLO_PRESET } from "../data/holo-card-presets";
import type { HoloCardText } from "../lib/holo-card/compose";

export interface HoloCardViewProps {
  text?: HoloCardText;
  className?: string;
}

const DEFAULT_TEXT: HoloCardText = {
  eyebrow: "Recovered this month",
  title: "Revora",
  subtitle: "Failed payments, turned around.",
  number: "87/100",
};

function StaticGoldCard({ text, className = "" }: { text: HoloCardText; className?: string }) {
  return (
    <div
      className={`static-holo-card relative aspect-[5/7] w-full max-w-[340px] rounded-[18px] p-6 flex flex-col justify-between text-[#F7F7F4] select-none overflow-hidden ${className}`}
      role="img"
      aria-label={`${text.title} — ${text.eyebrow}: ${text.number}`}
    >
      <div className="absolute inset-2.5 rounded-[12px] border border-[#cf4500]/45 pointer-events-none" />
      <div className="flex items-center justify-between text-[10px] tracking-[0.14em] uppercase border-b border-[#cf4500]/30 pb-3">
        <span className="text-[#f38b00] font-semibold">{text.eyebrow}</span>
        <span className="font-mono text-white/60">REVORA · PASS</span>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <svg viewBox="0 0 120 120" className="w-36 h-36 opacity-95" aria-hidden="true">
          <circle cx="60" cy="60" r="46" stroke="#cf4500" strokeWidth="1.2" fill="none" />
          <circle cx="60" cy="60" r="35" stroke="#f38b00" strokeOpacity="0.55" strokeWidth="0.9" fill="none" />
          <rect x="34" y="34" width="52" height="52" stroke="#f37338" strokeWidth="1.1" fill="none" />
          <rect
            x="34"
            y="34"
            width="52"
            height="52"
            stroke="#cf4500"
            strokeWidth="1.1"
            fill="none"
            transform="rotate(45 60 60)"
          />
          <polygon points="60,52 66,60 60,68 54,60" fill="#cf4500" />
        </svg>
      </div>

      <div className="border-t border-[#cf4500]/30 pt-4 space-y-2">
        <div className="font-display font-bold text-4xl leading-none tracking-tight">{text.title}</div>
        <div className="text-xs text-white/75">{text.subtitle}</div>
        <div className="pt-2 border-t border-[#cf4500]/20 flex items-center justify-between">
          <span className="font-mono text-sm font-semibold text-[#f38b00]">{text.number}</span>
          <span className="text-[9px] tracking-[0.12em] uppercase text-white/55">
            AI · Guardian · Executor
          </span>
        </div>
      </div>
    </div>
  );
}

export default function HoloCardView({ text = DEFAULT_TEXT, className = "" }: HoloCardViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HoloCardEngine | null>(null);
  const [inView, setInView] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        engineRef.current?.setPaused(!entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || fallback) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    try {
      const engine = new HoloCardEngine({
        canvas,
        template: REVORA_HOLO_PRESET.template,
        art: REVORA_HOLO_PRESET.art,
        foil: REVORA_HOLO_PRESET.foil,
        glowColor: REVORA_HOLO_PRESET.glowColor,
        glowIntensity: REVORA_HOLO_PRESET.glowIntensity,
        text,
        reducedMotion,
      });
      engineRef.current = engine;

      const ro = new ResizeObserver(() => {
        if (canvas.clientWidth && canvas.clientHeight) {
          engine.resize(canvas.clientWidth, canvas.clientHeight);
        }
      });
      ro.observe(canvas);

      return () => {
        ro.disconnect();
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setFallback(true);
      return undefined;
    }
  }, [inView, fallback]);

  useEffect(() => {
    if (!engineRef.current) return;
    void engineRef.current.updateText({
      template: REVORA_HOLO_PRESET.template,
      art: REVORA_HOLO_PRESET.art,
      foil: REVORA_HOLO_PRESET.foil,
      glowColor: REVORA_HOLO_PRESET.glowColor,
      glowIntensity: REVORA_HOLO_PRESET.glowIntensity,
      text,
    });
  }, [text.eyebrow, text.title, text.subtitle, text.number]);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el || !engineRef.current) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    engineRef.current.setPointer(nx, ny);
  };

  const handleLeave = () => {
    engineRef.current?.setPointer(0, 0);
  };

  if (fallback) {
    return (
      <div ref={containerRef} className={`flex justify-center ${className}`}>
        <StaticGoldCard text={text} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`relative aspect-[5/7] w-full max-w-[340px] mx-auto select-none ${className}`}
      role="img"
      aria-label={`${text.title} holographic recovery pass — ${text.eyebrow}: ${text.number}`}
    >
      {/* Ambient MADE terracotta glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[32px] opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 38% 40%, rgba(207,69,0,0.42), rgba(243,139,0,0.28) 50%, transparent 72%)",
        }}
      />
      {inView ? (
        <canvas
          ref={canvasRef}
          className="relative z-10 w-full h-full block cursor-grab active:cursor-grabbing"
        />
      ) : (
        <StaticGoldCard text={text} className="relative z-10" />
      )}
    </div>
  );
}
