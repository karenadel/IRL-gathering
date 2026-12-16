import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import AdminTabs from "../../admin/components/AdminTabs";
import ReportQueuePage from "../../reports/pages/ReportQueuePage";
import SanctionsHistoryPanel from "../../admin/components/SanctionsHistoryPanel";
import usePlatformSanctions from "../../admin/hooks/usePlatformSanctions";
import { useAuth } from "../../auth/hooks/useAuth";

import "../../admin/pages/admin-pages.css";

type ModerationTab = "reports" | "history";

function tabFromQuery(): ModerationTab {
  const requested = new URLSearchParams(window.location.search).get("tab");
  return requested === "history" ? "history" : "reports";
}

function ModeratorReportsModerationPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ModerationTab>(tabFromQuery);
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
            Review user reports for accounts, outings and announcements, then
            follow the platform sanction history. Standalone sanctions live in
            the Account sanctions section.
          </p>
        }
      />

      <AdminTabs
        tabs={[
          { id: "reports", label: "Reports queue" },
          {
            id: "history",
            label: "Sanctions history",
            count: sanctions.length,
          },
        ]}
        active={activeTab}
        onChange={(id) => setActiveTab(id as ModerationTab)}
        label="Moderation sections"
      />

      {activeTab === "reports" && <ReportQueuePage />}

      {activeTab === "history" && (
        <SanctionsHistoryPanel
          sanctions={sanctions}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
          currentUserId={user?.id}
          previewLabel="Live moderator feed"
        />
      )}
    </section>
  );
}

export default ModeratorReportsModerationPage;
