import { useEffect, useRef } from "react";
import { createTrails } from "@/lib/light-trails/engine";
import { SETTINGS } from "./SilkTrailsBackground.settings";

/**
 * Full-bleed animated raw-WebGL2 light-trails background ("Silk") styled in
 * Revora AI's Mastercard MADE color palette (#cf4500, #f37338, #f38b00 on #141413).
 * Make it the first child of a positioned container (`relative isolate overflow-hidden`);
 * place content after it with `relative z-10`.
 */
export default function SilkTrailsBackground({ settings }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const look = { ...SETTINGS, ...settings };
  const lookKey = JSON.stringify(look);
  const builtWith = useRef(lookKey);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.parentElement?.parentElement;
    if (!canvas || !surface) return undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    builtWith.current = lookKey;
    const trails = createTrails(surface, canvas, look, { reducedMotion });
    if (typeof trails === "string") return undefined;
    engineRef.current = trails;
    return () => {
      trails.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lookKey === builtWith.current) return;
    builtWith.current = lookKey;
    engineRef.current?.setSettings(JSON.parse(lookKey));
  }, [lookKey]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        background: look.background,
        pointerEvents: "none",
      }}
    >
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
    </div>
  );
}
