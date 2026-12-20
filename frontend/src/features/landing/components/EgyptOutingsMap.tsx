import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";
import api from "../../../api/client";
import { useTheme } from "../../../shared/theme/theme-context";
import "./egypt-outings-map.css";

interface MapArea {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  count: number;
}

interface HeatmapData {
  areas: MapArea[];
  mappedCount: number;
  unmappedCount: number;
}

const EGYPT_BOUNDS = L.latLngBounds([21.7, 24.5], [31.75, 36.9]);
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function EgyptOutingsMap({ discoverUrl }: { discoverUrl: string }) {
  const { theme } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const [data, setData] = useState<HeatmapData | null>(null);
  const [error, setError] = useState(false);
  const [view, setView] = useState<"cairo" | "alexandria" | "egypt">("cairo");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get<HeatmapData>("/outings/public/heatmap", { signal: controller.signal })
      .then(({ data: result }) => setData(result))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          console.error("Could not load the outings map", reason);
          setError(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!container.current) return;
    const markers = markersRef.current;
    const map = L.map(container.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      minZoom: 5,
      maxZoom: 16,
      maxBounds: [[19, 22], [34, 39]],
      maxBoundsViscosity: 0.85,
    });
    map.attributionControl.setPrefix(false);
    map.setView([30.045, 31.25], 11);
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(container.current);
    mapRef.current = map;
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layerRef.current?.remove();
    layerRef.current = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      { attribution: TILE_ATTRIBUTION, maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin" },
    ).addTo(map);
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !data) return;
    const markers = markersRef.current;
    markers.forEach((marker) => marker.remove());
    markers.clear();
    const max = Math.max(1, ...data.areas.map((area) => area.count));
    data.areas.forEach((area) => {
      // The logarithm keeps a large neighborhood from blanketing smaller
      // neighborhoods; the side ranking retains exact, linear comparisons.
      const strength = Math.log1p(area.count) / Math.log1p(max);
      const marker = L.circleMarker([area.latitude, area.longitude], {
        radius: 8 + 10 * strength,
        color: theme === "dark" ? "#f1bddc" : "#812f67",
        weight: 2,
        fillColor: strength > .65 ? "#b33579" : strength > .3 ? "#a382bf" : "#d68fb6",
        fillOpacity: 0.16 + 0.16 * strength,
        className: `landing-map__point landing-map__point--${Math.round(strength * 4)}`,
      }).addTo(map);
      const tooltip = document.createElement("span");
      tooltip.textContent = `${area.name}: ${area.count.toLocaleString()} ${area.count === 1 ? "outing" : "outings"} created`;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -12], permanent: area.count === max, className: "landing-map__area-label" });
      marker.on("mouseover", () => setSelected(area.id));
      marker.on("mouseout", () => setSelected(null));
      marker.on("click", () => {
        setSelected(area.id);
        map.flyTo([area.latitude, area.longitude], Math.max(map.getZoom(), 12));
        marker.openTooltip();
      });
      markers.set(area.id, marker);
    });
    return () => {
      markers.forEach((marker) => marker.remove());
      markers.clear();
    };
  }, [data, theme]);

  const areas = data?.areas ?? [];
  const max = Math.max(1, ...areas.map((area) => area.count));

  function focusArea(area: MapArea) {
    setSelected(area.id);
    mapRef.current?.flyTo([area.latitude, area.longitude], 12);
    markersRef.current.get(area.id)?.openTooltip();
  }

  function changeView(next: "cairo" | "alexandria" | "egypt") {
    setView(next);
    setSelected(null);
    if (next === "egypt") mapRef.current?.flyToBounds(EGYPT_BOUNDS, { padding: [22, 22] });
    else mapRef.current?.flyTo(next === "cairo" ? [30.045, 31.25] : [31.23, 29.96], next === "cairo" ? 11 : 12);
  }

  return (
    <section className={`landing-map-section landing-map-section--${theme}`} id="outing-map" aria-labelledby="landing-map-heading">
      <div className="landing-map-section__heading landing-section-heading-wrap">
          <h2 id="landing-map-heading" className="landing-section-heading">DISCOVER</h2>
      </div>
      <div className="landing-map-section__inner">
        <div className="landing-map-section__intro">
          <h3 className="landing-map-section__tagline">Discover where Egypt <em>comes together.</em></h3>
          {areas.length > 0 && <div className="landing-map-section__ranking" aria-label="Most active mapped areas">
            <span className="landing-map-section__ranking-title">MOST ACTIVE AREAS</span>
            {areas.slice(0, 4).map((area, index) => (
              <button type="button" key={area.id} className={selected === area.id ? "is-active" : undefined} onMouseEnter={() => setSelected(area.id)}
                onMouseLeave={() => setSelected(null)} onFocus={() => setSelected(area.id)}
                onBlur={() => setSelected(null)} onClick={() => focusArea(area)}
                aria-label={`${area.name}: ${area.count} outings created. Show on map`}>
                <span>{String(index + 1).padStart(2, "0")} · {area.name}</span>
                <span className="landing-map-section__ranking-bar" aria-hidden="true"><i style={{ width: `${100 * area.count / max}%` }} /></span>
                <strong>{area.count.toLocaleString()}</strong>
              </button>
            ))}
          </div>}
          {data && areas.length === 0 && <p className="landing-map-section__hint">The first outings with mapped locations will light up this map.</p>}
          {error && <p className="landing-map-section__hint" role="status">The map counts are unavailable right now. Please try again later.</p>}
          <Link to={discoverUrl} className="landing-map-section__link">Discover outings <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="landing-map" aria-label="Navigable street map of Egypt and outing locations">
          <div className="landing-map__toolbar">
            <span><MapPin size={15} aria-hidden="true" /> Explore the map</span>
            <div role="group" aria-label="Map view">
              {(["cairo", "alexandria", "egypt"] as const).map(place => <button type="button" key={place} aria-pressed={view === place} onClick={() => changeView(place)}>{place === "cairo" ? "Cairo & Giza" : place === "alexandria" ? "Alexandria" : "All Egypt"}</button>)}
            </div>
          </div>
          <div className="landing-map__canvas" ref={container} role="application" aria-label="Egypt map. Drag to pan and use the zoom buttons to explore neighborhoods." />
          <div className="landing-map__bottom" aria-hidden="true" />
        </div>
        {data && data.unmappedCount > 0 && <p className="landing-map-section__footnote">{data.unmappedCount.toLocaleString()} {data.unmappedCount === 1 ? "outing has" : "outings have"} no recognizable area and {data.unmappedCount === 1 ? "is" : "are"} not placed on the map.</p>}
      </div>
    </section>
  );
}
