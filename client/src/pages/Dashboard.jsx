import { Suspense, lazy, useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  IndianRupee,
  AlertTriangle,
  Percent,
  Zap,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DemoButtons } from "@/components/dashboard/DemoButtons";
import { RecoveryFunnelBar } from "@/components/dashboard/RecoveryFunnelBar";
import { LiveRecoveryFeed } from "@/components/recovery/LiveRecoveryFeed";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { useTheme } from "@/context/ThemeContext";
import { api } from "@/services/api";
import { formatCurrency } from "@/lib/utils";

const DashboardCharts = lazy(() => import("@/components/dashboard/DashboardCharts"));
const HoloCardView = lazy(() => import("@/components/HoloCardView"));
const SilkTrailsBackground = lazy(() => import("@/components/SilkTrailsBackground"));

export function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { showHoloPass } = useTheme();

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (e) {
      setError(e?.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="h-[310px] lg:col-span-6" />
          <Skeleton className="h-[310px] lg:col-span-3" />
          <Skeleton className="h-[310px] lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadData} />;
  }

  if (!stats) {
    return (
      <EmptyState
        title="No metrics yet"
        description="Trigger a simulated payment failure below to populate the recovery pipeline."
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
            AI Agent → Policy Guardian → Executor
          </p>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
            Recovery Overview
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Revenue is marked recovered only after a verified webhook confirmation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/ai-decisions"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border bg-card hover:border-[var(--gold)] text-xs font-medium transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
            Review Decisions
          </Link>
          <GenerateButton
            to="/recoveries"
            idleText="Recoveries"
            loadingText="Opening..."
            variant="primary"
          />
        </div>
      </div>

      {/* Stacking Deck of Dashboard Cards */}
      <StackingDeck baseTop={76} step={12} gap="1.75rem">
        {/* Optional Recovery Pass Holo Card + Demo Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch bg-background rounded-[16px]">
        <div className={showHoloPass ? "lg:col-span-8 relative isolate overflow-hidden flex flex-col justify-between rounded-[16px] border border-[#323231] bg-[#141413] text-white p-5 sm:p-6 gap-5 shadow-lg" : "lg:col-span-12 relative isolate overflow-hidden rounded-[16px] border border-[#323231] bg-[#141413] text-white p-5 sm:p-6 space-y-5 shadow-lg"}>
          <Suspense fallback={null}>
            <SilkTrailsBackground settings={{ calm: 0.18, count: 105, intensity: 2.05 }} />
          </Suspense>
          <div aria-hidden="true" className="absolute inset-0 z-[1] bg-[#141413]/18 pointer-events-none" />

          <div className="relative z-10 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white drop-shadow-sm">Live Pipeline Simulator</h2>
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-[#ffe1d1]">
                Demo Mode
              </span>
            </div>
            <p className="text-xs text-white/80 max-w-2xl drop-shadow-sm">
              Test all three Policy Guardian verdicts end-to-end: autonomous approval with verified webhook, blocked unsafe retry, and manual approval hold.
            </p>
          </div>
          <div className="relative z-10">
            <RecoveryFunnelBar
              darkSurface
              revenueAtRisk={stats.revenueAtRisk}
              revenueRecovered={stats.revenueRecovered}
              recoveryRate={stats.recoveryRate}
              activeRecoveries={stats.activeRecoveries}
              blockedAttempts={stats.blockedAttempts}
              humanEscalations={stats.humanEscalations}
            />
          </div>
          <div className="relative z-10 [&_button]:shadow-md">
            <DemoButtons onDemoTriggered={loadData} />
          </div>
        </div>

        {showHoloPass && (
          <div className="lg:col-span-4 card-paper p-5 flex flex-col items-center justify-center gap-3">
            <div className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
              <span>Recovery Pass</span>
              <Link to="/settings" className="hover:text-foreground underline underline-offset-2">
                Hide in Settings
              </Link>
            </div>
            <Suspense fallback={<Skeleton className="aspect-[5/7] w-full max-w-[230px] rounded-[18px]" />}>
              <HoloCardView
                className="max-w-[230px]"
                text={{
                  eyebrow: "Recovered this month",
                  title: "Revora",
                  subtitle: `${formatCurrency(stats.revenueRecovered)} verified.`,
                  number: `${stats.recoveryRate}/100`,
                }}
              />
            </Suspense>
          </div>
        )}
      </div>

      {/* 5 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 bg-background rounded-[12px] py-1">
        <MetricCard
          label="Total Transactions"
          value={String(stats.totalTransactions ?? stats.recentRecoveries?.length ?? 0)}
          subValue="All tracked payments"
          icon={<Activity className="w-4 h-4" />}
        />
        <MetricCard
          label="Revenue Recovered"
          value={formatCurrency(stats.revenueRecovered)}
          subValue="Verified webhook only"
          icon={<IndianRupee className="w-4 h-4" />}
          highlight
        />
        <MetricCard
          label="Revenue at Risk"
          value={formatCurrency(stats.revenueAtRisk)}
          subValue="Failed & active value"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <MetricCard
          label="Recovery Rate"
          value={`${stats.recoveryRate}%`}
          subValue="Recovered / at risk"
          icon={<Percent className="w-4 h-4" />}
          trend={stats.recoveryRate >= 40 ? "up" : "neutral"}
          trendValue={`${stats.recoveryRate}%`}
        />
        <MetricCard
          label="Active Recoveries"
          value={String(stats.activeRecoveries)}
          subValue={`${stats.blockedAttempts} blocked · ${stats.humanEscalations} escalations`}
          icon={<Zap className="w-4 h-4" />}
        />
      </div>

      {/* Charts */}
      <Suspense
        fallback={
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Skeleton className="h-[310px] lg:col-span-6" />
            <Skeleton className="h-[310px] lg:col-span-3" />
            <Skeleton className="h-[310px] lg:col-span-3" />
          </div>
        }
      >
        <DashboardCharts
          trendSeries={stats.trendSeries || []}
          statusDistribution={stats.statusDistribution || []}
          failureReasons={stats.failureReasons || []}
        />
      </Suspense>

      {/* Live Recovery Feed */}
      <section className="space-y-3 bg-background rounded-[12px] pt-1">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Live Recovery Feed</h2>
            <p className="text-[11px] text-muted-foreground">
              Recent recommendations paired with their Policy Guardian verdicts
            </p>
          </div>
          <Link to="/recoveries" className="text-xs font-medium text-[var(--gold-ink)] hover:underline">
            View all →
          </Link>
        </div>
        <LiveRecoveryFeed recoveries={stats.recentRecoveries || []} />
      </section>
      </StackingDeck>
    </div>
  );
}
