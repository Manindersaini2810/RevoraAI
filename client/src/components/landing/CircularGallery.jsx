import { useEffect, useRef, useState } from "react";
import { Renderer, Camera, Transform, Plane, Mesh, Program, Texture } from "ogl";
import { ChevronLeft, ChevronRight } from "lucide-react";
export { buildStepCardSvg } from "./stepCardSvg";

const VERTEX = `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uBend;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    mvPos.y -= (mvPos.x * mvPos.x) * (uBend * 0.012);
    mvPos.z -= abs(mvPos.x) * (uBend * 0.045);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT = `
  precision highp float;
  uniform sampler2D tMap;
  uniform float uBorderRadius;
  varying vec2 vUv;

  float roundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = vUv - 0.5;
    float d = roundedBox(p, vec2(0.495), uBorderRadius);
    float alpha = 1.0 - smoothstep(0.0, 0.012, d);
    vec4 tex = texture2D(tMap, vUv);
    gl_FragColor = vec4(tex.rgb, tex.a * alpha);
  }
`;

export default function CircularGallery({
  items = [],
  bend = 3,
  borderRadius = 0.08,
  textColor = "#0B0B0C",
  scrollEase = 0.04,
}) {
  const containerRef = useRef(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const targetRef = useRef(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container || !items.length) return;

    let renderer;
    let gl;
    let rafId;
    let disposed = false;
    let inView = true;

    try {
      renderer = new Renderer({ alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio || 1, 2) });
      gl = renderer.gl;
      gl.clearColor(0, 0, 0, 0);
      container.innerHTML = "";
      container.appendChild(gl.canvas);
    } catch {
      setFallbackMode(true);
      return;
    }

    const camera = new Camera(gl, { fov: 38 });
    camera.position.z = 8.4;
    const scene = new Transform();

    const cardWidth = 2.65;
    const cardHeight = 3.18;
    const gap = 0.55;
    const stride = cardWidth + gap;
    const totalWidth = stride * items.length;

    const geometry = new Plane(gl, { width: cardWidth, height: cardHeight, widthSegments: 16, heightSegments: 8 });
    const meshes = [];
    const textures = [];

    items.forEach((item, index) => {
      const texture = new Texture(gl, { generateMipmaps: false });
      const img = new Image();
      img.onload = () => {
        if (!disposed) {
          texture.image = img;
        }
      };
      img.src = item.image;
      textures.push(texture);

      const program = new Program(gl, {
        vertex: VERTEX,
        fragment: FRAGMENT,
        transparent: true,
        uniforms: {
          tMap: { value: texture },
          uBend: { value: bend },
          uBorderRadius: { value: borderRadius },
        },
      });

      const mesh = new Mesh(gl, { geometry, program });
      mesh.position.x = index * stride;
      mesh.setParent(scene);
      meshes.push(mesh);
    });

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 420;
      renderer.setSize(w, h);
      camera.perspective({ aspect: w / Math.max(1, h) });
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    let current = 0;
    let isDragging = false;
    let startX = 0;
    let startTarget = 0;

    const onPointerDown = (e) => {
      isDragging = true;
      startX = e.clientX;
      startTarget = targetRef.current;
    };
    const onPointerMove = (e) => {
      if (!isDragging) return;
      const dx = (e.clientX - startX) * 0.012;
      targetRef.current = startTarget - dx;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    // Only react to horizontal wheel deltas so page vertical scroll is never hijacked
    const onWheel = (e) => {
      if (!inView) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        e.preventDefault();
        targetRef.current += e.deltaX * 0.008;
      }
    };

    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    container.addEventListener("wheel", onWheel, { passive: false });

    const tick = () => {
      if (disposed) return;
      if (inView) {
        current += (targetRef.current - current) * Math.max(0.02, Math.min(0.25, scrollEase * 1.8));
        meshes.forEach((mesh, idx) => {
          let x = ((idx * stride - current) % totalWidth + totalWidth) % totalWidth;
          if (x > totalWidth * 0.5) x -= totalWidth;
          mesh.position.x = x;
          mesh.rotation.z = -x * 0.025 * (bend / 3);
        });
        renderer.render({ scene, camera });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("wheel", onWheel);
      if (gl?.canvas?.parentNode === container) {
        container.removeChild(gl.canvas);
      }
      gl?.getExtension?.("WEBGL_lose_context")?.loseContext?.();
    };
  }, [items, bend, borderRadius, scrollEase]);

  const stepBy = (delta) => {
    const next = (activeIndex + delta + items.length) % items.length;
    setActiveIndex(next);
    targetRef.current += delta * 3.2;
  };

  if (fallbackMode) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" role="list" aria-label="How recovery works steps">
          {items.map((item) => (
            <div key={item.step} role="listitem" className="card overflow-hidden flex flex-col">
              <img
                src={item.image}
                alt={`Step ${item.step}: ${item.title}`}
                className="w-full h-auto block"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        ref={containerRef}
        className="w-full h-[400px] sm:h-[440px] overflow-hidden relative cursor-grab active:cursor-grabbing select-none"
        aria-label="Interactive recovery steps gallery — drag horizontally or use buttons below"
      />
      <div className="flex items-center justify-between gap-4 max-w-2xl mx-auto px-2">
        <button
          type="button"
          onClick={() => stepBy(-1)}
          aria-label="Previous step"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-border bg-card hover:border-[var(--gold)] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-center min-w-0">
          <p className="text-xs font-mono uppercase tracking-[0.1em]" style={{ color: textColor }}>
            Step {items[activeIndex]?.step} · {items[activeIndex]?.title}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {items[activeIndex]?.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => stepBy(1)}
          aria-label="Next step"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-border bg-card hover:border-[var(--gold)] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
