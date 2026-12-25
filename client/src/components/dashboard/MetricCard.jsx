import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  subValue,
  icon,
  trend,
  trendValue,
  className,
  highlight = false,
}) {
  return (
    <div
      className={cn(
        "card p-5 flex flex-col justify-between gap-3 transition-colors",
        highlight && "border-[var(--gold-border)] bg-[linear-gradient(180deg,var(--gold-soft),transparent_65%)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="metric-label truncate">{label}</p>
          <p className="metric-value mt-2 text-foreground truncate">{value}</p>
        </div>
        {icon && (
          <div
            className={cn(
              "p-2 rounded-[10px] border border-border bg-paper text-muted-foreground shrink-0",
              highlight && "border-[var(--gold-border)] text-[var(--gold-ink)]"
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {(subValue || (trend && trendValue)) && (
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/70">
          <span className="text-[11px] text-muted-foreground truncate">{subValue || ""}</span>
          {trend && trendValue && (
            <span
              className={cn(
                "text-[11px] font-mono font-medium shrink-0",
                trend === "up" && "text-[var(--status-success)]",
                trend === "down" && "text-[var(--status-danger)]",
                trend === "neutral" && "text-muted-foreground"
              )}
            >
              {trend === "up" ? "↑" : trend === "down" ? "↓" : "→"} {trendValue}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
