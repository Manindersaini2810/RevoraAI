import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { X, ArrowUpRight, Sparkles, CheckCircle2 } from "lucide-react";

/**
 * DetailModal — centered spring-animated detail modal inspired by NoWay's PropertyModal.
 * Opens smoothly from clicking any InteractiveCard / row, with:
 *   - Blurred dark charcoal backdrop (#141413/84)
 *   - Charcoal hero banner with badges, circular X, and large mono readout
 *   - Quick action ribbon with vertical hairline dividers
 *   - Optional dark charcoal AI Intelligence highlight card
 *   - Specs grid, content body, and ESC / backdrop dismissal
 */
export function DetailModal({
  open,
  onClose,
  badges,
  title,
  subtitle,
  subtitleIcon: SubtitleIcon,
  primaryFigure,
  primarySub,
  ribbonStats = [], // [{ label, value }]
  fullPageTo,
  fullPageLabel = "Full Page",
  aiHighlight, // { title, subtitle, badge, cols: [{ label, value, highlight? }] }
  headerActions,
  children,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    setTimeout(() => panelRef.current?.focus(), 0);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="noway-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Detail view"}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="noway-modal-panel bg-background border border-[var(--border-strong)] rounded-3xl overflow-hidden w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl relative focus:outline-none"
      >
        {/* Top Charcoal Hero Header (mirrors NoWay PropertyModal hero) */}
        <div className="relative px-6 sm:px-8 pt-5 pb-6 bg-[#141413] text-white shrink-0 overflow-hidden select-none">
          <div aria-hidden="true" className="absolute inset-0 noway-hero-grid opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141413] via-transparent to-[#141413]/40 pointer-events-none" />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-3 mb-8">
            <div className="flex items-center gap-2 flex-wrap">{badges}</div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-10 h-10 rounded-full bg-[#222221] hover:bg-[#cf4500] text-[#faf7f5] border border-[#323231] flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Hero Text */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight truncate">
                {title}
              </h2>
              {subtitle && (
                <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#e8e5e1] mt-1.5 font-medium">
                  {SubtitleIcon && <SubtitleIcon className="w-4 h-4 text-[#f37338] shrink-0" />}
                  <span className="truncate">{subtitle}</span>
                </div>
              )}
            </div>

            {primaryFigure && (
              <div className="sm:text-right shrink-0">
                <div className="font-mono text-3xl sm:text-4xl font-bold text-white tracking-tight tabular-nums">
                  {primaryFigure}
                </div>
                {primarySub && (
                  <p className="text-xs text-[#e8e5e1]/80 font-mono mt-0.5">{primarySub}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 sm:p-8 overflow-y-auto space-y-6 flex-1 text-foreground">
          {/* Quick Action Ribbon */}
          {(ribbonStats.length > 0 || fullPageTo || headerActions) && (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-paper border border-[var(--border-strong)]">
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                {ribbonStats.map((st, idx) => (
                  <div key={st.label} className="flex items-center gap-5 sm:gap-6">
                    {idx > 0 && <div className="h-8 w-px bg-border hidden sm:block" />}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                        {st.label}
                      </span>
                      <span className="font-mono text-sm sm:text-base font-bold text-foreground tabular-nums">
                        {st.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {headerActions}
                {fullPageTo && (
                  <Link
                    to={fullPageTo}
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#141413] dark:bg-[#323231] hover:bg-[#cf4500] text-white inline-flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <span>{fullPageLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Dark Charcoal AI Intelligence Card (mirrors NoWay AI Valuation Card) */}
          {aiHighlight && (
            <div className="p-5 rounded-2xl bg-[#141413] border border-[#323231] text-white shadow-lg space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-[#222221] text-[#f37338] border border-[#323231] shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{aiHighlight.title}</h3>
                    {aiHighlight.subtitle && (
                      <p className="text-xs text-[#b1ada6] truncate">{aiHighlight.subtitle}</p>
                    )}
                  </div>
                </div>
                {aiHighlight.badge && (
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#cf4500] text-white shrink-0">
                    {aiHighlight.badge}
                  </span>
                )}
              </div>

              {aiHighlight.cols?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3.5 border-t border-[#323231]">
                  {aiHighlight.cols.map((col) => (
                    <div key={col.label}>
                      <span className="text-[10px] uppercase tracking-wider text-[#b1ada6] font-bold block">
                        {col.label}
                      </span>
                      <div
                        className={`text-sm font-bold mt-1 flex items-center gap-1.5 ${
                          col.highlight ? "text-[#f38b00] font-mono text-lg" : "text-white"
                        }`}
                      >
                        {col.verified && <CheckCircle2 className="w-4 h-4 text-[#7cd87a] shrink-0" />}
                        <span className="truncate">{col.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {children}
        </div>
      </div>
    </div>
  );
}
