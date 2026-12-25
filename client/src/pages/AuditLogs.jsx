import { useState, useEffect, useMemo, useCallback } from "react";
import { Download, Search, ShieldCheck } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingCard } from "@/components/ui/StackingDeck";
import { escapeCsvCell, formatDateTime } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";

const ACTORS = ["ALL", "AI", "GUARDIAN", "EXECUTOR", "USER"];
const STATUSES = ["ALL", "VERIFIED", "APPROVED", "EXECUTED", "NEEDS_APPROVAL", "BLOCKED", "FAILED"];

export function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [actor, setActor] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getAuditLogs();
      setLogs(data);
    } catch (e) {
      setError(e?.message || "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;

    return logs.filter((l) => {
      const matchActor = actor === "ALL" || l.actorRole === actor;
      const matchStatus = status === "ALL" || l.status === status;
      const desc = String(l.description || l.message || "").toLowerCase();
      const act = String(l.action || l.eventType || "").toLowerCase();
      const tx = String(l.transactionId || "").toLowerCase();
      const matchSearch = !q || desc.includes(q) || act.includes(q) || tx.includes(q);
      const ts = new Date(l.createdAt).getTime();
      const matchFrom = fromMs === null || ts >= fromMs;
      const matchTo = toMs === null || ts <= toMs;
      return matchActor && matchStatus && matchSearch && matchFrom && matchTo;
    });
  }, [logs, search, actor, status, dateFrom, dateTo]);

  const handleExportCsv = () => {
    if (!filtered.length) {
      toast({ title: "Nothing to export", description: "No audit logs match the current filters.", variant: "warn" });
      return;
    }
    const headers = ["Timestamp", "Actor", "Action", "Status", "Description", "TransactionId"];
    const lines = [
      headers.join(","),
      ...filtered.map((l) =>
        [
          escapeCsvCell(l.createdAt),
          escapeCsvCell(l.actorRole || l.actor),
          escapeCsvCell(l.action),
          escapeCsvCell(l.status),
          escapeCsvCell(l.description),
          escapeCsvCell(l.transactionId || ""),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revora-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV exported", description: `Downloaded ${filtered.length} audit entries.`, variant: "success" });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
            Compliance Trail
          </p>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
            Audit Logs
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Immutable record of AI recommendations, Policy Guardian blocks, Executor calls, and operator actions.
          </p>
        </div>

        <GenerateButton
          idleText="Generate CSV"
          loadingText="Exporting..."
          autoToggleMs={900}
          variant="outline"
          onClick={handleExportCsv}
          className="shrink-0"
        />
      </div>

      {/* Filter Bar */}
      <StackingCard index={0} baseTop={76} step={12} className="card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-4">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, description, txn ID..."
            aria-label="Search audit logs"
            className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-input bg-background text-xs"
          />
        </div>
        <select
          value={actor}
          onChange={(e) => setActor(e.target.value)}
          aria-label="Filter by actor"
          className="md:col-span-2 h-9 px-3 rounded-[10px] border border-input bg-background text-xs"
        >
          {ACTORS.map((a) => (
            <option key={a} value={a}>{a === "ALL" ? "All actors" : a}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="md:col-span-2 h-9 px-3 rounded-[10px] border border-input bg-background text-xs"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s === "ALL" ? "All statuses" : s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Start date"
          className="md:col-span-2 h-9 px-3 rounded-[10px] border border-input bg-background text-xs"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="End date"
          className="md:col-span-2 h-9 px-3 rounded-[10px] border border-input bg-background text-xs"
        />
      </StackingCard>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit events match" description="Try widening your date range or clearing filters." />
      ) : (
        <StackingCard index={1} baseTop={84} step={14} className="card rounded-[12px]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-paper border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((log) => (
                  <tr key={log._id || log.id} className="hover:bg-paper/60 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-paper border border-border text-foreground">
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-foreground">
                      {log.action}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip status={log.status} />
                    </td>
                    <td className="px-5 py-3.5 text-foreground/90 max-w-md leading-relaxed">
                      {log.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </StackingCard>
      )}
    </div>
  );
}
