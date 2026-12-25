import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { BrainCircuit, ShieldCheck, Send, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, humanize } from "@/lib/utils";

export function AiDecisions() {
  const [decisions, setDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [verdictFilter, setVerdictFilter] = useState("ALL");
  const [busyId, setBusyId] = useState(null);
  const { canApprove } = useAuth();
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getAiDecisions();
      setDecisions(data);
    } catch (e) {
      setError(e?.message || "Failed to load AI decisions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerdict = async (recoveryId, action) => {
    setBusyId(recoveryId);
    try {
      if (action === "approve") {
        await api.approveRecovery(recoveryId);
        toast({ title: "Approved for execution", description: "Guardian verdict updated to APPROVED.", variant: "success" });
      } else {
        await api.rejectRecovery(recoveryId);
        toast({ title: "Recommendation rejected", description: "Blocked and recorded in Audit Logs.", variant: "warn" });
      }
      await load();
    } catch (e) {
      toast({ title: "Could not update verdict", description: e.message, variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = decisions.filter(
    (d) => verdictFilter === "ALL" || d.guardianVerdict === verdictFilter
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
            Governance Layer
          </p>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
            AI Decisions
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Every recommendation passes through the Policy Guardian before the Executor can act.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {["ALL", "APPROVED", "NEEDS_APPROVAL", "BLOCKED"].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdictFilter(v)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border whitespace-nowrap cursor-pointer transition-colors ${
                verdictFilter === v
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {v === "ALL" ? "All verdicts" : humanize(v)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No decisions in this filter" description="Switch verdicts or trigger a demo scenario from the Dashboard." />
      ) : (
        <StackingDeck baseTop={78} step={16} gap="1.5rem">
          {filtered.map((d) => {
            const pct = Math.round((d.confidence ?? 0) * 100);
            const verdict = d.guardianVerdict;
            const executorState =
              verdict === "BLOCKED"
                ? "Halted by Policy Guardian"
                : verdict === "NEEDS_APPROVAL"
                ? "Locked pending operator approval"
                : d.verifiedWebhook
                ? "Completed · Verified webhook received"
                : d.executionStatus === "EXECUTED"
                ? "Dispatched · Awaiting verified webhook"
                : "Unlocked · Ready to execute";

            return (
              <article key={d._id} className="card overflow-hidden">
                {/* Top Meta Bar */}
                <div className="bg-paper border-b border-border px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-foreground">{d.transactionId}</span>
                    <span className="text-xs text-muted-foreground">{d.customer?.name || "Customer"}</span>
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatCurrency(d.amount, { decimals: 2 })}
                    </span>
                    <StatusChip status={d.priority} label={`${humanize(d.priority)} priority`} />
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip status={verdict} />
                    <Link
                      to={`/recoveries/${d.recoveryId}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      Workflow <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {/* 3-Step Pipeline Stepper */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Step 1: AI Agent */}
                  <div className="rounded-[10px] border border-border bg-background/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]">
                        <BrainCircuit className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
                        1. AI Agent
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums">{pct}%</span>
                    </div>
                    <div>
                      <div className="text-xs font-mono font-semibold text-[var(--gold-ink)]">
                        {humanize(d.recommendedAction)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{d.reason}</p>
                    </div>
                    {/* Confidence Meter */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-muted-foreground">
                        <span>Confidence</span>
                        <span className="font-mono">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-paper overflow-hidden border border-border/60">
                        <div
                          className="h-full rounded-full bg-[var(--gold)] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Policy Guardian */}
                  <div className="rounded-[10px] border border-border bg-background/60 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
                        2. Policy Guardian
                      </span>
                      <StatusChip status={verdict} />
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{d.guardianReason}</p>
                    {d.blockedRules?.length > 0 && (
                      <ul className="space-y-1 pt-2 border-t border-border">
                        {d.blockedRules.map((rule, idx) => (
                          <li key={idx} className="text-[10px] font-mono text-[var(--status-danger)]">
                            • {rule}
                          </li>
                        ))}
                      </ul>
                    )}
                    {verdict === "NEEDS_APPROVAL" && (
                      <div className="flex items-center gap-2 pt-2">
                        <GenerateButton
                          idleText="Approve"
                          loadingText="Approving..."
                          loading={busyId === d.recoveryId}
                          disabled={!canApprove || busyId === d.recoveryId}
                          title={!canApprove ? "Viewer role cannot approve" : "Approve action"}
                          variant="primary"
                          size="sm"
                          onClick={() => handleVerdict(d.recoveryId, "approve")}
                        />
                        <GenerateButton
                          idleText="Reject"
                          loadingText="Rejecting..."
                          disabled={!canApprove || busyId === d.recoveryId}
                          title={!canApprove ? "Viewer role cannot reject" : "Reject action"}
                          variant="danger"
                          size="sm"
                          showStar={false}
                          onClick={() => handleVerdict(d.recoveryId, "reject")}
                        />
                      </div>
                    )}
                  </div>

                  {/* Step 3: Executor */}
                  <div className="rounded-[10px] border border-border bg-background/60 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]">
                        <Send className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
                        3. Executor
                      </span>
                      <StatusChip
                        status={
                          d.verifiedWebhook
                            ? "VERIFIED"
                            : verdict === "BLOCKED"
                            ? "BLOCKED"
                            : verdict === "NEEDS_APPROVAL"
                            ? "PENDING"
                            : d.executionStatus
                        }
                      />
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{executorState}</p>
                    <p className="text-[10px] text-muted-foreground pt-2 border-t border-border">
                      The AI agent never calls payment APIs directly. Only Guardian-approved actions reach the Executor.
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </StackingDeck>
      )}
    </div>
  );
}
