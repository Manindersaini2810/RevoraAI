import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { RevoraLogo } from "@/components/ui/RevoraLogo";
import { GenerateButton } from "@/components/ui/GenerateButton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("OPERATOR");
  const [error, setError] = useState(null);
  const { register, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    try {
      await register({ name, email, password, role });
      toast({ title: "Account created", description: "Signed in to Revora AI.", variant: "success" });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Registration failed.");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/" aria-label="Back to landing page">
          <RevoraLogo showWordmark />
        </Link>
        <Link to="/login" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          Sign in →
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-12">
        <div className="card p-7 sm:p-8 space-y-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--gold-ink)]">
              Get Started
            </p>
            <h1 className="font-display text-3xl text-foreground mt-1">Create your account</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Set up merchant access with Policy Guardian governance enabled by default.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="text-xs font-medium text-foreground">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Arjun Verma"
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="text-xs font-medium text-foreground">
                Work Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arjun@merchant.in"
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-xs font-medium text-foreground">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-role" className="text-xs font-medium text-foreground">
                Role
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-input bg-background text-sm"
              >
                <option value="ADMIN">Admin (Full policy control)</option>
                <option value="OPERATOR">Operator (Approve & execute)</option>
                <option value="VIEWER">Viewer (Read-only)</option>
              </select>
            </div>

            <GenerateButton
              type="submit"
              idleText="Create account"
              loadingText="Creating..."
              loading={loading}
              variant="primary"
              size="lg"
              className="w-full"
            />
          </form>
        </div>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        No payment secrets are ever stored in the browser.
      </p>
    </div>
  );
}
