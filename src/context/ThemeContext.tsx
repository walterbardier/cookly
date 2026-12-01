import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type CitrusAccent = "orange" | "lime" | "lemon";

type ThemeContextType = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accent: CitrusAccent;
  setAccent: (accent: CitrusAccent) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const MODE_STORAGE_KEY = "cookly_theme_mode";
const ACCENT_STORAGE_KEY = "cookly_citrus_accent";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY) as ThemeMode | null;
    return saved === "light" || saved === "dark" ? saved : "light";
  });

  const [accent, setAccentState] = useState<CitrusAccent>(() => {
    if (typeof window === "undefined") return "orange";
    const saved = window.localStorage.getItem(ACCENT_STORAGE_KEY) as CitrusAccent | null;
    return saved === "orange" || saved === "lime" || saved === "lemon"
      ? saved
      : "orange";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", mode);
    root.setAttribute("data-accent", accent);
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
  }, [mode, accent]);

  const setMode = (nextMode: ThemeMode) => {
    setModeState(nextMode);
  };

  const setAccent = (nextAccent: CitrusAccent) => {
    setAccentState(nextAccent);
  };

  return (
    <ThemeContext.Provider value={{ mode, setMode, accent, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}