import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ChevronDown, Menu, X } from "lucide-react";

/**
 * PillNav (GSAP-powered pill navigation)
 * Props:
 *   logo: ReactNode (e.g. RevoraLogo)
 *   logoHref: string
 *   items: [{ label, href, onClick? }]
 *   activeHref: string
 *   baseColor: string (default '#0B0B0C')
 *   pillColor: string (default '#F7F7F4')
 *   hoveredPillTextColor: string (default '#FFFFFF')
 *   pillTextColor: string (default '#0B0B0C')
 *   maxVisible: number (overflow items collapse into a "More" pill)
 *   rightSlot: ReactNode
 */
export function PillNav({
  logo,
  logoHref = "/",
  items = [],
  activeHref = "/",
  baseColor = "#0B0B0C",
  pillColor = "#F7F7F4",
  hoveredPillTextColor = "#FFFFFF",
  pillTextColor = "#0B0B0C",
  maxVisible = 6,
  rightSlot = null,
  className = "",
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const circleRefs = useRef([]);
  const labelRefs = useRef([]);
  const hoverLabelRefs = useRef([]);
  const tlRefs = useRef([]);
  const moreRef = useRef(null);

  const visibleItems = maxVisible && items.length > maxVisible ? items.slice(0, maxVisible) : items;
  const overflowItems = maxVisible && items.length > maxVisible ? items.slice(maxVisible) : [];
  const isOverflowActive = overflowItems.some(
    (it) => activeHref === it.href || (it.href !== "/" && activeHref?.startsWith(it.href))
  );

  // Build GSAP hover timelines for visible pill items
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const layout = () => {
      circleRefs.current.forEach((circle, i) => {
        if (!circle) return;
        const pill = circle.parentElement;
        if (!pill) return;
        const rect = pill.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        if (!w || !h) return;

        const R = ((w * w) / 4 + h * h) / (2 * h);
        const D = Math.ceil(2 * R) + 2;
        const delta = Math.ceil(R - Math.sqrt(Math.max(0, R * R - (w * w) / 4))) + 1;
        const originY = D - delta;

        circle.style.width = `${D}px`;
        circle.style.height = `${D}px`;
        circle.style.bottom = `-${delta}px`;
        circle.style.transformOrigin = `50% ${originY}px`;

        gsap.set(circle, { xPercent: -50, scale: 0 });
        const label = labelRefs.current[i];
        const hoverLabel = hoverLabelRefs.current[i];
        if (label) gsap.set(label, { y: 0 });
        if (hoverLabel) gsap.set(hoverLabel, { y: h + 10, opacity: 0 });

        tlRefs.current[i]?.kill();
        if (prefersReduced) {
          tlRefs.current[i] = null;
          return;
        }
        const tl = gsap.timeline({ paused: true });
        tl.to(circle, { scale: 1.2, xPercent: -50, duration: 0.42, ease: "power3.out" }, 0);
        if (label) tl.to(label, { y: -(h + 8), duration: 0.42, ease: "power3.out" }, 0);
        if (hoverLabel) tl.to(hoverLabel, { y: 0, opacity: 1, duration: 0.42, ease: "power3.out" }, 0);
        tlRefs.current[i] = tl;
      });
    };

    layout();
    window.addEventListener("resize", layout);
    return () => {
      window.removeEventListener("resize", layout);
      tlRefs.current.forEach((tl) => tl?.kill());
    };
  }, [visibleItems.length, activeHref]);

  // Close More dropdown on outside click / Esc
  useEffect(() => {
    if (!moreOpen) return;
    const onClick = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const handleEnter = (i) => {
    tlRefs.current[i]?.play();
  };
  const handleLeave = (i) => {
    tlRefs.current[i]?.reverse();
  };

  const isActiveHref = (href) => {
    if (!href) return false;
    if (href.startsWith("#")) return false;
    if (href === "/" || href === "/dashboard") return activeHref === href;
    return activeHref === href || activeHref?.startsWith(`${href}/`);
  };

  return (
    <header className={`w-full ${className}`}>
      <div className="flex items-center justify-between gap-3">
        {/* Logo pill */}
        <Link
          to={logoHref}
          aria-label="Revora AI home"
          className="inline-flex items-center justify-center rounded-full px-3 py-1.5 border border-border transition-transform hover:scale-[1.02] shrink-0"
          style={{ background: baseColor, color: pillColor }}
        >
          {logo}
        </Link>

        {/* Desktop Pill Bar */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-full p-1 border border-white/10 shadow-sm"
          style={{ background: baseColor }}
        >
          {visibleItems.map((item, idx) => {
            const active = isActiveHref(item.href);
            const commonClass =
              "pill-nav-link inline-flex items-center justify-center h-8 px-4 text-[12px] font-medium tracking-wide whitespace-nowrap cursor-pointer select-none transition-colors";
            const style = {
              background: active ? pillColor : "transparent",
              color: active ? pillTextColor : hoveredPillTextColor,
            };

            const inner = (
              <>
                <span
                  ref={(el) => {
                    circleRefs.current[idx] = el;
                  }}
                  className="pill-nav-circle"
                  style={{ background: active ? baseColor : pillColor }}
                  aria-hidden="true"
                />
                <span
                  ref={(el) => {
                    labelRefs.current[idx] = el;
                  }}
                  className="relative z-10 inline-block"
                >
                  {item.label}
                </span>
                <span
                  ref={(el) => {
                    hoverLabelRefs.current[idx] = el;
                  }}
                  aria-hidden="true"
                  className="absolute inset-0 z-10 flex items-center justify-center opacity-0"
                  style={{ color: active ? hoveredPillTextColor : pillTextColor }}
                >
                  {item.label}
                </span>
              </>
            );

            if (item.href?.startsWith("#")) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={commonClass}
                  style={style}
                  onMouseEnter={() => handleEnter(idx)}
                  onMouseLeave={() => handleLeave(idx)}
                >
                  {inner}
                </a>
              );
            }

            return (
              <Link
                key={item.href || item.label}
                to={item.href}
                onClick={item.onClick}
                aria-current={active ? "page" : undefined}
                className={commonClass}
                style={style}
                onMouseEnter={() => handleEnter(idx)}
                onMouseLeave={() => handleLeave(idx)}
              >
                {inner}
              </Link>
            );
          })}

          {overflowItems.length > 0 && (
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1 h-8 px-3.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors"
                style={{
                  background: isOverflowActive ? pillColor : "transparent",
                  color: isOverflowActive ? pillTextColor : hoveredPillTextColor,
                }}
              >
                More
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-44 rounded-[12px] border border-border bg-card shadow-xl py-1.5 z-50 animate-fade-in"
                >
                  {overflowItems.map((it) => {
                    const active = isActiveHref(it.href);
                    return (
                      <Link
                        key={it.href || it.label}
                        to={it.href}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "bg-paper text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-paper/70"
                        }`}
                      >
                        <span>{it.label}</span>
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)]" />}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Right slot + Mobile hamburger */}
        <div className="flex items-center gap-2 shrink-0">
          {rightSlot}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-border cursor-pointer transition-colors"
            style={{ background: baseColor, color: hoveredPillTextColor }}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden mt-2 rounded-[14px] border border-border bg-card shadow-xl p-2 grid grid-cols-1 gap-0.5 animate-fade-in"
        >
          {items.map((item) => {
            const active = isActiveHref(item.href);
            if (item.href?.startsWith("#")) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2.5 rounded-full text-sm font-medium text-foreground hover:bg-paper transition-colors"
                >
                  {item.label}
                </a>
              );
            }
            return (
              <Link
                key={item.href || item.label}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`px-4 py-2.5 rounded-full text-sm font-medium flex items-center justify-between transition-colors ${
                  active
                    ? "bg-foreground text-background"
                    : "text-foreground hover:bg-paper"
                }`}
              >
                <span>{item.label}</span>
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)]" />}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
