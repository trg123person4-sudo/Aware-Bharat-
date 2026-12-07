import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  LocateFixed,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  ISSUE_CATEGORIES,
  SECTORS,
  SMKC_CHANNELS,
  ZONE_FILTERS,
  buildLocationFromSector,
} from "../data/wards.js";
import { findNearestSector, findRepeatHotspot } from "../utils/geo.js";
import {
  buildFormattedComplaintText,
  buildWhatsAppDispatchUrl,
  formatReporterIdentity,
  storage,
} from "../utils/storage.js";
import { analyzeCivicPhoto, resizeImageFile } from "../utils/visionAnalyzer.js";

const STEP_LABELS = [
  { id: 1, title: "Photo & Spot" },
  { id: 2, title: "Vision AI" },
  { id: 3, title: "Details & Privacy" },
  { id: 4, title: "Official Dispatch" },
];

export function ReportWizard({
  profile,
  reports,
  geminiApiKey,
  onOpenProfile,
  onOpenSampleMap,
  onReportCreated,
  onReportUpdated,
  onViewDossier,
  onActiveLocalityChange,
}) {
  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState(null);
  const [zoneFilter, setZoneFilter] = useState("All");
  const [sectorQuery, setSectorQuery] = useState("");
  const [sectorId, setSectorId] = useState(() => {
    const match = SECTORS.find((s) => s.name === profile?.prabhagWard);
    return match ? match.id : SECTORS[0].id;
  });
  const [baseLandmark, setBaseLandmark] = useState(SECTORS[0].landmarks[0]);
  const [specificSpot, setSpecificSpot] = useState("");
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("");

  const [category, setCategory] = useState("garbage");
  const [analyzing, setAnalyzing] = useState(false);
  const [visionResult, setVisionResult] = useState(null);

  const [citizenName, setCitizenName] = useState(profile?.name || "");
  const [citizenPhone, setCitizenPhone] = useState(profile?.phone || "");
  const [citizenEmail, setCitizenEmail] = useState(profile?.email || "");
  const [citizenNote, setCitizenNote] = useState("");
  const [isPrivate, setIsPrivate] = useState(profile?.keepPrivate ?? true);
  const [consentChecked, setConsentChecked] = useState(true);
  const [detailsError, setDetailsError] = useState("");

  const [preparedReport, setPreparedReport] = useState(null);
  const [copied, setCopied] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [tokenSaved, setTokenSaved] = useState(false);

  const fileInputRef = useRef(null);

  const currentSector = useMemo(
    () => SECTORS.find((s) => s.id === sectorId) || SECTORS[0],
    [sectorId],
  );

  const filteredSectors = useMemo(() => {
    const q = sectorQuery.trim().toLowerCase();
    return SECTORS.filter((s) => {
      if (zoneFilter !== "All" && s.zone !== zoneFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.marathiName.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.prabhag.toLowerCase().includes(q) ||
        s.landmarks.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [zoneFilter, sectorQuery]);

  const location = useMemo(
    () => buildLocationFromSector(currentSector, baseLandmark, specificSpot, gpsCoords),
    [currentSector, baseLandmark, specificSpot, gpsCoords],
  );

  useEffect(() => {
    onActiveLocalityChange?.(location.locality);
    storage.saveDraftContext({
      prabhagWard: location.prabhagWard,
      locality: location.locality,
      city: location.city,
      municipality: location.municipality,
      category,
      landmark: location.landmark,
    });
  }, [location, category, onActiveLocalityChange]);

  useEffect(() => {
    if (profile?.name && !citizenName) setCitizenName(profile.name);
    if (profile?.phone && !citizenPhone) setCitizenPhone(profile.phone);
    if (profile?.email && !citizenEmail) setCitizenEmail(profile.email);
  }, [profile, citizenName, citizenPhone, citizenEmail]);

  const handlePhotoFile = async (file) => {
    try {
      const processed = await resizeImageFile(file, { maxSide: 1280, quality: 0.82, thumbSide: 160 });
      setPhoto(processed);
      setVisionResult(null);
      setPreparedReport(null);
    } catch {
      // Ignore invalid non-image drop
    }
  };

  useEffect(() => {
    const onPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.includes("image")) {
          const f = items[i].getAsFile();
          if (f) {
            handlePhotoFile(f);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const handleSelectSector = (sec, chosenLandmark = null) => {
    setSectorId(sec.id);
    setBaseLandmark(chosenLandmark || sec.landmarks[0] || sec.areaLabel);
    setGpsCoords(null);
    setGpsStatus("");
  };

  const handleAutoDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("GPS geolocation is unavailable in this browser. Pick a sector manually.");
      return;
    }
    setGpsLoading(true);
    setGpsStatus("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 10);
        const nearest = findNearestSector(lat, lng, SECTORS);
        if (nearest?.sector) {
          setSectorId(nearest.sector.id);
          setBaseLandmark(nearest.sector.landmarks[0] || nearest.sector.areaLabel);
          setGpsCoords({ latitude: lat, longitude: lng, accuracyMeters: acc });
          setGpsStatus(
            `Locked live GPS (±${acc}m) • Matched ${nearest.sector.prabhag} (${nearest.sector.city})`,
          );
        }
      },
      () => {
        setGpsLoading(false);
        setGpsStatus("GPS permission denied or unavailable. Select your sector below.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const runVisionAnalysis = async (chosenCategory = category) => {
    if (!photo?.dataUrl) return null;
    setAnalyzing(true);
    try {
      const result = await analyzeCivicPhoto({
        dataUrl: photo.dataUrl,
        location,
        selectedCategory: chosenCategory,
        citizenNote,
        geminiApiKey,
      });
      setVisionResult(result);
      return result;
    } finally {
      setAnalyzing(false);
    }
  };

  const goToStep2 = async () => {
    if (!photo) return;
    setStep(2);
    if (!visionResult || visionResult.category !== category) {
      await runVisionAnalysis(category);
    }
  };

  const handleCategoryChange = async (catId) => {
    setCategory(catId);
    if (photo) {
      await runVisionAnalysis(catId);
    }
  };

  const handleFinalizeDossier = async (e) => {
    e.preventDefault();
    const digits = (citizenPhone || "").replace(/\D/g, "");
    if (!citizenName.trim()) {
      setDetailsError("Please enter your name (masked in dossiers if privacy is enabled).");
      return;
    }
    if (digits.length < 10) {
      setDetailsError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!consentChecked) {
      setDetailsError("Please confirm consent to prepare your civic dossier.");
      return;
    }
    setDetailsError("");

    const analysis =
      visionResult && visionResult.category === category
        ? visionResult
        : await runVisionAnalysis(category);

    const repeatCheck = findRepeatHotspot(category, location.latitude, location.longitude, reports);
    const catMeta = ISSUE_CATEGORIES[category] || ISSUE_CATEGORIES.other;

    const newReport = {
      id: `${location.municipality || "SMKC"}-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      photo,
      location,
      category,
      title: `${catMeta.label} at ${location.landmark}`,
      factualComplaint: analysis.factualDescription,
      urgency: analysis.severity,
      reporter: {
        name: citizenName.trim(),
        phone: citizenPhone.trim(),
        email: citizenEmail.trim(),
        isPrivate,
      },
      consentGiven: true,
      consentTimestamp: new Date().toISOString(),
      aiAnalysis: analysis,
      repeatCheck,
      smkcSubmission: {
        status: "ready",
        lodgedChannel: "whatsapp_chatbot",
      },
    };

    onReportCreated(newReport);
    setPreparedReport(newReport);
    setStep(4);
  };

  const handleCopyComplaint = async () => {
    if (!preparedReport) return;
    const text = buildFormattedComplaintText(preparedReport);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleSaveToken = () => {
    if (!preparedReport || !tokenInput.trim()) return;
    const updated = {
      ...preparedReport,
      smkcSubmission: {
        ...preparedReport.smkcSubmission,
        status: "lodged_via_portal",
        referenceNumber: tokenInput.trim().toUpperCase(),
        lodgedAt: new Date().toISOString(),
        lodgedChannel: "nagarkaryavali_portal",
      },
    };
    onReportUpdated(updated);
    setPreparedReport(updated);
    setTokenSaved(true);
  };

  const resetWizard = () => {
    setStep(1);
    setPhoto(null);
    setVisionResult(null);
    setPreparedReport(null);
    setCitizenNote("");
    setTokenInput("");
    setTokenSaved(false);
    setCopied(false);
  };

  const profileMissing = !profile?.name?.trim() || !profile?.phone?.trim();
  const previewIdentity = formatReporterIdentity(
    { name: citizenName, phone: citizenPhone, isPrivate },
    location,
  );

  return (
    <div className="max-w-xl mx-auto pb-28 px-4 pt-3 space-y-4">
      {/* Hero quick-action banner */}
      <section className="rounded-3xl text-white shadow-xl bg-gradient-to-br from-[#051336] via-[#0a2463] to-[#143d99] border border-white/10 relative overflow-hidden">
        <div
          className="h-1.5 w-full"
          style={{
            background:
              "linear-gradient(90deg, #ff671f 0%, #ff671f 33.33%, #ffffff 33.33%, #ffffff 66.66%, #046a38 66.66%, #046a38 100%)",
          }}
        />
        <div className="p-6 relative z-10 space-y-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ffb066]">
            {location.municipality} &bull; {location.city}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            Report a civic issue
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/90 max-w-md leading-relaxed">
            Snap evidence, analyze locally on-device, check 100m hotspots, and dispatch an official
            grievance dossier.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (step !== 1) setStep(1);
                fileInputRef.current?.click();
              }}
              className="px-4 py-2.5 rounded-xl bg-[#ff9933] hover:bg-[#ffa94d] text-[#051336] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition active:scale-95"
            >
              <Camera className="w-4 h-4" />
              <span>{photo ? "Change Photo" : "Add a Photo"}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSampleMap}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-xs sm:text-sm transition"
            >
              Explore Sample Map
            </button>
          </div>
        </div>
      </section>

      {profileMissing && step < 4 && (
        <button
          type="button"
          onClick={onOpenProfile}
          className="w-full rounded-2xl p-3.5 bg-gradient-to-r from-[#fff0e3] via-white to-[#e8f5ee] text-[#051336] font-bold text-xs flex items-center justify-between gap-2 shadow-md border border-[#ff671f]/35"
        >
          <span className="text-left">
            Set your resident profile once to auto-fill complaints &amp; privacy mode
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#0a2463] text-[#ffb066] font-extrabold shrink-0">
            Set Profile
          </span>
        </button>
      )}

      {/* Stepper bar */}
      <div className="grid grid-cols-4 gap-1.5 bg-white/90 backdrop-blur p-1.5 rounded-2xl border border-[#0a2463]/15 shadow-xs">
        {STEP_LABELS.map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          const canJump =
            item.id === 1 ||
            (item.id === 2 && Boolean(photo)) ||
            (item.id === 3 && Boolean(photo)) ||
            (item.id === 4 && Boolean(preparedReport));
          return (
            <button
              key={item.id}
              type="button"
              disabled={!canJump}
              onClick={() => canJump && setStep(item.id)}
              className={`py-2 px-1.5 rounded-xl text-[11px] font-bold transition flex flex-col items-center gap-0.5 ${
                active
                  ? "bg-[#0a2463] text-[#ffb066] shadow-sm"
                  : completed
                    ? "bg-[#e8f5ee] text-[#046A38]"
                    : "text-slate-400 cursor-not-allowed"
              }`}
            >
              <span className="text-[10px] opacity-80">Step {item.id}</span>
              <span className="truncate w-full text-center">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: Photo & Location */}
      {step === 1 && (
        <div className="bg-white/95 backdrop-blur rounded-3xl border border-[#0a2463]/15 shadow-lg p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-extrabold text-[#051336]">
                1. Snap or Upload Photo Evidence *
              </h3>
              <span className="text-[10px] font-bold text-[#b84309] bg-[#fff4eb] border border-[#ff671f]/25 px-2 py-0.5 rounded-full">
                Ctrl+V supported
              </span>
            </div>

            {photo ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-[#0a2463] bg-slate-100">
                <img src={photo.dataUrl} alt="Uploaded evidence" className="w-full h-52 object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    setVisionResult(null);
                  }}
                  className="absolute top-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-[#051336]/85 text-[#ffb066] text-xs font-bold shadow"
                >
                  Remove / Retake
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-[#ff671f]/50 hover:border-[#0a2463] rounded-3xl p-6 text-center bg-gradient-to-b from-[#fff4eb] via-white to-[#e8f5ee]/50 transition"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#0a2463] text-[#ffb066] mx-auto flex items-center justify-center mb-2.5 shadow-md">
                  <Camera className="w-7 h-7" />
                </div>
                <p className="text-sm font-extrabold text-[#051336]">
                  Tap to Capture or Upload Issue Photo
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Pothole, garbage dump, streetlight, water leak, drain or encroachment
                </p>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handlePhotoFile(e.target.files[0])}
            />
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#051336]">
                2. Pinpoint Ward / Municipal Sector *
              </h3>
              <button
                type="button"
                onClick={handleAutoDetectGps}
                disabled={gpsLoading}
                className="px-3 py-1.5 rounded-xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <LocateFixed className={`w-3.5 h-3.5 ${gpsLoading ? "animate-spin" : ""}`} />
                <span>{gpsLoading ? "Locating..." : "Auto-Detect GPS"}</span>
              </button>
            </div>

            {gpsStatus && (
              <div className="text-xs font-semibold text-[#046A38] bg-[#e8f5ee] border border-[#046A38]/25 p-2.5 rounded-xl">
                {gpsStatus}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {ZONE_FILTERS.map((zone) => (
                <button
                  key={zone}
                  type="button"
                  onClick={() => setZoneFilter(zone)}
                  className={`text-xs px-3 py-1 rounded-xl font-bold transition ${
                    zoneFilter === zone
                      ? "bg-[#0a2463] text-[#ffb066]"
                      : "bg-slate-100 hover:bg-[#fff4eb] text-slate-700"
                  }`}
                >
                  {zone === "All" ? `All (${SECTORS.length})` : zone}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={sectorQuery}
                onChange={(e) => setSectorQuery(e.target.value)}
                placeholder="Search Prabhag 1–20, Miraj, Kupwad, Pune, Kolhapur, Satara..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                Official Sector / Ward:
              </label>
              <select
                value={sectorId}
                onChange={(e) => {
                  const found = SECTORS.find((s) => s.id === e.target.value);
                  if (found) handleSelectSector(found);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#0a2463]/35 bg-white text-xs font-bold text-[#051336] focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
              >
                {filteredSectors.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name} ({sec.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                Quick Landmark Preset:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {currentSector.landmarks.map((lm) => (
                  <button
                    key={lm}
                    type="button"
                    onClick={() => handleSelectSector(currentSector, lm)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition ${
                      baseLandmark === lm
                        ? "bg-[#ff671f] text-white border-[#ff671f]"
                        : "bg-white hover:bg-[#fff4eb] text-[#051336] border-slate-200"
                    }`}
                  >
                    📍 {lm}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                Specific Building, Chowk, or Lane (Optional):
              </label>
              <input
                type="text"
                value={specificSpot}
                onChange={(e) => setSpecificSpot(e.target.value)}
                placeholder="e.g. Opp. SBI ATM, Near Ganesh Temple, Lane No. 3"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
              />
            </div>

            <div className="rounded-2xl p-3.5 bg-[#fff4eb]/80 border border-[#ff671f]/25 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-[#0a2463]">Confirmed Location:</span>
                <a
                  href={`https://maps.google.com/?q=${location.latitude},${location.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#143d99] font-bold hover:underline inline-flex items-center gap-1"
                >
                  Verify on Maps <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="font-extrabold text-sm text-[#051336]">{location.landmark}</div>
              <div className="text-[11px] text-slate-700 flex flex-wrap gap-x-3">
                <span>🏛️ {location.prabhagWard}</span>
                <span>📌 {location.locality}</span>
                <span className="font-mono">
                  🌐 {location.latitude.toFixed(4)}°N, {location.longitude.toFixed(4)}°E
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!photo}
            onClick={goToStep2}
            className={`w-full py-3.5 px-5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition ${
              photo
                ? "bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] shadow-lg"
                : "bg-slate-200 text-slate-500 cursor-not-allowed"
            }`}
          >
            <span>Next: Category &amp; Context-Vision AI</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 2: Category & Context-Vision Analysis */}
      {step === 2 && (
        <div className="bg-white/95 backdrop-blur rounded-3xl border border-[#0a2463]/15 shadow-lg p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-extrabold text-[#051336]">
                Select Civic Issue Category *
              </h3>
              <span className="text-[11px] font-bold text-[#b84309]">Maps to department</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {Object.values(ISSUE_CATEGORIES).map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`p-3 rounded-2xl text-left border-2 transition flex flex-col gap-0.5 ${
                      selected
                        ? "bg-[#0a2463] text-white border-[#0a2463] shadow-md"
                        : "bg-white hover:bg-[#fff4eb] text-[#051336] border-slate-200"
                    }`}
                  >
                    <span className="text-xs font-extrabold">{cat.label}</span>
                    <span
                      className={`text-[10px] truncate ${selected ? "text-[#ffb066]" : "text-slate-500"}`}
                    >
                      {cat.marathiLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 200x200 Canvas + Optional Gemini Assessment Card */}
          <div className="rounded-2xl p-4 bg-[#eef3ff]/80 border border-[#0a2463]/20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#ff671f]" />
                <span className="text-xs font-extrabold text-[#051336]">
                  {visionResult?.modelIdentifier ||
                    "AwareBharat Context-Vision AI (Built-in • No API Key Needed)"}
                </span>
              </div>
              {visionResult && (
                <span className="px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#046A38] font-extrabold text-[10px]">
                  {Math.round(visionResult.confidenceScore * 100)}% confidence
                </span>
              )}
            </div>

            {analyzing ? (
              <div className="text-xs text-[#0a2463] font-semibold py-2">
                Running 200×200 pixel &amp; Sobel edge gradient scan...
              </div>
            ) : visionResult ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                      visionResult.severity === "hazardous"
                        ? "bg-rose-100 text-rose-800"
                        : visionResult.severity === "high"
                          ? "bg-[#fff4eb] text-[#b84309]"
                          : "bg-[#eef3ff] text-[#0a2463]"
                    }`}
                  >
                    Severity: {visionResult.severity}
                  </span>
                  <span className="text-[11px] text-slate-600 font-semibold">
                    Dept: {ISSUE_CATEGORIES[category]?.smkcDepartment}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {visionResult.visibleElements.map((el, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-lg bg-white border border-[#0a2463]/20 text-[11px] font-semibold text-[#051336]"
                    >
                      ✓ {el}
                    </span>
                  ))}
                </div>

                {visionResult.telemetry && (
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] font-mono text-slate-600">
                    <div className="bg-white/80 rounded-lg px-2 py-1">
                      Luma: {visionResult.telemetry.avgLuma}
                    </div>
                    <div className="bg-white/80 rounded-lg px-2 py-1">
                      Sobel Edge: {visionResult.telemetry.edgeEnergy}
                    </div>
                    <div className="bg-white/80 rounded-lg px-2 py-1">
                      Dark Ratio: {visionResult.telemetry.darkRatio}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => runVisionAnalysis(category)}
              className="text-[11px] font-bold text-[#143d99] hover:underline"
            >
              Re-run Vision Analysis
            </button>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-3 rounded-2xl border border-slate-300 text-slate-700 font-bold text-xs flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 py-3 px-5 rounded-2xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-md"
            >
              <span>Next: Citizen Details &amp; Privacy</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Citizen Details & Privacy */}
      {step === 3 && (
        <form
          onSubmit={handleFinalizeDossier}
          className="bg-white/95 backdrop-blur rounded-3xl border border-[#0a2463]/15 shadow-lg p-5 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#046A38]" />
            <h3 className="text-sm font-extrabold text-[#051336]">
              Citizen Details &amp; Privacy Options
            </h3>
          </div>

          {detailsError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              {detailsError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#051336] mb-1">
                Citizen Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder="e.g. Snehal Joshi"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#051336] mb-1">
                10-Digit Mobile <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={citizenPhone}
                onChange={(e) => setCitizenPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#051336] mb-1">
              Optional Citizen Description / Note
            </label>
            <textarea
              rows={2}
              value={citizenNote}
              onChange={(e) => setCitizenNote(e.target.value)}
              placeholder="e.g. Overflowing since 3 days near school bus stop..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f]"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#fff4eb]/80 border border-[#ff671f]/25 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#046A38]"
              />
              <span className="leading-relaxed text-[#051336]">
                <strong>Anonymize my identity</strong> — Masks both your name and mobile number in
                printable dossiers, WhatsApp text, and copied grievance drafts.
              </span>
            </label>
            <div className="text-[11px] bg-white rounded-xl px-3 py-2 border border-slate-200 text-slate-700">
              <strong>Dispatch Preview:</strong> {previewIdentity.displayName} &bull;{" "}
              {previewIdentity.displayPhone}
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer text-slate-700">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0a2463]"
            />
            <span>
              I confirm this photo and location represent a genuine civic issue for{" "}
              <strong>{location.municipality}</strong> ({location.locality}).
            </span>
          </label>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-3 rounded-2xl border border-slate-300 text-slate-700 font-bold flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="submit"
              className="flex-1 py-3.5 px-5 rounded-2xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Generate Official Dossier</span>
            </button>
          </div>
        </form>
      )}

      {/* STEP 4: Official Dossier & Multi-Channel Dispatch */}
      {step === 4 && preparedReport && (
        <div className="bg-white/95 backdrop-blur rounded-3xl border border-[#0a2463]/20 shadow-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#046A38] text-white flex items-center justify-center font-black">
                ✓
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#051336]">Grievance Dossier Ready</h3>
                <span className="text-[11px] font-mono font-bold text-[#b84309]">
                  Ref ID: {preparedReport.id}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={resetWizard}
              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#051336] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> New Report
            </button>
          </div>

          {preparedReport.repeatCheck?.isPossibleRepeat && (
            <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3 text-xs text-rose-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>100m Repeat Hotspot Detected:</strong> A matching complaint (
                {preparedReport.repeatCheck.matchedReportId}) was logged{" "}
                {preparedReport.repeatCheck.distanceMeters}m away{" "}
                {preparedReport.repeatCheck.daysApart} day(s) ago.
              </div>
            </div>
          )}

          <div className="rounded-2xl p-4 bg-[#eef3ff]/70 border border-[#0a2463]/20 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0a2463]">
                {ISSUE_CATEGORIES[preparedReport.category]?.label}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white text-[#046A38] font-bold border border-[#046A38]/25">
                {preparedReport.location.municipality}
              </span>
            </div>
            <p className="bg-white p-3 rounded-xl border border-slate-200 text-slate-800 leading-relaxed">
              {preparedReport.factualComplaint}
            </p>
            <div className="text-[11px] font-semibold text-slate-700 flex flex-wrap justify-between gap-2">
              <span>
                <MapPin className="w-3 h-3 inline mr-1" />
                {preparedReport.location.landmark}, {preparedReport.location.locality}
              </span>
              <span>
                {formatReporterIdentity(preparedReport.reporter, preparedReport.location).displayName}{" "}
                ({formatReporterIdentity(preparedReport.reporter, preparedReport.location).displayPhone})
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <a
              href={buildWhatsAppDispatchUrl(preparedReport)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-2xl bg-[#046A38] hover:bg-[#058246] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Dispatch via SMKC WhatsApp ({SMKC_CHANNELS.whatsAppNumber})</span>
            </a>

            <a
              href={SMKC_CHANNELS.complaintPortal}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-2xl bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] font-extrabold text-xs flex items-center justify-center gap-2 shadow-md transition"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open SMKC Nagarkaryavali CRM Portal</span>
            </a>

            <button
              type="button"
              onClick={handleCopyComplaint}
              className="w-full py-2.5 px-4 rounded-2xl border-2 border-[#ff671f]/35 hover:bg-[#fff4eb] text-[#051336] text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
            >
              {copied ? <Check className="w-4 h-4 text-[#046A38]" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Copied Formatted Complaint!" : "Copy Formatted Complaint"}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onViewDossier(preparedReport)}
              className="font-extrabold text-[#143d99] hover:underline flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Open Printable / PDF Dossier</span>
            </button>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="SMKC Token #"
                className="w-28 px-2.5 py-1.5 rounded-xl border border-slate-300 text-[11px] font-mono uppercase"
              />
              <button
                type="button"
                onClick={handleSaveToken}
                className="px-3 py-1.5 rounded-xl bg-[#0a2463] text-[#ffb066] font-bold text-[11px]"
              >
                {tokenSaved ? "Saved" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
