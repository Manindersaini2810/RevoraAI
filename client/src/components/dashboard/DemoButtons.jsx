import { useState } from "react";
import { BugPlay, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "@/services/api";
import { useToast } from "@/context/ToastContext";
import { GenerateButton } from "@/components/ui/GenerateButton";

export function DemoButtons({ onDemoTriggered }) {
  const [loading, setLoading] = useState(null);
  const [testing, setTesting] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  const runDemo = async (type) => {
    setLoading(type);
    setTestResult(null);
    try {
      const data = await api.runRecoveryDemo(type);
      if (data.recoveryAttemptId || data.id) {
        toast({
          title:
            type === "success"
              ? "Simulated verified recovery"
              : type === "safety"
              ? "Guardian blocked unsafe retry"
              : "Manual approval queued",
          description: "Opening recovery decision record.",
          variant: type === "success" ? "success" : type === "safety" ? "danger" : "warn",
        });
        if (onDemoTriggered) onDemoTriggered();
        navigate(`/recoveries/${data.recoveryAttemptId || data.id}`);
      } else if (data.error) {
        toast({ title: "Demo error", description: data.error, variant: "danger" });
      } else {
        navigate("/recoveries");
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Demo failed", description: e.message || "Could not run demo.", variant: "danger" });
    } finally {
      setLoading(null);
    }
  };

  const runResilienceTest = async (test) => {
    setTesting(test);
    setTestResult(null);
    try {
      const result = await api.runResilienceTest(test);
      setTestResult(result);
    } catch (e) {
      console.error(e);
      setTestResult("Test failed to run. Check console.");
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2.5">
        <GenerateButton
          idleText="Generate Success Demo"
          loadingText="Generating Recovery..."
          loading={loading === "success"}
          disabled={!!loading}
          variant="primary"
          onClick={() => runDemo("success")}
        />

        <GenerateButton
          idleText="Guardian Block"
          loadingText="Checking Rules..."
          loading={loading === "safety"}
          disabled={!!loading}
          variant="outline"
          onClick={() => runDemo("safety")}
        />

        <GenerateButton
          idleText="Needs Approval"
          loadingText="Queueing Review..."
          loading={loading === "approval"}
          disabled={!!loading}
          variant="gold"
          onClick={() => runDemo("approval")}
        />
      </div>

      <div className="pt-3 border-t border-border">
        <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.08em] mb-2.5 flex items-center gap-1.5">
          <BugPlay className="w-3.5 h-3.5" aria-hidden="true" />
          Resilience checks (mock verification)
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: "duplicate-webhook", label: "Duplicate Webhook", active: "Testing..." },
            { id: "malicious-ai", label: "Invalid AI Schema", active: "Validating..." },
            { id: "stale-approval", label: "Stale Approval", active: "Checking..." },
          ].map((btn) => (
            <GenerateButton
              key={btn.id}
              idleText={btn.label}
              loadingText={btn.active}
              loading={testing === btn.id}
              disabled={!!testing}
              variant="outline"
              size="sm"
              showStar={false}
              onClick={() => runResilienceTest(btn.id)}
            />
          ))}
        </div>
        {testResult && (
          <div className="mt-3 p-3 rounded-[10px] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-xs font-mono text-foreground flex items-start gap-2 animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
            <span>{testResult}</span>
          </div>
        )}
      </div>
    </div>
  );
}
