import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Skeleton, SkeletonText } from "../../../shared/components/Skeleton";
import "./egypt-outings-map.css";

const EgyptOutingsMap = lazy(() => import("./EgyptOutingsMap"));

function MapPlaceholder() {
  return (
    <section id="outing-map" className="landing-map-section" aria-label="Loading outings map" aria-busy="true">
      <div className="landing-map-section__heading landing-section-heading-wrap">
        <h2 className="landing-section-heading">DISCOVER</h2>
      </div>
      <div className="landing-map-section__inner">
        <div className="landing-map-section__intro"><SkeletonText lines={3} /></div>
        <div className="landing-map"><Skeleton className="landing-map__canvas" /></div>
      </div>
    </section>
  );
}

export default function DeferredOutingsMap({ discoverUrl }: { discoverUrl: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (nearViewport || !container.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setNearViewport(true);
      observer.disconnect();
    }, { rootMargin: "600px 0px" });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [nearViewport]);

  return (
    <div ref={container}>
      {nearViewport ? (
        <Suspense fallback={<MapPlaceholder />}><EgyptOutingsMap discoverUrl={discoverUrl} /></Suspense>
      ) : <MapPlaceholder />}
    </div>
  );
}
