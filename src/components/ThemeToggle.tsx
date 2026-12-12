"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "payondrop_theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      setTheme("light");
    } else {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
      setTheme("dark");
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    if (next === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        theme === "dark" ? "Switch to light mode" : "Switch to AMOLED dark mode"
      }
      title={theme === "dark" ? "Light mode" : "AMOLED dark mode"}
      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-neutral-800 bg-[#090D16] px-2.5 text-xs font-semibold text-slate-200 transition hover:border-[#00C853] hover:text-[#00C853]"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-[#FFB300]" />
      ) : (
        <Moon className="h-4 w-4 text-[#0D9488]" />
      )}
    </button>
  );
}
