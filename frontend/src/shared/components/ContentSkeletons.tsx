import { Skeleton, SkeletonText } from "./Skeleton";

export function CompactAnnouncementSkeleton() {
  return (
    <article className="org-announcement-card org-announcement-card--compact sk-content-card" aria-hidden="true">
      <div className="org-ann-cover org-ann-cover--compact"><Skeleton width="100%" height="100%" radius={0} /></div>
      <div className="org-announcement-card__body">
        <Skeleton width="80%" height={20} />
        <SkeletonText lines={2} />
        <Skeleton width={70} height={12} />
      </div>
    </article>
  );
}

export function CarpoolCardSkeleton({ context = false }: { context?: boolean }) {
  return <article className="ks-stub sk-content-card" aria-hidden="true">
    {context && <div className="ks-stub__context"><Skeleton width="56%" height={14} /><Skeleton width={110} height={12} /></div>}
    <div className="ks-stub__body">
      <div className="ks-stub__left"><Skeleton width={80} height={30} /><Skeleton width={95} height={12} /><Skeleton width={90} height={14} /></div>
      <div className="ks-stub__center"><div className="ks-stub__role-row"><Skeleton width={150} height={24} radius={999} /><Skeleton width={60} height={24} radius={999} /></div><div className="ks-route"><Skeleton width="100%" height={3} /></div><div className="ks-stub__driver"><Skeleton width={40} height={40} radius={999} /><SkeletonText lines={2} /></div></div>
      <div className="ks-stub__right"><div className="sk-inline">{[0,1,2].map(i => <Skeleton key={i} width={26} height={26} radius={8} />)}</div><Skeleton width={120} height={12} /><Skeleton width={135} height={36} radius={999} /></div>
    </div>
  </article>;
}

export function PassengerCardSkeleton() {
  return <div className="ks-polaroid-card sk-content-card" aria-hidden="true"><div className="sk-inline"><Skeleton width={40} height={40} radius={999} /><SkeletonText lines={2} /></div><Skeleton width={90} height={24} radius={999} /><div className="sk-inline"><Skeleton width={80} height={32} radius={999} /><Skeleton width={80} height={32} radius={999} /></div></div>;
}

export function VenueOptionsSkeleton() {
  return <div className="ks-place-tags" role="status" aria-label="Loading places">{[0,1,2].map(i => <div className="ks-place-tag sk-content-card" key={i} aria-hidden="true"><div className="sk-inline"><Skeleton width={16} height={16} radius={999} /><div className="sk-content-copy"><Skeleton width={160} height={14} /><Skeleton width={110} height={12} /></div></div></div>)}</div>;
}

export function OrganizerAnnouncementSkeleton() {
  return <article className="org-announcement-card sk-content-card" aria-hidden="true"><div className="org-ann-cover"><Skeleton width="100%" height="100%" radius={0} /></div><div className="org-announcement-card__body"><Skeleton width="78%" height={26} /><SkeletonText lines={2} /><div className="org-announcement-card__dates">{[0,1].map(i => <div className="org-date-pill" key={i}><Skeleton width={44} height={10} /><Skeleton width="85%" height={14} /></div>)}</div><div className="org-announcement-card__metrics"><Skeleton width={80} height={26} radius={999} /></div><div className="org-announcement-card__actions">{[0,1,2].map(i => <Skeleton key={i} width={76} height={34} radius={999} />)}</div></div></article>;
}

export function AnnouncementFormSkeleton() {
  return <section className="announcement-page announcement-form" role="status" aria-label="Loading announcement form"><div className="org-page-skeleton__head sk-content-copy"><Skeleton width={130} height={12} /><Skeleton width="55%" height={42} /><Skeleton width="70%" height={14} /></div><div className="announcement-form__layout"><div className="announcement-form__main">{[0,1,2].map(group => <section className="org-section-card announcement-form__section sk-content-card" key={group} aria-hidden="true"><Skeleton width={150} height={23} /><div className="announcement-form__grid">{[0,1,2,3].map(i => <div className="announcement-form__field sk-content-copy" key={i}><Skeleton width={90} height={12} /><Skeleton width="100%" height={group === 0 && i === 2 ? 100 : 46} radius={14} /></div>)}</div></section>)}</div><aside className="announcement-form__aside"><OrganizerAnnouncementSkeleton /></aside></div></section>;
}

export function ContactConsentSkeleton() {
  return <div className="ks-clasp-card sk-content-card" role="status" aria-label="Loading contact consent"><Skeleton width="60%" height={20} /><div className="ks-clasp-stage"><div className="sk-content-copy"><Skeleton width={45} height={45} radius={999} /><Skeleton width={95} height={12} /></div><Skeleton width={32} height={32} radius={999} /><div className="sk-content-copy"><Skeleton width={45} height={45} radius={999} /><Skeleton width={95} height={12} /></div></div><SkeletonText lines={2} /><div className="sk-inline"><Skeleton width={140} height={38} radius={999} /><Skeleton width={90} height={38} radius={999} /></div></div>;
}

export function OrganizationProfileSkeleton() {
  return <section className="organization-profile" role="status" aria-label="Loading organization profile" aria-busy="true"><div className="organization-form">
    <header className="org-profile-hero"><div className="org-profile-hero__inner"><div className="org-profile-hero__logo-wrap"><Skeleton onDark width={100} height={100} radius={24} /></div><div className="org-profile-hero__content"><Skeleton onDark width={100} height={12} /><Skeleton onDark width="75%" height={40} /><Skeleton onDark width={150} height={26} radius={999} /></div><div className="org-profile-hero__actions"><Skeleton onDark width={140} height={42} radius={999} /></div></div></header>
    <div className="organization-form__layout"><div className="organization-form__main">{[0,1].map(i => <div key={i} className="org-section-card sk-content-card sk-organization-section"><div className="sk-inline"><Skeleton width={42} height={42} radius={14} /><Skeleton width={180} height={24} /></div><SkeletonText lines={3} /><div className="sk-profile-facts">{[0,1,2,3].map(n => <div key={n} className="sk-content-copy"><Skeleton width={90} height={12} /><Skeleton width="90%" height={18} /></div>)}</div></div>)}</div><aside className="organization-form__side"><section className="org-section-card sk-organization-section" aria-hidden="true"><Skeleton width={180} height={24} />{[0,1].map(i => <div key={i} className="org-announcement-card org-announcement-card--compact"><div className="org-ann-cover org-ann-cover--compact"><Skeleton width="100%" height="100%" radius={0} /></div><div className="org-announcement-card__body"><Skeleton width="80%" height={20} /><SkeletonText lines={2} /><Skeleton width={70} height={12} /></div></div>)}</section></aside></div>
  </div></section>;
}
