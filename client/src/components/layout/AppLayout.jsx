import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Moon, Sun, LogOut } from "lucide-react";
import { PillNav } from "./PillNav";
import { DemoBanner } from "./DemoBanner";
import { RevoraLogo } from "@/components/ui/RevoraLogo";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";

const APP_NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Transactions", href: "/transactions" },
  { label: "Customers", href: "/customers" },
  { label: "Recoveries", href: "/recoveries" },
  { label: "AI Decisions", href: "/ai-decisions" },
  { label: "Experiments", href: "/experiments" },
  { label: "Audit Logs", href: "/audit" },
  { label: "Settings", href: "/settings" },
];

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <DemoBanner />

      <div className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
          <PillNav
            logo={<RevoraLogo className="[&_span]:text-white" showWordmark />}
            logoHref="/dashboard"
            items={APP_NAV_ITEMS}
            activeHref={location.pathname}
            baseColor="#141413"
            pillColor="#FFFFFF"
            hoveredPillTextColor="#FFFFFF"
            pillTextColor="#141413"
            maxVisible={6}
            rightSlot={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-border bg-card hover:border-[var(--gold)] text-foreground transition-colors cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    title={`Signed in as ${user.email} (${user.role})`}
                    className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-border bg-card hover:border-[var(--gold)] text-xs font-medium text-foreground transition-colors cursor-pointer"
                  >
                    <span className="font-mono text-[10px] uppercase text-[var(--gold-ink)]">
                      {user.role || "ADMIN"}
                    </span>
                    <LogOut className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                )}
              </div>
            }
          />
        </div>
      </div>

      <main id="main-content" className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
