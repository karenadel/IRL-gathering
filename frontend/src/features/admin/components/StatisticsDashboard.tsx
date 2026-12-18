import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, CalendarDays, UsersRound } from "lucide-react";
import { getOutingActivityReport } from "../api/admin.api";
import type { PlatformSnapshot } from "../hooks/usePlatformSnapshot";
import type { AdminStatistics, OutingActivityRow } from "../types/admin.types";
import { Skeleton } from "../../../shared/components/Skeleton";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import "./statistics-dashboard.css";

interface Props {
  statistics: AdminStatistics | null;
  snapshot: PlatformSnapshot | null;
  loading: boolean;
  snapshotLoading: boolean;
  refreshKey: number;
  onReport: (tab: "participation" | "outings" | "moderation") => void;
}

const number = (value: number | undefined, decimals = 0) =>
  value === undefined ? "—" : value.toLocaleString("en-GB", { maximumFractionDigits: decimals });
const percent = (value: number | undefined) => value === undefined ? "—" : `${number(value, 1)}%`;
const clamp = (value: number) => Math.min(100, Math.max(0, value));

function OutingTrend({ rows, months, asOf }: { rows: OutingActivityRow[]; months: number; asOf: number }) {
  const id = useId();
  const now = new Date(asOf);
  const buckets = Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - months + index + 1, 1);
    return { date, label: date.toLocaleDateString("en-GB", { month: "short" }), count: 0 };
  });
  for (const row of rows) {
    const date = new Date(row.outingDate);
    const bucket = buckets.find(({ date: month }) => month.getFullYear() === date.getFullYear() && month.getMonth() === date.getMonth());
    if (bucket) bucket.count++;
  }
  const max = Math.max(4, ...buckets.map(({ count }) => count));
  const points = buckets.map((bucket, index) => ({ ...bucket, x: 42 + index * (596 / (months - 1)), y: 190 - bucket.count / max * 148 }));
  const path = points.map(({ x, y }, index) => `${index ? "L" : "M"}${x},${y}`).join(" ");
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  return <>
    <div className="insight-chart-total"><strong>{number(total)}</strong><span>outings</span></div>
    <svg className="insight-trend" viewBox="0 0 680 230" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Outings by month</title>
      <desc id={`${id}-desc`}>{points.map(p => `${p.date.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}: ${p.count} outings`).join("; ")}. All outing statuses are included.</desc>
      <defs><linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--berry-500)" stopOpacity=".3"/><stop offset="100%" stopColor="var(--berry-500)" stopOpacity=".015"/></linearGradient></defs>
      {[0, .5, 1].map(fraction => <g key={fraction}><line x1="42" x2="638" y1={190 - fraction * 148} y2={190 - fraction * 148} className="insight-chart-grid"/><text x="25" y={194 - fraction * 148} textAnchor="end" className="insight-chart-label">{number(max * fraction, 1)}</text></g>)}
      <path d={`${path} L638,190 L42,190 Z`} fill={`url(#${id}-fill)`}/>
      <path d={path} fill="none" stroke="var(--berry-700)" strokeWidth="3" strokeLinejoin="round"/>
      {points.map(({ x, y, count, label }, index) => <g key={index}><circle cx={x} cy={y} r="4.5" fill="var(--bg-card)" stroke="var(--berry-700)" strokeWidth="2"><title>{label}: {count} outings</title></circle>{months === 6 && <text x={x} y={y - 14} textAnchor="middle" className="insight-point-label">{count}</text>}<text x={x} y="219" textAnchor="middle" className="insight-chart-label">{label}</text></g>)}
    </svg>
    <p className="insight-footnote">{buckets[0].date.toLocaleDateString("en-GB", { month: "short", year: "numeric" })} – {now.toLocaleDateString("en-GB", { month: "short", year: "numeric" })} · All statuses</p>
  </>;
}

export default function StatisticsDashboard({ statistics, snapshot, loading, snapshotLoading, refreshKey, onReport }: Props) {
  const [months, setMonths] = useState(6);
  const [asOf, setAsOf] = useState(() => Date.now());
  const [activity, setActivity] = useState<{ rows: OutingActivityRow[]; loading: boolean; error: string | null }>({ rows: [], loading: true, error: null });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      if (!active) return;
      setActivity({ rows: [], loading: true, error: null });
      try {
        // Read every report page: a chart of only the first page would misstate totals.
        const rows: OutingActivityRow[] = [];
        let page = 1;
        while (active) {
          const result = await getOutingActivityReport({ page, status: "all" });
          rows.push(...result.outings);
          if (!result.hasMore) break;
          if (!result.outings.length || page >= 500) throw new Error("The activity report is too large to chart completely. Use the detailed report below.");
          page++;
        }
        if (active) {
          setAsOf(Date.now());
          setActivity({ rows, loading: false, error: null });
        }
      } catch (error) {
        if (active) setActivity({ rows: [], loading: false, error: getApiError(error).message });
      }
    }
    void Promise.resolve().then(load);
    return () => { active = false; };
  }, [refreshKey, retry]);
  const stats = loading ? null : statistics;
  const people = snapshotLoading ? null : snapshot;
  const accountMix = [
    { label: "Students", count: people?.students, color: "var(--berry-700)" },
    { label: "Organizers", count: people?.organizers, color: "var(--berry-500)" },
    { label: "Moderators", count: people?.moderators, color: "var(--lavender-400)" },
    { label: "Administrators", count: people?.administrators, color: "var(--rose-400)" },
  ];
  const upcoming = activity.rows.filter(row => row.status === "open" && new Date(row.outingDate).getTime() > asOf).sort((a, b) => a.outingDate.localeCompare(b.outingDate)).slice(0, 3);
  const report = (tab: "participation" | "outings" | "moderation") => {
    onReport(tab);
    document.getElementById("statistics-reports")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  };
  return <div className="insights-dashboard" aria-label="Platform analytics overview" aria-busy={loading || snapshotLoading || activity.loading}>
    <div className="insight-hero-grid">
      <article className="insight-hero">
        <div className="insight-heading"><h2>Attendance</h2><span className="insight-live"><i/>{loading || snapshotLoading ? <Skeleton width={52} height={10} radius={999} /> : stats && people ? "Live" : "Data unavailable"}</span></div>
        <div className="insight-hero-body"><div><span className="insight-hero-number">{loading ? <Skeleton width={120} height={44} radius={12} /> : number(stats?.confirmedAttendances)}</span><p>confirmed attendances</p><div className="insight-hero-stats"><span><strong>{loading ? <Skeleton width={32} height={15} radius={6} /> : number(stats?.completedOutings)}</strong>Completed outings</span><span><strong>{loading ? <Skeleton width={40} height={15} radius={6} /> : number(stats?.averageAttendancePerCompletedOuting, 1)}</strong>Avg. attendance</span></div></div>
          <div className="insight-ring-wrap"><svg viewBox="0 0 160 160" className="insight-ring" role="img" aria-label={`Attendance rate: ${percent(stats?.attendanceRate)}`}><circle cx="80" cy="80" r="66" className="insight-ring-track"/><circle cx="80" cy="80" r="66" className="insight-ring-value" pathLength="100" strokeDasharray={`${clamp(stats?.attendanceRate ?? 0)} 100`}/></svg><div className="insight-ring-label"><strong>{loading ? <Skeleton width={48} height={20} radius={8} /> : percent(stats?.attendanceRate)}</strong><span>attendance rate</span></div></div>
        </div>
        <div className="insight-hero-footer"><span><strong>{loading ? <Skeleton width={44} height={16} radius={6} /> : number(stats?.totalAcceptedCarpoolPassengers)}</strong> accepted carpool passengers</span></div>
      </article>
      <article className="insight-panel insight-attention"><div className="insight-panel-title"><div><h3>Needs your attention</h3></div><ArrowUpRight size={21} aria-hidden="true"/></div>
        <button className="insight-queue-row" onClick={() => report("moderation")}><span className="insight-queue-dot"/><span>Unresolved reports</span><strong>{loading ? <Skeleton width={28} height={14} radius={6} /> : number(stats?.unresolvedReports)}</strong></button>
        <button className="insight-queue-row" onClick={() => report("participation")}><span className="insight-queue-dot insight-queue-dot--lavender"/><span>Pending requests (upcoming)</span><strong>{loading ? <Skeleton width={28} height={14} radius={6} /> : number(stats?.pendingParticipationRequests)}</strong></button>
        <Link className="insight-queue-row" to="/admin/staff"><span className="insight-queue-dot insight-queue-dot--rose"/><span>Pending staff applications</span><strong>{snapshotLoading ? <Skeleton width={28} height={14} radius={6} /> : number(people?.pendingApplications)}</strong></Link>
      </article>
    </div>

    <div className="insight-middle-grid">
      <article className="insight-panel insight-activity"><div className="insight-panel-title"><div><h3>Outing activity</h3></div><div className="insight-segmented" aria-label="Activity chart period">{[6, 12].map(value => <button key={value} aria-pressed={months === value} onClick={() => setMonths(value)}>{value} months</button>)}</div></div>
        {activity.loading ? (
          <div className="insight-chart-skeleton" role="status" aria-label="Loading outing activity">
            <div className="insight-chart-skeleton__bars" aria-hidden="true">
              {[42, 68, 54, 86, 64, 96, 74, 58, 90, 70, 78, 60].map((height, index) => (
                <Skeleton key={index} height={height} radius={10} />
              ))}
            </div>
            <Skeleton width={140} height={10} radius={999} />
          </div>
        ) : activity.error ? <div className="insight-chart-state" role="alert"><p>{activity.error}</p><button className="admin-button admin-button--small" onClick={() => setRetry(value => value + 1)}>Try again</button></div> : <OutingTrend rows={activity.rows} months={months} asOf={asOf}/>}
      </article>
      <article className="insight-panel insight-people"><div className="insight-panel-title"><div><h3>Account distribution</h3></div><UsersRound size={21} aria-hidden="true"/></div><div className="insight-account-total"><strong>{snapshotLoading ? <Skeleton width={72} height={34} radius={10} /> : number(people?.totalAccounts)}</strong><span>community accounts</span></div>
        <div className="insight-account-stack" aria-hidden="true">{accountMix.map(item => <span key={item.label} style={{ width: `${people?.totalAccounts ? (item.count ?? 0) / people.totalAccounts * 100 : 0}%`, background: item.color }}/>)}</div>
        <div className="insight-account-legend">{accountMix.map(item => <div key={item.label}><span><i style={{ background: item.color }}/>{item.label}</span><strong>{snapshotLoading ? <Skeleton width={64} height={16} radius={6} /> : <>{number(item.count)}<small>{people?.totalAccounts ? percent((item.count ?? 0) / people.totalAccounts * 100) : "—"}</small></>}</strong></div>)}</div>
        <Link className="insight-text-link" to="/admin/accounts">Account directory <ArrowUpRight size={15}/></Link>
      </article>
    </div>

    <div className="insight-bottom-grid">
      <article className="insight-panel insight-capacity"><div className="insight-panel-title"><div><h3>Capacity & budget</h3></div><ArrowDownRight size={21} aria-hidden="true"/></div>
        <div className="insight-capacity-value"><strong>{loading ? <Skeleton width={64} height={34} radius={10} /> : percent(stats?.averageCapacityUtilization)}</strong><span>average seats filled</span></div><div className="insight-capacity-track" aria-hidden="true"><span style={{ width: `${clamp(stats?.averageCapacityUtilization ?? 0)}%` }}/></div><div className="insight-scale"><span>0%</span><span>50%</span><span>100%</span></div><div className="insight-budget"><span>Average budget / person</span><strong>{loading ? <Skeleton width={76} height={18} radius={6} /> : <>{number(stats?.averageOutingBudget, 2)} <small>EGP</small></>}</strong></div>
      </article>
      <article className="insight-panel insight-upcoming"><div className="insight-panel-title"><div><h3>Upcoming outings</h3></div><button className="insight-text-link" onClick={() => report("outings")}>Full report <ArrowUpRight size={15}/></button></div>
        {activity.loading ? <div className="insight-agenda-skeleton" role="status" aria-label="Loading upcoming outings">
          {[0, 1, 2].map(index => <div className="insight-agenda-row" key={index} aria-hidden="true">
            <Skeleton width={44} height={44} radius={12} />
            <div className="insight-agenda-skeleton__copy"><Skeleton width="62%" height={12} radius={999} /><Skeleton width="42%" height={10} radius={999} /></div>
            <Skeleton width={46} height={12} radius={999} />
          </div>)}
        </div> : activity.error ? <p className="insight-footnote">Upcoming outings could not be loaded. Retry the activity chart.</p> : upcoming.length === 0 ? <div className="insight-empty"><CalendarDays size={28}/><p>No upcoming open outings yet.</p></div> : upcoming.map(row => { const date = new Date(row.outingDate); return <div className="insight-agenda-row" key={row.outingId}><div className="insight-date"><span>{date.toLocaleDateString("en-GB", { month: "short" })}</span><strong>{date.getDate()}</strong></div><div><strong>{row.outingTitle}</strong><span>{row.hostName} · {row.venueName}</span></div><span className="insight-agenda-seats">{row.acceptedParticipants}/{row.capacity}<small>seats filled</small></span></div>; })}
      </article>
    </div>

    <article className="insight-impact"><div><h3>Community activity</h3></div><div className="insight-impact-metrics">{[
      { label: "Average rating", value: stats?.averageOutingRating == null ? "—" : `${number(stats.averageOutingRating, 2)} / 5` },
      { label: "Reviews shared", value: number(stats?.reviewsWritten) },
      { label: "Quests completed", value: number(stats?.questCompletions) },
      { label: "Unique badges awarded", value: number(stats?.badgesAwarded) },
      { label: "Live announcements", value: number(stats?.publishedAnnouncements) },
      { label: "Verified students", value: number(stats?.verifiedStudents) },
      { label: "Verified organizers", value: number(stats?.verifiedOrganizers) },
    ].map(item => <div key={item.label}><strong>{loading ? <Skeleton width={44} height={20} radius={8} /> : item.value}</strong><span>{item.label}</span></div>)}</div></article>

    <div className="insight-moderation-strip"><span><i/> {snapshotLoading ? <Skeleton width={24} height={12} radius={999} /> : number(people?.restrictedAccounts)} restricted accounts</span><span>{snapshotLoading ? <Skeleton width={24} height={12} radius={999} /> : number(people?.activeSanctions)} active sanctions</span><span>{snapshotLoading ? <Skeleton width={24} height={12} radius={999} /> : number(people?.totalSanctions)} sanctions recorded</span><span>{snapshotLoading ? <Skeleton width={24} height={12} radius={999} /> : number(people?.revokedSanctions)} revoked</span><Link to="/admin/reports">Moderation workspace <ArrowUpRight size={14}/></Link></div>
  </div>;
}
