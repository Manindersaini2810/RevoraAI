import { ShieldCheck, ShieldAlert, ShieldQuestion, Check, X } from "lucide-react";
import { StatusChip } from "@/components/ui/Primitives";
import { humanize } from "@/lib/utils";

export function PolicyCard({ policy, action }) {
  if (!policy) {
    return (
      <div className="card p-6 flex flex-col items-center justify-center text-center min-h-[190px] border-dashed">
        <ShieldCheck className="w-7 h-7 text-muted-foreground mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-medium text-foreground">Guardian validation pending</h3>
        <p className="text-xs text-muted-foreground mt-1">Awaiting AI recommendation.</p>
      </div>
    );
  }

  const isApproved = policy.allowed && !policy.requiresHumanApproval;
  const isBlocked = !policy.allowed;
  const verdict = isApproved ? "APPROVED" : isBlocked ? "BLOCKED" : "NEEDS_APPROVAL";

  return (
    <div className="card overflow-hidden">
      <div className="bg-paper border-b border-border px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {isApproved && <ShieldCheck className="w-4 h-4 text-[var(--status-success)] shrink-0" aria-hidden="true" />}
          {isBlocked && <ShieldAlert className="w-4 h-4 text-[var(--status-danger)] shrink-0" aria-hidden="true" />}
          {!isApproved && !isBlocked && (
            <ShieldQuestion className="w-4 h-4 text-[var(--status-warn)] shrink-0" aria-hidden="true" />
          )}
          <div className="text-xs font-semibold uppercase tracking-[0.06em] text-foreground truncate">
            2. Policy Guardian
          </div>
        </div>
        <StatusChip status={verdict} />
      </div>

      <div className="p-5 space-y-4">
        <div>
          <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-1">
            Guardian Verdict Reason
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            {policy.reason || (isApproved ? "Passed all merchant policy rules." : "Held by policy guardrails.")}
          </p>
        </div>

        {isApproved && (
          <div className="space-y-2 pt-3 border-t border-border text-xs text-foreground/90">
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" />
              Amount within autonomous policy threshold
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" />
              Attempt count within maximum retries
            </div>
            {action && (
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" />
                Action authorized: <span className="font-mono">{humanize(action)}</span>
              </div>
            )}
          </div>
        )}

        {isBlocked && policy.blockedRules?.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-border text-xs">
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em]">
              Triggered Rules
            </div>
            {policy.blockedRules.map((rule, i) => (
              <div key={i} className="flex items-start gap-2 text-[var(--status-danger)]">
                <X className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="font-mono text-[11px] leading-snug">{rule}</span>
              </div>
            ))}
          </div>
        )}

        {verdict === "NEEDS_APPROVAL" && (
          <div className="rounded-[10px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-foreground">
            Requires human operator sign-off before the Recovery Executor can dispatch any link or retry.
          </div>
        )}
      </div>
    </div>
  );
}
