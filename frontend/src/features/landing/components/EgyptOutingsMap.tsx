import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Sparkles } from "lucide-react";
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

interface SparkOffset {
  angle: number;
  radius: number;
  size: number;
  alpha: number;
  tone: 0 | 1 | 2;
}

const EGYPT_BOUNDS = L.latLngBounds([21.7, 24.5], [31.75, 36.9]);
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Deterministic hash + PRNG so night-light stipples stay stable across zooms and renders. */
function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSparks(areaId: string, strength: number): SparkOffset[] {
  const rand = mulberry32(hashString(areaId));
  const total = Math.round(18 + strength * 40);
  const sparks: SparkOffset[] = [];
  for (let i = 0; i < total; i++) {
    // Bias radii toward the core so clusters feel like organic city lights.
    const radius = Math.pow(rand(), 1.65);
    const angle = rand() * Math.PI * 2;
    const size = 0.9 + Math.pow(rand(), 2) * (1.8 + strength * 1.1);
    const alpha = 0.35 + (1 - radius) * 0.55;
    const pick = rand();
    const tone: 0 | 1 | 2 = pick < 0.28 ? 2 : pick < 0.72 ? 1 : 0;
    sparks.push({ angle, radius, size, alpha, tone });
  }
  return sparks;
}

function buildConstellationLinks(areas: MapArea[]): [MapArea, MapArea][] {
  if (areas.length < 2) return [];
  const edges = new Map<string, [MapArea, MapArea]>();
  const addEdge = (a: MapArea, b: MapArea) => {
    if (a.id === b.id) return;
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (!edges.has(key)) edges.set(key, [a, b]);
  };
  const distSq = (a: MapArea, b: MapArea) => {
    const dLat = a.latitude - b.latitude;
    const dLng = a.longitude - b.longitude;
    return dLat * dLat + dLng * dLng;
  };

  // Connect the hottest hub to its top nearby areas (radiating network feel).
  const hub = areas[0];
  areas.slice(1, Math.min(areas.length, 7)).forEach((area) => addEdge(hub, area));

  // Connect every area to its closest neighbor so secondary regions link cleanly.
  for (const area of areas) {
    let best: MapArea | null = null;
    let bestDist = Infinity;
    for (const candidate of areas) {
      if (candidate.id === area.id) continue;
      const d = distSq(area, candidate);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    if (best) addEdge(area, best);
  }
  return [...edges.values()];
}

function createPinIcon(isFeatured: boolean, isActive: boolean, strength: number, theme: string): L.DivIcon {
  if (isFeatured || isActive) {
    const size = isActive ? 38 : 34;
    const height = Math.round(size * 1.28);
    const uid = isActive ? "active" : "hub";
    const fillTop = theme === "dark" ? "#ffe3a8" : "#ff9b7a";
    const fillMid = theme === "dark" ? "#ff7c4d" : "#d62d7a";
    const fillBot = theme === "dark" ? "#b82475" : "#6e1645";
    const stroke = theme === "dark" ? "#fff6e5" : "#fff7f2";
    return L.divIcon({
      className: `landing-map__pin-wrapper ${isActive ? "is-active" : "is-hub"}`,
      iconSize: [size, height],
      iconAnchor: [size / 2, height - 2],
      tooltipAnchor: [0, -(height - 4)],
      html: `
        <span class="landing-map__pin-ring" aria-hidden="true"></span>
        <svg class="landing-map__pin-svg" width="${size}" height="${height}" viewBox="0 0 36 46" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="irl-pin-${uid}" x1="18" y1="2" x2="18" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${fillTop}" />
              <stop offset="48%" stop-color="${fillMid}" />
              <stop offset="100%" stop-color="${fillBot}" />
            </linearGradient>
          </defs>
          <path d="M18 2.5C9.44 2.5 2.5 9.44 2.5 18C2.5 28.9 18 43.5 18 43.5C18 43.5 33.5 28.9 33.5 18C33.5 9.44 26.56 2.5 18 2.5Z"
            fill="url(#irl-pin-${uid})" stroke="${stroke}" stroke-width="2.1" />
          <circle cx="18" cy="17.5" r="6.2" fill="#fffaf0" fill-opacity="0.96" />
          <circle cx="18" cy="17.5" r="2.7" fill="${fillBot}" />
        </svg>
      `,
    });
  }

  const size = Math.round(14 + strength * 12);
  return L.divIcon({
    className: "landing-map__beacon-wrapper",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -Math.round(size / 2) - 2],
    html: `<span class="landing-map__beacon landing-map__beacon--${Math.round(strength * 4)}" aria-hidden="true"><i></i></span>`,
  });
}

export default function EgyptOutingsMap({ discoverUrl }: { discoverUrl: string }) {
  const { theme } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const selectedRef = useRef<string | null>(null);
  const themeRef = useRef(theme);
  const drawRef = useRef<() => void>(() => {});
  const [data, setData] = useState<HeatmapData | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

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

  const areas = useMemo(() => data?.areas ?? [], [data]);
  const max = useMemo(() => Math.max(1, ...areas.map((area) => area.count)), [areas]);
  const hubId = areas[0]?.id ?? null;

  const sparkMap = useMemo(() => {
    const map = new Map<string, { strength: number; sparks: SparkOffset[] }>();
    for (const area of areas) {
      const strength = Math.log1p(area.count) / Math.log1p(max);
      map.set(area.id, { strength, sparks: buildSparks(area.id, strength) });
    }
    return map;
  }, [areas, max]);

  const links = useMemo(() => buildConstellationLinks(areas), [areas]);

  useEffect(() => {
    drawRef.current = () => {
      const map = mapRef.current;
      const canvas = canvasRef.current;
      if (!map || !canvas) return;
      const size = map.getSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size.x * dpr) || canvas.height !== Math.round(size.y * dpr)) {
        canvas.width = Math.round(size.x * dpr);
        canvas.height = Math.round(size.y * dpr);
        canvas.style.width = `${size.x}px`;
        canvas.style.height = `${size.y}px`;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.x, size.y);

      if (areas.length === 0) return;

      const isDark = themeRef.current === "dark";
      const zoom = map.getZoom();
      // Gently expand glow radius as the user zooms into neighborhood streets.
      const zoomScale = Math.max(0.75, Math.min(2.15, 0.72 + (zoom - 5) * 0.19));
      const activeId = selectedRef.current;

      // Subtle atmospheric plum/magenta edge glow anchored over the hottest cluster.
      const projected = new Map<string, L.Point>();
      for (const area of areas) {
        projected.set(area.id, map.latLngToContainerPoint([area.latitude, area.longitude]));
      }

      // 1) Radiant constellation arcs connecting active neighborhoods.
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
      for (const [from, to] of links) {
        const p1 = projected.get(from.id);
        const p2 = projected.get(to.id);
        if (!p1 || !p2) continue;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 6) continue;

        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const bend = Math.min(48, distance * 0.22);
        const cx = mx - (dy / distance) * bend;
        const cy = my + (dx / distance) * bend;
        const isLit = activeId !== null && (from.id === activeId || to.id === activeId);

        const grad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
        if (isDark) {
          grad.addColorStop(0, `rgba(255, 190, 110, ${isLit ? 0.72 : 0.34})`);
          grad.addColorStop(0.5, `rgba(242, 71, 149, ${isLit ? 0.62 : 0.26})`);
          grad.addColorStop(1, `rgba(185, 132, 255, ${isLit ? 0.56 : 0.22})`);
        } else {
          grad.addColorStop(0, `rgba(196, 56, 118, ${isLit ? 0.55 : 0.28})`);
          grad.addColorStop(0.5, `rgba(232, 108, 126, ${isLit ? 0.45 : 0.22})`);
          grad.addColorStop(1, `rgba(145, 88, 190, ${isLit ? 0.42 : 0.18})`);
        }

        // Soft outer halo line
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(cx, cy, p2.x, p2.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = isLit ? 4.2 : 2.6;
        ctx.globalAlpha = isLit ? 0.36 : 0.18;
        ctx.stroke();

        // Crisp core constellation filament
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(cx, cy, p2.x, p2.y);
        ctx.lineWidth = isLit ? 1.8 : 1.1;
        ctx.globalAlpha = isLit ? 0.92 : 0.58;
        ctx.stroke();
      }
      ctx.restore();

      // 2) Multi-layered nebula density blooms (violet -> magenta -> warm coral-gold).
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
      for (const area of areas) {
        const pt = projected.get(area.id);
        const entry = sparkMap.get(area.id);
        if (!pt || !entry) continue;
        if (pt.x < -180 || pt.y < -180 || pt.x > size.x + 180 || pt.y > size.y + 180) continue;

        const { strength } = entry;
        const isActive = area.id === activeId;
        const boost = isActive ? 1.24 : 1;
        const outerR = (38 + strength * 58) * zoomScale * boost;
        const midR = (20 + strength * 34) * zoomScale * boost;
        const coreR = (9 + strength * 14) * zoomScale * boost;

        const outer = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, outerR);
        if (isDark) {
          outer.addColorStop(0, `rgba(176, 62, 232, ${0.26 + strength * 0.2})`);
          outer.addColorStop(0.55, `rgba(128, 36, 178, ${0.12 + strength * 0.1})`);
          outer.addColorStop(1, "rgba(128, 36, 178, 0)");
        } else {
          outer.addColorStop(0, `rgba(168, 72, 165, ${0.12 + strength * 0.12})`);
          outer.addColorStop(0.6, `rgba(196, 62, 128, ${0.05 + strength * 0.06})`);
          outer.addColorStop(1, "rgba(196, 62, 128, 0)");
        }
        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, outerR, 0, Math.PI * 2);
        ctx.fill();

        const mid = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, midR);
        if (isDark) {
          mid.addColorStop(0, `rgba(255, 62, 148, ${0.38 + strength * 0.24})`);
          mid.addColorStop(0.55, `rgba(218, 36, 122, ${0.18 + strength * 0.14})`);
          mid.addColorStop(1, "rgba(218, 36, 122, 0)");
        } else {
          mid.addColorStop(0, `rgba(214, 42, 118, ${0.22 + strength * 0.18})`);
          mid.addColorStop(0.55, `rgba(228, 86, 128, ${0.09 + strength * 0.08})`);
          mid.addColorStop(1, "rgba(228, 86, 128, 0)");
        }
        ctx.fillStyle = mid;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, midR, 0, Math.PI * 2);
        ctx.fill();

        const core = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, coreR);
        if (isDark) {
          core.addColorStop(0, `rgba(255, 224, 152, ${isActive ? 0.85 : 0.62})`);
          core.addColorStop(0.45, `rgba(255, 130, 96, ${isActive ? 0.55 : 0.34})`);
          core.addColorStop(1, "rgba(255, 100, 120, 0)");
        } else {
          core.addColorStop(0, `rgba(255, 184, 122, ${isActive ? 0.55 : 0.36})`);
          core.addColorStop(0.55, `rgba(218, 46, 112, ${isActive ? 0.28 : 0.18})`);
          core.addColorStop(1, "rgba(218, 46, 112, 0)");
        }
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, coreR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3) Organic city-light stipple particles around each hotspot.
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
      for (const area of areas) {
        const pt = projected.get(area.id);
        const entry = sparkMap.get(area.id);
        if (!pt || !entry) continue;
        if (pt.x < -120 || pt.y < -120 || pt.x > size.x + 120 || pt.y > size.y + 120) continue;

        const spread = (24 + entry.strength * 38) * zoomScale;
        for (const spark of entry.sparks) {
          const sx = pt.x + Math.cos(spark.angle) * spark.radius * spread;
          const sy = pt.y + Math.sin(spark.angle) * spark.radius * spread;
          if (isDark) {
            ctx.fillStyle =
              spark.tone === 2
                ? `rgba(255, 212, 136, ${spark.alpha})`
                : spark.tone === 1
                  ? `rgba(255, 92, 168, ${spark.alpha * 0.92})`
                  : `rgba(196, 128, 255, ${spark.alpha * 0.85})`;
          } else {
            ctx.fillStyle =
              spark.tone === 2
                ? `rgba(222, 92, 86, ${spark.alpha * 0.65})`
                : spark.tone === 1
                  ? `rgba(182, 32, 102, ${spark.alpha * 0.62})`
                  : `rgba(132, 72, 178, ${spark.alpha * 0.55})`;
          }
          ctx.beginPath();
          ctx.arc(sx, sy, spark.size * (0.85 + Math.min(zoom - 5, 4) * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };
  }, [areas, links, sparkMap]);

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
    map.fitBounds(EGYPT_BOUNDS, { padding: [18, 18] });
    mapRef.current = map;

    let rafId = 0;
    const scheduleDraw = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => drawRef.current());
    };
    map.on("move zoom zoomend resize viewreset", scheduleDraw);

    const markers = markersRef.current;
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      map.off("move zoom zoomend resize viewreset", scheduleDraw);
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
      `https://{s}.basemaps.cartocdn.com/${theme === "dark" ? "dark_all" : "voyager"}/{z}/{x}/{y}{r}.png`,
      { subdomains: "abcd", attribution: TILE_ATTRIBUTION, maxZoom: 19 },
    ).addTo(map);
    drawRef.current();
  }, [theme]);

  useEffect(() => {
    drawRef.current();
  }, [areas, links, selected, theme]);

  useEffect(() => {
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!map || areas.length === 0) return;
    markers.forEach((marker) => marker.remove());
    markers.clear();

    areas.forEach((area) => {
      const strength = sparkMap.get(area.id)?.strength ?? 0.5;
      const isFeatured = area.id === hubId;
      const marker = L.marker([area.latitude, area.longitude], {
        icon: createPinIcon(isFeatured, false, strength, theme),
        zIndexOffset: isFeatured ? 500 : Math.round(strength * 200),
        title: `${area.name}: ${area.count} ${area.count === 1 ? "outing" : "outings"}`,
      }).addTo(map);

      const tooltip = document.createElement("span");
      tooltip.className = "landing-map__tooltip-content";
      const label = document.createElement("strong");
      label.textContent = area.name;
      const count = document.createElement("em");
      count.textContent = `${area.count.toLocaleString()} ${area.count === 1 ? "outing" : "outings"} created`;
      tooltip.append(label, count);
      marker.bindTooltip(tooltip, {
        direction: "top",
        offset: [0, -8],
        opacity: 1,
      });

      marker.on("mouseover", () => setSelected(area.id));
      marker.on("mouseout", () => setSelected((current) => (current === area.id ? null : current)));
      marker.on("click", () => {
        setSelected(area.id);
        map.flyTo([area.latitude, area.longitude], Math.max(map.getZoom(), 12), { duration: 0.9 });
        marker.openTooltip();
      });
      markers.set(area.id, marker);
    });

    return () => {
      markers.forEach((marker) => marker.remove());
      markers.clear();
    };
  }, [areas, hubId, sparkMap, theme]);

  // Swap only the active/featured pin icon on hover so tooltips never flicker.
  useEffect(() => {
    markersRef.current.forEach((marker, areaId) => {
      const strength = sparkMap.get(areaId)?.strength ?? 0.5;
      const isFeatured = areaId === hubId;
      const isActive = areaId === selected;
      marker.setIcon(createPinIcon(isFeatured, isActive, strength, theme));
      marker.setZIndexOffset(isActive ? 1000 : isFeatured ? 500 : Math.round(strength * 200));
    });
  }, [hubId, selected, sparkMap, theme]);

  const active = areas.find((area) => area.id === selected);

  function focusArea(area: MapArea) {
    setSelected(area.id);
    mapRef.current?.flyTo([area.latitude, area.longitude], 12, { duration: 0.9 });
    window.setTimeout(() => markersRef.current.get(area.id)?.openTooltip(), 450);
  }

  function resetView() {
    setSelected(null);
    mapRef.current?.flyToBounds(EGYPT_BOUNDS, { padding: [18, 18], duration: 0.85 });
  }

  return (
    <section className="landing-map-section" id="outing-map" aria-labelledby="landing-map-heading">
      <div className="landing-map-section__inner">
        <div className="landing-map-section__intro">
          <span className="landing-map-section__eyebrow">
            <Sparkles size={16} aria-hidden="true" /> REAL PLACES, REAL MOMENTS
          </span>
          <h2 id="landing-map-heading">
            Discover where Egypt <em>comes together.</em>
          </h2>
          <p>
            Explore the neighborhoods where our community is making plans. Brighter clusters and
            glowing routes mark our most active spots.
          </p>
          {data && (
            <p className="landing-map-section__total">
              {data.mappedCount.toLocaleString()} {data.mappedCount === 1 ? "outing" : "outings"} created in mapped areas
            </p>
          )}
          {areas.length > 0 && (
            <div className="landing-map-section__ranking" aria-label="Most active mapped areas">
              <span className="landing-map-section__ranking-title">MOST ACTIVE AREAS</span>
              {areas.slice(0, 4).map((area, index) => (
                <button
                  type="button"
                  key={area.id}
                  className={selected === area.id ? "is-selected" : undefined}
                  onMouseEnter={() => setSelected(area.id)}
                  onMouseLeave={() => setSelected(null)}
                  onFocus={() => setSelected(area.id)}
                  onBlur={() => setSelected(null)}
                  onClick={() => focusArea(area)}
                  aria-label={`${area.name}: ${area.count} outings created. Show on map`}
                >
                  <span>{String(index + 1).padStart(2, "0")} · {area.name}</span>
                  <span className="landing-map-section__ranking-bar" aria-hidden="true">
                    <i style={{ width: `${(100 * area.count) / max}%` }} />
                  </span>
                  <strong>{area.count.toLocaleString()}</strong>
                </button>
              ))}
            </div>
          )}
          {active && (
            <div className="landing-map-section__spotlight" role="status">
              <span>{active.name}</span>
              <strong>
                {active.count.toLocaleString()} {active.count === 1 ? "outing" : "outings"} created
              </strong>
            </div>
          )}
          {!active && data && areas.length > 0 && (
            <p className="landing-map-section__hint">
              Hover over a glow for exact counts, or zoom into any neighborhood.
            </p>
          )}
          {data && areas.length === 0 && (
            <p className="landing-map-section__hint">
              The first outings with mapped locations will light up this map.
            </p>
          )}
          {error && (
            <p className="landing-map-section__hint" role="status">
              The map counts are unavailable right now. Please try again later.
            </p>
          )}
          <Link to={discoverUrl} className="landing-map-section__link">
            Discover outings <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div className="landing-map" aria-label="Navigable street map of Egypt and outing locations">
          <div className="landing-map__stage">
            <div
              className="landing-map__canvas"
              ref={container}
              role="application"
              aria-label="Egypt map. Drag to pan and use the zoom buttons to explore neighborhoods."
            />
            <canvas ref={canvasRef} className="landing-map__glow-layer" aria-hidden="true" />
            <div className="landing-map__atmosphere" aria-hidden="true" />
            <div className="landing-map__grain" aria-hidden="true" />
            <div className="landing-map__legend" aria-hidden="true">
              <span>Quiet</span>
              <i />
              <span>Hotspot</span>
            </div>
          </div>

          <div className="landing-map__bottom">
            <div className="landing-map__chips" role="group" aria-label="Quick focus areas">
              <button
                type="button"
                className={!selected ? "landing-map__chip is-active" : "landing-map__chip"}
                onClick={resetView}
              >
                <LocateFixed size={13} aria-hidden="true" /> All Egypt
              </button>
              {areas.slice(0, 5).map((area) => (
                <button
                  type="button"
                  key={area.id}
                  className={selected === area.id ? "landing-map__chip is-active" : "landing-map__chip"}
                  onClick={() => focusArea(area)}
                >
                  {area.name}
                </button>
              ))}
            </div>
            <span className="landing-map__caption">Grouped by venue neighborhood</span>
          </div>
        </div>

        {data && data.unmappedCount > 0 && (
          <p className="landing-map-section__footnote">
            {data.unmappedCount.toLocaleString()} {data.unmappedCount === 1 ? "outing has" : "outings have"} no
            recognizable area and {data.unmappedCount === 1 ? "is" : "are"} not placed on the map.
          </p>
        )}
      </div>
    </section>
  );
}
