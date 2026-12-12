import { useState } from "react";

import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import Notice from "../components/Notice";
import ReportsQueuePanel from "../components/ReportsQueuePanel";
import SanctionsHistoryPanel from "../components/SanctionsHistoryPanel";
import usePlatformSanctions from "../hooks/usePlatformSanctions";
import { useAuth } from "../../auth/hooks/useAuth";

import "./admin-pages.css";

type ReportsTab = "reports" | "sanctions";

function ReportsModerationPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ReportsTab>("reports");
  const { sanctions, isLoading, error, refetch } = usePlatformSanctions();

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Reports &amp; <em>moderation</em>
          </>
        }
        description={
          <p>
            Review user reports, follow the sanction audit trail and keep the
            platform safe.
          </p>
        }
      />

      <AdminTabs
        tabs={[
          { id: "reports", label: "Reports queue" },
          {
            id: "sanctions",
            label: "Sanctions history",
            count: sanctions.length,
          },
        ]}
        active={activeTab}
        onChange={(id) => setActiveTab(id as ReportsTab)}
        label="Reports and sanctions sections"
      />

      {activeTab === "reports" ? (
        <ReportsQueuePanel role="administrator" />
      ) : (
        <>
          <Notice tone="info" title="Platform-wide sanction audit trail">
            This feed is live. Open an account from{" "}
            <strong>Account Management</strong> to issue a new sanction or
            revoke an active one.
          </Notice>

          <SanctionsHistoryPanel
            sanctions={sanctions}
            isLoading={isLoading}
            error={error}
            onRetry={() => void refetch()}
            currentUserId={user?.id}
            previewLabel="Live admin feed"
          />
        </>
      )}
    </section>
  );
}

export default ReportsModerationPage;
