import { ISSUE_CATEGORIES, SECTORS, SMKC_CHANNELS } from "../data/wards.js";

export const STORAGE_KEYS = {
  PROFILE: "awarebharat_profile",
  REPORTS: "awarebharat_reports",
  GEMINI_KEY: "awarebharat_gemini_key",
  VIEWED_GUIDE: "awarebharat_guide_seen",
  CHAT: "awarebharat_chat_v1",
  DRAFT_CONTEXT: "awarebharat_draft_ctx",
};

const LEGACY_KEYS = {
  PROFILE: "civicmind_profile",
  REPORTS: "civicmind_reports",
  GEMINI_KEY: "civicmind_gemini_key",
  VIEWED_GUIDE: "civicmind_guide_seen",
  CHAT: "civicmind_chat_v1",
  DRAFT_CONTEXT: "civicmind_draft_ctx",
};

export const DEFAULT_PROFILE = {
  name: "",
  phone: "",
  email: "",
  locality: "Vishrambagh, Sangli",
  streetAddress: "",
  prabhagWard: SECTORS[0].name,
  keepPrivate: true,
  consentGiven: true,
  lastUpdated: new Date().toISOString(),
};

function safeReadJson(key, fallback, legacyKey) {
  try {
    const raw = localStorage.getItem(key) || (legacyKey ? localStorage.getItem(legacyKey) : null);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const storage = {
  getProfile() {
    const stored = safeReadJson(STORAGE_KEYS.PROFILE, null, LEGACY_KEYS.PROFILE);
    return stored ? { ...DEFAULT_PROFILE, ...stored } : { ...DEFAULT_PROFILE };
  },
  saveProfile(profile) {
    const next = { ...DEFAULT_PROFILE, ...profile, lastUpdated: new Date().toISOString() };
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(next));
    } catch {
      // Ignore quota errors cleanly
    }
    return next;
  },
  getReports() {
    const list = safeReadJson(STORAGE_KEYS.REPORTS, [], LEGACY_KEYS.REPORTS);
    if (!Array.isArray(list)) return [];
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },
  saveReports(reports) {
    try {
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));
    } catch {
      // Ignore quota errors cleanly
    }
  },
  addReport(report) {
    const list = this.getReports();
    list.unshift(report);
    this.saveReports(list);
    return list;
  },
  updateReport(updated) {
    const list = this.getReports().map((r) => (r.id === updated.id ? updated : r));
    this.saveReports(list);
    return list;
  },
  deleteReport(id) {
    const list = this.getReports().filter((r) => r.id !== id);
    this.saveReports(list);
    return list;
  },
  clearReports() {
    localStorage.removeItem(STORAGE_KEYS.REPORTS);
    localStorage.removeItem(LEGACY_KEYS.REPORTS);
  },
  getGeminiApiKey() {
    return (
      localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) ||
      localStorage.getItem(LEGACY_KEYS.GEMINI_KEY) ||
      ""
    );
  },
  saveGeminiApiKey(key) {
    const trimmed = (key || "").trim();
    if (trimmed) localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, trimmed);
    else {
      localStorage.removeItem(STORAGE_KEYS.GEMINI_KEY);
      localStorage.removeItem(LEGACY_KEYS.GEMINI_KEY);
    }
  },
  hasSeenGuide() {
    return (
      (localStorage.getItem(STORAGE_KEYS.VIEWED_GUIDE) ||
        localStorage.getItem(LEGACY_KEYS.VIEWED_GUIDE)) === "true"
    );
  },
  setSeenGuide() {
    localStorage.setItem(STORAGE_KEYS.VIEWED_GUIDE, "true");
  },
  getChatHistory() {
    const list = safeReadJson(STORAGE_KEYS.CHAT, [], LEGACY_KEYS.CHAT);
    return Array.isArray(list) ? list : [];
  },
  saveChatHistory(messages) {
    try {
      const slim = messages.slice(-40).map((m) => ({
        role: m.role,
        content: m.content,
        hadImage: Boolean(m.image || m.hadImage),
        thumb: m.thumb || null,
      }));
      localStorage.setItem(STORAGE_KEYS.CHAT, JSON.stringify(slim));
    } catch {
      // Ignore quota errors cleanly
    }
  },
  getDraftContext() {
    return safeReadJson(
      STORAGE_KEYS.DRAFT_CONTEXT,
      {
        prabhagWard: SECTORS[0].name,
        locality: `${SECTORS[0].areaLabel}, ${SECTORS[0].city}`,
        category: "garbage",
        landmark: SECTORS[0].landmarks[0],
      },
      LEGACY_KEYS.DRAFT_CONTEXT,
    );
  },
  saveDraftContext(ctx) {
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT_CONTEXT, JSON.stringify(ctx));
      window.dispatchEvent(new CustomEvent("awarebharat:context-change", { detail: ctx }));
    } catch {
      // Ignore
    }
  },
};

/**
 * Format citizen identity cleanly.
 * When `isPrivate` is enabled, masks BOTH name and phone across dossiers, clipboard text, and WhatsApp dispatch.
 */
export function formatReporterIdentity(reporter, location) {
  const isPrivate = Boolean(reporter?.isPrivate ?? reporter?.keepPrivate);
  const wardLabel =
    location?.prabhag ||
    location?.prabhagWard?.split(" - ")[0] ||
    location?.locality ||
    "Selected Ward";

  if (isPrivate) {
    return {
      isPrivate: true,
      displayName: `Resident of ${wardLabel} (Identity Protected)`,
      displayPhone: "Withheld for Privacy",
      displayEmail: "",
    };
  }

  return {
    isPrivate: false,
    displayName: reporter?.name || "Citizen Reporter",
    displayPhone: reporter?.phone || "Not provided",
    displayEmail: reporter?.email || "",
  };
}

/** Format official complaint text dynamically using the actual selected ward and city/district. */
export function buildFormattedComplaintText(report) {
  const categoryInfo = ISSUE_CATEGORIES[report.category] || ISSUE_CATEGORIES.other;
  const identity = formatReporterIdentity(report.reporter, report.location);
  const loc = report.location;
  const fullLocation = [loc.landmark, loc.locality, loc.prabhagWard].filter(Boolean).join(", ");

  return [
    `${loc.municipality || "SMKC"} CIVIC COMPLAINT (${report.id}):`,
    `Category: ${categoryInfo.label} (${categoryInfo.marathiLabel})`,
    `Department: ${categoryInfo.smkcDepartment}`,
    `Issue Location: ${fullLocation}`,
    `GPS Link: https://maps.google.com/?q=${loc.latitude},${loc.longitude}`,
    `Details: ${report.factualComplaint}`,
    `Reported By: ${identity.displayName}`,
    `Contact: ${identity.displayPhone}`,
  ].join("\n");
}

/** Build pre-filled WhatsApp dispatch URL with dynamic locality & complete anonymization. */
export function buildWhatsAppDispatchUrl(report) {
  const categoryInfo = ISSUE_CATEGORIES[report.category] || ISSUE_CATEGORIES.other;
  const identity = formatReporterIdentity(report.reporter, report.location);
  const loc = report.location;
  const fullLocation = [loc.landmark, loc.locality, loc.prabhagWard].filter(Boolean).join(", ");

  const message = [
    `Hello ${loc.municipality || "SMKC"}, I am reporting a civic issue:`,
    `*Category:* ${categoryInfo.label}`,
    `*Department:* ${categoryInfo.smkcDepartment}`,
    `*Issue Location:* ${fullLocation}`,
    `*GPS Link:* https://maps.google.com/?q=${loc.latitude},${loc.longitude}`,
    `*Complaint:* ${report.factualComplaint}`,
    `*Reported By:* ${identity.displayName}`,
    `*Contact:* ${identity.displayPhone}`,
  ].join("\n");

  return `${SMKC_CHANNELS.whatsAppBot}?text=${encodeURIComponent(message)}`;
}
