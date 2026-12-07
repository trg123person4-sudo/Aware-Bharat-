import React, { useMemo, useState } from "react";
import {
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { ISSUE_CATEGORIES, SMKC_CHANNELS } from "../data/wards.js";
import { formatRelativeTime } from "../utils/geo.js";
import {
  buildFormattedComplaintText,
  buildWhatsAppDispatchUrl,
  formatReporterIdentity,
} from "../utils/storage.js";

/** Dedicated searchable/filterable Saved Dossiers Archive. */
export function DossiersView({
  reports,
  onSelectReport,
  onDeleteReport,
  onClearAll,
  onLoadSampleData,
}) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [copiedId, setCopiedId] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      const lodged = Boolean(r.smkcSubmission?.referenceNumber);
      if (statusFilter === "lodged" && !lodged) return false;
      if (statusFilter === "ready" && lodged) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.factualComplaint.toLowerCase().includes(q) ||
        (r.location?.landmark || "").toLowerCase().includes(q) ||
        (r.location?.locality || "").toLowerCase().includes(q) ||
        (r.location?.prabhagWard || "").toLowerCase().includes(q) ||
        (r.smkcSubmission?.referenceNumber || "").toLowerCase().includes(q)
      );
    });
  }, [reports, query, categoryFilter, statusFilter]);

  const handleCopy = async (e, report) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(buildFormattedComplaintText(report));
      setCopiedId(report.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-28 px-4 pt-3 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#051336] tracking-tight">
            Saved Citizen Dossiers
          </h2>
          <p className="text-xs text-slate-600">
            Search, filter, re-dispatch, print PDFs, or remove stored grievance dossiers
          </p>
        </div>

        {reports.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Delete all stored dossiers from this browser?")) {
                onClearAll();
              }
            }}
            className="self-start sm:self-auto text-xs font-bold text-rose-600 hover:underline"
          >
            Clear All Storage
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="bg-white/95 rounded-2xl p-4 border border-[#0a2463]/15 shadow-sm space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search landmark, city, ward, complaint text, or SMKC token #..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`px-3 py-1 rounded-xl font-bold whitespace-nowrap ${
                categoryFilter === "all"
                  ? "bg-[#0a2463] text-[#ffb066]"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              All ({reports.length})
            </button>
            {Object.values(ISSUE_CATEGORIES).map((cat) => {
              const count = reports.filter((r) => r.category === cat.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-xl font-semibold whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? "bg-[#ff671f] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {cat.shortLabel} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {["all", "ready", "lodged"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg font-bold capitalize ${
                  statusFilter === st
                    ? "bg-[#eef3ff] text-[#0a2463]"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dossiers list */}
      {filtered.length === 0 ? (
        <div className="bg-white/95 rounded-3xl p-8 border border-[#0a2463]/15 text-center space-y-3 shadow-sm">
          <h3 className="font-extrabold text-base text-[#051336]">
            {reports.length === 0 ? "No Dossiers Saved Yet" : "No Matching Dossiers"}
          </h3>
          <p className="text-xs text-slate-600">
            {reports.length === 0
              ? "Reports you prepare in the wizard are archived here for repeat dispatch and printing."
              : "Adjust your search keywords or category/status filter."}
          </p>
          {reports.length === 0 && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="px-4 py-2 rounded-xl bg-[#fff4eb] text-[#051336] border border-[#ff671f]/35 font-extrabold text-xs"
            >
              Load Sample Demo Data
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rep) => {
            const cat = ISSUE_CATEGORIES[rep.category] || ISSUE_CATEGORIES.other;
            const identity = formatReporterIdentity(rep.reporter, rep.location);
            const lodged = Boolean(rep.smkcSubmission?.referenceNumber);
            return (
              <div
                key={rep.id}
                className="bg-white/95 rounded-2xl border border-[#0a2463]/15 p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-3.5">
                  {rep.photo?.dataUrl && (
                    <div className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-slate-100 shrink-0 relative">
                      <img
                        src={rep.photo.dataUrl}
                        alt={rep.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 right-1 text-[9px] font-mono bg-black/70 text-white px-1.5 py-0.5 rounded">
                        {formatRelativeTime(rep.createdAt)}
                      </span>
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${cat.badgeClass}`}
                      >
                        {cat.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                          lodged
                            ? "bg-[#e8f5ee] text-[#046A38]"
                            : "bg-[#fff4eb] text-[#b84309]"
                        }`}
                      >
                        {lodged ? rep.smkcSubmission.referenceNumber : "Ready to Lodge"}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-sm text-[#051336]">{rep.title}</h3>
                    <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed">
                      {rep.factualComplaint}
                    </p>

                    <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
                      <span className="font-semibold text-[#0a2463]">
                        <MapPin className="w-3 h-3 inline mr-0.5" />
                        {rep.location.landmark}, {rep.location.locality}
                      </span>
                      <span>
                        {identity.displayName} &bull; {identity.displayPhone}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectReport(rep)}
                      className="px-3 py-1.5 rounded-xl bg-[#0a2463] text-[#ffb066] font-bold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> View / Print PDF
                    </button>
                    <a
                      href={buildWhatsAppDispatchUrl(rep)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#046A38] text-white font-bold flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                    <a
                      href={SMKC_CHANNELS.complaintPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#eef3ff] text-[#0a2463] font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Portal
                    </a>
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, rep)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 font-bold flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedId === rep.id ? "Copied" : "Copy"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteReport(rep.id)}
                    aria-label={`Delete dossier ${rep.id}`}
                    className="px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
