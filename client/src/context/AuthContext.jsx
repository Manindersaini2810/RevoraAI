import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { api, USE_MOCK } from "@/services/api";

const AuthContext = createContext(null);

const TOKEN_KEY = "revora_token";
const USER_KEY = "revora_user";

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || null);
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(false);

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      localStorage.setItem(TOKEN_KEY, nextToken);
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore
    }
  }, []);

  const login = useCallback(async ({ email, password }) => {
    setLoading(true);
    try {
      const data = await api.login({ email, password });
      persistSession(data.token, data.user);
      return data;
    } finally {
      setLoading(false);
    }
  }, [persistSession]);

  const register = useCallback(async ({ name, email, password, role = "OPERATOR" }) => {
    setLoading(true);
    try {
      const data = await api.register({ name, email, password, role });
      persistSession(data.token, data.user);
      return data;
    } finally {
      setLoading(false);
    }
  }, [persistSession]);

  const demoLogin = useCallback(async (role = "ADMIN") => {
    setLoading(true);
    try {
      const data = await api.login({
        email: role === "VIEWER" ? "viewer@fitprime.com" : "admin@fitprime.com",
        password: "demo-password",
        role,
      });
      persistSession(data.token, data.user);
      return data;
    } finally {
      setLoading(false);
    }
  }, [persistSession]);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("revora:unauthorized", onUnauthorized);
    return () => window.removeEventListener("revora:unauthorized", onUnauthorized);
  }, [logout]);

  const canApprove = !user || ["ADMIN", "OPERATOR"].includes(user.role || "ADMIN");
  const canEditPolicy = !user || ["ADMIN"].includes(user.role || "ADMIN");

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        loading,
        useMock: USE_MOCK,
        canApprove,
        canEditPolicy,
        login,
        register,
        demoLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
