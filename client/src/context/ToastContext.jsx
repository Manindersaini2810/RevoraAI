import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(({ title, description, variant = "default", duration = 4200 }) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const variantClasses = {
    default: "border-border bg-card text-foreground",
    success: "border-[var(--status-success-border)] bg-card text-foreground",
    warn: "border-[var(--status-warn-border)] bg-card text-foreground",
    danger: "border-[var(--status-danger-border)] bg-card text-foreground",
  };

  const renderIcon = (variant) => {
    switch (variant) {
      case "success":
        return <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />;
      case "warn":
        return <AlertTriangle className="w-4 h-4 text-[var(--status-warn)] shrink-0 mt-0.5" />;
      case "danger":
        return <XCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-[var(--gold)] shrink-0 mt-0.5" />;
    }
  };

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-[10px] border px-4 py-3 shadow-lg animate-fade-in ${
              variantClasses[t.variant] || variantClasses.default
            }`}
          >
            {renderIcon(t.variant)}
            <div className="flex-1 min-w-0">
              {t.title && <p className="text-sm font-medium leading-snug">{t.title}</p>}
              {t.description && (
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
