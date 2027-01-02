import { RecoveryAttempt } from "../models/RecoveryAttempt.js";
import { RecoveryDecision } from "../models/RecoveryDecision.js";
import { PolicyDecision } from "../models/PolicyDecision.js";
import { PaymentLink } from "../models/PaymentLink.js";
import { AuditLog } from "../models/AuditLog.js";

// 1. getRecoveries - list + filter scoped to merchant
export const getRecoveries = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { merchantId: req.merchantId };

    if (status && status !== "ALL") {
      query.status = status;
    }

    const recoveries = await RecoveryAttempt.find(query).sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: recoveries.length, recoveries });
  } 
  catch (err) {
    next(err);
  }
};

//2. getRecoveryById - detail page join across 3 collections in parallel
export const getRecoveryById = async (req, res, next) => {
  try {
    const recovery = await RecoveryAttempt.findOne({ recoveryId: req.params.id , merchantId: req.merchantId }).lean();
    
    if (!recovery) {
      return res.status(404).json({ 
        success: false, 
        message: "Recovery attempt not found",
      });
    }

    const [aiDecision, policyDecision, paymentLink] = await Promise.all([
      RecoveryDecision.findOne({ recoveryAttemptId: recovery.recoveryId }).lean(),
      PolicyDecision.findOne({ recoveryAttemptId: recovery.recoveryId }).lean(),
      PaymentLink.findOne({ recoveryAttemptId: recovery.recoveryId }).lean(),
    ]);

    res.json({
      success: true,
      recovery,
      aiDecision,
      policyDecision,
      paymentLink,
    });
  } 
  catch (err) {
    next(err);
  }
};


//3. approveRecovery - atomic PENDING_APPROVAL-> READY_TO_EXECUTE( never marks SUCCESS here!)
export const approveRecovery = async (req, res, next) => {
  try {
    // Atomic check-and-update prevents double approval under concurrent requests( RACE condition)
    const recovery = await RecoveryAttempt.findOneAndUpdate(
      { 
        recoveryId: req.params.id,
        merchantId: req.merchantId,
        status: "PENDING_APPROVAL",
      },
      {
        $set: { status: "READY_TO_EXECUTE"}
      },
      { new: true }
    );

    if (!recovery) {
      return res.status(409).json({ 
        success: false, 
        message: "Recovery attempt not found or already processed (stale approval).", 
      });
    }

    await PolicyDecision.findOneAndUpdate(
      { recoveryAttemptId: recovery.recoveryId },
      {
        $set: {
          allowed: true,
          requiresHumanApproval: false,
          reason: `Manually approved by ${req.user?.email || "operator"}. Ready for Executor.`,
          blockedRules: [],
        },
      }
    );

    await AuditLog.create({
      logId: `log_${Date.now()}`,
      merchantId: recovery.merchantId,
      transactionId: recovery.transactionId,
      recoveryAttemptId: recovery.recoveryId,
      eventType: "HUMAN_APPROVAL_GRANTED",
      actor: "MERCHANT",
      message: `Manual approval granted for ${recovery.recoveryId}. Unlocked for Executor.`,
    });

    res.json({ 
      success: true, 
      message: "Recovery approved. Ready to execute.", 
      recovery,
    });
  } 
  catch (err) {
    next(err);
  }
};


//4. rejectRecovery- atomic PENDING_APPROVAL -> POLICY_BLOCKED + sync POLICY DECISION
export const rejectRecovery = async (req, res, next) => {
  try {
    const recovery = await RecoveryAttempt.findOneAndUpdate(
      { 
        recoveryId: req.params.id,
        merchantId: req.merchantId,
        status: "PENDING_APPROVAL", 
      },
      { $set: { status: "POLICY_BLOCKED"} },
      { new : true }
    );

    if (!recovery) {
      return res.status(409).json({ 
        success: false, 
        message: "Recovery not found or already processed.", 
      });
    }

    //Keep PolicyDecision in sync so Dashboard verdict matches recovery status
    await PolicyDecision.findOneAndUpdate(
      { recoveryAttemptId: recovery.recoveryId },
      {
        $set: {
          allowed: false,
          requiresHumanApproval: false,
          reason: "Manually rejected by operator.",
          blockedRules: ["RULE_OPERATOR_REJECTION: Halted during manual review"],
        },
      }
    );

    await AuditLog.create({
      logId: `log_${Date.now()}`,
      merchantId: recovery.merchantId,
      transactionId: recovery.transactionId,
      recoveryAttemptId: recovery.recoveryId,
      eventType: "HUMAN_APPROVAL_REJECTED",
      actor: "MERCHANT",
      message: `Manual rejection for recovery ${recovery.recoveryId}. Operation halted.`,
    });

    res.json({ 
      success: true, 
      message: "Recovery rejected and blocked.", 
      recovery 
    });
  } 
  catch (err) {
    next(err);
  }
};


// 5. executeRecovery — atomic gate: only Guardian-approved items enter WAITING_FOR_CUSTOMER
export const executeRecovery = async (req, res, next) => {
  try {
    const recovery = await RecoveryAttempt.findOneAndUpdate(
      {
        recoveryId: req.params.id,
        merchantId: req.merchantId,
        status: { $in: ["READY_TO_EXECUTE", "POLICY_APPROVED"] },
      },
      {
        $set: {
          status: "WAITING_FOR_CUSTOMER",
          executedAt: new Date(),
        },
        $inc: { attemptNumber: 1 },
      },
      { new: true }
    );

    if (!recovery) {
      return res.status(409).json({
        success: false,
        message: "Only Guardian-approved recoveries (READY_TO_EXECUTE) can be executed.",
      });
    }

    // Placeholder link until Razorpay Test Mode SDK is wired in v2
    const linkId = `plink_${Date.now()}`;
    const paymentLink = await PaymentLink.create({
      linkId,
      transactionId: recovery.transactionId,
      recoveryAttemptId: recovery.recoveryId,
      razorpayPaymentLinkId: linkId,
      amount: recovery.amountAtRisk,
      status: "CREATED",
      shortUrl: `https://rzp.io/i/${linkId}`,
    });

    await AuditLog.create({
      logId: `log_${Date.now()}`,
      merchantId: recovery.merchantId,
      transactionId: recovery.transactionId,
      recoveryAttemptId: recovery.recoveryId,
      eventType: "PAYMENT_LINK_CREATED",
      actor: "RECOVERY_EXECUTOR",
      message: `Dispatched ${recovery.action} (${linkId}). Awaiting verified webhook before marking paid.`,
    });

    res.json({
      success: true,
      message: "Recovery executed. Waiting for verified payment webhook.",
      recovery,
      paymentLink,
    });
  } 
  catch (err) {
    next(err);
  }
};
