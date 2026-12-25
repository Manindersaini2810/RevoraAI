import { Link } from "react-router-dom";
import { StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { formatCurrency, formatRelativeTime, humanize } from "@/lib/utils";

export function LiveRecoveryFeed({ recoveries = [] }) {
  if (!recoveries.length) {
    return (
      <div className="card p-8 text-center text-xs text-muted-foreground">
        No recovery workflows recorded yet.
      </div>
    );
  }

  return (
    <StackingDeck baseTop={82} step={12} gap="0.875rem">
      {recoveries.map((r) => {
        const customerName = r.transaction?.customer?.name || r.customer?.name || "Customer";
        const failureReason = humanize(r.transaction?.failureReason || "PAYMENT_FAILURE");
        const verdict =
          r.guardianVerdict ||
          (r.status === "POLICY_BLOCKED"
            ? "BLOCKED"
            : r.status === "PENDING_APPROVAL"
            ? "NEEDS_APPROVAL"
            : "APPROVED");
        const latestLog = r.auditLogs?.[0];

        return (
          <div
            key={r.id || r._id}
            className="card px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[var(--gold)] transition-colors"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">{customerName}</span>
                <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                  {formatCurrency(r.amountAtRisk, { decimals: 2 })}
                </span>
                <StatusChip status={r.status} />
                <StatusChip status={verdict} label={`Guardian: ${verdict.replace(/_/g, " ")}`} />
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <span className="font-mono">{r.transactionId}</span>
                <span aria-hidden="true">·</span>
                <span>{failureReason}</span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(r.createdAt)}</span>
              </div>

              {latestLog && (
                <p className="text-xs text-muted-foreground truncate">
                  <span className="font-mono text-[10px] uppercase mr-1.5 text-foreground/70">
                    {latestLog.actor}
                  </span>
                  {latestLog.message || latestLog.description}
                </p>
              )}
            </div>

            <GenerateButton
              to={`/recoveries/${r.id || r._id}`}
              idleText="Inspect"
              loadingText="Opening..."
              variant="outline"
              size="sm"
              showStar={false}
              className="shrink-0"
            />
          </div>
        );
      })}
    </StackingDeck>
  );
}
