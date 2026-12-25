import { ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { USE_MOCK } from "@/services/api";

export function DemoBanner() {
  const location = useLocation();
  const pathname = location.pathname;
  const [isJudgeMode, setIsJudgeMode] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setIsJudgeMode(sessionStorage.getItem("judgeMode") === "true");
  }, []);

  if (pathname === "/" || dismissed) return null;

  return (
    <div className="bg-[var(--gold-soft)] border-b border-[var(--gold-border)] text-foreground px-4 py-1.5 flex items-center justify-between gap-3 text-[11px] font-medium">
      <div className="flex items-center gap-2 min-w-0">
        <ShieldAlert className="w-3.5 h-3.5 text-[var(--gold-ink)] shrink-0" aria-hidden="true" />
        <span className="truncate">
          {USE_MOCK ? (
            <>
              <strong className="font-semibold">Simulated Mock Mode</strong> — Seeded data in browser. Payment success requires a verified webhook status.
            </>
          ) : (
            <>
              <strong className="font-semibold">Live API Connected</strong> — Policy Guardian enforces rules server-side before execution.
            </>
          )}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {isJudgeMode && (
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem("judgeMode");
              window.location.reload();
            }}
            className="flex items-center gap-1 bg-foreground text-background px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer"
          >
            Exit Judge Mode
            <X className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss simulation banner"
          className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
