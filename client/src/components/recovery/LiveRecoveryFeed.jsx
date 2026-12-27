import { useState } from "react";
import { ShieldCheck, Sparkles, Clock, RefreshCw, AlertTriangle } from "lucide-react";
import { StatusChip } from "@/components/ui/Primitives";
import { InteractiveCard } from "@/components/ui/InteractiveCard";
import { DetailModal } from "@/components/ui/DetailModal";
import { formatCurrency, formatDateTime, formatRelativeTime, humanize } from "@/lib/utils";

export function LiveRecoveryFeed({ recoveries = [] }) {
  const [selected, setSelected] = useState(null);

  if (!recoveries.length) {
    return (
      <div className="card p-8 text-center text-xs text-muted-foreground">
        No recovery workflows recorded yet.
      </div>
    );
  }

  const getVerdict = (r) =>
    r.guardianVerdict ||
    (r.status === "POLICY_BLOCKED"
      ? "BLOCKED"
      : r.status === "PENDING_APPROVAL"
      ? "NEEDS_APPROVAL"
      : "APPROVED");

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {recoveries.map((r) => {
          const customerName = r.transaction?.customer?.name || r.customer?.name || "Customer";
          const failureReason = humanize(r.transaction?.failureReason || "PAYMENT_FAILURE");
          const verdict = getVerdict(r);
          const conf = r.recoveryDecision?.confidence
            ? `${Math.round(r.recoveryDecision.confidence * 100)}%`
            : "—";

          return (
            <InteractiveCard
              key={r.id || r._id}
              onClick={() => setSelected(r)}
              topLeft={
                <>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                      verdict === "APPROVED"
                        ? "bg-[#cf4500] text-white"
                        : verdict === "BLOCKED"
                        ? "bg-[#b00606] text-white"
                        : "bg-[#f38b00] text-[#141413]"
                    }`}
                  >
                    {verdict.replace(/_/g, " ")}
                  </span>
                  {r.recoveryDecision && (
                    <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-[#141413]/90 text-[#faf7f5] border border-[#323231] inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 text-[#f38b00]" />
                      AI Scored
                    </span>
                  )}
                </>
              }
              primaryFigure={formatCurrency(r.amountAtRisk)}
              secondaryMeta={r.transactionId}
              categoryBadge={humanize(r.status).slice(0, 14)}
              title={customerName}
              subtitle={`${failureReason} · ${formatRelativeTime(r.createdAt)}`}
              subtitleIcon={AlertTriangle}
              specs={[
                { icon: Sparkles, value: conf, label: "Conf." },
                { icon: ShieldCheck, value: verdict === "APPROVED" ? "Pass" : verdict === "BLOCKED" ? "Stop" : "Hold", label: "Guard" },
                { icon: RefreshCw, value: `#${r.attemptCount ?? r.attemptNumber ?? 1}`, label: "Attempt" },
              ]}
              actionLabel="Open Recovery"
            />
          );
        })}
      </div>

      {/* NoWay-style Spring Detail Modal */}
      <DetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        badges={
          selected && (
            <>
              <StatusChip status={selected.status} />
              <StatusChip
                status={getVerdict(selected)}
                label={`Guardian: ${getVerdict(selected).replace(/_/g, " ")}`}
              />
            </>
          )
        }
        title={selected?.transaction?.customer?.name || selected?.customer?.name || "Recovery Case"}
        subtitle={
          selected
            ? `${selected.transactionId} · ${humanize(selected.transaction?.failureReason || "PAYMENT_FAILURE")}`
            : ""
        }
        subtitleIcon={AlertTriangle}
        primaryFigure={selected ? formatCurrency(selected.amountAtRisk, { decimals: 2 }) : ""}
        primarySub={selected ? `Attempt #${selected.attemptCount ?? selected.attemptNumber ?? 1}` : ""}
        ribbonStats={
          selected
            ? [
                { label: "Action", value: humanize(selected.action) },
                { label: "Status", value: humanize(selected.status) },
                { label: "Created", value: formatRelativeTime(selected.createdAt) },
              ]
            : []
        }
        fullPageTo={selected ? `/recoveries/${selected.id || selected._id}` : undefined}
        fullPageLabel="Full Workflow"
        aiHighlight={
          selected?.recoveryDecision
            ? {
                title: "AI Recovery Agent Recommendation",
                subtitle: selected.recoveryDecision.metadata?.model || "AI recommends · Policy Guardian validates",
                badge: `${Math.round((selected.recoveryDecision.confidence || 0) * 100)}% Confidence`,
                cols: [
                  {
                    label: "Expected Recovery",
                    value: formatCurrency(selected.recoveryDecision.expectedRecovery || selected.amountAtRisk),
                    highlight: true,
                  },
                  {
                    label: "Recommended Action",
                    value: humanize(selected.recoveryDecision.recommendedAction),
                  },
                  {
                    label: "Guardian Verdict",
                    value: getVerdict(selected).replace(/_/g, " "),
                    verified: getVerdict(selected) === "APPROVED",
                  },
                ],
              }
            : null
        }
      >
        {selected && (
          <div className="space-y-5">
            {selected.recoveryDecision?.reasoningSummary && (
              <div className="p-4 rounded-2xl bg-paper border border-border">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  AI Business Reasoning
                </h4>
                <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                  &ldquo;{selected.recoveryDecision.reasoningSummary}&rdquo;
                </p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-paper border border-border">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                Policy Guardian Reason
              </h4>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                {selected.guardianReason ||
                  selected.policyDecisions?.[0]?.reason ||
                  "Validated against merchant policy rules."}
              </p>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#cf4500]" />
                Recovery Timeline
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {(selected.auditLogs || []).map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-paper border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#cf4500] mr-2">
                        {log.actor}
                      </span>
                      <span className="text-xs text-foreground">{log.message}</span>
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailModal>
    </>
  );
}
