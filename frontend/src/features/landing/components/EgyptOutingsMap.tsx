import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Sparkles } from "lucide-react";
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
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

export default function EgyptOutingsMap({ discoverUrl }: { discoverUrl: string }) {
  const { theme } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const [data, setData] = useState<HeatmapData | null>(null);
  const [error, setError] = useState(false);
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
    const map = L.map(container.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      minZoom: 5,
      maxZoom: 16,
      maxBounds: [[19, 22], [34, 39]],
      maxBoundsViscosity: 0.85,
    });
    map.fitBounds(EGYPT_BOUNDS, { padding: [12, 12] });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layerRef.current?.remove();
    layerRef.current = L.tileLayer(
      `https://{s}.basemaps.cartocdn.com/${theme === "dark" ? "dark_all" : "voyager"}/{z}/{x}/{y}{r}.png`,
      { subdomains: "abcd", attribution: TILE_ATTRIBUTION, maxZoom: 19 },
    ).addTo(map);
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !data) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();
    const max = Math.max(1, ...data.areas.map((area) => area.count));
    data.areas.forEach((area) => {
      // The logarithm keeps a large neighborhood from blanketing smaller
      // neighborhoods; the side ranking retains exact, linear comparisons.
      const strength = Math.log1p(area.count) / Math.log1p(max);
      const marker = L.circleMarker([area.latitude, area.longitude], {
        radius: 7 + 7 * strength,
        color: theme === "dark" ? "#fff0dd" : "#721c48",
        weight: 2,
        fillColor: theme === "dark" ? "#ffc58f" : "#b32668",
        fillOpacity: 0.7 + 0.25 * strength,
        className: `landing-map__point landing-map__point--${Math.round(strength * 4)}`,
      }).addTo(map);
      const tooltip = document.createElement("span");
      tooltip.textContent = `${area.name}: ${area.count.toLocaleString()} ${area.count === 1 ? "outing" : "outings"} created`;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -12] });
      marker.on("mouseover", () => setSelected(area.id));
      marker.on("mouseout", () => setSelected(null));
      marker.on("click", () => {
        setSelected(area.id);
        map.flyTo([area.latitude, area.longitude], Math.max(map.getZoom(), 12));
        marker.openTooltip();
      });
      markersRef.current.set(area.id, marker);
    });
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current.clear();
    };
  }, [data, theme]);

  const areas = data?.areas ?? [];
  const max = Math.max(1, ...areas.map((area) => area.count));
  const active = areas.find((area) => area.id === selected);

  function focusArea(area: MapArea) {
    setSelected(area.id);
    mapRef.current?.flyTo([area.latitude, area.longitude], 12);
    markersRef.current.get(area.id)?.openTooltip();
  }

  return (
    <section className="landing-map-section" id="outing-map" aria-labelledby="landing-map-heading">
      <div className="landing-map-section__inner">
        <div className="landing-map-section__intro">
          <span className="landing-map-section__eyebrow"><Sparkles size={16} aria-hidden="true" /> REAL PLACES, REAL MOMENTS</span>
          <h2 id="landing-map-heading">Discover where Egypt <em>comes together.</em></h2>
          <p>Explore the neighborhoods where our community is making plans. Each glow represents outings created in that area; brighter places have more to discover.</p>
          {data && <p className="landing-map-section__total">{data.mappedCount.toLocaleString()} {data.mappedCount === 1 ? "outing" : "outings"} created in mapped areas</p>}
          {areas.length > 0 && <div className="landing-map-section__ranking" aria-label="Most active mapped areas">
            <span className="landing-map-section__ranking-title">MOST ACTIVE AREAS</span>
            {areas.slice(0, 4).map((area, index) => (
              <button type="button" key={area.id} onMouseEnter={() => setSelected(area.id)}
                onMouseLeave={() => setSelected(null)} onFocus={() => setSelected(area.id)}
                onBlur={() => setSelected(null)} onClick={() => focusArea(area)}
                aria-label={`${area.name}: ${area.count} outings created. Show on map`}>
                <span>{String(index + 1).padStart(2, "0")} · {area.name}</span>
                <span className="landing-map-section__ranking-bar" aria-hidden="true"><i style={{ width: `${100 * area.count / max}%` }} /></span>
                <strong>{area.count.toLocaleString()}</strong>
              </button>
            ))}
          </div>}
          {active && <div className="landing-map-section__spotlight" role="status"><span>{active.name}</span><strong>{active.count.toLocaleString()} {active.count === 1 ? "outing" : "outings"} created</strong></div>}
          {!active && data && areas.length > 0 && <p className="landing-map-section__hint">Hover over a glow for the exact count. Zoom in to see nearby neighborhoods.</p>}
          {data && areas.length === 0 && <p className="landing-map-section__hint">The first outings with mapped locations will light up this map.</p>}
          {error && <p className="landing-map-section__hint" role="status">The map counts are unavailable right now. Please try again later.</p>}
          <Link to={discoverUrl} className="landing-map-section__link">Discover outings <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="landing-map" aria-label="Navigable street map of Egypt and outing locations">
          <div className="landing-map__canvas" ref={container} role="application" aria-label="Egypt map. Drag to pan and use the zoom buttons to explore neighborhoods." />
          <div className="landing-map__bottom"><span>Outings are grouped by the venue’s neighborhood or listed area.</span></div>
        </div>
        {data && data.unmappedCount > 0 && <p className="landing-map-section__footnote">{data.unmappedCount.toLocaleString()} {data.unmappedCount === 1 ? "outing has" : "outings have"} no recognizable area and {data.unmappedCount === 1 ? "is" : "are"} not placed on the map.</p>}
      </div>
    </section>
  );
}
