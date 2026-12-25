import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Play, XCircle, Webhook } from "lucide-react";
import { AiDecisionCard } from "@/components/recovery/AiDecisionCard";
import { PolicyCard } from "@/components/recovery/PolicyCard";
import { ExecutionCard } from "@/components/recovery/ExecutionCard";
import { EmptyState, Skeleton, StatusChip } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { api, USE_MOCK } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, formatDateTime, humanize } from "@/lib/utils";

export function RecoveryDetail() {
  const { id } = useParams();
  const [attemptState, setAttemptState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const { canApprove } = useAuth();
  const { toast } = useToast();

  const loadAttempt = useCallback(async () => {
    try {
      const data = await api.getRecovery(id);
      setAttemptState(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  const runAction = async (type) => {
    setActing(type);
    try {
      if (type === "approve") {
        await api.approveRecovery(id);
        toast({ title: "Approved by operator", description: "Now ready for the Recovery Executor.", variant: "success" });
      } else if (type === "reject") {
        await api.rejectRecovery(id);
        toast({ title: "Rejected", description: "Action blocked and logged in Audit Trail.", variant: "warn" });
      } else if (type === "execute") {
        await api.executeRecovery(id);
        toast({ title: "Link dispatched", description: "Awaiting verified webhook before marking paid.", variant: "success" });
      } else if (type === "webhook") {
        await api.simulateWebhookPaid(id);
        toast({ title: "Verified webhook received", description: "Payment marked as recovered.", variant: "success" });
      }
      await loadAttempt();
    } catch (e) {
      toast({ title: "Action failed", description: e.message, variant: "danger" });
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!attemptState) {
    return (
      <EmptyState
        title="Recovery workflow not found"
        action={
          <Link to="/recoveries" className="text-xs font-medium text-[var(--gold-ink)] hover:underline">
            ← Back to Recoveries
          </Link>
        }
      />
    );
  }

  const transaction = attemptState.transaction || {};
  const customer = attemptState.customer || transaction.customer || { name: "Customer", email: "" };
  const decision = attemptState.recoveryDecision;
  const policy = attemptState.policyDecisions?.[0];
  const paymentLink = attemptState.paymentLinks?.[0];
  const verdict = attemptState.guardianVerdict;
  const isWaitingWebhook = ["EXECUTED", "WAITING_FOR_CUSTOMER"].includes(attemptState.status);
  const canExecuteNow = verdict === "APPROVED" && attemptState.status === "READY_TO_EXECUTE";

  return (
    <div className="space-y-6 pb-10">
      <Link to="/recoveries" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Recoveries
      </Link>

      {/* Stacking Deck Summary + Pipeline + Timeline */}
      <StackingDeck baseTop={76} step={14} gap="1.5rem">
      <div className="card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl text-foreground">{customer.name}</h1>
            <StatusChip status={attemptState.status} />
            <StatusChip status={verdict} label={`Guardian: ${verdict.replace(/_/g, " ")}`} />
          </div>
          <p className="text-xs text-muted-foreground">
            <span className="font-mono">{attemptState.id}</span> · Txn{" "}
            <span className="font-mono">{attemptState.transactionId}</span> ·{" "}
            {humanize(transaction.failureReason || "PAYMENT_FAILURE")} · Attempt #{attemptState.attemptCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xl font-semibold text-foreground mr-2 tabular-nums">
            {formatCurrency(attemptState.amountAtRisk, { decimals: 2 })}
          </span>

          {verdict === "NEEDS_APPROVAL" && canApprove && (
            <>
              <GenerateButton
                idleText="Approve"
                loadingText="Approving..."
                loading={acting === "approve"}
                disabled={!!acting}
                variant="primary"
                onClick={() => runAction("approve")}
              />
              <GenerateButton
                idleText="Reject"
                loadingText="Rejecting..."
                loading={acting === "reject"}
                disabled={!!acting}
                variant="danger"
                showStar={false}
                onClick={() => runAction("reject")}
              />
            </>
          )}

          {canExecuteNow && canApprove && (
            <GenerateButton
              idleText="Execute Action"
              loadingText="Executing..."
              loading={acting === "execute"}
              disabled={!!acting}
              variant="primary"
              onClick={() => runAction("execute")}
            />
          )}

          {USE_MOCK && isWaitingWebhook && (
            <GenerateButton
              idleText="Verify Webhook"
              loadingText="Verifying..."
              loading={acting === "webhook"}
              disabled={!!acting}
              variant="gold"
              onClick={() => runAction("webhook")}
            />
          )}
        </div>
      </div>

      {/* 3-Column Controlled Architecture Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <AiDecisionCard decision={decision} />
        <PolicyCard policy={policy} action={attemptState.action} />
        <ExecutionCard attempt={attemptState} paymentLink={paymentLink} />
      </div>

      {/* Audit Timeline */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 bg-paper border-b border-border text-xs font-semibold">
          Event Audit Timeline
        </div>
        <div className="p-5">
          <div className="border-l border-border pl-5 space-y-4 ml-1.5">
            {(attemptState.auditLogs || []).map((log) => (
              <div key={log.id} className="relative">
                <span className="w-2 h-2 rounded-full bg-[var(--gold)] absolute -left-[24.5px] top-1.5" />
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-muted-foreground">
                  <span className="text-foreground font-semibold">{log.actor}</span>
                  <span>·</span>
                  <span>{log.eventType}</span>
                  <span>·</span>
                  <span>{formatDateTime(log.createdAt)}</span>
                </div>
                <p className="text-xs text-foreground mt-0.5 leading-relaxed">{log.message}</p>
              </div>
            ))}
            {(!attemptState.auditLogs || attemptState.auditLogs.length === 0) && (
              <p className="text-xs text-muted-foreground">No events recorded yet.</p>
            )}
          </div>
        </div>
      </div>
      </StackingDeck>
    </div>
  );
}
