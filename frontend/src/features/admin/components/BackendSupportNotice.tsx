import type { ReactNode } from "react";

import CollapsibleSection from "./CollapsibleSection";
import Notice from "./Notice";

interface BackendSupportNoticeProps {
  title?: string;
  items: string[];
  children?: ReactNode;
}

/**
 * Shared explanation for operations the current backend cannot perform.
 * The notice title stays visible; the long explanation collapses so repeated
 * placeholder blocks do not dominate a page.
 */
function BackendSupportNotice({
  title = "Backend support required",
  items,
  children,
}: BackendSupportNoticeProps) {
  return (
    <Notice tone="info" title={title}>
      <CollapsibleSection variant="compact" title="What this needs">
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
      </CollapsibleSection>
    </Notice>
  );
}

export default BackendSupportNotice;
