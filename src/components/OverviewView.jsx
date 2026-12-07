import React, { useMemo } from "react";
import {
  Activity,
  AlertOctagon,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Flame,
  PlusCircle,
} from "lucide-react";
import { ISSUE_CATEGORIES } from "../data/wards.js";
import { formatRelativeTime } from "../utils/geo.js";

/** Distinct Analytics Dashboard: KPI cards, category breakdown bars, ward distribution, and activity feed. */
export function OverviewView({
  reports,
  onNewReport,
  onSelectReport,
  onLoadSampleData,
}) {
  const stats = useMemo(() => {
    const total = reports.length;
    const highSeverity = reports.filter(
      (r) => r.urgency === "high" || r.urgency === "hazardous",
    ).length;
    const hotspots = reports.filter((r) => r.repeatCheck?.isPossibleRepeat).length;
    const resolvedOrLodged = reports.filter(
      (r) => Boolean(r.smkcSubmission?.referenceNumber) || r.smkcSubmission?.status === "lodged_via_portal",
    ).length;

    const byCategory = Object.values(ISSUE_CATEGORIES).map((cat) => {
      const count = reports.filter((r) => r.category === cat.id).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { ...cat, count, pct };
    });

    const cityMap = new Map();
    for (const r of reports) {
      const key = r.location?.city || "Sangli";
      cityMap.set(key, (cityMap.get(key) || 0) + 1);
    }

    return {
      total,
      highSeverity,
      hotspots,
      resolvedOrLodged,
      byCategory,
      cities: [...cityMap.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [reports]);

  return (
    <div className="max-w-4xl mx-auto pb-28 px-4 pt-3 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#051336] tracking-tight">
            Civic Analytics Overview
          </h2>
          <p className="text-xs text-slate-600">
            Local telemetry across categories, repeat-hotspot zones, and official SMKC submissions
          </p>
        </div>

        <button
          type="button"
          onClick={onNewReport}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-xs flex items-center gap-1.5 shadow-md transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Report New Issue</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white/95 rounded-3xl p-4 border border-[#0a2463]/20 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#0a2463]">
            <span>Total Reports</span>
            <ClipboardList className="w-4 h-4 text-[#143d99]" />
          </div>
          <div className="text-3xl font-black text-[#051336] mt-2">{stats.total}</div>
          <div className="text-[11px] text-slate-500 font-semibold">Saved locally</div>
        </div>

        <div className="bg-white/95 rounded-3xl p-4 border border-[#ff671f]/35 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#9a3412]">
            <span>High Severity</span>
            <Flame className="w-4 h-4 text-[#ff671f]" />
          </div>
          <div className="text-3xl font-black text-[#c2410c] mt-2">{stats.highSeverity}</div>
          <div className="text-[11px] text-[#9a3412]/80 font-semibold">High + Hazardous</div>
        </div>

        <div className="bg-white/95 rounded-3xl p-4 border border-rose-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold text-rose-900">
            <span>Repeat Hotspots</span>
            <AlertOctagon className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-black text-rose-600 mt-2">{stats.hotspots}</div>
          <div className="text-[11px] text-rose-700/80 font-semibold">&lt;100m clusters</div>
        </div>

        <div className="bg-white/95 rounded-3xl p-4 border border-[#046A38]/30 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#046A38]">
            <span>Lodged / Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-[#046A38]" />
          </div>
          <div className="text-3xl font-black text-[#046A38] mt-2">{stats.resolvedOrLodged}</div>
          <div className="text-[11px] text-[#046A38]/80 font-semibold">With portal token</div>
        </div>
      </div>

      {stats.total === 0 ? (
        <div className="bg-white/95 rounded-3xl p-8 border border-[#0a2463]/15 text-center space-y-4 shadow-sm">
          <img
            src="/images/empty-reports.svg"
            alt="No reports yet"
            className="w-44 h-auto mx-auto"
          />
          <div>
            <h3 className="font-extrabold text-base text-[#051336]">
              No Civic Analytics Data Yet
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto mt-1">
              Submit your first grievance photo or load sample demo records across Sangli, Miraj,
              and Kupwad to populate charts and hotspot counts.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="px-4 py-2.5 rounded-xl bg-[#fff4eb] hover:bg-[#ffe8d4] text-[#051336] font-extrabold text-xs transition border border-[#ff671f]/35"
          >
            Load Sample Demo Records into Device
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Category Breakdown Bars */}
          <section className="bg-white/95 rounded-3xl p-5 border border-[#0a2463]/15 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-[#051336] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#ff671f]" />
                Category Breakdown
              </h3>
              <span className="text-[11px] font-bold text-slate-500">{stats.total} total</span>
            </div>

            <div className="space-y-2.5">
              {stats.byCategory
                .filter((c) => c.count > 0)
                .sort((a, b) => b.count - a.count)
                .map((cat) => (
                  <div key={cat.id} className="space-y-1 text-xs">
                    <div className="flex justify-between font-bold text-[#051336]">
                      <span>{cat.label}</span>
                      <span>
                        {cat.count} ({cat.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${cat.barClass}`}
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>

            {stats.cities.length > 0 && (
              <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-1.5">
                {stats.cities.map(([city, cnt]) => (
                  <span
                    key={city}
                    className="px-2.5 py-1 rounded-xl bg-[#eef3ff] border border-[#0a2463]/20 text-[11px] font-bold text-[#0a2463]"
                  >
                    {city}: {cnt}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Recent Activity Feed */}
          <section className="bg-white/95 rounded-3xl p-5 border border-[#0a2463]/15 shadow-sm space-y-3">
            <h3 className="font-extrabold text-sm text-[#051336] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#046A38]" />
              Recent Activity Feed
            </h3>

            <div className="divide-y divide-slate-100">
              {reports.slice(0, 6).map((rep) => {
                const cat = ISSUE_CATEGORIES[rep.category] || ISSUE_CATEGORIES.other;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => onSelectReport(rep)}
                    className="w-full py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[#fff4eb]/70 px-2 rounded-xl transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#051336] truncate">
                        {rep.title}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {rep.location.locality} &bull; {cat.shortLabel}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rep.smkcSubmission?.referenceNumber
                            ? "bg-[#e8f5ee] text-[#046A38]"
                            : "bg-[#fff4eb] text-[#b84309]"
                        }`}
                      >
                        {rep.smkcSubmission?.referenceNumber ? "Lodged" : "Ready"}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {formatRelativeTime(rep.createdAt)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
