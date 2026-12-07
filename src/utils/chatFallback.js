import { ISSUE_CATEGORIES, SECTORS, SMKC_CHANNELS } from "../data/wards.js";
import { formatReporterIdentity } from "./storage.js";

/**
 * Smart offline / fallback responder for AwareBharat Sahayak when `/api/chat` is unavailable.
 * Uses the user's live profile, draft ward/category context, and saved reports.
 */
export function buildOfflineCivicReply(userText, { profile, draft, reports = [], hadImage = false }) {
  const q = (userText || "").toLowerCase();
  const sector =
    SECTORS.find((s) => s.name === (draft?.prabhagWard || profile?.prabhagWard)) || SECTORS[0];
  const category = ISSUE_CATEGORIES[draft?.category] || ISSUE_CATEGORIES.garbage;
  const locality = draft?.locality || `${sector.areaLabel}, ${sector.city}`;
  const landmark = draft?.landmark || sector.landmarks[0];
  const identity = formatReporterIdentity(profile, {
    prabhag: sector.prabhag,
    prabhagWard: sector.name,
    locality,
  });

  if (/[\u0900-\u097F]/.test(userText) || q.includes("marathi") || q.includes("मराठी")) {
    return [
      `### मराठी तक्रार मसुदा (${sector.municipality} — ${sector.prabhag})`,
      "```text",
      `प्रति,`,
      `मा. आयुक्त / प्रभाग अधिकारी (${category.smkcDepartment}),`,
      `${sector.municipality}, ${sector.city}.`,
      ``,
      `विषय: ${landmark}, ${locality} येथे ${category.marathiLabel} बाबत तातडीची तक्रार.`,
      ``,
      `महोदय/महोदया,`,
      `${sector.name} अंतर्गत ${landmark} परिसरात ${category.marathiLabel} ही नागरी समस्या निर्माण झाली आहे. यामुळे नागरिकांच्या आरोग्यास व सुरक्षिततेस धोका निर्माण झाला आहे. कृपया तात्काळ पाहणी करून कार्यवाही करावी ही विनंती.`,
      ``,
      `तक्रारदार: ${identity.displayName}`,
      `संपर्क: ${identity.displayPhone}`,
      "```",
      `तुम्ही ही तक्रार SMKC WhatsApp (${SMKC_CHANNELS.whatsAppNumber}) किंवा Nagarkaryavali पोर्टलवर पाठवू शकता.`,
    ].join("\n");
  }

  if (q.includes("draft") || q.includes("write complaint") || q.includes("formal complaint")) {
    return [
      `### Draft Municipal Complaint (${sector.municipality})`,
      "```text",
      `To: ${category.smkcDepartment}, ${sector.municipality} (${sector.city})`,
      `Subject: Urgent Civic Grievance — ${category.label} at ${landmark}`,
      ``,
      `Location: ${landmark}, ${locality} (${sector.name}, PIN ${sector.pincode})`,
      `GPS Reference: https://maps.google.com/?q=${sector.lat},${sector.lng}`,
      ``,
      `Details: ${category.description} Immediate site inspection and remediation requested.`,
      ``,
      `Submitted by: ${identity.displayName}`,
      `Contact: ${identity.displayPhone}`,
      "```",
      `Use **Copy** above, or open the **Report** wizard to attach photo evidence and dispatch directly.`,
    ].join("\n");
  }

  if (q.includes("ward") || q.includes("sector") || q.includes("prabhag")) {
    return [
      `### Current Active Sector & Jurisdiction`,
      `- **Sector / Prabhag:** ${sector.name}`,
      `- **Marathi Name:** ${sector.marathiName}`,
      `- **Locality & Municipality:** ${locality} (${sector.municipality})`,
      `- **PIN Code:** ${sector.pincode}`,
      `- **Key Landmarks:** ${sector.landmarks.join(", ")}`,
      ``,
      `You can change your ward anytime in **Report → Step 1** or via **Auto-Detect GPS**.`,
    ].join("\n");
  }

  if (q.includes("escalat") || q.includes("department") || q.includes("rule")) {
    return [
      `### ${sector.municipality} Escalation & Department Routing`,
      `- **Mapped Department (${category.shortLabel}):** ${category.smkcDepartment}`,
      `- **Step 1 (Instant WhatsApp Bot):** Message [${SMKC_CHANNELS.whatsAppNumber}](${SMKC_CHANNELS.whatsAppBot}) with photo + GPS link.`,
      `- **Step 2 (Official CRM Token):** Lodge on [SMKC Nagarkaryavali Portal](${SMKC_CHANNELS.complaintPortal}) and save your Token # in **Dossiers**.`,
      `- **Step 3 (Helpline Escalation):** Call toll-free **${SMKC_CHANNELS.tollFreeHelpline}** or **${SMKC_CHANNELS.landlineHelpline}** if unresolved past SLA, or use a **100m Repeat Hotspot** dossier for priority escalation.`,
    ].join("\n");
  }

  if (q.includes("pending") || q.includes("report") || q.includes("dossier")) {
    const pending = reports.filter((r) => !r.smkcSubmission?.referenceNumber);
    const lodged = reports.length - pending.length;
    if (reports.length === 0) {
      return `You have **0 saved reports** on this device right now. Tap **Report** in the bottom bar to capture a photo or load sample demo data on the **City Map**.`;
    }
    const listLines = pending
      .slice(0, 4)
      .map((r) => `- **${r.id}:** ${r.title} (${r.location?.locality || locality})`);
    return [
      `### Your Local Dossier Summary`,
      `- **Total Saved:** ${reports.length} | **Ready to Lodge:** ${pending.length} | **Lodged w/ Token:** ${lodged}`,
      ...(listLines.length > 0 ? ["", "**Pending SMKC Token:**", ...listLines] : []),
    ].join("\n");
  }

  if (hadImage || q.includes("photo") || q.includes("image")) {
    return [
      `### Photo Evidence Assessment (Offline Sahayak)`,
      `- **Active Category:** ${category.label} (${category.marathiLabel})`,
      `- **Routing Department:** ${category.smkcDepartment}`,
      `- **Spot:** ${landmark}, ${locality} (${sector.name})`,
      ``,
      `For official SMKC acceptance, make sure the frame shows both the defect and a surrounding landmark (shop board, pole, or gate). Upload the photo in **Report → Step 1** to run the 200×200 Canvas Vision & 100m hotspot check.`,
    ].join("\n");
  }

  return [
    `### Draft Municipal Complaint (${sector.municipality})`,
    "```text",
    `To: ${category.smkcDepartment}, ${sector.municipality} (${sector.city})`,
    `Subject: Urgent Civic Grievance — ${category.label} at ${landmark}`,
    ``,
    `Location: ${landmark}, ${locality} (${sector.name}, PIN ${sector.pincode})`,
    `GPS Reference: https://maps.google.com/?q=${sector.lat},${sector.lng}`,
    ``,
    `Details: ${category.description} Immediate site inspection and remediation requested.`,
    ``,
    `Submitted by: ${identity.displayName}`,
    `Contact: ${identity.displayPhone}`,
    "```",
    `Use **Copy** above, or open the **Report** wizard to attach photo evidence and dispatch directly.`,
  ].join("\n");
}
