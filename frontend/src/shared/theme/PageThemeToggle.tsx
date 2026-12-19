import ThemeToggle from "./ThemeToggle";
import "./ThemeToggle.css";

/** Theme switch pinned to the top-left of a workspace page content area. */
export default function PageThemeToggle() {
  return (
    <div className="page-theme-toggle">
      <ThemeToggle tone="light" />
    </div>
  );
}
