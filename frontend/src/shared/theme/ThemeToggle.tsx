import { Moon, Sun } from "lucide-react";

import { useTheme } from "./theme-context";
import "./ThemeToggle.css";

interface ThemeToggleProps {
  tone?: "light" | "dark";
  className?: string;
}

export default function ThemeToggle({
  tone = "light",
  className = "",
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className={`theme-toggle theme-toggle--icon theme-toggle--tone-${tone} ${className}`.trim()}
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
