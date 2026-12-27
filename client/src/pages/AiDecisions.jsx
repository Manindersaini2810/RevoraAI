import { useState, useEffect, useCallback } from "react";
import { BrainCircuit, ShieldCheck, Send, Sparkles, AlertTriangle } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { InteractiveCard } from "@/components/ui/InteractiveCard";
import { DetailModal } from "@/components/ui/DetailModal";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, humanize } from "@/lib/utils";

export function AiDecisions() {
  const [decisions, setDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [verdictFilter, setVerdictFilter] = useState("ALL");
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState(null);
  const { canApprove } = useAuth();
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getAiDecisions();
      setDecisions(data);
      setSelected((prev) =>
        prev ? data.find((item) => item._id === prev._id) || null : null
      );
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
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#cf4500] font-semibold">
            Governance Layer
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground mt-1">
            AI Decisions
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Click any card to inspect the full 3-step AI Agent → Policy Guardian → Executor pipeline.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {["ALL", "APPROVED", "NEEDS_APPROVAL", "BLOCKED"].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdictFilter(v)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border whitespace-nowrap cursor-pointer transition-colors ${
                verdictFilter === v
                  ? "bg-[#141413] text-white border-[#141413]"
                  : "bg-card text-muted-foreground border-[var(--border-strong)] hover:text-foreground hover:border-foreground"
              }`}
            >
              {v === "ALL" ? "All" : humanize(v)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No decisions in this filter" description="Switch verdicts or trigger a demo scenario from the Dashboard." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((d) => {
            const pct = Math.round((d.confidence ?? 0) * 100);
            const verdict = d.guardianVerdict;
            return (
              <InteractiveCard
                key={d._id}
                onClick={() => setSelected(d)}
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
                    <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-[#141413]/90 text-[#faf7f5] border border-[#323231] inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 text-[#f38b00]" />
                      {pct}% AI
                    </span>
                  </>
                }
                primaryFigure={formatCurrency(d.amount)}
                secondaryMeta={d.transactionId}
                categoryBadge={d.priority}
                title={d.customer?.name || "Customer"}
                subtitle={humanize(d.recommendedAction)}
                subtitleIcon={BrainCircuit}
                specs={[
                  { icon: Sparkles, value: `${pct}%`, label: "Confidence" },
                  { icon: ShieldCheck, value: verdict === "APPROVED" ? "Pass" : verdict === "BLOCKED" ? "Stop" : "Hold", label: "Guardian" },
                  { icon: AlertTriangle, value: d.priority, label: "Priority" },
                ]}
                actionLabel="Inspect Decision"
              />
            );
          })}
        </div>
      )}

      {/* Centered Spring Detail Modal (NoWay PropertyModal pattern) */}
      <DetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        badges={
          selected && (
            <>
              <StatusChip status={selected.guardianVerdict} />
              <StatusChip status={selected.priority} label={`${humanize(selected.priority)} priority`} />
            </>
          )
        }
        title={selected?.customer?.name || "AI Decision"}
        subtitle={selected ? `${selected.transactionId} · ${humanize(selected.recommendedAction)}` : ""}
        subtitleIcon={BrainCircuit}
        primaryFigure={selected ? formatCurrency(selected.amount, { decimals: 2 }) : ""}
        primarySub={selected ? `${Math.round((selected.confidence ?? 0) * 100)}% AI confidence` : ""}
        ribbonStats={
          selected
            ? [
                { label: "Recommended", value: humanize(selected.recommendedAction) },
                { label: "Verdict", value: selected.guardianVerdict.replace(/_/g, " ") },
                { label: "Priority", value: selected.priority },
              ]
            : []
        }
        fullPageTo={selected ? `/recoveries/${selected.recoveryId}` : undefined}
        fullPageLabel="Open Workflow"
        headerActions={
          selected?.guardianVerdict === "NEEDS_APPROVAL" && (
            <>
              <GenerateButton
                idleText="Approve"
                loadingText="Approving..."
                loading={busyId === selected.recoveryId}
                disabled={!canApprove || busyId === selected.recoveryId}
                variant="primary"
                size="sm"
                onClick={() => handleVerdict(selected.recoveryId, "approve")}
              />
              <GenerateButton
                idleText="Reject"
                loadingText="Rejecting..."
                disabled={!canApprove || busyId === selected.recoveryId}
                variant="danger"
                size="sm"
                showStar={false}
                onClick={() => handleVerdict(selected.recoveryId, "reject")}
              />
            </>
          )
        }
        aiHighlight={
          selected
            ? {
                title: "AI Recovery Agent Valuation",
                subtitle: selected.model || "Recommends only · never calls payment gateways directly",
                badge: `${Math.round((selected.confidence ?? 0) * 100)}% Confidence`,
                cols: [
                  {
                    label: "Expected Recovery",
                    value: formatCurrency(selected.expectedRecovery ?? selected.amount),
                    highlight: true,
                  },
                  {
                    label: "Diagnosis",
                    value: selected.diagnosis || "Payment decline evaluated",
                  },
                  {
                    label: "Guardian Gate",
                    value: selected.guardianVerdict.replace(/_/g, " "),
                    verified: selected.guardianVerdict === "APPROVED",
                  },
                ],
              }
            : null
        }
      >
        {selected && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Step 1 */}
            <div className="p-4 rounded-2xl bg-paper border border-[var(--border-strong)] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <BrainCircuit className="w-3.5 h-3.5 text-[#cf4500]" />
                1. AI Agent
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{selected.reason}</p>
              <div className="h-1.5 rounded-full bg-background border border-border overflow-hidden">
                <div
                  className="h-full bg-[#cf4500] rounded-full"
                  style={{ width: `${Math.round((selected.confidence ?? 0) * 100)}%` }}
                />
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-4 rounded-2xl bg-paper border border-[var(--border-strong)] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <ShieldCheck className="w-3.5 h-3.5 text-[#cf4500]" />
                2. Policy Guardian
              </div>
              <p className="text-xs text-foreground leading-relaxed">{selected.guardianReason}</p>
              {selected.blockedRules?.length > 0 && (
                <ul className="space-y-1 pt-2 border-t border-border">
                  {selected.blockedRules.map((rule, idx) => (
                    <li key={idx} className="text-[10px] font-mono text-[var(--status-danger)]">
                      • {rule}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Step 3 */}
            <div className="p-4 rounded-2xl bg-paper border border-[var(--border-strong)] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <Send className="w-3.5 h-3.5 text-[#cf4500]" />
                3. Executor
              </div>
              <p className="text-xs text-foreground leading-relaxed">
                {selected.guardianVerdict === "BLOCKED"
                  ? "Halted by Policy Guardian. No external call executed."
                  : selected.guardianVerdict === "NEEDS_APPROVAL"
                  ? "Locked pending operator Approve / Reject decision."
                  : selected.verifiedWebhook
                  ? "Completed — verified webhook confirmed capture."
                  : selected.executionStatus === "EXECUTED"
                  ? "Link dispatched — awaiting verified webhook."
                  : "Unlocked — ready to execute."}
              </p>
            </div>
          </div>
        )}
      </DetailModal>
    </div>
  );
}
