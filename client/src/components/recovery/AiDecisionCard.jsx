import { BrainCircuit } from "lucide-react";
import { StatusChip } from "@/components/ui/Primitives";
import { formatCurrency, humanize } from "@/lib/utils";

export function AiDecisionCard({ decision }) {
  if (!decision) {
    return (
      <div className="card p-6 flex flex-col items-center justify-center text-center min-h-[190px] border-dashed">
        <BrainCircuit className="w-7 h-7 text-muted-foreground mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-medium text-foreground">AI analysis pending</h3>
        <p className="text-xs text-muted-foreground mt-1">Waiting for failure context evaluation.</p>
      </div>
    );
  }

  const pct = Math.round((decision.confidence ?? 0) * 100);

  return (
    <div className="card overflow-hidden">
      <div className="bg-paper border-b border-border px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <BrainCircuit className="w-4 h-4 text-[var(--gold-ink)] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-foreground truncate">
              1. AI Recovery Agent
            </div>
            <div className="text-[10px] text-muted-foreground truncate">
              {decision.metadata?.model || "Recommends only · never executes"}
            </div>
          </div>
        </div>
        <span className="font-mono text-xs font-medium px-2.5 py-0.5 rounded-full border border-border bg-card text-foreground shrink-0 tabular-nums">
          {pct}% conf.
        </span>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Diagnosis
            </div>
            <div className="text-sm font-medium text-foreground leading-snug">{decision.diagnosis}</div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Recommended Action
            </div>
            <div className="text-sm font-mono font-semibold text-[var(--gold-ink)]">
              {humanize(decision.recommendedAction)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Expected Recovery
            </div>
            <div className="text-sm font-mono font-semibold text-foreground tabular-nums">
              {formatCurrency(decision.expectedRecovery, { decimals: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Risk Level
            </div>
            <StatusChip status={decision.riskLevel || "LOW"} />
          </div>
        </div>

        <div className="bg-paper/70 border border-border rounded-[10px] p-4 space-y-3">
          <div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Customer Context
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed">
              {decision.metadata?.customerContextSummary || "No customer context recorded."}
            </p>
          </div>
          <div className="pt-3 border-t border-border">
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
              Reasoning
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed">
              &ldquo;{decision.reasoningSummary}&rdquo;
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
