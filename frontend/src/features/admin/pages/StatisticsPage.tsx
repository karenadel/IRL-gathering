import { useState } from "react";

import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";

import "./admin-pages.css";

type StatisticsTab = "participation" | "outings" | "moderation";

interface ParticipationRow {
  outing: string;
  date: string;
  student: string;
  joinStatus: string;
  attendance: string;
}

interface OutingActivityRow {
  host: string;
  interest: string;
  venue: string;
  budget: string;
  capacity: string;
  participants: string;
}

interface ModerationRecordRow {
  target: string;
  reviewer: string;
  decision: string;
  reason: string;
  sanctions: string;
}

const PARTICIPATION_COLUMNS: DataTableColumn<ParticipationRow>[] = [
  { key: "outing", header: "Outing", render: (row) => row.outing },
  { key: "date", header: "Date", render: (row) => row.date },
  { key: "student", header: "Student", render: (row) => row.student },
  { key: "join", header: "Join status", render: (row) => row.joinStatus },
  { key: "attendance", header: "Attendance", render: (row) => row.attendance },
];

const OUTING_COLUMNS: DataTableColumn<OutingActivityRow>[] = [
  { key: "host", header: "Host", render: (row) => row.host },
  { key: "interest", header: "Interest", render: (row) => row.interest },
  { key: "venue", header: "Venue", render: (row) => row.venue },
  { key: "budget", header: "Budget", render: (row) => row.budget },
  { key: "capacity", header: "Capacity", render: (row) => row.capacity },
  { key: "participants", header: "Participants", render: (row) => row.participants },
];

const MODERATION_COLUMNS: DataTableColumn<ModerationRecordRow>[] = [
  { key: "target", header: "Report target", render: (row) => row.target },
  { key: "reviewer", header: "Reviewer", render: (row) => row.reviewer },
  { key: "decision", header: "Decision", render: (row) => row.decision },
  { key: "reason", header: "Reason", render: (row) => row.reason },
  { key: "sanctions", header: "Linked sanctions", render: (row) => row.sanctions },
];

const STATISTICS = [
  {
    label: "Verified students",
    note: "Students with a verified email address.",
  },
  {
    label: "Completed outings",
    note: "Outings marked complete by their host.",
  },
  {
    label: "Average outing rating",
    note: "Mean rating across submitted reviews.",
  },
  {
    label: "Pending moderation items",
    note: "Reports that have not been decided.",
  },
];

function StatisticsPage() {
  const [tab, setTab] = useState<StatisticsTab>("participation");

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Reports &amp; <em>statistics</em>
          </>
        }
        description="Platform-level totals and detailed operational reports. All values require backend aggregation endpoints."
      />

      <BackendSupportNotice
        title="Statistics and detailed reports are not available yet"
        items={[
          "Verified student totals.",
          "Completed outing totals.",
          "Average outing ratings.",
          "Pending moderation totals.",
          "Participation and attendance rows.",
          "Outing activity rows.",
          "Moderation decision records.",
        ]}
      >
        <p>
          The database models contain the underlying records, but the backend
          exposes no statistics or reporting endpoints. No totals or rows are
          shown because the frontend cannot calculate them safely.
        </p>
      </BackendSupportNotice>

      <div className="admin-overview__stats" aria-label="Platform statistics">
        {STATISTICS.map((statistic) => (
          <div className="admin-stat" key={statistic.label}>
            <span className="admin-stat__label">{statistic.label}</span>
            <strong className="admin-stat__value">—</strong>
            <p className="admin-stat__note">
              {statistic.note} Backend aggregation required.
            </p>
          </div>
        ))}
      </div>

      <div className="admin-overview__heading">
        <h2>Detailed reports</h2>
        <p>
          These reports will read from dedicated endpoints once they are
          available. Filters, sorting and export are intentionally omitted until
          the backend can serve the data.
        </p>
      </div>

      <AdminTabs
        tabs={[
          { id: "participation", label: "Participation & attendance" },
          { id: "outings", label: "Outing activity" },
          { id: "moderation", label: "Moderation records" },
        ]}
        active={tab}
        onChange={(next) => setTab(next as StatisticsTab)}
        label="Detailed reports"
      />

      {tab === "participation" && (
        <DataTable
          columns={PARTICIPATION_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.student + row.outing}
          caption="Participation and attendance report"
          emptyTitle="Participation data is unavailable"
          emptyMessage="The backend does not expose a participation report endpoint yet."
          minWidth={780}
        />
      )}

      {tab === "outings" && (
        <DataTable
          columns={OUTING_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.host + row.venue}
          caption="Outing activity report"
          emptyTitle="Outing activity data is unavailable"
          emptyMessage="The backend does not expose an outing activity report endpoint yet."
          minWidth={820}
        />
      )}

      {tab === "moderation" && (
        <DataTable
          columns={MODERATION_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.target + row.decision}
          caption="Moderation records report"
          emptyTitle="Moderation records are unavailable"
          emptyMessage="The backend does not expose a moderation records endpoint yet."
          minWidth={820}
        />
      )}

      <Notice tone="info" title="No sample data">
        <p>
          Statistics and reports will remain in this explicit unavailable state
          until the backend exposes the required aggregation endpoints. The
          dashboard never substitutes mock numbers or fabricated rows.
        </p>
      </Notice>
    </section>
  );
}

export default StatisticsPage;
