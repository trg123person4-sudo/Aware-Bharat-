import React from "react";
import { ArrowLeft, ExternalLink, Printer } from "lucide-react";
import { ISSUE_CATEGORIES, SMKC_CHANNELS } from "../data/wards.js";
import { formatReporterIdentity } from "../utils/storage.js";

export function DossierPrintView({ report, onBack }) {
  if (!report) return null;
  const cat = ISSUE_CATEGORIES[report.category] || ISSUE_CATEGORIES.other;
  const identity = formatReporterIdentity(report.reporter, report.location);
  const loc = report.location || {};
  const hasToken = Boolean(report.smkcSubmission?.referenceNumber);

  return (
    <div className="max-w-3xl mx-auto pb-28 px-4 pt-3">
      <div className="no-print flex items-center justify-between mb-4 bg-white/95 backdrop-blur p-3.5 rounded-2xl border border-[#0a2463]/15 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-bold text-[#0a2463] hover:bg-[#eef3ff] px-3 py-2 rounded-xl bg-slate-100 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-xs shadow-sm transition"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save PDF Dossier</span>
        </button>
      </div>

      <article className="print-dossier bg-white rounded-3xl border border-slate-300 shadow-lg overflow-hidden text-slate-900">
        <div
          className="h-1.5 w-full"
          style={{
            background:
              "linear-gradient(90deg, #ff671f 0%, #ff671f 33.33%, #ffffff 33.33%, #ffffff 66.66%, #046a38 66.66%, #046a38 100%)",
          }}
        />
        <div className="p-6 sm:p-8 space-y-6">
        <header className="border-b-2 border-[#0a2463] pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#b84309] block">
              Official Citizen Grievance Dossier
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#051336] tracking-tight">
              AwareBharat &bull; {loc.municipality || "SMKC"} ({loc.city || "Sangli"})
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {loc.municipality === "SMKC"
                ? "Sangli Miraj Kupwad Municipal Corporation (सांगली मिरज कुपवाड महानगरपालिका)"
                : `${loc.municipality || "Municipal"} Civic Grievance Redressal Record`}
            </p>
          </div>
          <div className="bg-[#fff4eb] border border-[#ff671f]/30 rounded-xl p-3 text-left sm:text-right">
            <span className="text-[10px] uppercase font-bold text-[#b84309] block">
              Dossier Tracking #
            </span>
            <span className="font-mono font-bold text-sm text-[#051336] block">{report.id}</span>
            {hasToken && (
              <span className="text-[11px] font-mono font-extrabold text-[#046a38] block mt-0.5">
                Token: {report.smkcSubmission.referenceNumber}
              </span>
            )}
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">Category</span>
            <span className="font-bold text-[#051336] text-sm">{cat.label}</span>
            <span className="text-slate-600 block text-[11px]">{cat.marathiLabel}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">
              Municipal Department
            </span>
            <span className="font-semibold text-[#051336] leading-snug">{cat.smkcDepartment}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">
              Logged Timestamp
            </span>
            <span className="font-semibold text-[#051336]">
              {new Date(report.createdAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>
        </section>

        {report.photo?.dataUrl && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-xs text-[#0a2463] uppercase tracking-wider">
                Photographic Evidence
              </h2>
              <span className="text-[10px] font-mono text-slate-500">
                Captured: {new Date(report.photo.capturedAt).toLocaleTimeString("en-IN")}
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden border border-slate-300 max-h-80 bg-slate-100 flex items-center justify-center">
              <img
                src={report.photo.dataUrl}
                alt="Civic grievance evidence"
                className="w-full h-full max-h-80 object-contain"
              />
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="font-bold text-xs text-[#0a2463] uppercase tracking-wider">
            Factual Complaint Narrative
          </h2>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 leading-relaxed">
            {report.factualComplaint}
          </div>
          {report.aiAnalysis?.visibleElements?.length > 0 && (
            <div className="pt-1 flex flex-wrap gap-1.5 text-xs">
              <span className="text-[11px] font-semibold text-slate-600 self-center">
                Detected Indicators ({Math.round((report.aiAnalysis.confidenceScore || 0.96) * 100)}%
                confidence):
              </span>
              {report.aiAnalysis.visibleElements.map((item, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-md bg-[#eef3ff] border border-[#0a2463]/20 text-[#0a2463] font-semibold text-[11px]"
                >
                  ✓ {item}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-xs">
          <div className="space-y-1.5">
            <h3 className="font-bold text-[#0a2463] uppercase tracking-wider text-[11px]">
              Location &amp; Jurisdiction
            </h3>
            <p>
              <strong>Spot / Landmark:</strong> {loc.landmark}
            </p>
            <p>
              <strong>Locality &amp; City:</strong> {loc.locality}
            </p>
            <p>
              <strong>Ward / Sector:</strong> {loc.prabhagWard}
            </p>
            <p className="font-mono text-[11px]">
              <strong>Coordinates:</strong> {Number(loc.latitude).toFixed(5)}° N,{" "}
              {Number(loc.longitude).toFixed(5)}° E (±{loc.accuracyMeters || 5}m)
            </p>
            <a
              href={`https://maps.google.com/?q=${loc.latitude},${loc.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print text-[#143d99] font-bold underline inline-flex items-center gap-1"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-[#0a2463] uppercase tracking-wider text-[11px]">
              Citizen Verification
            </h3>
            <p>
              <strong>Reporter:</strong>{" "}
              <span className={identity.isPrivate ? "italic text-[#046a38] font-semibold" : ""}>
                {identity.displayName}
              </span>
            </p>
            <p>
              <strong>Mobile:</strong>{" "}
              <span className={identity.isPrivate ? "italic text-slate-600" : "font-mono"}>
                {identity.displayPhone}
              </span>
            </p>
            <p>
              <strong>Consent:</strong> Explicitly granted on{" "}
              {new Date(report.consentTimestamp || report.createdAt).toLocaleDateString("en-IN")}
            </p>
            <p className="text-[11px] text-slate-500">
              Engine: {report.aiAnalysis?.modelIdentifier || "AwareBharat Context-Vision AI"}
            </p>
          </div>
        </section>

        {report.repeatCheck?.isPossibleRepeat && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900">
            <strong>⚠ 100-Meter Repeat Hotspot Notice:</strong> An earlier matching grievance (
            {report.repeatCheck.matchedReportId}) was recorded{" "}
            {report.repeatCheck.distanceMeters}m away within 30 days.
          </div>
        )}

        <section className="border border-slate-300 rounded-2xl p-4 bg-slate-50 text-xs space-y-4">
          <span className="font-bold text-[#051336] block text-[11px] uppercase tracking-wider">
            Municipal Ward Office Receipt &amp; Inspection Acknowledgment
          </span>
          <div className="grid grid-cols-3 gap-3 pt-6 text-center text-[10px] text-slate-600">
            <div className="border-t border-slate-400 pt-1">Field Inspector Signature</div>
            <div className="border-t border-slate-400 pt-1">Sanitation / PWD Stamp</div>
            <div className="border-t border-slate-400 pt-1">Action Taken &amp; Date</div>
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-3 text-[10px] text-slate-500 flex flex-col sm:flex-row justify-between gap-1">
          <span>AwareBharat • Client-First Municipal Grievance Dossier</span>
          <span>
            SMKC Helpline: {SMKC_CHANNELS.tollFreeHelpline} • WhatsApp:{" "}
            {SMKC_CHANNELS.whatsAppNumber}
          </span>
        </footer>
        </div>
      </article>
    </div>
  );
}
