import { useEffect, useRef } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  AlertTriangle,
  XCircle,
  Clock,
  Send,
  Inbox,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * StatusChip — semantic status colours used ONLY here, always with icon + text label.
 */
export function StatusChip({ status, label, className }) {
  const s = String(status || "PENDING").toUpperCase();

  const map = {
    // Success / verified
    SUCCESS: { tone: "success", icon: CheckCircle2, text: "Success" },
    RECOVERED: { tone: "success", icon: CheckCircle2, text: "Verified webhook · Recovered" },
    PAID: { tone: "success", icon: CheckCircle2, text: "Verified webhook · Paid" },
    VERIFIED: { tone: "success", icon: CheckCircle2, text: "Verified webhook" },
    APPROVED: { tone: "success", icon: ShieldCheck, text: "Approved" },

    // Warning / pending / needs approval
    PENDING: { tone: "warn", icon: Clock, text: "Pending" },
    PENDING_APPROVAL: { tone: "warn", icon: ShieldQuestion, text: "Needs approval" },
    NEEDS_APPROVAL: { tone: "warn", icon: ShieldQuestion, text: "Needs approval" },
    RECOVERING: { tone: "warn", icon: Send, text: "Recovering" },
    WAITING_FOR_CUSTOMER: { tone: "warn", icon: Clock, text: "Awaiting webhook" },
    EXECUTED: { tone: "neutral", icon: Send, text: "Executed" },
    READY_TO_EXECUTE: { tone: "success", icon: ShieldCheck, text: "Approved · Ready" },

    // Danger / blocked / failed
    FAILED: { tone: "danger", icon: XCircle, text: "Failed" },
    BLOCKED: { tone: "danger", icon: ShieldAlert, text: "Blocked" },
    POLICY_BLOCKED: { tone: "danger", icon: ShieldAlert, text: "Blocked" },
    STOPPED: { tone: "danger", icon: ShieldAlert, text: "Stopped" },
    ESCALATED: { tone: "warn", icon: AlertTriangle, text: "Manual review" },

    // Priority
    HIGH: { tone: "danger", icon: AlertTriangle, text: "High" },
    MEDIUM: { tone: "warn", icon: AlertTriangle, text: "Medium" },
    LOW: { tone: "success", icon: CheckCircle2, text: "Low" },
  };

  const cfg = map[s] || { tone: "neutral", icon: Clock, text: s.replace(/_/g, " ") };
  const Icon = cfg.icon;

  const toneClasses = {
    success:
      "text-[var(--status-success)] bg-[var(--status-success-bg)] border-[var(--status-success-border)]",
    warn:
      "text-[var(--status-warn)] bg-[var(--status-warn-bg)] border-[var(--status-warn-border)]",
    danger:
      "text-[var(--status-danger)] bg-[var(--status-danger-bg)] border-[var(--status-danger-border)]",
    neutral: "text-foreground bg-paper border-border",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap leading-5",
        toneClasses[cfg.tone],
        className
      )}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label || cfg.text}</span>
    </span>
  );
}

export function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[10px] bg-paper border border-border/50", className)}
    />
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="card p-10 flex flex-col items-center justify-center text-center">
      <div className="w-11 h-11 rounded-full bg-paper border border-border flex items-center justify-center text-muted-foreground mb-3">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="text-xs text-muted-foreground mt-1 max-w-sm leading-relaxed">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Could not load data", message, onRetry }) {
  return (
    <div role="alert" className="card p-8 flex flex-col items-center justify-center text-center border-[var(--status-danger-border)]">
      <div className="w-10 h-10 rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)] flex items-center justify-center mb-3">
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {message && <p className="text-xs text-muted-foreground mt-1 max-w-md">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-4 py-2 rounded-full border border-border bg-card hover:bg-paper text-xs font-medium transition-colors cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, footer }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-md rounded-[12px] border border-border bg-card shadow-2xl overflow-hidden animate-fade-in focus:outline-none"
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-foreground">
              {title}
            </h2>
            {description && (
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-paper transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children && <div className="px-5 py-4">{children}</div>}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-paper border-t border-border">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, subtitle, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-lg bg-card border-l border-border h-full flex flex-col shadow-2xl focus:outline-none animate-fade-in"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-border bg-paper/60">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs font-mono text-muted-foreground mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail drawer"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-paper transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}
