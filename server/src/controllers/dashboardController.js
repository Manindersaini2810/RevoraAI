import { Transaction } from "../models/Transaction.js";
import { RecoveryAttempt } from "../models/RecoveryAttempt.js";
import { PolicyDecision } from "../models/PolicyDecision.js";

const ACTIVE_STATUSES =[
  "PROPOSED",
  "ANALYZING",
  "POLICY_CHECKING",
  "POLICY_APPROVED",
  "READY_TO_EXECUTE",
  "EXECUTING",
  "EXECUTED",
  "WAITING_FOR_CUSTOMER",
  "PENDING_APPROVAL",
];

function formatRecentRecovery(attempt, decision){
  let guardianVerdict = "APPROVED";
  if (decision && !decision.allowed) guardianVerdict= "BLOCKED";
  else if (decision?.requiresHumanApproval || attempt.status === "PENDING_APPROVAL"){
    guardianVerdict = "NEEDS_APPROVAL";
  }
  else if(attempt.status === "POLICY_BLOCKED"){
    guardianVerdict = "BLOCKED";
  }

  return {
    ...attempt,
    _id: attempt.recoveryId,
    id: attempt.recoveryId,
    attemptCount: attempt.attemptNumber ?? 1,
    guardianVerdict,
    guardianReason: decision?.reason || "Pending policy validation.",
    verifiedWebhook: attempt.status === "SUCCESS",
  };
}

export const getDashboardStats = async (req, res, next)=>{
  try{
    // Scope every query to the logged-in merchant (tenant, isolation)
    const merchantFilter = { merchantId: req.merchantId };

    //Run independent reads in parallel; .lean() skips Mongoose hydration overhead
    const [transactions, recoveries] = await Promise.all([
      Transaction.find(merchantFilter).lean(),
      RecoveryAttempt.find(merchantFilter).sort({ createdAt: -1}).lean(),
    ]);

    const revenueAtRisk = transactions
    .filter((t)=> ["FAILED", "RECOVERING", "RECOVERED"].includes(t.status))
    .reduce((sum, t) => sum + (t.amount || 0), 0);

    const revenueRecovered = recoveries
    .filter((r) => r.status === "SUCCESS")
    .reduce((sum, r) => sum + (r.amountRecovered || 0), 0);

    const recoveryRate = revenueAtRisk > 0 ? Math.round((revenueRecovered / revenueAtRisk) * 100) : 0;

    const activeRecoveries = recoveries.filter(
      (r)=> ACTIVE_STATUSES.includes(r.status)
    ).length;

    const blockedAttempts = recoveries.filter((r) => r.status === "POLICY_BLOCKED").length;

    const humanEscalations = recoveries.filter((r) => ["ESCALATED", "POLICY_BLOCKED", "PENDING_APPROVAL"].includes(r.status)).length;

    const actionMap = {};
    for(const r of recoveries) {
      const key = r.action || "UNKNOWN";
      if (!actionMap[key]){
        actionMap[key] = { action: key, total: 0, successCount: 0, recovered: 0};
      }
      actionMap[key].total += 1;
      if (r.status === "SUCCESS"){
        actionMap[key].successCount += 1;
        actionMap[key].recovered += r.amountRecovered || 0;
      }
    }

    const strategies = Object.values(actionMap).map((s) => ({
      ...s,
      successRate: s.total > 0 ? Math.round((s.successCount / s.total) * 100): 0,
    }));

    const statusCounts = {
      Recovered: transactions.filter((t) => t.status === "RECOVERED").length,
      Success: transactions.filter((t) => t.status === "SUCCESS").length,
      Recovering: transactions.filter( (t) => ["RECOVERING", "PENDING"].includes(t.status)).length,
      Failed: transactions.filter((t) => t.status === "FAILED").length,
    };

    const statusDistribution = Object.entries( statusCounts)
     .map(([name, value]) => ({ name, value}))
     .filter((item) => item.value > 0);

    const reasonCounts = {};
    for (const t of transactions){
      if (!t.failureReason || t.failureReason === "UNKNOWN") continue;
      const label = t.failureReason.replace(/_/g, " ");
      reasonCounts[label] = (reasonCounts[label] || 0) + 1;
    }

    const failureReasons = Object.entries(reasonCounts)
     .map(([reason, count]) => ({reason, count}))
     .sort( (a, b) => b.count - a.count);

    // Pre-seed 7 daily buckets so the chart never has missing dates
    const trendBuckets = {};
    for( let i = 6; i >= 0; i--){
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const label = i === 0 ? "Today" : dayKey.slice(5);
      trendBuckets[dayKey] = {label, atRisk : 0, recovered: 0};
    }

    for (const t of transactions) {
      const dayKey = new Date(t.createdAt).toISOString().slice(0, 10);
      if (trendBuckets[dayKey] && ["FAILED", "RECOVERING", "RECOVERED"].includes(t.status)) {
        trendBuckets[dayKey].atRisk += Math.round((t.amount || 0) / 100);
      }
    }

    for (const r of recoveries) {
      if (r.status !== "SUCCESS") continue;
      const dayKey = new Date(r.completedAt || r.createdAt).toISOString().slice(0, 10);
      if (trendBuckets[dayKey]) {
        trendBuckets[dayKey].recovered += Math.round((r.amountRecovered || 0) / 100);
      }
    }

    const trendSeries = Object.values(trendBuckets);

    // Batch-fetch PolicyDecisions in one query (avoids N+1 loop queries)
    const recentRaw = recoveries.slice(0, 8);
    const recentIds = recentRaw.map((r) => r.recoveryId);
    const decisions = await PolicyDecision.find({
      recoveryAttemptId: { $in: recentIds },
    }).lean();

    const decisionByAttempt = new Map(
      decisions.map((d) => [d.recoveryAttemptId, d])
    );

    const recentRecoveries = recentRaw.map((r) =>
      formatRecentRecovery(r, decisionByAttempt.get(r.recoveryId))
    );

    res.json({
      totalTransactions: transactions.length,
      revenueAtRisk,
      revenueRecovered,
      recoveryRate,
      activeRecoveries,
      blockedAttempts,
      humanEscalations,
      strategies,
      trendSeries,
      statusDistribution,
      failureReasons,
      recentRecoveries,
    });
  } 
  catch (err) {
    next(err);
  }
};