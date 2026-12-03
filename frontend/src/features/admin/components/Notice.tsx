import type { ReactNode } from "react";

import "./admin-ui.css";

export type NoticeTone = "error" | "info" | "warning" | "success";

interface NoticeProps {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

function Notice({
  tone = "info",
  title,
  children,
  className,
}: NoticeProps) {
  return (
    <div
      className={[
        "admin-notice",
        `admin-notice--${tone}`,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      role={tone === "error" ? "alert" : "status"}
    >
      {title && <strong className="admin-notice__title">{title}</strong>}
      <div className="admin-notice__body">{children}</div>
    </div>
  );
}

export default Notice;
