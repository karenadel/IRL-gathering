import { Skeleton, SkeletonText } from "../../../shared/components/Skeleton";
import "../profile.css";

export default function ProfileLoadingSkeleton() {
  return <div className="profile-screen" role="status" aria-label="Loading your profile" aria-busy="true">
    <header className="profile-topbar"><Skeleton width={140} height={28} /><Skeleton width={160} height={40} radius={999} /></header>
    <main className="profile-canvas">
      <section className="profile-hero" aria-hidden="true"><div className="profile-hero__body">
        <div className="profile-portrait"><Skeleton onDark width={120} height={120} radius={999} /></div>
        <div className="profile-hero__identity"><Skeleton onDark width={100} height={12} /><Skeleton onDark width="80%" height={48} /><Skeleton onDark width={200} height={16} /><div className="sk-inline">{[0,1,2].map(i => <Skeleton onDark key={i} width={85} height={25} radius={999} />)}</div></div>
        <div className="profile-hero__actions"><Skeleton onDark width={165} height={44} radius={14} /><Skeleton onDark width={165} height={44} radius={14} /></div>
      </div></section>
      <div className="profile-grid">{[0,1].map(column => <div key={column} className={`profile-column ${column === 0 ? "profile-column--main" : "profile-column--side"}`}>{[0,1].map(card => <section className="profile-card" key={card} aria-hidden="true"><header className="profile-card__head"><Skeleton width={44} height={44} radius={16} /><Skeleton width="55%" height={24} /></header><div className="profile-card__body"><div className="sk-profile-facts">{[0,1,2,3].map(i => <div className="sk-content-copy" key={i}><Skeleton width={80} height={12} /><Skeleton width="80%" height={17} /></div>)}</div><SkeletonText lines={2} /></div></section>)}</div>)}</div>
    </main>
  </div>;
}
