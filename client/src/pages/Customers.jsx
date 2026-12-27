import { useState, useEffect, useMemo, useCallback } from "react";
import { Search, Users, CreditCard, AlertTriangle, TrendingUp, Mail } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { InteractiveCard } from "@/components/ui/InteractiveCard";
import { DetailModal } from "@/components/ui/DetailModal";
import { formatCurrency, formatDateTime, humanize } from "@/lib/utils";

export function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getCustomers();
      setCustomers(data);
    } catch (e) {
      setError(e?.message || "Could not load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        String(c._id || c.id).toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-border pb-5">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#cf4500] font-semibold">Directory</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground mt-1">
          Customers
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Click any customer card to inspect payment history and verified recovered revenue.
        </p>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or customer ID..."
          aria-label="Search customers"
          className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-strong)] bg-card text-xs text-foreground placeholder:text-muted-foreground"
        />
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
        <EmptyState icon={Users} title="No customers found" description="Try another search query." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <InteractiveCard
              key={c._id || c.id}
              onClick={() => setSelected(c)}
              topLeft={
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                    c.riskLevel === "HIGH"
                      ? "bg-[#b00606] text-white"
                      : c.riskLevel === "MEDIUM"
                      ? "bg-[#f38b00] text-[#141413]"
                      : "bg-[#cf4500] text-white"
                  }`}
                >
                  {c.riskLevel || "LOW"} Risk
                </span>
              }
              primaryFigure={formatCurrency(c.recoveredAmount ?? 0)}
              secondaryMeta="Verified recovered"
              categoryBadge={c._id || c.id}
              title={c.name}
              subtitle={c.email}
              subtitleIcon={Mail}
              specs={[
                { icon: CreditCard, value: String(c.totalPayments ?? 0), label: "Payments" },
                { icon: AlertTriangle, value: String(c.failedPayments ?? 0), label: "Failed" },
                { icon: TrendingUp, value: formatCurrency(c.lifetimeValue ?? 0), label: "LTV" },
              ]}
              actionLabel="View Customer"
            />
          ))}
        </div>
      )}

      {/* Centered Spring Detail Modal */}
      <DetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        badges={selected && <StatusChip status={selected.riskLevel || "LOW"} label={`${selected.riskLevel || "LOW"} Risk`} />}
        title={selected?.name || "Customer Profile"}
        subtitle={selected?.email}
        subtitleIcon={Mail}
        primaryFigure={selected ? formatCurrency(selected.recoveredAmount ?? 0) : ""}
        primarySub="Verified recovered amount"
        ribbonStats={
          selected
            ? [
                { label: "Total Payments", value: String(selected.totalPayments ?? 0) },
                { label: "Failed", value: String(selected.failedPayments ?? 0) },
                { label: "Lifetime Value", value: formatCurrency(selected.lifetimeValue ?? 0) },
              ]
            : []
        }
        fullPageTo={selected ? `/customers/${selected._id || selected.id}` : undefined}
        fullPageLabel="Full Profile"
      >
        {selected && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Payment History</h3>
            <div className="space-y-2">
              {(selected.transactions || []).map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-paper border border-border flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono text-xs font-bold text-foreground">{t.id}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {t.failureReason ? humanize(t.failureReason) : "Settled cleanly"} · {formatDateTime(t.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {formatCurrency(t.amount, { decimals: 2 })}
                    </span>
                    <StatusChip status={t.status} />
                  </div>
                </div>
              ))}
              {(!selected.transactions || selected.transactions.length === 0) && (
                <p className="text-xs text-muted-foreground p-4 rounded-xl bg-paper border border-border text-center">
                  No transactions recorded yet.
                </p>
              )}
            </div>
          </div>
        )}
      </DetailModal>
    </div>
  );
}
