import "./Logo.css";

interface Props {
  /** "light" = cream text for dark backgrounds */
  tone?: "default" | "light";
  className?: string;
}

function Logo({ tone = "default", className = "" }: Props) {
  return (
    <span
      className={`logo ${tone === "light" ? "logo--light" : ""} ${className}`.trim()}
      role="img"
      aria-label="irl"
    >
      irl 
      <i>.</i>
    </span>
  );
}

export default Logo;