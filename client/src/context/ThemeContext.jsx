import { createContext, useContext, useEffect, useState, useCallback } from "react";

const ThemeContext = createContext(null);

const KEY_THEME = "revora_theme";
const KEY_HOLO = "revora_show_holo_card";

function getDefaultHolo() {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem(KEY_HOLO);
  if (saved !== null) return saved === "true";
  return window.innerWidth >= 1024;
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    return localStorage.getItem(KEY_THEME) || "light";
  });

  const [showHoloPass, setShowHoloPassState] = useState(getDefaultHolo);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(KEY_THEME, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const setShowHoloPass = useCallback((value) => {
    setShowHoloPassState(Boolean(value));
    try {
      localStorage.setItem(KEY_HOLO, String(Boolean(value)));
    } catch {
      // ignore
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        setTheme,
        toggleTheme,
        showHoloPass,
        setShowHoloPass,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
