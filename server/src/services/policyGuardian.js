export function evaluatePolicy({
    policy,
    action,
    amountAtRisk, // integer paise (Rs 1,000 = 100000)
    attemptNumber = 1,
    contactsLast24h = 0,
}){
    const blockedRules = [];
    let requiresHumanApproval = false;
    const approvalReasons = [];

    // Fail closed : never approve if policy is missing or disabled
    if( !policy || ! policy.isActive){
        return {
            allowed : false,
            verdict : "BLOCKED",
            requiresHumanApproval: false,
            reason : "Merchant recovery policy is inactive or missing.",
            blockedRules : ["RULE_POLICY_INACTIVE: Automated recovery is disabled"],
        };
    }

    if( attemptNumber > policy.maxAutomatedAttempts){
        blockedRules.push(
            `RULE_MAX_ATTEMPTS: Attempt #${attemptNumber} exceeds limit of ${policy.maxAutomatedAttempts}`
        );
    }

    //>= because sending another message would exceed the 24h cap
    if(contactsLast24h >= policy.maxContactsPer24Hours){
        blockedRules.push(
            `RULE_CONTACT_FATIGUE: ${contactsLast24h} contacts already sent in last 24h (limit ${policy.maxContactsPer24Hours})`
        );
    }

    const isPaymentLinkAction = 
      action === "SEND_PAYMENT_LINK" || action === "CREATE_PAYMENT_LINK";
    
    const isRetryAction =
     action === "RETRY_PAYMENT" ||
     action === "SCHEDULE_RETRY" ||
     action === "IMMEDIATE_RETRY";
    
    if( isPaymentLinkAction && !policy.allowPaymentLinks){
        blockedRules.push("RULE_LINKS_DISABLED: Payment links are turned off in policy");
    }
    if (isRetryAction && !policy.allowAutomatedRetry){
        blockedRules.push("RULE_RETRIES_DISABLED: Automated retries are turned off in policy");
    }

    if(action === "ESCALATE_TO_HUMAN"){
        requiresHumanApproval = true;
        approvalReasons.push("AI Recovery Agent flagged this case for manual review.");
    }

    if(amountAtRisk > policy.requireApprovalAboveAmount){
        requiresHumanApproval = true;
        approvalReasons.push(
            `Amount ₹${(amountAtRisk/ 100).toLocaleString("en-IN")} exceeds manual approval threshold of ₹${(policy.requireApprovalAboveAmount/ 100).toLocaleString("en-IN")}.`
        );
    }

    //Hard blocks always override manual approval
    if( blockedRules.length > 0){
        return {
            allowed: false,
            verdict: "BLOCKED",
            requiresHumanApproval: false,
            reason: blockedRules[0],
            blockedRules,
        };
    }

    if (requiresHumanApproval){
        return {
            allowed : true,
            verdict: "NEEDS_APPROVAL",
            requiresHumanApproval: true,
            reason: approvalReasons.join(" "),
            blockedRules: [],
        };
    }

    return {
        allowed : true,
        verdict : "APPROVED",
        requiresHumanApproval: false,
        reason: `Attempt #${attemptNumber} within max retries (${policy.maxAutomatedAttempts}) and amount threshold.`,
        blockedRules: [],
    };
}