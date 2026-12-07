import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Check,
  ExternalLink,
  KeyRound,
  MapPin,
  MessageCircle,
  PhoneCall,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { SECTORS, SMKC_CHANNELS } from "../data/wards.js";

export function Header({
  activeLocality,
  profile,
  hasGeminiKey,
  onOpenGuidance,
  onOpenGeminiModal,
  onOpenProfile,
}) {
  const subtitle = activeLocality || profile?.locality || "Vishrambagh, Sangli";
  const profileReady = Boolean(profile?.name?.trim() && profile?.phone?.trim());

  return (
    <header className="city-header no-print">
      <div className="city-bar">
        <div className="city-brand">
          <img src="/images/logo.svg" alt="AwareBharat logo" width={38} height={38} />
          <div className="min-w-0">
            <h1>
              Aware<span>Bharat</span>
            </h1>
            <p className="truncate max-w-[200px] sm:max-w-xs">{subtitle}</p>
          </div>
        </div>

        <div className="city-tools">
          <button
            type="button"
            onClick={onOpenGuidance}
            aria-label="Help and guidance"
            title="Help and guidance"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#0a2463] hover:bg-[#eef3ff] transition"
          >
            <BookOpen className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenGeminiModal}
            aria-label="AI Vision Engine Settings"
            title="AI Vision Engine & Gemini API Key"
            className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#b84309] hover:bg-[#fff4eb] transition"
          >
            <KeyRound className="w-5 h-5" />
            {hasGeminiKey && (
              <span
                aria-label="Gemini API key active"
                className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#046A38] border-2 border-white"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="My profile"
            title="Resident Profile"
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition ${
              profileReady
                ? "bg-[#e8f5ee] text-[#046A38]"
                : "bg-[#fff4eb] text-[#b84309] hover:bg-[#ffe8d4] border border-[#ff671f]/30"
            }`}
          >
            <User className="w-5 h-5" />
            {!profileReady && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ff671f]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export function ProfileModal({ isOpen, onClose, profile, onSave }) {
  const [draft, setDraft] = useState(profile);
  const [phoneError, setPhoneError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(profile);
      setPhoneError("");
      setSaved(false);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const validatePhone = (val) => {
    const digits = (val || "").replace(/\D/g, "");
    if (digits.length < 10) {
      setPhoneError("Please enter a valid 10-digit mobile number.");
      return false;
    }
    setPhoneError("");
    return true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    if (!validatePhone(draft.phone)) return;

    const matchedSector = SECTORS.find((s) => s.name === draft.prabhagWard);
    const syncedLocality = matchedSector
      ? `${matchedSector.areaLabel}, ${matchedSector.city}`
      : draft.locality;

    onSave({ ...draft, locality: syncedLocality });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#051336]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Resident Profile"
    >
      <div className="bg-[#faf8f5] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#0a2463]/20 flex flex-col">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-[#faf8f5]/95 backdrop-blur z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#fff4eb] text-[#b84309] flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#051336]">
                Resident Profile
              </h2>
              <p className="text-xs text-slate-600">
                Stored only in this browser • Auto-fills civic dossiers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#051336] hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-sm">
          <div className="bg-[#eef3ff]/80 border border-[#0a2463]/20 rounded-xl p-3 flex gap-2.5 text-xs text-[#0a2463]">
            <Shield className="w-4 h-4 text-[#046A38] shrink-0 mt-0.5" />
            <p>
              Zero backend database: your profile stays in <strong>localStorage</strong> on this
              device and is included only when you generate a dossier.
            </p>
          </div>

          <div>
            <label className="block font-bold text-[#051336] mb-1">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Ramesh Kulkarni"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ff671f] bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#051336] mb-1">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={draft.phone}
                onChange={(e) => {
                  setDraft({ ...draft, phone: e.target.value });
                  if (phoneError) validatePhone(e.target.value);
                }}
                placeholder="10-digit mobile"
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f] ${
                  phoneError ? "border-rose-500" : "border-slate-300"
                }`}
              />
              {phoneError && <p className="text-xs text-rose-600 mt-1">{phoneError}</p>}
            </div>

            <div>
              <label className="block font-bold text-[#051336] mb-1">Email (Optional)</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="citizen@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ff671f] bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#051336] mb-1">
              Default Ward / Municipal Sector
            </label>
            <select
              value={draft.prabhagWard}
              onChange={(e) => {
                const sec = SECTORS.find((s) => s.name === e.target.value);
                setDraft({
                  ...draft,
                  prabhagWard: e.target.value,
                  locality: sec ? `${sec.areaLabel}, ${sec.city}` : draft.locality,
                });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ff671f] bg-white"
            >
              {SECTORS.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#051336] mb-1">
              Residential Street / Landmark
            </label>
            <input
              type="text"
              value={draft.streetAddress}
              onChange={(e) => setDraft({ ...draft, streetAddress: e.target.value })}
              placeholder="e.g. Near Ganapati Temple / Opp. SBI ATM"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ff671f] bg-white"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.keepPrivate}
                onChange={(e) => setDraft({ ...draft, keepPrivate: e.target.checked })}
                className="mt-1 h-4 w-4 rounded accent-[#046A38]"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong>Anonymize my identity by default:</strong> Masks both your name and mobile
                number on printed dossiers, WhatsApp drafts, and copied complaint text.
              </span>
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold transition flex items-center gap-1.5 shadow-md"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" /> Saved!
                </>
              ) : (
                "Save Profile"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function GeminiKeyModal({ isOpen, onClose, apiKey, onSave }) {
  const [val, setVal] = useState(apiKey || "");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setVal(apiKey || "");
      setSaved(false);
    }
  }, [isOpen, apiKey]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(val);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#051336]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="AI Vision Engine Settings"
    >
      <div className="bg-[#faf8f5] rounded-2xl max-w-md w-full shadow-2xl border border-[#0a2463]/20 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0a2463] text-[#ffb066] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-[#051336] text-base">
                AI Vision Engine Settings
              </h2>
              <p className="text-[11px] text-slate-600">
                On-Device Canvas Engine + Optional Gemini Vision API
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI settings modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#051336]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#e8f5ee]/80 border border-[#046A38]/25 text-[#051336] space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#046A38]" />
              <span>Default: Built-in 200×200 Canvas Vision Engine</span>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              Runs 100% locally in your browser with RGB/luma/Sobel edge telemetry and zero API
              keys. Adding a Gemini API key optionally enhances Step 2 photo element descriptions
              when online.
            </p>
          </div>

          <div>
            <label className="block font-bold text-[#051336] mb-1">
              Optional Google Gemini API Key
            </label>
            <input
              type="password"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder="AIzaSy... (leave blank for 100% local mode)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ff671f] font-mono text-xs bg-white"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              Saved locally under <code className="font-mono">awarebharat_gemini_key</code>. Never
              sent anywhere except Google&apos;s Gemini API during Step 2 analysis when set.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setVal("")}
              className="text-rose-600 font-bold hover:underline"
            >
              Clear Key
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold flex items-center gap-1.5"
              >
                {saved ? (
                  <>
                    <Check className="w-4 h-4" /> Saved!
                  </>
                ) : (
                  "Save Setting"
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function GuidanceModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#051336]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Guidance and Official SMKC Support"
    >
      <div className="bg-[#faf8f5] rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#0a2463]/20 flex flex-col">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-[#faf8f5]/95 backdrop-blur z-10">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#051336]">
              Field Evidence Guide &amp; Official SMKC Channels
            </h2>
            <p className="text-xs text-slate-600">
              Admissible photo standards, privacy charter &amp; municipal escalation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guidance modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#051336]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-2">
            <h3 className="font-extrabold text-[#0a2463] flex items-center gap-1.5 text-sm">
              <MapPin className="w-4 h-4 text-[#ff671f]" />
              Capturing Admissible Evidence
            </h3>
            <ul className="space-y-1.5 list-disc pl-4">
              <li>
                <strong>Context &amp; Scale:</strong> Step back 4–5 steps so both the civic defect
                and a recognizable shop sign, pole, or gate are visible.
              </li>
              <li>
                <strong>Verify Ward &amp; Landmark:</strong> Use GPS auto-detect or pick the exact
                Prabhag (01–20) / district sector so municipal squads reach the spot quickly.
              </li>
              <li>
                <strong>Bystander Privacy:</strong> Avoid capturing faces or license plates when
                unnecessary; enable &ldquo;Anonymize my identity&rdquo; to mask your name &amp;
                phone in exported dossiers.
              </li>
            </ul>
          </div>

          <div className="bg-[#0a2463] text-white rounded-2xl p-4 space-y-2.5">
            <h3 className="font-extrabold text-[#ffb066] text-sm">
              Official SMKC Escalation Channels
            </h3>
            <a
              href={SMKC_CHANNELS.complaintPortal}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 rounded-xl bg-white/10 hover:bg-white/15 transition"
            >
              <div>
                <div className="font-bold">SMKC Nagarkaryavali CRM Portal</div>
                <div className="text-[11px] text-blue-100">FrmComplaintEntrySMKC.aspx</div>
              </div>
              <ExternalLink className="w-4 h-4 text-[#ffb066]" />
            </a>
            <a
              href={SMKC_CHANNELS.whatsAppBot}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 rounded-xl bg-white/10 hover:bg-white/15 transition"
            >
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#4ade80]" />
                <div>
                  <div className="font-bold">SMKC WhatsApp Grievance Desk</div>
                  <div className="text-[11px] text-blue-100">{SMKC_CHANNELS.whatsAppNumber}</div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#046A38] text-white font-extrabold text-[10px]">
                Instant
              </span>
            </a>
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/10">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#ffb066]" />
                <div>
                  <div className="font-bold">Toll-Free Helpline</div>
                  <div className="text-[11px] text-blue-100">
                    {SMKC_CHANNELS.tollFreeHelpline} / {SMKC_CHANNELS.landlineHelpline}
                  </div>
                </div>
              </div>
              <a
                href={SMKC_CHANNELS.helpFaq}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#ffb066] font-bold"
              >
                SMKC FAQ
              </a>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-white flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-xs"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
