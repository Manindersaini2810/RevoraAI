import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, Save, RotateCcw, Loader2, Sun, Moon, Sparkles } from "lucide-react";
import { api } from "@/services/api";
import { ErrorState, Skeleton } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export function Settings() {
  const [form, setForm] = useState({
    maxRetries: 3,
    recoveryBudgetRupees: 50000,
    manualApprovalAboveRupees: 1000,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [validationError, setValidationError] = useState(null);

  const { isDark, toggleTheme, showHoloPass, setShowHoloPass } = useTheme();
  const { canEditPolicy, user } = useAuth();
  const { toast } = useToast();

  const load = useCallback(async () => {
    setError(null);
    try {
      const p = await api.getPolicy();
      setForm({
        maxRetries: Number(p.maxRetries ?? p.maxAutomatedAttempts ?? 3),
        recoveryBudgetRupees: Math.round(Number(p.recoveryBudget ?? 5000000) / 100),
        manualApprovalAboveRupees: Math.round(
          Number(p.requireManualApprovalAbove ?? p.requireApprovalAboveAmount ?? 100000) / 100
        ),
      });
    } catch (e) {
      setError(e?.message || "Failed to load policy settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setValidationError(null);

    if (form.maxRetries < 1 || form.maxRetries > 10) {
      setValidationError("Max retries must be between 1 and 10.");
      return;
    }
    if (form.recoveryBudgetRupees < 500) {
      setValidationError("Recovery budget must be at least ₹500.");
      return;
    }
    if (form.manualApprovalAboveRupees < 100) {
      setValidationError("Manual approval threshold must be at least ₹100.");
      return;
    }

    setSaving(true);
    try {
      await api.updatePolicy({
        maxRetries: Number(form.maxRetries),
        maxAutomatedAttempts: Number(form.maxRetries),
        recoveryBudget: Number(form.recoveryBudgetRupees) * 100,
        requireManualApprovalAbove: Number(form.manualApprovalAboveRupees) * 100,
        requireApprovalAboveAmount: Number(form.manualApprovalAboveRupees) * 100,
      });
      toast({
        title: "Policy Guardian updated",
        description: "New guardrails apply to all subsequent AI recommendations.",
        variant: "success",
      });
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Reset all seeded mock transactions, recoveries, audit logs, and policy rules?")) {
      return;
    }
    setResetting(true);
    try {
      await api.resetDemoData();
      toast({ title: "Demo data reset", description: "Reloading seeded workspace...", variant: "success" });
      setTimeout(() => window.location.reload(), 450);
    } catch (err) {
      toast({ title: "Reset failed", description: err.message, variant: "danger" });
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Skeleton className="h-16" />
        <Skeleton className="h-72" />
        <Skeleton className="h-44" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <div className="space-y-6 max-w-3xl pb-12">
      <div className="border-b border-border pb-5">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
          Governance &amp; Preferences
        </p>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-foreground mt-1">
          Settings &amp; Policies
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Configure Policy Guardian hard limits and workspace display preferences.
        </p>
      </div>

      <StackingDeck baseTop={76} step={14} gap="1.5rem">
      {/* Policy Guardian Form */}
      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--gold-ink)]" />
            <h2 className="text-sm font-semibold">Policy Guardian Rules</h2>
          </div>
          {!canEditPolicy && (
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-paper border border-border text-muted-foreground">
              Read-only ({user?.role})
            </span>
          )}
        </div>

        {validationError && (
          <div role="alert" className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger)]">
            {validationError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="max-retries" className="text-xs font-medium text-foreground">
              Max Automated Retries
            </label>
            <input
              id="max-retries"
              type="number"
              min={1}
              max={10}
              disabled={!canEditPolicy}
              value={form.maxRetries}
              onChange={(e) => setForm((f) => ({ ...f, maxRetries: Number(e.target.value) }))}
              className="w-full h-10 px-3 rounded-[10px] border border-input bg-background font-mono text-sm disabled:opacity-60"
            />
            <p className="text-[11px] text-muted-foreground">Blocks retry loops (1–10)</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recovery-budget" className="text-xs font-medium text-foreground">
              Recovery Budget (₹)
            </label>
            <input
              id="recovery-budget"
              type="number"
              min={500}
              step={500}
              disabled={!canEditPolicy}
              value={form.recoveryBudgetRupees}
              onChange={(e) => setForm((f) => ({ ...f, recoveryBudgetRupees: Number(e.target.value) }))}
              className="w-full h-10 px-3 rounded-[10px] border border-input bg-background font-mono text-sm disabled:opacity-60"
            />
            <p className="text-[11px] text-muted-foreground">Monthly autonomous ceiling</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="approval-threshold" className="text-xs font-medium text-foreground">
              Manual Approval Above (₹)
            </label>
            <input
              id="approval-threshold"
              type="number"
              min={100}
              step={100}
              disabled={!canEditPolicy}
              value={form.manualApprovalAboveRupees}
              onChange={(e) =>
                setForm((f) => ({ ...f, manualApprovalAboveRupees: Number(e.target.value) }))
              }
              className="w-full h-10 px-3 rounded-[10px] border border-input bg-background font-mono text-sm disabled:opacity-60"
            />
            <p className="text-[11px] text-muted-foreground">Routes to operator review</p>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <GenerateButton
            type="submit"
            idleText="Save Policy"
            loadingText="Saving Policy..."
            loading={saving}
            disabled={!canEditPolicy || saving}
            variant="primary"
          />
        </div>
      </form>

      {/* Appearance & Holo Card Toggle */}
      <div className="card divide-y divide-border overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isDark ? <Moon className="w-4 h-4 text-[var(--gold-ink)]" /> : <Sun className="w-4 h-4 text-[var(--gold-ink)]" />}
            <div>
              <div className="text-sm font-medium text-foreground">Color Theme</div>
              <div className="text-xs text-muted-foreground">
                Switch between light plaster (#F7F7F4) and obsidian dark theme.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            role="switch"
            aria-checked={isDark}
            aria-label="Toggle dark theme"
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
              isDark ? "bg-[var(--gold)]" : "bg-border"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                isDark ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-[var(--gold-ink)]" />
            <div>
              <div className="text-sm font-medium text-foreground">Dashboard Recovery Pass (Holo Card)</div>
              <div className="text-xs text-muted-foreground">
                Show the WebGL2 gold foil pass at the top of the Dashboard. Default on desktop, off on mobile.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowHoloPass(!showHoloPass)}
            role="switch"
            aria-checked={showHoloPass}
            aria-label="Toggle Recovery Pass holo card on Dashboard"
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
              showHoloPass ? "bg-[var(--gold)]" : "bg-border"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                showHoloPass ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Reset Demo Data */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[var(--status-warn-border)]">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Reset Seeded Mock Dataset</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Restore deterministic customers, failed transactions, audit trail, and experiments.
          </p>
        </div>
        <GenerateButton
          idleText="Reset Demo Data"
          loadingText="Resetting..."
          loading={resetting}
          variant="outline"
          onClick={handleReset}
          className="shrink-0"
        />
      </div>
      </StackingDeck>
    </div>
  );
}
