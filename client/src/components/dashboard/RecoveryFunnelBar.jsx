import { formatCurrency } from "@/lib/utils";

/**
 * Ultra-compact single-strip Recovery Funnel so the animated Silk background breathes through.
 */
export function RecoveryFunnelBar({
  revenueAtRisk = 0,
  revenueRecovered = 0,
  recoveryRate = 0,
  activeRecoveries = 0,
  blockedAttempts = 0,
  humanEscalations = 0,
  darkSurface = false,
}) {
  const riskValue = Math.max(0, revenueAtRisk);
  const approvedValue = Math.max(
    revenueRecovered,
    Math.round(riskValue * Math.min(0.95, (recoveryRate + 22) / 100))
  );
  const approvedPct = riskValue > 0 ? Math.min(100, Math.round((approvedValue / riskValue) * 100)) : 0;
  const recoveredPct = riskValue > 0 ? Math.min(100, Math.round((revenueRecovered / riskValue) * 100)) : 0;

  const shellCls = darkSurface
    ? "w-full max-w-md mx-auto rounded-2xl border border-white/15 bg-[#141413]/50 backdrop-blur-sm px-5 py-5 flex flex-col gap-3.5 text-white"
    : "w-full max-w-md mx-auto rounded-2xl border border-border bg-paper px-5 py-5 flex flex-col gap-3.5";
  const labelCls = darkSurface ? "text-white" : "text-foreground";
  const mutedCls = darkSurface ? "text-white/75" : "text-muted-foreground";
  const trackCls = darkSurface ? "bg-white/14" : "bg-background border border-border";

  return (
    <div className={shellCls}>
      <div className="flex items-center justify-between gap-2">
        <span className={`font-mono uppercase tracking-[0.08em] text-[10px] ${mutedCls}`}>
          AI → Guard → Exec
        </span>
        <span className={`font-mono text-xs font-semibold ${darkSurface ? "text-[#7cd87a]" : "text-[#038a00]"}`}>
          {recoveryRate}% saved
        </span>
      </div>

      {/* Stacked compact metrics */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div>
          <div className={`text-[10px] uppercase tracking-wider ${mutedCls}`}>Risk</div>
          <div className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${labelCls}`}>
            {formatCurrency(riskValue)}
          </div>
        </div>
        <div className={darkSurface ? "border-x border-white/15" : "border-x border-border"}>
          <div className={`text-[10px] uppercase tracking-wider ${mutedCls}`}>Approved</div>
          <div className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${darkSurface ? "text-[#ffab82]" : "text-[#cf4500]"}`}>
            {approvedPct}%
          </div>
        </div>
        <div>
          <div className={`text-[10px] uppercase tracking-wider ${mutedCls}`}>Saved</div>
          <div className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${darkSurface ? "text-[#7cd87a]" : "text-[#038a00]"}`}>
            {formatCurrency(revenueRecovered)}
          </div>
        </div>
      </div>

      {/* Shorter, thicker layered funnel bar */}
      <div
        className={`relative h-3.5 w-full rounded-full overflow-hidden ${trackCls}`}
        role="img"
        aria-label={`Recovery funnel: ${recoveredPct}% verified recovered, ${approvedPct}% approved`}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[#cf4500]/80 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: `${approvedPct > 0 ? Math.max(8, approvedPct) : 0}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${recoveredPct > 0 ? Math.max(5, recoveredPct) : 0}%`,
            backgroundColor: darkSurface ? "#4dd080" : "#038a00",
          }}
        />
      </div>

      <div className={`flex items-center justify-between text-[10px] font-mono ${mutedCls}`}>
        <span>{activeRecoveries} active · {blockedAttempts} blocked · {humanEscalations} review</span>
        <span>Verified</span>
      </div>
    </div>
  );
}
