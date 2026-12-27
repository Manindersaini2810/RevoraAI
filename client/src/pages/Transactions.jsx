import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, ChevronLeft, ChevronRight, ArrowRight, BrainCircuit, ShieldCheck, Clock } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { DetailModal } from "@/components/ui/DetailModal";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingCard } from "@/components/ui/StackingDeck";
import { formatCurrency, formatDateTime, humanize } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";

const STATUS_FILTERS = ["ALL", "SUCCESS", "RECOVERED", "RECOVERING", "FAILED", "PENDING"];
const PAGE_SIZE = 6;

export function Transactions() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getTransactions();
      setRows(data);
    } catch (e) {
      setError(e?.message || "Failed to load transactions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((t) => {
      const id = String(t._id || t.id || "").toLowerCase();
      const cust = String(t.customer?.name || "").toLowerCase();
      const matchSearch = !q || id.includes(q) || cust.includes(q);
      const matchStatus = status === "ALL" || t.status === status;
      return matchSearch && matchStatus;
    });
  }, [rows, search, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleAnalyze = async (tx) => {
    setAnalyzing(true);
    try {
      await api.analyzeTransaction(tx._id || tx.id);
      toast({
        title: "AI analysis queued",
        description: "Recommendation created and validated by Policy Guardian.",
        variant: "success",
      });
      await load();
      const fresh = await api.getTransaction(tx._id || tx.id);
      setSelected(fresh);
    } catch (e) {
      toast({ title: "Analysis failed", description: e.message, variant: "danger" });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-border pb-5">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">Ledger</p>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
          Transactions
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Inspect failure reasons, AI recommendations, Policy Guardian verdicts, and recovery timelines.
        </p>
      </div>

      {/* Filters */}
      <StackingCard index={0} baseTop={76} step={12} className="bg-background rounded-[12px] p-3 border border-border flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by transaction ID or customer..."
            aria-label="Search transactions"
            className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-input bg-card text-xs text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setStatus(f);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                status === f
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
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Try clearing your search or selecting another status filter."
        />
      ) : (
        <StackingCard index={1} baseTop={84} step={14} className="card rounded-[12px]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="bg-paper border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Transaction ID</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Failure Reason</th>
                  <th className="px-4 py-3 font-medium">Guardian Verdict</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.map((t) => {
                  const dec = t.latestDecision;
                  return (
                    <tr
                      key={t._id || t.id}
                      onClick={() => setSelected(t)}
                      className="hover:bg-paper/60 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 font-mono text-foreground">{t._id || t.id}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-foreground">{t.customer?.name || "Customer"}</div>
                        <div className="text-[11px] text-muted-foreground">{t.customer?.email || ""}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-foreground tabular-nums">
                        {formatCurrency(t.amount, { decimals: 2 })}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {t.failureReason ? humanize(t.failureReason) : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {dec ? (
                          <StatusChip status={dec.guardianVerdict} />
                        ) : (
                          <span className="text-muted-foreground text-[11px]">No recovery needed</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatDateTime(t.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(t);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-card hover:border-[var(--gold)] text-[11px] font-medium cursor-pointer"
                        >
                          Open <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-paper/40 text-[11px] text-muted-foreground">
            <span>
              Showing <strong className="text-foreground">{(currentPage - 1) * PAGE_SIZE + 1}</strong>–
              <strong className="text-foreground">{Math.min(currentPage * PAGE_SIZE, filtered.length)}</strong> of{" "}
              <strong className="text-foreground">{filtered.length}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                aria-label="Previous page"
                className="p-1.5 rounded-full border border-border bg-card disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono px-2 text-foreground">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                aria-label="Next page"
                className="p-1.5 rounded-full border border-border bg-card disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </StackingCard>
      )}

      {/* Centered Spring Detail Modal (NoWay PropertyModal pattern) */}
      <DetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        badges={
          selected && (
            <>
              <StatusChip status={selected.status} />
              {selected.latestDecision && (
                <StatusChip status={selected.latestDecision.guardianVerdict} />
              )}
            </>
          )
        }
        title={selected?.customer?.name || "Transaction Detail"}
        subtitle={selected ? `${selected._id || selected.id} · ${selected.failureReason ? humanize(selected.failureReason) : "Clean settlement"}` : ""}
        primaryFigure={selected ? formatCurrency(selected.amount, { decimals: 2 }) : ""}
        primarySub={selected ? formatDateTime(selected.createdAt) : ""}
        ribbonStats={
          selected
            ? [
                { label: "Status", value: humanize(selected.status) },
                { label: "Failure", value: selected.failureReason ? humanize(selected.failureReason) : "None" },
                { label: "Method", value: humanize(selected.paymentMethod || "UPI / Card") },
              ]
            : []
        }
        fullPageTo={selected?.latestDecision ? `/recoveries/${selected.latestDecision.recoveryId}` : undefined}
        fullPageLabel="Open Recovery"
        aiHighlight={
          selected?.latestDecision
            ? {
                title: "AI Decision & Policy Guardian Gate",
                subtitle: selected.latestDecision.reason,
                badge: `${Math.round((selected.latestDecision.confidence || 0) * 100)}% Confidence`,
                cols: [
                  {
                    label: "Recommended Action",
                    value: humanize(selected.latestDecision.recommendedAction),
                    highlight: true,
                  },
                  {
                    label: "Guardian Verdict",
                    value: selected.latestDecision.guardianVerdict.replace(/_/g, " "),
                    verified: selected.latestDecision.guardianVerdict === "APPROVED",
                  },
                  {
                    label: "Guardian Reason",
                    value: selected.latestDecision.guardianReason,
                  },
                ],
              }
            : null
        }
      >
        {selected && (
          <div className="space-y-5">
            {selected.latestDecision ? (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-foreground">
                  <Clock className="w-3.5 h-3.5 text-[#cf4500]" />
                  Recovery Timeline
                </h3>
                <div className="space-y-2">
                  {(selected.recoveryAttempts?.[0]?.auditLogs || []).map((log) => (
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
            ) : selected.status === "FAILED" ? (
              <GenerateButton
                idleText="Generate AI Analysis"
                loadingText="Analyzing Payment..."
                loading={analyzing}
                onClick={() => handleAnalyze(selected)}
                variant="primary"
                size="lg"
                className="w-full"
              />
            ) : (
              <p className="text-xs text-muted-foreground p-4 rounded-xl bg-paper border border-border">
                This transaction settled cleanly and required no recovery action.
              </p>
            )}
          </div>
        )}
      </DetailModal>
    </div>
  );
}
