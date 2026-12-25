import { Suspense, lazy, useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Beaker, Play, Loader2, ArrowRight, Info } from "lucide-react";
import { api } from "@/services/api";
import { EmptyState, ErrorState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, formatDateTime } from "@/lib/utils";

const ExperimentChart = lazy(() => import("@/components/dashboard/ExperimentChart"));

export function Experiments() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getExperiments();
      setRuns(data?.runs || []);
    } catch (e) {
      setError(e?.message || "Failed to load experiments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    try {
      const data = await api.runExperiment();
      if (data?.run) {
        toast({
          title: "Simulation completed",
          description: `Seed #${data.run.seed} evaluated (simulated holdout data).`,
          variant: "success",
        });
        await load();
      }
    } catch (e) {
      toast({ title: "Experiment failed", description: e.message, variant: "danger" });
    } finally {
      setRunning(false);
    }
  };

  const latest = runs[0];
  const baseCost = latest?.baselineCost ?? Math.round((latest?.baselineAttempts ?? 2840) * 150);
  const aiCost = latest?.aiRecoveryCost ?? Math.round((latest?.recoverOSAttempts ?? 1420) * 150);

  const chartData = latest
    ? [
        { metric: "Success Rate (%)", FixedRetry: latest.baselineRecoveryRate, AIRecovery: latest.recoverOSRecoveryRate },
        { metric: "Recovered (₹k)", FixedRetry: Math.round(latest.baselineRevenueRecovered / 100000), AIRecovery: Math.round(latest.recoverOSRevenueRecovered / 100000) },
        { metric: "Attempts (÷100)", FixedRetry: Number((latest.baselineAttempts / 100).toFixed(1)), AIRecovery: Number((latest.recoverOSAttempts / 100).toFixed(1)) },
        { metric: "Cost (₹k)", FixedRetry: Number((baseCost / 100000).toFixed(1)), AIRecovery: Number((aiCost / 100000).toFixed(1)) },
      ]
    : [];

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
              Experiment Lab
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border border-[var(--gold-border)] bg-[var(--gold-soft)] text-foreground">
              <Info className="w-3 h-3 text-[var(--gold-ink)]" />
              Simulated data
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
            Fixed Retry vs AI Recovery
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Controlled holdout benchmarks comparing static retry schedules against Policy-guarded AI recovery.
          </p>
        </div>

        <GenerateButton
          idleText="Generate Experiment"
          loadingText="Generating..."
          loading={running}
          variant="primary"
          size="md"
          onClick={handleRun}
          className="shrink-0"
        />
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !latest ? (
        <EmptyState
          icon={Beaker}
          title="No experiment runs yet"
          description="Click Run experiment to generate a simulated Fixed Retry vs AI Recovery comparison."
        />
      ) : (
        <StackingDeck baseTop={76} step={14} gap="1.5rem">
          {/* Side-by-Side Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-background rounded-[12px]">
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">FIXED_RETRY Baseline</h2>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-paper border border-border text-muted-foreground">
                  Simulated
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="metric-label">Success Rate</div>
                  <div className="metric-value mt-1">{latest.baselineRecoveryRate}%</div>
                </div>
                <div>
                  <div className="metric-label">Recovered Revenue</div>
                  <div className="metric-value mt-1">{formatCurrency(latest.baselineRevenueRecovered)}</div>
                </div>
                <div>
                  <div className="metric-label">Recovery Cost</div>
                  <div className="font-mono text-sm font-medium mt-1">{formatCurrency(baseCost)}</div>
                </div>
                <div>
                  <div className="metric-label">Attempts</div>
                  <div className="font-mono text-sm font-medium mt-1 tabular-nums">{latest.baselineAttempts.toLocaleString("en-IN")}</div>
                </div>
              </div>
            </div>

            <div className="card p-6 space-y-4 border-[var(--gold-border)] bg-[linear-gradient(180deg,var(--gold-soft),transparent_65%)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">AI_RECOVERY (Revora AI)</h2>
                <StatusChip status="APPROVED" label={`+${latest.incrementalRecoveryRate}% lift`} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="metric-label">Success Rate</div>
                  <div className="metric-value mt-1 text-[var(--gold-ink)]">{latest.recoverOSRecoveryRate}%</div>
                </div>
                <div>
                  <div className="metric-label">Recovered Revenue</div>
                  <div className="metric-value mt-1">{formatCurrency(latest.recoverOSRevenueRecovered)}</div>
                </div>
                <div>
                  <div className="metric-label">Recovery Cost</div>
                  <div className="font-mono text-sm font-medium mt-1">{formatCurrency(aiCost)}</div>
                </div>
                <div>
                  <div className="metric-label">Attempts</div>
                  <div className="font-mono text-sm font-medium mt-1 tabular-nums">{latest.recoverOSAttempts.toLocaleString("en-IN")}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Grouped Bar Chart */}
          <div className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-foreground">{latest.name}</h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Seed #{latest.seed} · Sample {latest.sampleSize} failed payments · <strong>Simulated data</strong>
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--gold-ink)] font-semibold">
                +{formatCurrency(latest.incrementalRevenue)} incremental
              </span>
            </div>
            <Suspense fallback={<Skeleton className="h-[260px]" />}>
              <ExperimentChart data={chartData} />
            </Suspense>
          </div>

          {/* Historical Runs */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3.5 bg-paper border-b border-border text-xs font-semibold">
              Experiment History
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[660px]">
                <thead className="border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Run</th>
                    <th className="px-4 py-3 font-medium">Fixed Retry</th>
                    <th className="px-4 py-3 font-medium">AI Recovery</th>
                    <th className="px-4 py-3 font-medium">Incremental</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                    <th className="px-5 py-3 text-right font-medium">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {runs.map((run) => (
                    <tr key={run.id} className="hover:bg-paper/60 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-foreground">{run.name}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">Seed #{run.seed} · Simulated</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono">{run.baselineRecoveryRate}%</td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-[var(--gold-ink)]">{run.recoverOSRecoveryRate}%</td>
                      <td className="px-4 py-3.5 font-mono">{formatCurrency(run.incrementalRevenue)}</td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground">{formatDateTime(run.completedAt)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/experiments/${run.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-border bg-card hover:border-[var(--gold)] text-[11px] font-medium"
                        >
                          Cases <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </StackingDeck>
      )}
    </div>
  );
}
