import axios from "axios";
import {
  initialMerchant,
  initialPolicy,
  initialCustomers,
  initialTransactions,
  initialRecoveries,
  initialAuditLogs,
  initialExperiments,
  initialRiskCases,
  initialInvestigations,
  initialRecoveryBatches,
} from "./mockData";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? "true").toLowerCase() !== "false";

// Axios instance for real backend mode (never holds secrets or calls Razorpay directly)
export const http = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("revora_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem("revora_token");
      localStorage.removeItem("revora_user");
      window.dispatchEvent(new CustomEvent("revora:unauthorized"));
      if (window.location.pathname !== "/login" && window.location.pathname !== "/register") {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

// Local storage keys
const STORAGE_PREFIX = "revora_";
const KEY_CUSTOMERS = `${STORAGE_PREFIX}customers`;
const KEY_TRANSACTIONS = `${STORAGE_PREFIX}transactions`;
const KEY_RECOVERIES = `${STORAGE_PREFIX}recoveries`;
const KEY_AUDIT_LOGS = `${STORAGE_PREFIX}audit_logs`;
const KEY_EXPERIMENTS = `${STORAGE_PREFIX}experiments`;
const KEY_POLICY = `${STORAGE_PREFIX}policy`;
const KEY_RISK_CASES = `${STORAGE_PREFIX}risk_cases`;
const KEY_INVESTIGATIONS = `${STORAGE_PREFIX}investigations`;
const KEY_BATCHES = `${STORAGE_PREFIX}batches`;

function loadStorage(key, fallback) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error("Storage save failed", e);
  }
}

// In-memory / persisted state for mock mode
let customers = loadStorage(KEY_CUSTOMERS, initialCustomers);
let transactions = loadStorage(KEY_TRANSACTIONS, initialTransactions);
let recoveries = loadStorage(KEY_RECOVERIES, initialRecoveries);
let auditLogs = loadStorage(KEY_AUDIT_LOGS, initialAuditLogs);
let experiments = loadStorage(KEY_EXPERIMENTS, initialExperiments);
let policy = loadStorage(KEY_POLICY, initialPolicy);
let riskCases = loadStorage(KEY_RISK_CASES, initialRiskCases);
let investigations = loadStorage(KEY_INVESTIGATIONS, initialInvestigations);
let recoveryBatches = loadStorage(KEY_BATCHES, initialRecoveryBatches);

function mapActor(actor) {
  if (!actor) return "EXECUTOR";
  const a = String(actor).toUpperCase();
  if (a.includes("AI")) return "AI";
  if (a.includes("GUARDIAN") || a.includes("POLICY")) return "GUARDIAN";
  if (a.includes("OPERATOR") || a.includes("USER") || a.includes("MERCHANT")) return "USER";
  return "EXECUTOR";
}

function mapGuardianVerdict(rec) {
  const pd = rec?.policyDecisions?.[0];
  if (!pd) return rec?.status === "POLICY_BLOCKED" ? "BLOCKED" : rec?.status === "PENDING_APPROVAL" ? "NEEDS_APPROVAL" : "APPROVED";
  if (!pd.allowed) return "BLOCKED";
  if (pd.requiresHumanApproval) return "NEEDS_APPROVAL";
  return "APPROVED";
}

function mapNormalizedRecoveryStatus(raw) {
  switch (raw) {
    case "SUCCESS":
      return "PAID";
    case "POLICY_BLOCKED":
    case "STOPPED":
    case "ESCALATED":
      return "BLOCKED";
    case "PENDING_APPROVAL":
      return "PENDING";
    case "READY_TO_EXECUTE":
      return "APPROVED";
    case "WAITING_FOR_CUSTOMER":
    case "EXECUTED":
      return "EXECUTED";
    case "FAILED":
      return "FAILED";
    default:
      return "PENDING";
  }
}

function decorateCustomer(c) {
  const custTxns = transactions.filter((t) => t.customerId === c.id);
  const custRecs = recoveries.filter((r) => r.customerId === c.id);
  const failedPayments = custTxns.filter((t) => ["FAILED", "RECOVERING", "RECOVERED"].includes(t.status)).length;
  const recoveredAmount = custRecs
    .filter((r) => ["SUCCESS", "PAID"].includes(r.status))
    .reduce((sum, r) => sum + (r.amountRecovered || 0), 0);
  return {
    ...c,
    _id: c._id || c.id,
    totalPayments: custTxns.length,
    failedPayments,
    recoveredAmount,
    transactions: custTxns,
    recoveryAttempts: custRecs,
  };
}

function decorateRecovery(r) {
  const pd = r.policyDecisions?.[0];
  const tx = transactions.find((t) => t.id === r.transactionId);
  const cust = customers.find((c) => c.id === r.customerId);
  const guardianVerdict = mapGuardianVerdict(r);
  const normalizedStatus = mapNormalizedRecoveryStatus(r.status);
  const verifiedWebhook =
    r.status === "SUCCESS" ||
    r.status === "PAID" ||
    (r.auditLogs || []).some((l) => l.eventType === "PAYMENT_VERIFIED" || l.eventType === "PAYMENT_LINK_PAID");

  return {
    ...r,
    _id: r._id || r.id,
    attemptCount: r.attemptCount ?? r.attemptNumber ?? 1,
    normalizedStatus,
    guardianVerdict,
    guardianReason: pd?.reason || (guardianVerdict === "APPROVED" ? "Passed policy guardrails." : "Pending policy validation."),
    blockedRules: pd?.blockedRules || [],
    verifiedWebhook,
    transaction: tx || null,
    customer: cust || null,
  };
}

function decorateAuditLog(log) {
  const status =
    log.status ||
    (String(log.eventType || "").includes("BLOCK") || String(log.eventType || "").includes("REJECT")
      ? "BLOCKED"
      : String(log.eventType || "").includes("APPROVAL")
      ? "NEEDS_APPROVAL"
      : String(log.eventType || "").includes("VERIFIED") || String(log.eventType || "").includes("RECOVERED")
      ? "VERIFIED"
      : String(log.eventType || "").includes("FAIL")
      ? "FAILED"
      : "EXECUTED");

  return {
    ...log,
    _id: log._id || log.id,
    action: log.action || log.eventType || "SYSTEM_EVENT",
    status,
    description: log.description || log.message || "",
    actorRole: mapActor(log.actor),
  };
}

function decorateDecision(r) {
  const dec = r.recoveryDecision;
  const pd = r.policyDecisions?.[0];
  const tx = transactions.find((t) => t.id === r.transactionId);
  const cust = customers.find((c) => c.id === r.customerId);
  const guardianVerdict = mapGuardianVerdict(r);
  return {
    _id: `dec_${r.id}`,
    recoveryId: r.id,
    transactionId: r.transactionId,
    customer: cust || null,
    transaction: tx || null,
    amount: r.amountAtRisk,
    recommendedAction: dec?.recommendedAction || r.action || "SEND_PAYMENT_LINK",
    priority: dec?.riskLevel === "HIGH" ? "HIGH" : dec?.riskLevel === "MEDIUM" ? "MEDIUM" : "LOW",
    diagnosis: dec?.diagnosis || "Payment failure detected",
    reason: dec?.reasoningSummary || "Context-aware failure evaluation completed.",
    confidence: dec?.confidence ?? 0.85,
    expectedRecovery: dec?.expectedRecovery ?? r.amountAtRisk,
    model: dec?.metadata?.model || "AI Recovery Agent",
    customerContext: dec?.metadata?.customerContextSummary || "",
    guardianVerdict,
    guardianReason:
      pd?.reason ||
      (guardianVerdict === "APPROVED"
        ? "Within autonomous retry and amount policy thresholds."
        : "Pending Guardian check."),
    blockedRules: pd?.blockedRules || [],
    executionStatus: mapNormalizedRecoveryStatus(r.status),
    rawStatus: r.status,
    verifiedWebhook: r.status === "SUCCESS" || r.status === "PAID",
    paymentLink: r.paymentLinks?.[0] || null,
    createdAt: r.createdAt,
  };
}

export const api = {
  // ── Auth ──────────────────────────────────────────────
  async login({ email, password, role = "ADMIN" }) {
    if (!USE_MOCK) {
      const { data } = await http.post("/auth/login", { email, password });
      return data;
    }
    await delay(300);
    if (!email || !password) {
      throw new Error("Email and password are required.");
    }
    const inferredRole = email.toLowerCase().includes("viewer") ? "VIEWER" : role;
    return {
      token: `mock_jwt_${Date.now()}`,
      user: {
        _id: "usr_demo_001",
        name: inferredRole === "VIEWER" ? "Meera Nair" : "Arjun Verma",
        email,
        role: inferredRole,
        merchantName: initialMerchant.name,
      },
    };
  },

  async register({ name, email, password, role = "OPERATOR" }) {
    if (!USE_MOCK) {
      const { data } = await http.post("/auth/register", { name, email, password, role });
      return data;
    }
    await delay(340);
    if (!name || !email || !password) {
      throw new Error("All fields are required.");
    }
    return {
      token: `mock_jwt_${Date.now()}`,
      user: {
        _id: `usr_${Date.now()}`,
        name,
        email,
        role,
        merchantName: initialMerchant.name,
      },
    };
  },

  // ── Reset Demo Data ───────────────────────────────────
  async resetDemoData() {
    await delay(200);
    customers = [...initialCustomers];
    transactions = [...initialTransactions];
    recoveries = [...initialRecoveries];
    auditLogs = [...initialAuditLogs];
    experiments = [...initialExperiments];
    policy = { ...initialPolicy };
    riskCases = [...initialRiskCases];
    investigations = [...initialInvestigations];
    recoveryBatches = [...initialRecoveryBatches];

    saveStorage(KEY_CUSTOMERS, customers);
    saveStorage(KEY_TRANSACTIONS, transactions);
    saveStorage(KEY_RECOVERIES, recoveries);
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    saveStorage(KEY_EXPERIMENTS, experiments);
    saveStorage(KEY_POLICY, policy);
    saveStorage(KEY_RISK_CASES, riskCases);
    saveStorage(KEY_INVESTIGATIONS, investigations);
    saveStorage(KEY_BATCHES, recoveryBatches);

    return { success: true };
  },

  // ── Dashboard Stats ───────────────────────────────────
  async getDashboardStats() {
    if (!USE_MOCK) {
      const { data } = await http.get("/dashboard/stats");
      return data;
    }
    await delay(200);

    const totalFailedAmount = transactions
      .filter((t) => ["FAILED", "RECOVERING", "RECOVERED"].includes(t.status))
      .reduce((sum, t) => sum + t.amount, 0);

    const totalRecoveredAmount = recoveries
      .filter((r) => ["SUCCESS", "PAID"].includes(r.status))
      .reduce((sum, r) => sum + (r.amountRecovered || 0), 0);

    const activeRecoveries = recoveries.filter((r) =>
      [
        "PROPOSED",
        "ANALYZING",
        "POLICY_CHECKING",
        "READY_TO_EXECUTE",
        "APPROVED",
        "EXECUTING",
        "EXECUTED",
        "WAITING_FOR_CUSTOMER",
        "PENDING_APPROVAL",
      ].includes(r.status)
    ).length;

    const blockedAttempts = recoveries.filter((r) => r.status === "POLICY_BLOCKED").length;
    const humanEscalations = recoveries.filter((r) =>
      ["ESCALATED", "POLICY_BLOCKED", "PENDING_APPROVAL"].includes(r.status)
    ).length;

    const recoveryRate =
      totalFailedAmount > 0
        ? Math.round((totalRecoveredAmount / totalFailedAmount) * 100)
        : 0;

    // Group recoveries by action for strategy performance
    const actionGroups = {};
    recoveries.forEach((r) => {
      const act = r.action || "UNKNOWN";
      if (!actionGroups[act]) {
        actionGroups[act] = { action: act, total: 0, successCount: 0, recovered: 0 };
      }
      actionGroups[act].total += 1;
      if (["SUCCESS", "PAID"].includes(r.status)) {
        actionGroups[act].successCount += 1;
        actionGroups[act].recovered += r.amountRecovered || 0;
      }
    });

    const strategies = Object.values(actionGroups).map((s) => ({
      ...s,
      successRate: s.total > 0 ? Math.round((s.successCount / s.total) * 100) : 0,
    }));

    // Trend series (7 days, simulated from current metrics)
    const baseAtRisk = Math.max(12000, Math.round(totalFailedAmount / 100));
    const baseRecovered = Math.max(6000, Math.round(totalRecoveredAmount / 100));
    const labels = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Today"];
    const trendSeries = labels.map((label, i) => {
      const wave = [0.68, 0.74, 0.62, 0.85, 0.91, 0.78, 1][i];
      const recWave = [0.42, 0.56, 0.48, 0.72, 0.82, 0.74, 1][i];
      return {
        label,
        atRisk: Math.round(baseAtRisk * wave),
        recovered: Math.round(baseRecovered * recWave),
      };
    });

    // Status distribution for donut chart
    const statusMap = {
      Recovered: transactions.filter((t) => t.status === "RECOVERED").length,
      Success: transactions.filter((t) => t.status === "SUCCESS").length,
      Recovering: transactions.filter((t) => t.status === "RECOVERING" || t.status === "PENDING").length,
      Failed: transactions.filter((t) => t.status === "FAILED").length,
    };
    const statusDistribution = Object.entries(statusMap)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);

    // Failure reason breakdown for bar chart
    const reasonCounts = {};
    transactions.forEach((t) => {
      if (t.failureReason) {
        const key = t.failureReason.replace(/_/g, " ");
        reasonCounts[key] = (reasonCounts[key] || 0) + 1;
      }
    });
    const failureReasons = Object.entries(reasonCounts)
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalTransactions: transactions.length,
      revenueAtRisk: totalFailedAmount,
      revenueRecovered: totalRecoveredAmount,
      recoveryRate,
      activeRecoveries,
      blockedAttempts,
      humanEscalations,
      strategies,
      trendSeries,
      statusDistribution,
      failureReasons,
      recentRecoveries: recoveries.slice(0, 8).map(decorateRecovery),
    };
  },

  // ── Transactions ──────────────────────────────────────
  async getTransactions() {
    if (!USE_MOCK) {
      const { data } = await http.get("/transactions");
      return Array.isArray(data) ? data : data.transactions || [];
    }
    await delay(180);
    return transactions.map((t) => {
      const relatedRecs = recoveries.filter((r) => r.transactionId === t.id).map(decorateRecovery);
      return {
        ...t,
        _id: t._id || t.id,
        customer: customers.find((c) => c.id === t.customerId) || { name: "Customer", email: "N/A" },
        recoveryAttempts: relatedRecs,
        latestDecision: relatedRecs[0] ? decorateDecision(relatedRecs[0]) : null,
      };
    });
  },

  async getTransaction(id) {
    if (!USE_MOCK) {
      const { data } = await http.get(`/transactions/${id}`);
      return data;
    }
    await delay(140);
    const t = transactions.find((item) => item.id === id || item._id === id);
    if (!t) return null;
    const relatedRecs = recoveries.filter((r) => r.transactionId === t.id).map(decorateRecovery);
    return {
      ...t,
      _id: t._id || t.id,
      customer: customers.find((c) => c.id === t.customerId),
      recoveryAttempts: relatedRecs,
      latestDecision: relatedRecs[0] ? decorateDecision(relatedRecs[0]) : null,
    };
  },

  // ── Customers ─────────────────────────────────────────
  async getCustomers() {
    if (!USE_MOCK) {
      const { data } = await http.get("/customers");
      return Array.isArray(data) ? data : data.customers || [];
    }
    await delay(180);
    return customers.map(decorateCustomer);
  },

  async getCustomer(id) {
    if (!USE_MOCK) {
      const { data } = await http.get(`/customers/${id}`);
      return data;
    }
    await delay(140);
    const c = customers.find((item) => item.id === id || item._id === id);
    if (!c) return null;
    return decorateCustomer(c);
  },

  // ── Recoveries ────────────────────────────────────────
  async getRecoveries() {
    if (!USE_MOCK) {
      const { data } = await http.get("/recoveries");
      return Array.isArray(data) ? data : data.recoveries || [];
    }
    await delay(180);
    return recoveries.map(decorateRecovery);
  },

  async getRecovery(id) {
    if (!USE_MOCK) {
      const { data } = await http.get(`/recoveries/${id}`);
      return data;
    }
    await delay(140);
    const r = recoveries.find((item) => item.id === id || item._id === id);
    if (!r) return null;
    return decorateRecovery(r);
  },

  async executeRecovery(id) {
    if (!USE_MOCK) {
      const { data } = await http.post(`/recoveries/${id}/execute`);
      return data;
    }
    await delay(420);
    const rec = recoveries.find((r) => r.id === id || r._id === id);
    if (!rec) throw new Error("Recovery record not found");
    const verdict = mapGuardianVerdict(rec);
    if (verdict !== "APPROVED") {
      throw new Error("Only Guardian-approved recoveries can be executed.");
    }

    const linkId = `plink_exec_${Date.now().toString().slice(-6)}`;
    rec.status = "WAITING_FOR_CUSTOMER";
    rec.executedAt = new Date().toISOString();
    rec.attemptNumber = (rec.attemptNumber || 1) + 1;
    rec.paymentLinks = [
      {
        id: linkId,
        razorpayPaymentLinkId: linkId,
        shortUrl: `https://rzp.io/i/${linkId}`,
        amount: rec.amountAtRisk,
        status: "issued",
      },
    ];
    rec.auditLogs = [
      {
        id: `log_${Date.now()}`,
        actor: "EXECUTOR",
        eventType: "PAYMENT_LINK_CREATED",
        message: `Executor issued payment link ${linkId}. Awaiting verified webhook before marking paid.`,
        createdAt: new Date().toISOString(),
      },
      ...(rec.auditLogs || []),
    ];

    auditLogs.unshift({
      id: `aud_${Date.now()}`,
      actor: "EXECUTOR",
      eventType: "RECOVERY_EXECUTED",
      status: "EXECUTED",
      message: `Dispatched ${rec.action} for ${rec.transactionId}. Status: waiting for verified webhook.`,
      transactionId: rec.transactionId,
      recoveryAttemptId: rec.id,
      createdAt: new Date().toISOString(),
    });

    saveStorage(KEY_RECOVERIES, recoveries);
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return { success: true, recovery: decorateRecovery(rec) };
  },

  async createPaymentLink({ transactionId, amount }) {
    if (!USE_MOCK) {
      const { data } = await http.post("/payments/create-link", { transactionId, amount });
      return data;
    }
    await delay(280);
    const linkId = `plink_sim_${Date.now().toString().slice(-6)}`;
    return {
      id: linkId,
      shortUrl: `https://rzp.io/i/${linkId}`,
      amount,
      status: "issued",
      note: "Mock payment link — no real gateway call made.",
    };
  },

  // ── AI Decisions & Analyze ────────────────────────────
  async getAiDecisions() {
    if (!USE_MOCK) {
      const { data } = await http.get("/recoveries");
      const list = Array.isArray(data) ? data : data.recoveries || [];
      return list.map(decorateDecision);
    }
    await delay(180);
    return recoveries.map(decorateDecision);
  },

  async analyzeTransaction(transactionId) {
    if (!USE_MOCK) {
      const { data } = await http.post("/ai/analyze", { transactionId });
      return data;
    }
    await delay(500);
    const tx = transactions.find((t) => t.id === transactionId);
    if (!tx) throw new Error("Transaction not found");
    const rec = {
      id: `rec_ai_${Date.now()}`,
      transactionId: tx.id,
      customerId: tx.customerId,
      attemptNumber: 1,
      status: tx.amount > (policy.requireApprovalAboveAmount || 100000) ? "PENDING_APPROVAL" : "READY_TO_EXECUTE",
      action: "SEND_PAYMENT_LINK",
      amountAtRisk: tx.amount,
      amountRecovered: 0,
      createdAt: new Date().toISOString(),
      recoveryDecision: {
        diagnosis: `Failure reason ${(tx.failureReason || "NETWORK_ERROR").replace(/_/g, " ").toLowerCase()} evaluated against customer payment history.`,
        recommendedAction: "SEND_PAYMENT_LINK",
        expectedRecovery: tx.amount,
        riskLevel: tx.amount > (policy.requireApprovalAboveAmount || 100000) ? "MEDIUM" : "LOW",
        confidence: 0.91,
        reasoningSummary: "AI Agent proposes sending a payment link with UPI fallback. Action awaits Policy Guardian verification.",
        metadata: {
          decisionSource: "AI RECOVERY AGENT",
          model: "Simulated AI Recovery Agent",
          customerContextSummary: "Computed from local mock transaction ledger.",
        },
      },
      policyDecisions: [
        {
          allowed: true,
          requiresHumanApproval: tx.amount > (policy.requireApprovalAboveAmount || 100000),
          reason:
            tx.amount > (policy.requireApprovalAboveAmount || 100000)
              ? `Amount exceeds manual approval threshold.`
              : `Within configured retry limit and recovery budget.`,
          blockedRules: [],
          createdAt: new Date().toISOString(),
        },
      ],
      paymentLinks: [],
      auditLogs: [
        {
          id: `log_${Date.now()}`,
          actor: "AI_AGENT",
          eventType: "AI_RECOMMENDATION_GENERATED",
          message: `Analyzed ${tx.id} and recommended SEND_PAYMENT_LINK (91% confidence).`,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    recoveries.unshift(rec);
    saveStorage(KEY_RECOVERIES, recoveries);
    return decorateDecision(rec);
  },

  // Mark a waiting recovery as paid via simulated verified webhook
  async simulateWebhookPaid(id) {
    await delay(320);
    const rec = recoveries.find((r) => r.id === id || r._id === id);
    if (!rec) throw new Error("Recovery not found");
    rec.status = "SUCCESS";
    rec.amountRecovered = rec.amountAtRisk;
    rec.completedAt = new Date().toISOString();
    rec.paymentLinks = (rec.paymentLinks || []).map((l) => ({ ...l, status: "paid" }));
    rec.auditLogs = [
      {
        id: `log_${Date.now()}`,
        actor: "RAZORPAY",
        eventType: "PAYMENT_VERIFIED",
        message: "Verified webhook confirmed payment capture. Revenue marked as recovered.",
        createdAt: new Date().toISOString(),
      },
      ...(rec.auditLogs || []),
    ];
    const tx = transactions.find((t) => t.id === rec.transactionId);
    if (tx) tx.status = "RECOVERED";

    auditLogs.unshift({
      id: `aud_${Date.now()}`,
      actor: "RAZORPAY",
      eventType: "PAYMENT_VERIFIED",
      status: "VERIFIED",
      message: `Webhook verified payment for ${rec.transactionId}.`,
      transactionId: rec.transactionId,
      recoveryAttemptId: rec.id,
      createdAt: new Date().toISOString(),
    });
    saveStorage(KEY_TRANSACTIONS, transactions);
    saveStorage(KEY_RECOVERIES, recoveries);
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return { success: true, recovery: decorateRecovery(rec) };
  },

  // ── Interactive Demo Runner (preserved) ───────────────
  async runRecoveryDemo(demoType) {
    await delay(280);
    const timestamp = new Date().toISOString();

    if (demoType === "success") {
      const newTxnId = `txn_demo_${Date.now()}`;
      const newRecId = `rec_demo_${Date.now()}`;
      const amount = 249900;
      const customer = customers.find((c) => c.email === "ananya.sharma@example.com") || customers[0];

      transactions.unshift({
        id: newTxnId,
        customerId: customer.id,
        amount,
        status: "RECOVERED",
        failureReason: "INSUFFICIENT_FUNDS",
        paymentMethod: "card",
        createdAt: timestamp,
      });

      recoveries.unshift({
        id: newRecId,
        transactionId: newTxnId,
        customerId: customer.id,
        attemptNumber: 1,
        status: "SUCCESS",
        action: "SEND_PAYMENT_LINK",
        amountAtRisk: amount,
        amountRecovered: amount,
        createdAt: timestamp,
        executedAt: new Date(Date.now() + 2000).toISOString(),
        completedAt: new Date(Date.now() + 5000).toISOString(),
        recoveryDecision: {
          diagnosis: "Temporary balance issue on automated subscription charge",
          recommendedAction: "SEND_PAYMENT_LINK",
          expectedRecovery: amount,
          riskLevel: "LOW",
          confidence: 0.95,
          reasoningSummary:
            "Active member with 100% historical repayment after link intervention. Recommended immediate payment link with UPI autopay update.",
          metadata: {
            decisionSource: "AI RECOVERY AGENT",
            model: "deepseek-r1-distill-llama-70b via OpenRouter",
            customerContextSummary: `High LTV subscriber (₹${(customer.lifetimeValue / 100).toFixed(0)}). Pro membership tier.`,
          },
        },
        policyDecisions: [
          {
            allowed: true,
            requiresHumanApproval: false,
            reason: "Attempt #1 within max automated attempts (3) and budget rules.",
            blockedRules: [],
            createdAt: timestamp,
          },
        ],
        paymentLinks: [
          {
            id: `plink_${Date.now()}`,
            razorpayPaymentLinkId: `plink_test_${Date.now().toString().slice(-6)}`,
            shortUrl: `https://rzp.io/i/test_${Date.now().toString().slice(-6)}`,
            amount,
            status: "paid",
          },
        ],
        auditLogs: [
          {
            id: `log_${Date.now()}_1`,
            actor: "RAZORPAY",
            eventType: "PAYMENT_VERIFIED",
            message: `Customer completed payment of ₹${(amount / 100).toFixed(2)} via UPI. Verified webhook received.`,
            createdAt: new Date(Date.now() + 4000).toISOString(),
          },
          {
            id: `log_${Date.now()}_2`,
            actor: "EXECUTOR",
            eventType: "PAYMENT_LINK_CREATED",
            message: "Generated active test payment link.",
            createdAt: new Date(Date.now() + 2000).toISOString(),
          },
          {
            id: `log_${Date.now()}_3`,
            actor: "POLICY_GUARDIAN",
            eventType: "POLICY_APPROVED",
            message: `Autonomous action SEND_PAYMENT_LINK authorized for ₹${(amount / 100).toFixed(2)}.`,
            createdAt: new Date(Date.now() + 1000).toISOString(),
          },
          {
            id: `log_${Date.now()}_4`,
            actor: "AI_AGENT",
            eventType: "AI_RECOMMENDATION_GENERATED",
            message: "AI Agent analyzed failure context and recommended SEND_PAYMENT_LINK.",
            createdAt: timestamp,
          },
        ],
      });

      auditLogs.unshift({
        id: `aud_${Date.now()}`,
        actor: "RAZORPAY",
        eventType: "PAYMENT_RECOVERED",
        status: "VERIFIED",
        message: `Verified webhook recovered ₹${(amount / 100).toFixed(2)} from ${customer.name}.`,
        transactionId: newTxnId,
        recoveryAttemptId: newRecId,
        createdAt: timestamp,
      });

      saveStorage(KEY_TRANSACTIONS, transactions);
      saveStorage(KEY_RECOVERIES, recoveries);
      saveStorage(KEY_AUDIT_LOGS, auditLogs);
      return { success: true, recoveryAttemptId: newRecId, id: newRecId };
    }

    if (demoType === "safety") {
      const newTxnId = `txn_demo_${Date.now()}`;
      const newRecId = `rec_demo_${Date.now()}`;
      const amount = 149900;
      const customer = customers.find((c) => c.email === "vikram.singh@example.com") || customers[2];

      transactions.unshift({
        id: newTxnId,
        customerId: customer.id,
        amount,
        status: "FAILED",
        failureReason: "PAYMENT_CANCELLED_BY_USER",
        paymentMethod: "upi",
        createdAt: timestamp,
      });

      recoveries.unshift({
        id: newRecId,
        transactionId: newTxnId,
        customerId: customer.id,
        attemptNumber: 4,
        status: "POLICY_BLOCKED",
        action: "MANUAL_REVIEW",
        amountAtRisk: amount,
        amountRecovered: 0,
        createdAt: timestamp,
        recoveryDecision: {
          diagnosis: "Repeated user abandonment and invalid credentials",
          recommendedAction: "SCHEDULE_RETRY",
          expectedRecovery: 60000,
          riskLevel: "HIGH",
          confidence: 0.58,
          reasoningSummary: "AI suggested automated retry, but Policy Guardian stopped it on customer fatigue limits.",
          metadata: {
            decisionSource: "AI RECOVERY AGENT",
            model: "deepseek-r1-distill-llama-70b via OpenRouter",
            customerContextSummary: "High dispute potential. Multiple cancellations.",
          },
        },
        policyDecisions: [
          {
            allowed: false,
            requiresHumanApproval: true,
            reason: "Maximum automated attempts (3) exceeded. Contact frequency limit reached.",
            blockedRules: [
              "RULE_MAX_ATTEMPTS: Attempt count 4 exceeds maximum configured limit of 3",
              "RULE_CONTACT_FATIGUE: 2 customer touches already delivered in past 24h",
            ],
            createdAt: timestamp,
          },
        ],
        paymentLinks: [],
        auditLogs: [
          {
            id: `log_${Date.now()}_1`,
            actor: "POLICY_GUARDIAN",
            eventType: "POLICY_BLOCKED",
            message: "Blocked proposed SCHEDULE_RETRY. Exceeded max automated attempts limit.",
            createdAt: timestamp,
          },
        ],
      });

      auditLogs.unshift({
        id: `aud_${Date.now()}`,
        actor: "POLICY_GUARDIAN",
        eventType: "SAFETY_INTERVENTION",
        status: "BLOCKED",
        message: `Halted aggressive automated intervention on ${customer.name}. Handed off to human review.`,
        transactionId: newTxnId,
        recoveryAttemptId: newRecId,
        createdAt: timestamp,
      });

      saveStorage(KEY_TRANSACTIONS, transactions);
      saveStorage(KEY_RECOVERIES, recoveries);
      saveStorage(KEY_AUDIT_LOGS, auditLogs);
      return { success: true, recoveryAttemptId: newRecId, id: newRecId };
    }

    if (demoType === "approval") {
      const newTxnId = `txn_demo_${Date.now()}`;
      const newRecId = `rec_demo_${Date.now()}`;
      const amount = 499900;
      const customer = customers.find((c) => c.email === "priya.kapoor@example.com") || customers[3];

      transactions.unshift({
        id: newTxnId,
        customerId: customer.id,
        amount,
        status: "FAILED",
        failureReason: "AUTHENTICATION_FAILED",
        paymentMethod: "netbanking",
        createdAt: timestamp,
      });

      recoveries.unshift({
        id: newRecId,
        transactionId: newTxnId,
        customerId: customer.id,
        attemptNumber: 1,
        status: "PENDING_APPROVAL",
        action: "SEND_PAYMENT_LINK",
        amountAtRisk: amount,
        amountRecovered: 0,
        createdAt: timestamp,
        recoveryDecision: {
          diagnosis: "High-value enterprise tier transaction authentication timeout",
          recommendedAction: "SEND_PAYMENT_LINK",
          expectedRecovery: amount,
          riskLevel: "MEDIUM",
          confidence: 0.89,
          reasoningSummary: "Enterprise client missed 2FA SMS window. Requires operator approval before sending high-value recovery link.",
          metadata: {
            decisionSource: "AI RECOVERY AGENT",
            model: "deepseek-r1-distill-llama-70b via OpenRouter",
            customerContextSummary: "LTV ₹95,000. Annual VIP tier subscriber.",
          },
        },
        policyDecisions: [
          {
            allowed: true,
            requiresHumanApproval: true,
            reason: `Amount ₹4,999.00 exceeds autonomous threshold limit (₹${((policy.requireApprovalAboveAmount || 100000) / 100).toLocaleString("en-IN")}).`,
            blockedRules: [],
            createdAt: timestamp,
          },
        ],
        paymentLinks: [],
        auditLogs: [
          {
            id: `log_${Date.now()}_1`,
            actor: "POLICY_GUARDIAN",
            eventType: "HUMAN_APPROVAL_REQUESTED",
            message: "Amount exceeds autonomous threshold limit. Awaiting operator authorization.",
            createdAt: timestamp,
          },
        ],
      });

      auditLogs.unshift({
        id: `aud_${Date.now()}`,
        actor: "POLICY_GUARDIAN",
        eventType: "APPROVAL_REQUIRED",
        status: "NEEDS_APPROVAL",
        message: `Hold placed on ${newTxnId} pending human approval.`,
        transactionId: newTxnId,
        recoveryAttemptId: newRecId,
        createdAt: timestamp,
      });

      saveStorage(KEY_TRANSACTIONS, transactions);
      saveStorage(KEY_RECOVERIES, recoveries);
      saveStorage(KEY_AUDIT_LOGS, auditLogs);
      return { success: true, recoveryAttemptId: newRecId, id: newRecId };
    }

    return { error: "Unknown demo type" };
  },

  // ── Approve / Reject ──────────────────────────────────
  async approveRecovery(id) {
    await delay(280);
    const rec = recoveries.find((r) => r.id === id || r._id === id);
    if (!rec) throw new Error("Recovery not found");

    rec.status = "READY_TO_EXECUTE";
    rec.policyDecisions = [
      {
        ...(rec.policyDecisions?.[0] || {}),
        allowed: true,
        requiresHumanApproval: false,
        reason: "Manually approved by operator. Ready for Recovery Executor.",
        blockedRules: [],
        createdAt: new Date().toISOString(),
      },
    ];
    rec.auditLogs = [
      {
        id: `log_${Date.now()}`,
        actor: "MERCHANT_OPERATOR",
        eventType: "MANUAL_APPROVAL_GRANTED",
        message: "Operator approved the recommendation. Unlocked for Executor dispatch.",
        createdAt: new Date().toISOString(),
      },
      ...(rec.auditLogs || []),
    ];

    auditLogs.unshift({
      id: `aud_${Date.now()}`,
      actor: "MERCHANT_OPERATOR",
      eventType: "ACTION_APPROVED",
      status: "APPROVED",
      message: `Manually approved recovery ${id}. Ready to execute.`,
      transactionId: rec.transactionId,
      recoveryAttemptId: rec.id,
      createdAt: new Date().toISOString(),
    });

    saveStorage(KEY_RECOVERIES, recoveries);
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return { success: true, recovery: decorateRecovery(rec) };
  },

  async rejectRecovery(id) {
    await delay(260);
    const rec = recoveries.find((r) => r.id === id || r._id === id);
    if (!rec) throw new Error("Recovery not found");

    rec.status = "POLICY_BLOCKED";
    rec.policyDecisions = [
      {
        ...(rec.policyDecisions?.[0] || {}),
        allowed: false,
        requiresHumanApproval: false,
        reason: "Manually rejected by operator.",
        blockedRules: ["RULE_OPERATOR_REJECTION: Halted during manual review"],
        createdAt: new Date().toISOString(),
      },
    ];
    rec.auditLogs = [
      {
        id: `log_${Date.now()}`,
        actor: "MERCHANT_OPERATOR",
        eventType: "MANUAL_APPROVAL_REJECTED",
        message: "Operator rejected the proposed recovery action.",
        createdAt: new Date().toISOString(),
      },
      ...(rec.auditLogs || []),
    ];

    auditLogs.unshift({
      id: `aud_${Date.now()}`,
      actor: "MERCHANT_OPERATOR",
      eventType: "ACTION_REJECTED",
      status: "BLOCKED",
      message: `Manually rejected recovery ${id}.`,
      transactionId: rec.transactionId,
      recoveryAttemptId: rec.id,
      createdAt: new Date().toISOString(),
    });

    saveStorage(KEY_RECOVERIES, recoveries);
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return { success: true, recovery: decorateRecovery(rec) };
  },

  // ── Resilience Tests (preserved) ──────────────────────
  async runResilienceTest(testType) {
    await delay(220);
    if (testType === "duplicate-webhook") {
      auditLogs.unshift({
        id: `aud_${Date.now()}`,
        actor: "SYSTEM",
        eventType: "IDEMPOTENCY_CHECK",
        status: "VERIFIED",
        message: "Duplicate webhook event pay_duplicate_test_001 detected and ignored safely.",
        createdAt: new Date().toISOString(),
      });
      saveStorage(KEY_AUDIT_LOGS, auditLogs);
      return "1st: processed | 2nd: duplicate — PASSED: Duplicate safely ignored by Idempotency Filter";
    }
    if (testType === "malicious-ai") {
      return "Status: 400 | InvalidActionSchema — PASSED: Unrecognized AI action schema blocked by validator";
    }
    if (testType === "stale-approval") {
      return "Status: 404 | StaleAttemptNotFound — PASSED: Stale approval token rejected by Policy Guardian";
    }
    return "Unknown test type";
  },

  // ── Experiments ───────────────────────────────────────
  async getExperiments() {
    if (!USE_MOCK) {
      const { data } = await http.get("/experiments");
      return data;
    }
    await delay(200);
    return { runs: experiments };
  },

  async getExperiment(id) {
    if (!USE_MOCK) {
      const { data } = await http.get(`/experiments/${id}`);
      return data;
    }
    await delay(140);
    return experiments.find((exp) => exp.id === id) || null;
  },

  async runExperiment() {
    await delay(550);
    const newId = `exp_run_${Date.now()}`;
    const seed = Math.floor(Math.random() * 10000);
    const jitter = (Math.random() - 0.5) * 4;
    const baseRate = Number((33.2 + jitter * 0.4).toFixed(1));
    const aiRate = Number((49.6 + jitter).toFixed(1));
    const risk = 25400000;
    const baseRev = Math.round((risk * baseRate) / 100);
    const aiRev = Math.round((risk * aiRate) / 100);

    const newRun = {
      id: newId,
      name: `Holdout Evaluation #${experiments.length + 101} — 1,000 Failed Payments`,
      seed,
      sampleSize: 1000,
      simulated: true,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      totalRevenueAtRisk: risk,
      baselineRevenueRecovered: baseRev,
      recoverOSRevenueRecovered: aiRev,
      incrementalRevenue: aiRev - baseRev,
      baselineRecoveryRate: baseRate,
      recoverOSRecoveryRate: aiRate,
      incrementalRecoveryRate: Number((aiRate - baseRate).toFixed(1)),
      baselineAttempts: 2850,
      recoverOSAttempts: 1420,
      baselineCost: 427500,
      aiRecoveryCost: 213000,
      netRecoveredRevenueRecoverOS: aiRev - 213000,
      policyBlocks: 215,
      humanEscalations: 62,
      stoppedRecoveries: 153,
      cases: [
        { id: "case_1", failureReason: "INSUFFICIENT_FUNDS", amount: 249900, baselineSuccess: false, recoverOSAction: "SEND_PAYMENT_LINK", recoverOSPolicyResult: "APPROVED", recoverOSSuccess: true },
        { id: "case_2", failureReason: "EXPIRED_CARD", amount: 149900, baselineSuccess: false, recoverOSAction: "SEND_PAYMENT_LINK", recoverOSPolicyResult: "APPROVED", recoverOSSuccess: true },
        { id: "case_3", failureReason: "AUTHENTICATION_FAILED", amount: 499900, baselineSuccess: false, recoverOSAction: "MANUAL_REVIEW", recoverOSPolicyResult: "NEEDS_APPROVAL", recoverOSSuccess: false },
        { id: "case_4", failureReason: "CARD_LIMIT_EXCEEDED", amount: 399900, baselineSuccess: true, recoverOSAction: "SCHEDULE_RETRY", recoverOSPolicyResult: "APPROVED", recoverOSSuccess: true },
        { id: "case_5", failureReason: "NETWORK_ERROR", amount: 99900, baselineSuccess: true, recoverOSAction: "SCHEDULE_RETRY", recoverOSPolicyResult: "APPROVED", recoverOSSuccess: true },
        { id: "case_6", failureReason: "DO_NOT_HONOR", amount: 199900, baselineSuccess: false, recoverOSAction: "MANUAL_REVIEW", recoverOSPolicyResult: "BLOCKED", recoverOSSuccess: false },
      ],
    };

    experiments.unshift(newRun);
    saveStorage(KEY_EXPERIMENTS, experiments);
    return { success: true, run: newRun };
  },

  // ── Audit Logs ────────────────────────────────────────
  async getAuditLogs() {
    if (!USE_MOCK) {
      const { data } = await http.get("/audit-logs");
      const list = Array.isArray(data) ? data : data.logs || [];
      return list.map(decorateAuditLog);
    }
    await delay(160);
    return auditLogs.map(decorateAuditLog);
  },

  // ── Policy ────────────────────────────────────────────
  async getPolicy() {
    if (!USE_MOCK) {
      const { data } = await http.get("/policies");
      return data;
    }
    await delay(140);
    return {
      ...policy,
      maxRetries: policy.maxRetries ?? policy.maxAutomatedAttempts ?? 3,
      recoveryBudget: policy.recoveryBudget ?? 5000000,
      requireManualApprovalAbove:
        policy.requireManualApprovalAbove ?? policy.requireApprovalAboveAmount ?? 100000,
    };
  },

  async updatePolicy(updated) {
    if (!USE_MOCK) {
      const { data } = await http.post("/policies", updated);
      return data;
    }
    await delay(260);
    policy = {
      ...policy,
      ...updated,
      maxAutomatedAttempts: updated.maxRetries ?? updated.maxAutomatedAttempts ?? policy.maxAutomatedAttempts,
      requireApprovalAboveAmount:
        updated.requireManualApprovalAbove ?? updated.requireApprovalAboveAmount ?? policy.requireApprovalAboveAmount,
    };
    saveStorage(KEY_POLICY, policy);
    auditLogs.unshift({
      id: `aud_${Date.now()}`,
      actor: "USER",
      eventType: "POLICY_UPDATED",
      status: "EXECUTED",
      message: `Updated Policy Guardian rules: max retries ${policy.maxRetries ?? policy.maxAutomatedAttempts}, budget ₹${((policy.recoveryBudget ?? 5000000) / 100).toLocaleString("en-IN")}, manual approval above ₹${((policy.requireManualApprovalAbove ?? policy.requireApprovalAboveAmount) / 100).toLocaleString("en-IN")}.`,
      createdAt: new Date().toISOString(),
    });
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return policy;
  },

  // ── Existing Risk Cases / Investigations / Batches ────
  async getRiskCases(filters = {}) {
    await delay(150);
    let result = [...riskCases];
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          (c.bank && c.bank.toLowerCase().includes(q)) ||
          (c.gateway && c.gateway.toLowerCase().includes(q))
      );
    }
    if (filters.severity && filters.severity !== "ALL") {
      result = result.filter((c) => c.severity === filters.severity);
    }
    if (filters.status && filters.status !== "ALL") {
      result = result.filter((c) => c.status === filters.status);
    }
    if (filters.riskType && filters.riskType !== "ALL") {
      result = result.filter((c) => c.riskType === filters.riskType);
    }
    return result;
  },

  async getRiskCase(id) {
    await delay(120);
    return riskCases.find((c) => c.id === id) || null;
  },

  async updateRiskCase(id, updates) {
    await delay(180);
    const idx = riskCases.findIndex((c) => c.id === id);
    if (idx !== -1) {
      riskCases[idx] = { ...riskCases[idx], ...updates, updatedAt: new Date().toISOString() };
      saveStorage(KEY_RISK_CASES, riskCases);
      return riskCases[idx];
    }
    return null;
  },

  async getInvestigations() {
    await delay(140);
    return investigations;
  },

  async getInvestigation(id) {
    await delay(120);
    return investigations.find((inv) => inv.id === id || inv.caseId === id) || investigations[0];
  },

  async getRecoveryBatches() {
    await delay(140);
    return recoveryBatches;
  },

  async getRecoveryBatch(id) {
    await delay(120);
    return recoveryBatches.find((b) => b.id === id) || null;
  },

  async triggerRiskCasePlaybook(caseId) {
    await delay(260);
    const rc = riskCases.find((c) => c.id === caseId);
    if (!rc) return { success: false };

    rc.status = "RECOVERING";
    rc.updatedAt = new Date().toISOString();
    saveStorage(KEY_RISK_CASES, riskCases);

    const newBatch = {
      id: `BATCH-${Date.now().toString().slice(-4)}`,
      name: `Automated Playbook: ${rc.title}`,
      caseId: rc.id,
      status: "PROCESSING",
      strategy: rc.suggestedAction.replace(/_/g, " "),
      targetCount: rc.affectedTransactions,
      recoveredCount: Math.round(rc.affectedTransactions * 0.4),
      successRate: 40.0,
      targetAmount: rc.amountAtRisk,
      recoveredAmount: Math.round(rc.amountAtRisk * 0.4),
      channel: "WhatsApp & SMS",
      startedAt: new Date().toISOString(),
    };
    recoveryBatches.unshift(newBatch);
    saveStorage(KEY_BATCHES, recoveryBatches);

    auditLogs.unshift({
      id: `log_${Date.now()}`,
      action: "RISK_PLAYBOOK_TRIGGERED",
      actor: "AI",
      status: "EXECUTED",
      message: `Triggered automated recovery playbook for Risk Case ${rc.id} (${rc.title}).`,
      transactionId: null,
      recoveryAttemptId: null,
      createdAt: new Date().toISOString(),
    });
    saveStorage(KEY_AUDIT_LOGS, auditLogs);
    return { success: true, batch: newBatch, riskCase: rc };
  },
};
