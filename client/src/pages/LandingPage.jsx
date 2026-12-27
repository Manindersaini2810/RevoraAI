import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BrainCircuit,
  ShieldCheck,
  Send,
  Webhook,
  Check,
  ChevronDown,
  TrendingUp,
  IndianRupee,
  Activity,
} from "lucide-react";
import { PillNav } from "@/components/layout/PillNav";
import { RevoraLogo } from "@/components/ui/RevoraLogo";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { AiDecisionCard } from "@/components/recovery/AiDecisionCard";
import { PolicyCard } from "@/components/recovery/PolicyCard";
import { StatusChip, Skeleton } from "@/components/ui/Primitives";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { StackingDeck } from "@/components/ui/StackingDeck";
import { InteractiveCard } from "@/components/ui/InteractiveCard";
import { DetailModal } from "@/components/ui/DetailModal";
import { buildStepCardSvg } from "@/components/landing/stepCardSvg";

const HoloCardView = lazy(() => import("@/components/HoloCardView"));
const CircularGallery = lazy(() => import("@/components/landing/CircularGallery"));
const SilkTrailsBackground = lazy(() => import("@/components/SilkTrailsBackground"));

const LANDING_NAV = [
  { label: "Product", href: "#product" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
  { label: "Login", href: "/login" },
];

const PIPELINE_ROWS = [
  {
    key: "detect",
    index: "01",
    title: "Detect",
    tag: "WEBHOOK INGEST",
    detail: "Every failed payment event is captured with decline code, rail, issuer bank, and customer context.",
  },
  {
    key: "decide",
    index: "02",
    title: "Decide",
    tag: "AI RECOVERY AGENT",
    detail: "Scores recoverability and recommends the least-intrusive action with confidence and reasoning. Never executes directly.",
  },
  {
    key: "guard",
    index: "03",
    title: "Guard",
    tag: "POLICY GUARDIAN",
    detail: "Deterministic rules verify retry ceilings, recovery budget, and approval thresholds before anything leaves your system.",
  },
  {
    key: "execute",
    index: "04",
    title: "Execute",
    tag: "VERIFIED EXECUTOR",
    detail: "Sends approved payment links or scheduled retries. Revenue is counted only after a verified webhook arrives.",
  },
];

const GALLERY_STEPS = [
  {
    step: "01",
    title: "Detect Failure",
    subtitle: "Gateway event & decline reason",
    detail: "payment.failed -> indexed",
    badge: "DETECT",
  },
  {
    step: "02",
    title: "Analyse Reason",
    subtitle: "Liquidity, expiry, OTP, or bank",
    detail: "context + LTV evaluated",
    badge: "CONTEXT",
  },
  {
    step: "03",
    title: "AI Recommends",
    subtitle: "Best action with confidence",
    detail: "never executes directly",
    badge: "AI AGENT",
  },
  {
    step: "04",
    title: "Guardian Checks",
    subtitle: "APPROVED | BLOCKED | REVIEW",
    detail: "retry & budget guardrails",
    badge: "GUARDIAN",
  },
  {
    step: "05",
    title: "Executor Acts",
    subtitle: "Link, retry, or human queue",
    detail: "idempotent dispatch",
    badge: "EXECUTOR",
  },
  {
    step: "06",
    title: "Webhook Verified",
    subtitle: "Real capture confirms recovery",
    detail: "status -> RECOVERED",
    badge: "VERIFIED",
  },
].map((s) => ({ ...s, image: buildStepCardSvg(s) }));

const FAQ_ITEMS = [
  {
    q: "Does the AI agent execute refunds or retries directly?",
    a: "Never. Revora AI enforces a strict three-stage boundary: the AI Recovery Agent proposes an action, the deterministic Policy Guardian validates it against your limits, and only APPROVED actions reach the Recovery Executor.",
  },
  {
    q: "When is revenue counted as recovered?",
    a: "Sending a payment link is recorded as EXECUTED / Awaiting webhook. Revenue only moves to RECOVERED after a server-verified payment gateway webhook confirms the capture.",
  },
  {
    q: "Are payment keys or Razorpay secrets ever exposed in the browser?",
    a: "No. The frontend only communicates with your backend REST API using JWT bearer tokens. All payment gateway calls and webhook signature checks live strictly on the server.",
  },
  {
    q: "Are the Experiment Lab benchmarks real production numbers?",
    a: "No — Experiment Lab numbers on the demo and landing page are clearly labelled simulated holdout evaluations comparing FIXED_RETRY against AI_RECOVERY strategies.",
  },
];

function SplitHeadline({ text, className = "" }) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="word-reveal mr-[0.26em] last:mr-0">
          <span style={{ "--word-delay": `${idx * 38}ms` }}>{word}</span>
        </span>
      ))}
    </span>
  );
}

const PREVIEW_DECISION = {
  diagnosis: "Temporary liquidity shortfall on recurring UPI debit",
  recommendedAction: "SEND_PAYMENT_LINK",
  expectedRecovery: 249900,
  riskLevel: "LOW",
  confidence: 0.94,
  reasoningSummary: "14 consecutive paid cycles. Immediate payment link outperforms blind card retries.",
  metadata: {
    model: "AI Recovery Agent",
    customerContextSummary: "Annual LTV ₹48,000 · Low dispute history.",
  },
};

const PREVIEW_POLICY = {
  allowed: true,
  requiresHumanApproval: false,
  reason: "Attempt #1 of 3 within retry ceiling and autonomous recovery budget.",
  blockedRules: [],
};

const LANDING_CAPABILITIES = [
  {
    id: "ai-agent",
    num: "01",
    badge: "AI AGENT",
    category: "RECOMMEND",
    metric: "94%",
    meta: "Avg. classification conf.",
    title: "Context-aware AI",
    subtitle: "Scores soft vs hard declines",
    icon: BrainCircuit,
    desc: "Classifies insufficient funds, expired cards, 3DS timeouts, and bank throttles using customer history and LTV. Outputs structured JSON with reasoning — never calls payment gateways directly.",
    specs: [
      { icon: BrainCircuit, value: "JSON", label: "Output" },
      { icon: Activity, value: "LTV", label: "Context" },
      { icon: ShieldCheck, value: "Read-only", label: "Scope" },
    ],
    highlights: [
      { label: "Execution Access", value: "None (Recommends only)", highlight: true },
      { label: "Model Layer", value: "LLM + Deterministic Fallback" },
      { label: "Schema Guard", value: "Zod validated", verified: true },
    ],
  },
  {
    id: "guardian",
    num: "02",
    badge: "GUARDIAN",
    category: "VALIDATE",
    metric: "100%",
    meta: "Policy-checked actions",
    title: "Policy Guardian",
    subtitle: "Deterministic rule firewall",
    icon: ShieldCheck,
    desc: "Hard retry limits, monthly recovery budget ceilings, duplicate-operation prevention, and manual approval gates above your INR threshold. Returns APPROVED, BLOCKED, or NEEDS_APPROVAL with explicit reasons.",
    specs: [
      { icon: ShieldCheck, value: "Max 3", label: "Retries" },
      { icon: IndianRupee, value: "₹ Limit", label: "Budget" },
      { icon: Check, value: "Logged", label: "Audit" },
    ],
    highlights: [
      { label: "Verdict Gate", value: "APPROVED | BLOCKED | REVIEW", highlight: true },
      { label: "Bypass Rate", value: "0%" },
      { label: "Human Escalation", value: "Above INR threshold", verified: true },
    ],
  },
  {
    id: "executor",
    num: "03",
    badge: "EXECUTOR",
    category: "ACT",
    metric: "1x",
    meta: "Idempotent dispatch",
    title: "Bounded Executor",
    subtitle: "Approved actions only",
    icon: Send,
    desc: "Only Guardian-approved actions generate payment links or schedule retries. Every external operation is idempotent, audited, and stops cleanly if a policy block or manual rejection fires.",
    specs: [
      { icon: Send, value: "Link", label: "Dispatch" },
      { icon: Activity, value: "Idemp.", label: "Safe" },
      { icon: ShieldCheck, value: "Gated", label: "Access" },
    ],
    highlights: [
      { label: "Execution Trigger", value: "Guardian APPROVED only", highlight: true },
      { label: "Secrets Location", value: "Server-side only" },
      { label: "Audit Trail", value: "Immutable log", verified: true },
    ],
  },
  {
    id: "webhook",
    num: "04",
    badge: "VERIFIED",
    category: "CONFIRM",
    metric: "Real",
    meta: "Server-verified capture",
    title: "Webhook Verification",
    subtitle: "Zero false recoveries",
    icon: Webhook,
    desc: "Sent payment links remain pending until a server-verified gateway webhook confirms real capture. Duplicate webhooks are safely discarded by idempotency keys.",
    specs: [
      { icon: Webhook, value: "HMAC", label: "Signed" },
      { icon: Check, value: "Dedup", label: "Events" },
      { icon: TrendingUp, value: "Live", label: "Ledger" },
    ],
    highlights: [
      { label: "Recovery Proof", value: "Verified webhook only", highlight: true },
      { label: "Duplicate Handling", value: "Safely ignored" },
      { label: "Revenue Status", value: "RECOVERED on capture", verified: true },
    ],
  },
];

export function LandingPage() {
  const heroRef = useRef(null);
  const revealRef = useRef(null);
  const pipelineRef = useRef(null);
  const [activeRows, setActiveRows] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);
  const [activeCapability, setActiveCapability] = useState(null);

  const galleryItems = useMemo(() => GALLERY_STEPS, []);

  // ONE IntersectionObserver for all editorial reveals
  useEffect(() => {
    const els = document.querySelectorAll("[data-reveal]");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // ONE rAF-throttled scroll handler writing CSS custom properties
  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setActiveRows(4);
      document.documentElement.style.setProperty("--scroll-hero", "0");
      document.documentElement.style.setProperty("--scroll-reveal", "1");
      document.documentElement.style.setProperty("--scroll-pipeline", "1");
      return;
    }

    let ticking = false;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    const update = () => {
      ticking = false;
      const vh = window.innerHeight || 800;

      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        const progress = clamp01(-rect.top / Math.max(1, rect.height - vh * 0.4));
        document.documentElement.style.setProperty("--scroll-hero", progress.toFixed(4));
      }

      if (revealRef.current) {
        const rect = revealRef.current.getBoundingClientRect();
        const progress = clamp01((vh * 0.9 - rect.top) / Math.max(1, vh * 0.72));
        document.documentElement.style.setProperty("--scroll-reveal", progress.toFixed(4));
      }

      if (pipelineRef.current) {
        const rect = pipelineRef.current.getBoundingClientRect();
        const total = Math.max(1, rect.height - vh);
        const progress = clamp01(-rect.top / total);
        document.documentElement.style.setProperty("--scroll-pipeline", progress.toFixed(4));
        const lit = Math.min(4, Math.max(1, Math.floor(progress * 4.2) + 1));
        setActiveRows(lit);
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top PillNav */}
      <div className="sticky top-0 z-50 border-b border-white/10 bg-[#141413]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <PillNav
            logo={<RevoraLogo className="[&_span]:text-white" showWordmark />}
            logoHref="/"
            items={LANDING_NAV}
            activeHref="/"
            baseColor="#1E1E1C"
            pillColor="#FFFFFF"
            hoveredPillTextColor="#FFFFFF"
            pillTextColor="#141413"
            maxVisible={6}
            rightSlot={
              <GenerateButton
                to="/dashboard"
                idleText="Open App"
                loadingText="Launching..."
                variant="primary"
                className="hidden sm:inline-flex"
              />
            }
          />
        </div>
      </div>

      {/* 1. Pinned Mastercard-Inspired Dark Charcoal Hero with Silk Light Trails */}
      <section ref={heroRef} className="relative isolate md:min-h-[118vh] bg-[#141413] text-white border-b border-white/10 overflow-hidden">
        <Suspense fallback={null}>
          <SilkTrailsBackground />
        </Suspense>
        <div aria-hidden="true" className="absolute inset-0 z-[1] bg-gradient-to-b from-[#141413]/35 via-transparent to-[#141413]/70 pointer-events-none" />
        <div className="md:sticky md:top-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-16 min-h-[calc(100vh-4rem)] flex flex-col justify-between relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
            <div className="lg:col-span-7 space-y-6 editorial-hero-stage" data-reveal>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#cf4500]/45 bg-[#cf4500]/16 text-[11px] font-mono uppercase tracking-[0.12em] text-[#ffe1d1]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f38b00]" />
                Turning Failed Payments into Recovered Revenue
              </div>

              <h1 className="font-display font-bold editorial-wordmark text-[clamp(3.75rem,12vw,9.5rem)] leading-[0.9] tracking-[-0.045em] text-white">
                <SplitHeadline text="revora" />
                <span className="text-[#cf4500]">.</span>
              </h1>

              <p className="text-base sm:text-lg text-white/75 max-w-xl leading-relaxed">
                AI recommends the recovery action. A deterministic <strong className="text-white font-semibold">Policy Guardian</strong> validates every rule. Only approved actions reach the <strong className="text-white font-semibold">Executor</strong> — and revenue counts only after a verified webhook.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <GenerateButton
                  to="/dashboard"
                  idleText="Generate"
                  loadingText="Generating"
                  variant="primary"
                  size="lg"
                />
                <GenerateButton
                  href="#how-it-works"
                  idleText="See how it works"
                  loadingText="Explore flow"
                  variant="outline"
                  size="lg"
                  showStar={false}
                  className="!bg-white/5 !text-white !border-white/25 hover:!border-[#cf4500]"
                />
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center lg:justify-end editorial-card-stage">
              <Suspense fallback={<Skeleton className="aspect-[5/7] w-full max-w-[330px] rounded-[18px]" />}>
                <HoloCardView
                  text={{
                    eyebrow: "Recovered this month",
                    title: "Revora",
                    subtitle: "Failed payments, turned around.",
                    number: "87/100",
                  }}
                />
              </Suspense>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono uppercase tracking-[0.1em] text-white/60">
            <span>01 · AI Recovery Agent</span>
            <span>02 · Policy Guardian</span>
            <span>03 · Recovery Executor</span>
            <span>INR-native · Verified Webhooks</span>
          </div>
        </div>
      </section>

      {/* 2. Problem Statement — 3 Columns of Lost-Revenue Stats */}
      <section id="product" className="bg-paper border-b border-border py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-4" data-reveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">
              The Revenue Leak
            </p>
            <h2 className="font-display text-3xl sm:text-5xl tracking-tight leading-[1.08] text-foreground">
              <SplitHeadline text="Blind fixed retries quietly lose recoverable revenue." />
            </h2>
          </div>

          <StackingDeck baseTop={90} step={20} gap="1.5rem">
            {[
              {
                index: "01 / 03",
                stat: "11.4%",
                label: "Average recurring checkout failure",
                note: "Soft declines across UPI, expired cards, and 3DS timeouts quietly drain monthly recurring revenue.",
              },
              {
                index: "02 / 03",
                stat: "2.8x",
                label: "Wasted retry attempts",
                note: "Fixed schedules hammer declined cards, irritate customers, and trigger unnecessary bank blocks.",
              },
              {
                index: "03 / 03",
                stat: "100%",
                label: "Audited before execution",
                note: "Every Revora recommendation carries an explicit Policy Guardian verdict before anything executes.",
              },
            ].map((item) => (
              <div key={item.stat} className="card p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-2 font-mono text-xs text-[var(--gold-ink)] tracking-[0.12em]">
                  {item.index}
                </div>
                <div className="md:col-span-4 font-display text-5xl sm:text-7xl tracking-tight text-foreground tabular-nums">
                  {item.stat}
                </div>
                <div className="md:col-span-6 space-y-2">
                  <div className="text-base sm:text-lg font-semibold text-foreground">{item.label}</div>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-lg">{item.note}</p>
                </div>
              </div>
            ))}
          </StackingDeck>
        </div>
      </section>

      {/* 3. Bottom-up Clip-Path Reveal Stage — Real Dashboard Components */}
      <section ref={revealRef} className="py-20 sm:py-28 border-b border-border overflow-x-clip">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4" data-reveal>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">
                Live Control Surface
              </p>
              <h2 className="font-display text-3xl sm:text-5xl tracking-tight text-foreground mt-2">
                <SplitHeadline text="Calm, auditable, built with real components." />
              </h2>
            </div>
            <Link
              to="/dashboard"
              className="text-xs font-medium text-[var(--gold-ink)] hover:underline shrink-0"
            >
              Explore full dashboard →
            </Link>
          </div>

          <div className="clip-reveal-frame rounded-[16px] border border-border bg-background p-4 sm:p-6 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <RevoraLogo />
                <span className="text-xs font-semibold text-foreground">Revora Command Center</span>
                <span className="text-[10px] font-mono text-muted-foreground">/dashboard</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusChip status="APPROVED" />
                <StatusChip status="VERIFIED" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <MetricCard
                label="Revenue Recovered"
                value="₹1,21,500"
                subValue="Verified webhook only"
                icon={<IndianRupee className="w-4 h-4" />}
                highlight
              />
              <MetricCard
                label="Recovery Rate"
                value="48.9%"
                subValue="vs 33.9% fixed retry (sim.)"
                icon={<TrendingUp className="w-4 h-4" />}
                trend="up"
                trendValue="+15.0%"
              />
              <MetricCard
                label="Guardian Checks"
                value="100%"
                subValue="0 unapproved executions"
                icon={<Activity className="w-4 h-4" />}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <AiDecisionCard decision={PREVIEW_DECISION} />
              <PolicyCard policy={PREVIEW_POLICY} action="SEND_PAYMENT_LINK" />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Pinned Composition Rows on Charcoal (#141413) with Flame Orange Accent */}
      <section ref={pipelineRef} className="bg-[#141413] text-white md:min-h-[210vh] relative">
        <div className="md:sticky md:top-0 min-h-screen flex items-center py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto w-full space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#f37338]">
                Controlled Execution Architecture
              </p>
              <h2 className="font-display text-4xl sm:text-6xl tracking-tight leading-[1.04]">
                Four gates between a failure and a recovery.
              </h2>
            </div>

            <div className="divide-y divide-white/15 border-y border-white/15">
              {PIPELINE_ROWS.map((row, idx) => {
                const isActive = idx < activeRows;
                return (
                  <div
                    key={row.key}
                    data-active={isActive ? "true" : "false"}
                    className="pipeline-row py-6 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-center border-l-2 border-transparent pl-5 -ml-5"
                  >
                    <div className="md:col-span-2 flex items-center gap-3">
                      <span className="pipeline-dot w-2.5 h-2.5 rounded-full bg-white/30 transition-all" />
                      <span className="pipeline-index font-mono text-sm text-white/50">{row.index}</span>
                    </div>
                    <div className="md:col-span-4 font-display text-3xl sm:text-5xl tracking-tight">
                      {row.title}
                    </div>
                    <div className="md:col-span-2 pipeline-accent font-mono text-[11px] tracking-[0.12em] uppercase text-white/50">
                      {row.tag}
                    </div>
                    <p className="md:col-span-4 text-sm text-white/72 leading-relaxed">
                      {row.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Circular Gallery — How Recovery Works */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-paper border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3" data-reveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">
              End-to-End Flow
            </p>
            <h2 className="font-display text-3xl sm:text-5xl tracking-tight text-foreground">
              <SplitHeadline text="How recovery works." />
            </h2>
            <p className="text-sm text-muted-foreground">
              Drag horizontally or use the step controls below to inspect all six stages from failure event to verified webhook.
            </p>
          </div>

          <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-[16px]" />}>
            <CircularGallery
              items={galleryItems}
              bend={3}
              borderRadius={0.08}
              textColor="#cf4500"
              scrollEase={0.04}
            />
          </Suspense>
        </div>
      </section>

      {/* 6. Features */}
      <section className="py-20 sm:py-28 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl" data-reveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">
              Capabilities
            </p>
            <h2 className="font-display text-3xl sm:text-5xl tracking-tight text-foreground mt-2">
              <SplitHeadline text="Governance without slowing recovery." />
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {LANDING_CAPABILITIES.map((cap) => (
              <InteractiveCard
                key={cap.id}
                onClick={() => setActiveCapability(cap)}
                topLeft={
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#cf4500] text-white shadow-sm">
                    {cap.badge}
                  </span>
                }
                topRight={
                  <span className="font-mono text-[11px] font-bold text-[#e8e5e1]/80 bg-[#141413]/85 px-2 py-0.5 rounded-md border border-[#323231]">
                    {cap.num}
                  </span>
                }
                primaryFigure={cap.metric}
                secondaryMeta={cap.meta}
                categoryBadge={cap.category}
                title={cap.title}
                subtitle={cap.subtitle}
                subtitleIcon={cap.icon}
                specs={cap.specs}
                actionLabel="Inspect Layer"
              />
            ))}
          </div>

          <DetailModal
            open={Boolean(activeCapability)}
            onClose={() => setActiveCapability(null)}
            badges={
              activeCapability && (
                <>
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#cf4500] text-white">
                    {activeCapability.badge}
                  </span>
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[#222221] text-[#faf7f5] border border-[#323231]">
                    Gate {activeCapability.num}
                  </span>
                </>
              )
            }
            title={activeCapability?.title}
            subtitle={activeCapability?.subtitle}
            subtitleIcon={activeCapability?.icon}
            primaryFigure={activeCapability?.metric}
            primarySub={activeCapability?.meta}
            fullPageTo="/dashboard"
            fullPageLabel="Try Live Demo"
            aiHighlight={
              activeCapability
                ? {
                    title: `${activeCapability.title} Architecture`,
                    subtitle: "Part of Revora AI's strict 3-gate recovery control plane",
                    badge: activeCapability.category,
                    cols: activeCapability.highlights,
                  }
                : null
            }
          >
            {activeCapability && (
              <p className="text-sm text-foreground leading-relaxed p-4 rounded-2xl bg-paper border border-border">
                {activeCapability.desc}
              </p>
            )}
          </DetailModal>
        </div>
      </section>

      {/* 7. Experiment Lab Teaser (clearly labelled simulated) */}
      <section className="py-20 sm:py-24 bg-paper border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4" data-reveal>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.1em] px-2.5 py-1 rounded-full border border-[var(--gold-border)] bg-[var(--gold-soft)] text-foreground">
              Simulated Data · Experiment Lab
            </span>
            <h2 className="font-display text-3xl sm:text-5xl tracking-tight text-foreground">
              Compare Fixed Retry vs AI Recovery.
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-lg">
              Our simulated holdout benchmark evaluates 1,000 synthetic failed payments across both strategies — showing recovery rate, revenue recovered, cost, and attempt reduction side by side.
            </p>
            <GenerateButton
              to="/experiments"
              idleText="Open Experiment Lab"
              loadingText="Generating..."
              variant="primary"
              size="md"
            />
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4" data-reveal>
            <div className="card p-6 space-y-3">
              <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                FIXED_RETRY (simulated)
              </div>
              <div className="font-display text-4xl text-foreground tabular-nums">33.9%</div>
              <div className="text-xs text-muted-foreground">
                ₹84,200 recovered · 2,840 attempts
              </div>
            </div>
            <div className="card p-6 space-y-3 border-[var(--gold-border)] bg-[linear-gradient(180deg,var(--gold-soft),transparent_70%)]">
              <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-[var(--gold-ink)]">
                AI_RECOVERY (simulated)
              </div>
              <div className="font-display text-4xl text-foreground tabular-nums">48.9%</div>
              <div className="text-xs text-muted-foreground">
                ₹1,21,500 recovered · 1,420 attempts
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Pricing / CTA */}
      <section id="pricing" className="py-20 sm:py-28 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3" data-reveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">
              Pricing
            </p>
            <h2 className="font-display text-3xl sm:text-5xl tracking-tight text-foreground">
              Aligned with recovered revenue.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto" data-reveal>
            {[
              {
                name: "Sandbox",
                price: "₹0",
                sub: "Forever for evaluation",
                features: ["Full mock pipeline", "Demo scenarios & tests", "Experiment Lab simulator"],
                cta: "Start Demo",
                highlight: false,
              },
              {
                name: "Growth",
                price: "₹9,999",
                sub: "per month + 1.5% verified",
                features: ["AI Recovery Agent + Guardian", "Custom retry & budget rules", "CSV audit exports"],
                cta: "Create Account",
                highlight: true,
              },
              {
                name: "Enterprise",
                price: "Custom",
                sub: "Multi-merchant & RBAC",
                features: ["Dedicated approval workflows", "Webhook SLA & monitoring", "Priority onboarding"],
                cta: "Get Started",
                highlight: false,
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`card p-7 flex flex-col justify-between gap-6 ${
                  tier.highlight ? "border-[var(--gold)] bg-[linear-gradient(180deg,var(--gold-soft),transparent_55%)]" : ""
                }`}
              >
                <div className="space-y-4">
                  <div className="text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
                    {tier.name}
                  </div>
                  <div>
                    <div className="font-display text-4xl text-foreground">{tier.price}</div>
                    <div className="text-xs text-muted-foreground mt-1">{tier.sub}</div>
                  </div>
                  <ul className="space-y-2 pt-3 border-t border-border text-xs text-foreground/90">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[var(--gold-ink)] shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <GenerateButton
                  to={tier.name === "Sandbox" ? "/dashboard" : "/register"}
                  idleText={tier.cta}
                  loadingText="Opening..."
                  variant={tier.highlight ? "primary" : "outline"}
                  size="md"
                  className="w-full"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section id="faq" className="py-20 sm:py-24 bg-paper border-b border-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2" data-reveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--gold-ink)]">FAQ</p>
            <h2 className="font-display text-3xl sm:text-4xl text-foreground">Common questions</h2>
          </div>

          <div className="card divide-y divide-border overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? -1 : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-paper/60 transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-medium text-foreground">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-6 pb-5 text-xs text-muted-foreground leading-relaxed animate-fade-in">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <RevoraLogo showWordmark />
        <p className="text-xs text-muted-foreground text-center">
          Turning Failed Payments into Recovered Revenue · AI Agent → Policy Guardian → Executor
        </p>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <Link to="/login" className="hover:text-foreground">Login</Link>
          <Link to="/dashboard" className="hover:text-foreground">Dashboard</Link>
        </div>
      </footer>
    </div>
  );
}
