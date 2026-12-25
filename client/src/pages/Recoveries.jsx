import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, Play, ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Modal, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingCard } from "@/components/ui/StackingDeck";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, formatRelativeTime, humanize } from "@/lib/utils";

const STATUS_FILTERS = ["ALL", "APPROVED", "PENDING", "EXECUTED", "PAID", "BLOCKED"];

export function Recoveries() {
  const [recoveries, setRecoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [executing, setExecuting] = useState(false);
  const { canApprove } = useAuth();
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getRecoveries();
      setRecoveries(data);
    } catch (e) {
      setError(e?.message || "Failed to load recoveries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return recoveries.filter((r) => {
      const customerName = r.customer?.name || r.transaction?.customer?.name || "";
      const matchSearch =
        !q ||
        String(r._id || r.id).toLowerCase().includes(q) ||
        String(r.transactionId).toLowerCase().includes(q) ||
        customerName.toLowerCase().includes(q);
      const norm = r.normalizedStatus || r.status;
      const matchStatus = statusFilter === "ALL" || norm === statusFilter || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [recoveries, searchTerm, statusFilter]);

  const handleConfirmExecute = async () => {
    if (!confirmTarget) return;
    setExecuting(true);
    try {
      await api.executeRecovery(confirmTarget._id || confirmTarget.id);
      toast({
        title: "Recovery executed",
        description: "Payment link sent. Status will switch to Paid only after a verified webhook.",
        variant: "success",
      });
      setConfirmTarget(null);
      await load();
    } catch (e) {
      toast({
        title: "Execution blocked",
        description: e.message || "Could not execute recovery.",
        variant: "danger",
      });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-border pb-5">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
          Controlled Execution
        </p>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
          Recoveries
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Execute is enabled strictly when the Policy Guardian verdict is <strong>APPROVED</strong>.
        </p>
      </div>

      {/* Filters */}
      <StackingCard index={0} baseTop={76} step={12} className="bg-background rounded-[12px] p-3 border border-border flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search recovery, transaction ID, customer..."
            aria-label="Search recoveries"
            className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-input bg-card text-xs text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === f
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {f === "ALL" ? "All" : humanize(f)}
            </button>
          ))}
        </div>
      </StackingCard>

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No recoveries match" description="Adjust your filter or simulate a failed payment on the Dashboard." />
      ) : (
        <StackingCard index={1} baseTop={84} step={14} className="card rounded-[12px]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="bg-paper border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Recovery / Txn</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Guardian Verdict</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Attempts</th>
                  <th className="px-5 py-3 text-right font-medium">Execute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => {
                  const isApproved = r.guardianVerdict === "APPROVED";
                  const canRun = isApproved && canApprove && r.status !== "SUCCESS" && r.status !== "PAID";
                  const disabledTitle = !canApprove
                    ? "Viewer role cannot execute recoveries"
                    : r.status === "SUCCESS" || r.status === "PAID"
                    ? "Already verified paid via webhook"
                    : !isApproved
                    ? `Blocked: Guardian verdict is ${r.guardianVerdict}`
                    : "Execute recovery action";

                  return (
                    <tr key={r._id || r.id} className="hover:bg-paper/60 transition-colors">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/recoveries/${r._id || r.id}`}
                          className="font-mono font-medium text-foreground hover:text-[var(--gold-ink)] hover:underline"
                        >
                          {r._id || r.id}
                        </Link>
                        <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                          {r.transactionId} · {formatRelativeTime(r.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-foreground">
                        {r.customer?.name || "Customer"}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-foreground">
                        {humanize(r.action)}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold tabular-nums">
                        {formatCurrency(r.amountAtRisk, { decimals: 2 })}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip status={r.guardianVerdict} />
                        <div className="text-[10px] text-muted-foreground mt-1 max-w-[180px] truncate" title={r.guardianReason}>
                          {r.guardianReason}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip status={r.status} />
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums">
                        {r.attemptCount ?? r.attemptNumber ?? 1}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <GenerateButton
                            idleText="Execute"
                            loadingText="Sending..."
                            disabled={!canRun}
                            title={disabledTitle}
                            variant={canRun ? "primary" : "outline"}
                            size="sm"
                            showStar={canRun}
                            onClick={() => setConfirmTarget(r)}
                          />
                          <Link
                            to={`/recoveries/${r._id || r.id}`}
                            aria-label={`Inspect recovery ${r._id || r.id}`}
                            className="p-1.5 rounded-full border border-border hover:border-[var(--gold)] text-muted-foreground hover:text-foreground"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </StackingCard>
      )}

      {/* Confirm Execute Modal */}
      <Modal
        open={Boolean(confirmTarget)}
        onClose={() => !executing && setConfirmTarget(null)}
        title="Confirm Recovery Execution"
        description="This dispatches the approved action through the Recovery Executor. Payment success is recorded only after a verified webhook."
        footer={
          <>
            <button
              type="button"
              disabled={executing}
              onClick={() => setConfirmTarget(null)}
              className="px-4 py-2 rounded-full border border-border bg-card text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <GenerateButton
              idleText="Confirm & Execute"
              loadingText="Executing..."
              loading={executing}
              variant="primary"
              onClick={handleConfirmExecute}
            />
          </>
        }
      >
        {confirmTarget && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-muted-foreground">Recovery ID</span>
              <span className="font-mono font-medium">{confirmTarget._id || confirmTarget.id}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-muted-foreground">Action</span>
              <span className="font-mono font-medium">{humanize(confirmTarget.action)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-mono font-semibold">{formatCurrency(confirmTarget.amountAtRisk, { decimals: 2 })}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-muted-foreground">Guardian Verdict</span>
              <StatusChip status={confirmTarget.guardianVerdict} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
