import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * InteractiveCard — crafted in the exact architectural style & hover language of NoWay's PropertyCard,
 * styled with Revora AI's Mastercard MADE 60 / 30 / 10 palette (#f3f0ee, #141413, #cf4500).
 *
 * Key hover mechanics ported from NoWay:
 *   - Clean lift (-translate-y-1.5) + crisp charcoal border lock + deep shadow
 *   - Zooming dark architectural header strip (group-hover:scale-105)
 *   - Title shifts to terracotta accent (#cf4500) on hover
 *   - Recessed 3-column specs grid with vertical hairline dividers
 *   - Full-width bottom action button snaps from charcoal (#141413) to terracotta (#cf4500) on card hover
 */
export function InteractiveCard({
  topLeft,
  topRight,
  primaryFigure,
  primarySuffix,
  secondaryMeta,
  categoryBadge,
  title,
  subtitle,
  subtitleIcon: SubtitleIcon,
  specs = [], // Array of up to 3: { icon: Icon, value, label }
  actionLabel = "View Details",
  onClick,
  className = "",
}) {
  return (
    <article
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "group relative flex flex-col bg-paper rounded-2xl overflow-hidden border border-[var(--border-strong)] hover:border-foreground shadow-sm hover:shadow-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 w-full select-none text-left",
        onClick && "cursor-pointer",
        className
      )}
    >
      {/* Top Dark Architectural Hero Strip with Smooth Zoom */}
      <div className="relative h-40 sm:h-44 overflow-hidden shrink-0 bg-[#141413]">
        <div
          aria-hidden="true"
          className="absolute inset-0 noway-hero-grid transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141413] via-[#141413]/35 to-transparent" />

        {/* Top Floating Badges */}
        {(topLeft || topRight) && (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">{topLeft}</div>
            {topRight && <div className="shrink-0">{topRight}</div>}
          </div>
        )}

        {/* Bottom Figure & Category Overlay */}
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 z-10">
          <div className="min-w-0">
            {primaryFigure && (
              <div className="font-mono text-2xl sm:text-[26px] font-bold text-white leading-tight tracking-tight drop-shadow-sm truncate tabular-nums">
                {primaryFigure}
                {primarySuffix && (
                  <span className="text-xs font-medium text-[#e8e5e1] ml-1">{primarySuffix}</span>
                )}
              </div>
            )}
            {secondaryMeta && (
              <span className="text-[11px] font-mono text-[#e8e5e1]/80 block truncate mt-0.5">
                {secondaryMeta}
              </span>
            )}
          </div>

          {categoryBadge && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#141413]/90 text-[#faf7f5] border border-[#323231] shrink-0">
              {categoryBadge}
            </span>
          )}
        </div>
      </div>

      {/* Content Block (Warm Stone Surface + Charcoal Typography) */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 bg-paper">
        <h3
          className="font-display text-base font-bold text-foreground group-hover:text-[#cf4500] dark:group-hover:text-[#ffab82] transition-colors duration-200 line-clamp-1 mb-1"
          title={title}
        >
          {title}
        </h3>

        {subtitle && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mb-3.5 min-w-0">
            {SubtitleIcon && <SubtitleIcon className="w-3.5 h-3.5 text-[#cf4500] dark:text-[#f37338] shrink-0" />}
            <span className="truncate">{subtitle}</span>
          </div>
        )}

        {/* Signature 3-Column Recessed Specs Grid */}
        {specs.length > 0 && (
          <div className="grid grid-cols-3 py-2.5 px-1.5 rounded-xl bg-background border border-border gap-1 mt-auto text-center">
            {specs.slice(0, 3).map((spec, idx) => {
              const Icon = spec.icon;
              return (
                <div
                  key={spec.label || idx}
                  className={cn(
                    "px-1.5 min-w-0",
                    idx === 1 && "border-l border-r border-border"
                  )}
                >
                  {Icon && (
                    <div className="flex items-center justify-center text-[#cf4500] dark:text-[#f37338] mb-0.5">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="font-mono font-bold text-[11px] text-foreground truncate tabular-nums">
                    {spec.value}
                  </div>
                  <div className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider truncate">
                    {spec.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Action Bar: Charcoal -> Terracotta (#cf4500) on Card Hover */}
        <div className="mt-3.5">
          <div className="w-full py-2.5 px-4 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-[#141413] dark:bg-[#323231] group-hover:bg-[#cf4500] text-[#faf7f5] group-hover:text-white transition-all duration-200 flex items-center justify-center gap-1.5 shadow-sm">
            <span>{actionLabel}</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>
      </div>
    </article>
  );
}
