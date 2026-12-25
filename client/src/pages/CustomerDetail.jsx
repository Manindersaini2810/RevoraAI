import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { formatCurrency, formatDateTime, humanize } from "@/lib/utils";

export function CustomerDetail() {
  const { id } = useParams();
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getCustomer(id).then((data) => {
      setCustomer(data);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!customer) {
    return (
      <EmptyState
        title="Customer not found"
        description="The requested customer profile does not exist in this workspace."
        action={
          <Link to="/customers" className="text-xs font-medium text-[var(--gold-ink)] hover:underline">
            ← Back to Customers
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <Link to="/customers" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Customers
      </Link>

      <StackingDeck baseTop={76} step={14} gap="1.5rem">
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl text-foreground">{customer.name}</h1>
            <StatusChip status={customer.riskLevel || "LOW"} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {customer.email} · <span className="font-mono">{customer._id || customer.id}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-6">
          <div>
            <div className="metric-label">Payments</div>
            <div className="font-mono text-xl font-semibold mt-1">{customer.totalPayments ?? 0}</div>
          </div>
          <div>
            <div className="metric-label">Failed</div>
            <div className="font-mono text-xl font-semibold mt-1">{customer.failedPayments ?? 0}</div>
          </div>
          <div>
            <div className="metric-label">Recovered</div>
            <div className="font-mono text-xl font-semibold text-[var(--gold-ink)] mt-1">
              {formatCurrency(customer.recoveredAmount ?? 0)}
            </div>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 bg-paper border-b border-border text-xs font-semibold">
          Payment History
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[560px]">
            <thead className="border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Transaction ID</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Failure Reason</th>
                <th className="px-5 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(customer.transactions || []).map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3 font-mono">{t.id}</td>
                  <td className="px-4 py-3 font-mono font-semibold">{formatCurrency(t.amount, { decimals: 2 })}</td>
                  <td className="px-4 py-3"><StatusChip status={t.status} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{t.failureReason ? humanize(t.failureReason) : "—"}</td>
                  <td className="px-5 py-3 font-mono text-[11px] text-muted-foreground">{formatDateTime(t.createdAt)}</td>
                </tr>
              ))}
              {(!customer.transactions || customer.transactions.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted-foreground">
                    No transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      </StackingDeck>
    </div>
  );
}
