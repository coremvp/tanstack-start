"use client";

import { useEffect, useRef, useState } from "react";

export type DashboardTheme = "system" | "light" | "dark";

export function useDashboardTheme(enabled = true) {
  const [theme, setTheme] = useState<DashboardTheme>("light");
  const initialRootState = useRef<{
    colorScheme: string;
    dark: boolean;
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    initialRootState.current = {
      colorScheme: root.style.colorScheme,
      dark: root.classList.contains("dark"),
    };

    return () => {
      const initial = initialRootState.current;
      if (!initial) return;
      root.classList.toggle("dark", initial.dark);
      root.style.colorScheme = initial.colorScheme;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const dark =
        theme === "dark" || (theme === "system" && systemTheme.matches);
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };

    applyTheme();
    if (theme !== "system") return;
    systemTheme.addEventListener("change", applyTheme);
    return () => systemTheme.removeEventListener("change", applyTheme);
  }, [enabled, theme]);

  return { setTheme, theme };
}
