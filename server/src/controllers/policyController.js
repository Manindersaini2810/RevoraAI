import { MerchantPolicy } from "../models/MerchantPolicy.js";
import { AuditLog } from "../models/AuditLog.js";

function formatPolicy(policy) {
  return {
    ...policy,
    maxRetries: policy.maxAutomatedAttempts,
    requireManualApprovalAbove: policy.requireApprovalAboveAmount,
    recoveryBudget: policy.maxAutonomousAmount,
  };
}

export const getPolicy = async (req, res, next) => {
  try {
    let policy = await MerchantPolicy.findOne({ merchantId: req.merchantId }).lean();

    if (!policy) {
      const created = await MerchantPolicy.create({
        policyId: `pol_${req.merchantId}`,
        merchantId: req.merchantId,
      });
      policy = created.toObject(); // strip Mongoose doc internals before spreading
    }

    res.json({ success: true, policy: formatPolicy(policy) });
  } catch (err) {
    next(err);
  }
};

export const updatePolicy = async (req, res, next) => {
  try {
    // Allowlist fields explicitly (never Object.assign(policy, req.body) — mass assignment risk!)
    const {
      maxAutomatedAttempts,
      maxRetries,
      maxAutonomousAmount,
      recoveryBudget,
      maxContactsPer24Hours,
      allowPaymentLinks,
      allowAutomatedRetry,
      requireApprovalAboveAmount,
      requireManualApprovalAbove,
      isActive,
    } = req.body;

    const updates = {};

    const attempts = maxAutomatedAttempts ?? maxRetries;
    if (attempts !== undefined) updates.maxAutomatedAttempts = Number(attempts);

    const budget = maxAutonomousAmount ?? recoveryBudget;
    if (budget !== undefined) updates.maxAutonomousAmount = Number(budget);

    const approvalLimit = requireApprovalAboveAmount ?? requireManualApprovalAbove;
    if (approvalLimit !== undefined) updates.requireApprovalAboveAmount = Number(approvalLimit);

    if (maxContactsPer24Hours !== undefined) updates.maxContactsPer24Hours = Number(maxContactsPer24Hours);
    if (allowPaymentLinks !== undefined) updates.allowPaymentLinks = Boolean(allowPaymentLinks);
    if (allowAutomatedRetry !== undefined) updates.allowAutomatedRetry = Boolean(allowAutomatedRetry);
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    const policy = await MerchantPolicy.findOneAndUpdate(
      { merchantId: req.merchantId },
      {
        $set: updates,
        $setOnInsert: { policyId: `pol_${req.merchantId}`, merchantId: req.merchantId },
      },
      { new: true, upsert: true }
    ).lean();

    await AuditLog.create({
      logId: `log_${Date.now()}`,
      merchantId: req.merchantId,
      eventType: "POLICY_UPDATED",
      actor: "MERCHANT",
      message: `Updated guardrails: maxRetries=${policy.maxAutomatedAttempts}, approvalAbove=₹${(policy.requireApprovalAboveAmount / 100).toLocaleString("en-IN")}.`,
      metadata: updates,
    });

    res.json({
      success: true,
      message: "Policy Guardian configuration updated.",
      policy: formatPolicy(policy),
    });
  } catch (err) {
    next(err);
  }
};