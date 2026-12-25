import { Play, CheckCircle2, ShieldBan, ExternalLink, Clock } from "lucide-react";
import { StatusChip } from "@/components/ui/Primitives";
import { formatCurrency, formatDateTime, humanize } from "@/lib/utils";

export function ExecutionCard({ attempt, paymentLink }) {
  if (!attempt) return null;

  const isWaiting = ["PROPOSED", "ANALYZING", "ANALYSIS_COMPLETE", "POLICY_CHECKING", "PENDING_APPROVAL"].includes(attempt.status);
  const isBlocked = ["POLICY_BLOCKED", "STOPPED"].includes(attempt.status);
  const isPaid = ["SUCCESS", "PAID"].includes(attempt.status);
  const isExecuted = ["EXECUTED", "WAITING_FOR_CUSTOMER", "READY_TO_EXECUTE"].includes(attempt.status);

  if (isWaiting) {
    return (
      <div className="card p-6 flex flex-col items-center justify-center text-center min-h-[190px] border-dashed">
        <Play className="w-7 h-7 text-muted-foreground mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-medium text-foreground">3. Executor awaiting approval</h3>
        <p className="text-xs text-muted-foreground mt-1">
          The Executor never runs without an APPROVED Policy Guardian verdict.
        </p>
      </div>
    );
  }

  if (isBlocked) {
    return (
      <div className="card overflow-hidden">
        <div className="bg-paper border-b border-border px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldBan className="w-4 h-4 text-[var(--status-danger)]" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-[0.06em]">3. Recovery Executor</span>
          </div>
          <StatusChip status="BLOCKED" label="Execution prevented" />
        </div>
        <div className="p-5 text-xs text-muted-foreground leading-relaxed">
          No external action or payment link was created. Policy Guardian halted execution to honor merchant safety limits.
        </div>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="bg-paper border-b border-border px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isPaid ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" aria-hidden="true" />
          ) : (
            <Clock className="w-4 h-4 text-[var(--gold-ink)]" aria-hidden="true" />
          )}
          <span className="text-xs font-semibold uppercase tracking-[0.06em]">3. Recovery Executor</span>
        </div>
        <StatusChip
          status={isPaid ? "VERIFIED" : isExecuted ? "WAITING_FOR_CUSTOMER" : "EXECUTED"}
          label={isPaid ? "Verified webhook · Paid" : "Link sent · Awaiting webhook"}
        />
      </div>

      <div className="p-5 space-y-4">
        {paymentLink ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-paper rounded-[10px] border border-border">
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em]">
                Payment Link ({paymentLink.status})
              </div>
              <div className="text-lg font-mono font-semibold text-foreground mt-1 tabular-nums">
                {formatCurrency(paymentLink.amount, { decimals: 2 })}
              </div>
              <div className="text-[11px] font-mono text-muted-foreground mt-1 truncate">
                {paymentLink.razorpayPaymentLinkId || paymentLink.id}
              </div>
            </div>
            {paymentLink.shortUrl && (
              <a
                href={paymentLink.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-foreground text-background text-xs font-medium hover:opacity-90 transition-opacity shrink-0"
              >
                Open Link
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        ) : (
          <div className="text-sm text-foreground">
            Action queued: <span className="font-mono font-medium">{humanize(attempt.action)}</span>
            {attempt.executedAt && (
              <p className="text-xs text-muted-foreground mt-1">{formatDateTime(attempt.executedAt)}</p>
            )}
          </div>
        )}

        <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border pt-3">
          {isPaid
            ? "Revenue counted only after server-verified webhook confirmation."
            : "Pending verification: revenue is not marked recovered until a verified webhook is received."}
        </p>
      </div>
    </div>
  );
}
