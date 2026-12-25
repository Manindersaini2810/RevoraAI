import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { RevoraLogo } from "@/components/ui/RevoraLogo";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export function Login() {
  const [email, setEmail] = useState("admin@fitprime.com");
  const [password, setPassword] = useState("revora-demo");
  const [error, setError] = useState(null);
  const { login, demoLogin, loading, useMock } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const target = location.state?.from || "/dashboard";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await login({ email, password });
      toast({ title: "Signed in", description: "Welcome back to Revora AI.", variant: "success" });
      navigate(target, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Sign in failed.");
    }
  };

  const handleDemo = async (role) => {
    setError(null);
    try {
      await demoLogin(role);
      toast({ title: `Demo session started (${role})`, variant: "success" });
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/" aria-label="Back to landing page">
          <RevoraLogo showWordmark />
        </Link>
        <Link to="/register" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          Create account →
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-12">
        <div className="card p-7 sm:p-8 space-y-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
              Operator Access
            </p>
            <h1 className="font-display text-3xl text-foreground mt-1">Sign in to Revora</h1>
            <p className="text-xs text-muted-foreground mt-1">
              {useMock ? "Mock mode active — use any credentials or launch a demo role." : "Authenticate with your merchant account."}
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-xs font-medium text-foreground">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-xs font-medium text-foreground">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              />
            </div>

            <GenerateButton
              type="submit"
              idleText="Sign in"
              loadingText="Signing in..."
              loading={loading}
              variant="primary"
              size="lg"
              className="w-full"
            />
          </form>

          {useMock && (
            <div className="pt-4 border-t border-border space-y-2.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
                One-click demo sessions
              </div>
              <div className="grid grid-cols-2 gap-2">
                <GenerateButton
                  idleText="Admin Role"
                  loadingText="Entering..."
                  loading={loading}
                  variant="outline"
                  onClick={() => handleDemo("ADMIN")}
                />
                <GenerateButton
                  idleText="Viewer Role"
                  loadingText="Entering..."
                  loading={loading}
                  variant="outline"
                  showStar={false}
                  onClick={() => handleDemo("VIEWER")}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        AI Recovery Agent recommends · Policy Guardian validates · Executor acts.
      </p>
    </div>
  );
}
