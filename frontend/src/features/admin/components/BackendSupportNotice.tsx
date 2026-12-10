import type { ReactNode } from "react";

import Notice from "./Notice";

interface BackendSupportNoticeProps {
  title?: string;
  items: string[];
  children?: ReactNode;
}

/**
 * Shared explanation for operations the current backend cannot perform.
 * Keeping this explicit prevents the UI from pretending an action worked.
 */
function BackendSupportNotice({
  title = "Backend support required",
  items,
  children,
}: BackendSupportNoticeProps) {
  return (
    <Notice tone="info" title={title}>
      {children ?? (
        <p>
          This operation is not available because the current backend does not
          expose an endpoint for it.
        </p>
      )}

      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Notice>
  );
}

export default BackendSupportNotice;
