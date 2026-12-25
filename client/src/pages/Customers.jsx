import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowRight, Users } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { StackingCard } from "@/components/ui/StackingDeck";
import { formatCurrency } from "@/lib/utils";

export function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");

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
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">Directory</p>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
          Customers
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Payment history, failed attempts, and verified recovered revenue per customer.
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
          className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-input bg-card text-xs text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="No customers found" description="Try another search query." />
      ) : (
        <StackingCard index={0} baseTop={78} step={12} className="card rounded-[12px]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="bg-paper border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Total Payments</th>
                  <th className="px-4 py-3 font-medium">Failed</th>
                  <th className="px-4 py-3 font-medium">Recovered Amount</th>
                  <th className="px-4 py-3 font-medium">Risk Tier</th>
                  <th className="px-5 py-3 text-right font-medium">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((c) => (
                  <tr key={c._id || c.id} className="hover:bg-paper/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-foreground">{c.name}</div>
                      <div className="text-[11px] text-muted-foreground">{c.email}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-muted-foreground">{c._id || c.id}</td>
                    <td className="px-4 py-3.5 font-mono tabular-nums">{c.totalPayments ?? 0}</td>
                    <td className="px-4 py-3.5 font-mono tabular-nums">{c.failedPayments ?? 0}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(c.recoveredAmount ?? 0, { decimals: 2 })}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip status={c.riskLevel || "LOW"} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/customers/${c._id || c.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-border bg-card hover:border-[var(--gold)] text-[11px] font-medium"
                      >
                        View <ArrowRight className="w-3 h-3" />
                      </Link>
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
