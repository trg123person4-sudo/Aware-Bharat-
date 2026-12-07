import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { Compass, Layers, Locate } from "lucide-react";
import { DEFAULT_MAP_CENTER, ISSUE_CATEGORIES, SAMPLE_DEMO_REPORTS } from "../data/wards.js";
import { findRepeatHotspot } from "../utils/geo.js";

const SEVERITY_COLORS = {
  hazardous: "#dc2626",
  high: "#d97706",
  medium: "#0a2463",
};

export function CityMapView({ reports, demoMode, onToggleDemo, onSelectReport }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);

  const activeReports = demoMode ? SAMPLE_DEMO_REPORTS : reports;

  const visibleReports = useMemo(
    () =>
      activeReports.filter((r) => {
        const lat = r.location?.latitude;
        const lng = r.location?.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
        return categoryFilter === "all" || r.category === categoryFilter;
      }),
    [activeReports, categoryFilter],
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: DEFAULT_MAP_CENTER.zoom,
      zoomControl: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors | AwareBharat",
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    for (const report of visibleReports) {
      const point = [report.location.latitude, report.location.longitude];
      const repeatInfo = findRepeatHotspot(
        report.category,
        report.location.latitude,
        report.location.longitude,
        activeReports,
        { excludeId: report.id, radiusMeters: 100, windowDays: 30, matchAnyCategory: true },
      );
      const isHotspot = repeatInfo.isPossibleRepeat || Boolean(report.repeatCheck?.isPossibleRepeat);
      const isLodged = Boolean(report.smkcSubmission?.referenceNumber);

      const pinBg = isHotspot
        ? "#aa3727"
        : isLodged
          ? "#046A38"
          : SEVERITY_COLORS[report.urgency] || "#0a2463";

      const icon = L.divIcon({
        className: "cm-map-pin",
        html: `<div style="width:32px;height:32px;border-radius:50%;background:${pinBg};display:grid;place-items:center;border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.35)">${
          isHotspot ? "⚠" : isLodged ? "✓" : "●"
        }</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16],
      });

      const marker = L.marker(point, { icon }).addTo(group);

      if (isHotspot) {
        L.circle(point, {
          radius: 100,
          color: "#E0533C",
          weight: 2,
          fillColor: "#E0533C",
          fillOpacity: 0.13,
          dashArray: "5, 5",
          interactive: false,
        }).addTo(group);
      }

      marker.bindPopup(() => {
        const cat = ISSUE_CATEGORIES[report.category] || ISSUE_CATEGORIES.other;
        const wrap = document.createElement("div");
        wrap.className = "cm-map-popup";

        const title = document.createElement("strong");
        title.textContent = cat.label;
        title.style.color = "#051336";
        wrap.appendChild(title);

        const place = document.createElement("div");
        place.textContent = `${report.location.landmark} (${report.location.locality})`;
        place.style.fontSize = "12px";
        wrap.appendChild(place);

        if (isHotspot) {
          const warn = document.createElement("div");
          warn.textContent = `⚠ Repeat hotspot (<100m)${
            repeatInfo.matchedReports?.length
              ? ` • ${repeatInfo.matchedReports.length} nearby`
              : ""
          }`;
          warn.style.color = "#b91c1c";
          warn.style.fontWeight = "700";
          warn.style.fontSize = "11px";
          wrap.appendChild(warn);
        }

        if (report.photo?.dataUrl) {
          const img = document.createElement("img");
          img.src = report.photo.dataUrl;
          img.alt = report.title;
          wrap.appendChild(img);
        }

        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Open Full Dossier";
        btn.style.cssText =
          "background:#0a2463;color:#ffb066;border:none;border-radius:8px;padding:7px 10px;font-weight:800;font-size:12px;cursor:pointer;";
        btn.addEventListener("click", () => onSelectReport(report));
        wrap.appendChild(btn);

        return wrap;
      });

      marker.on("popupopen", () => setSelectedReport(report));
    }
  }, [visibleReports, activeReports, onSelectReport]);

  const handleFitPins = () => {
    const map = mapInstanceRef.current;
    if (!map || visibleReports.length === 0) return;
    const coords = visibleReports.map((r) => [r.location.latitude, r.location.longitude]);
    map.fitBounds(coords, { padding: [40, 40], maxZoom: 16 });
  };

  const handleCenterSangli = () => {
    mapInstanceRef.current?.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 14);
  };

  return (
    <div className="max-w-4xl mx-auto pb-28 px-4 pt-3 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#051336] tracking-tight">
            Municipal Issue &amp; Hotspot Map
          </h2>
          <p className="text-xs text-slate-600">
            Haversine 100m Repeat Hotspot Detection &bull; Severity &amp; Status Color Pins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleDemo}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 ${
              demoMode
                ? "bg-[#ff9933] text-[#051336] border-[#c2410c]"
                : "bg-white text-[#0a2463] border-[#0a2463]/30 hover:bg-[#fff4eb]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{demoMode ? "Showing Sample Demo Data (Exit)" : "Load Sample Demo Data"}</span>
          </button>

          <button
            type="button"
            onClick={handleCenterSangli}
            className="px-3 py-1.5 rounded-xl bg-[#0a2463] text-[#ffb066] font-bold text-xs flex items-center gap-1"
          >
            <Compass className="w-3.5 h-3.5" /> Center SMKC
          </button>

          <button
            type="button"
            onClick={handleFitPins}
            disabled={visibleReports.length === 0}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-[#051336] font-bold text-xs disabled:opacity-50 flex items-center gap-1"
          >
            <Locate className="w-3.5 h-3.5" /> Fit Pins
          </button>
        </div>
      </div>

      {/* Category filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap ${
            categoryFilter === "all"
              ? "bg-[#0a2463] text-[#ffb066]"
              : "bg-white text-slate-700 border border-slate-200"
          }`}
        >
          All ({activeReports.length})
        </button>
        {Object.values(ISSUE_CATEGORIES).map((cat) => {
          const count = activeReports.filter((r) => r.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1.5 rounded-xl font-semibold whitespace-nowrap border flex items-center gap-1.5 ${
                categoryFilter === cat.id
                  ? "bg-[#ff671f] text-white border-[#ff671f]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              <span>{cat.shortLabel}</span>
              {count > 0 && (
                <span className="text-[10px] px-1.5 rounded-full bg-black/10 font-bold">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Map canvas */}
      <div className="relative rounded-3xl overflow-hidden border border-[#0a2463]/25 shadow-md h-[460px] bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur rounded-2xl p-3 text-[11px] shadow-lg border border-slate-200 space-y-1">
          <div className="font-extrabold text-[#051336] mb-1">Pin Legend</div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#dc2626] inline-block" /> Hazardous Severity
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#d97706] inline-block" /> High Severity
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#046A38] inline-block" /> Lodged w/ Token
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#aa3727] inline-block" /> Repeat Hotspot (100m
            circle)
          </div>
        </div>

        {activeReports.length === 0 && (
          <div className="absolute top-4 inset-x-4 z-10 bg-[#0a2463]/95 text-white text-xs p-3.5 rounded-2xl text-center shadow-md flex flex-col sm:flex-row items-center justify-center gap-2">
            <span>No saved reports yet on this device.</span>
            <button
              type="button"
              onClick={onToggleDemo}
              className="px-3 py-1 rounded-xl bg-[#ff9933] text-[#051336] font-extrabold"
            >
              Load Sample Demo Data
            </button>
          </div>
        )}
      </div>

      {selectedReport && (
        <div className="bg-white/95 rounded-2xl border border-[#0a2463]/20 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {selectedReport.photo?.dataUrl && (
              <img
                src={selectedReport.photo.dataUrl}
                alt=""
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
            )}
            <div>
              <span className="text-[10px] font-extrabold uppercase text-[#b84309]">
                {ISSUE_CATEGORIES[selectedReport.category]?.label}
              </span>
              <h3 className="font-extrabold text-sm text-[#051336]">
                {selectedReport.location.landmark}
              </h3>
              <p className="text-[11px] text-slate-600">{selectedReport.location.locality}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectReport(selectedReport)}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-xs"
          >
            Open Dossier
          </button>
        </div>
      )}
    </div>
  );
}
