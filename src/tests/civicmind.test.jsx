import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SECTORS, buildLocationFromSector } from "../data/wards.js";
import { findNearestSector, findRepeatHotspot, haversineMeters } from "../utils/geo.js";
import {
  buildFormattedComplaintText,
  buildWhatsAppDispatchUrl,
  formatReporterIdentity,
  STORAGE_KEYS,
} from "../utils/storage.js";
import { analyzeCanvasPixels } from "../utils/visionAnalyzer.js";
import { buildOfflineCivicReply } from "../utils/chatFallback.js";
import { DossierPrintView } from "../components/DossierPrintView.jsx";
import { App } from "../App.jsx";

describe("AwareBharat core domain & bug-fix verification", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
  });

  it("includes all 27 municipal sectors without hardcoded Vishrambagh leakage", () => {
    expect(SECTORS).toHaveLength(27);
    const pune = SECTORS.find((s) => s.id === "dist-pune");
    const loc = buildLocationFromSector(pune, "FC Road / Shivajinagar", "Near Gate 2");

    expect(loc.city).toBe("Pune");
    expect(loc.locality).toBe("Swargate & Central Zone, Pune");
    expect(loc.locality).not.toContain("Vishrambagh");
    expect(loc.locality).not.toContain("Sangli");

    const sampleReport = {
      id: "PMC-123456",
      createdAt: new Date().toISOString(),
      category: "potholes",
      location: loc,
      factualComplaint: "Road crater near FC Road.",
      reporter: { name: "Asha Rao", phone: "9822011223", isPrivate: false },
    };

    const formatted = buildFormattedComplaintText(sampleReport);
    const waUrl = decodeURIComponent(buildWhatsAppDispatchUrl(sampleReport));
    expect(formatted).toContain("Swargate & Central Zone, Pune");
    expect(formatted).not.toContain("Vishrambagh, Sangli");
    expect(waUrl).toContain("Swargate & Central Zone, Pune");
    expect(waUrl).not.toContain("Vishrambagh, Sangli");
  });

  it("anonymizes BOTH name and phone across dispatch text, WhatsApp URL, and print dossier", () => {
    const kolhapur = SECTORS.find((s) => s.id === "dist-kolhapur");
    const loc = buildLocationFromSector(kolhapur, "CBS Kolhapur");
    const privateReport = {
      id: "KMC-777888",
      createdAt: new Date().toISOString(),
      category: "garbage",
      title: "Waste near CBS Kolhapur",
      location: loc,
      factualComplaint: "Overflowing garbage bin near CBS.",
      reporter: { name: "Vikram Shinde", phone: "9890554433", isPrivate: true },
      smkcSubmission: { status: "ready" },
    };

    const identity = formatReporterIdentity(privateReport.reporter, loc);
    expect(identity.displayName).toContain("Kolhapur District (Identity Protected)");
    expect(identity.displayPhone).toBe("Withheld for Privacy");

    const text = buildFormattedComplaintText(privateReport);
    expect(text).not.toContain("Vikram Shinde");
    expect(text).not.toContain("9890554433");
    expect(text).toContain("Withheld for Privacy");

    const wa = decodeURIComponent(buildWhatsAppDispatchUrl(privateReport));
    expect(wa).not.toContain("Vikram Shinde");
    expect(wa).not.toContain("9890554433");
    expect(wa).toContain("Withheld for Privacy");

    render(<DossierPrintView report={privateReport} onBack={() => {}} />);
    expect(screen.queryByText(/Vikram Shinde/)).toBeNull();
    expect(screen.queryByText(/9890554433/)).toBeNull();
    expect(screen.getByText("Withheld for Privacy")).toBeTruthy();
  });

  it("detects 100m Haversine repeat hotspots within 30 days and snaps GPS to nearest sector", () => {
    const baseLat = 16.8492;
    const baseLng = 74.6031;
    const nearbyLat = 16.84955; // ~44m away
    const farLat = 16.853; // >400m away

    expect(haversineMeters(baseLat, baseLng, nearbyLat, 74.60328)).toBeLessThan(100);
    expect(haversineMeters(baseLat, baseLng, farLat, baseLng)).toBeGreaterThan(350);

    const existing = [
      {
        id: "R-1",
        category: "garbage",
        title: "Old garbage",
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        location: { latitude: nearbyLat, longitude: 74.60328 },
      },
      {
        id: "R-2",
        category: "garbage",
        title: "Stale garbage",
        createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
        location: { latitude: baseLat, longitude: baseLng },
      },
    ];

    const match = findRepeatHotspot("garbage", baseLat, baseLng, existing);
    expect(match.isPossibleRepeat).toBe(true);
    expect(match.matchedReportId).toBe("R-1");
    expect(match.distanceMeters).toBeLessThan(100);

    const noMatchFar = findRepeatHotspot("garbage", farLat, baseLng, existing);
    expect(noMatchFar.isPossibleRepeat).toBe(false);

    const nearest = findNearestSector(18.5019, 73.8587, SECTORS);
    expect(nearest.sector.id).toBe("dist-pune");
  });

  it("computes RGB/luma/saturation & Sobel edge gradients in 200x200 canvas analyzer", () => {
    const size = 200;
    const brightWarm = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      brightWarm[i * 4] = 220;
      brightWarm[i * 4 + 1] = 140;
      brightWarm[i * 4 + 2] = 40;
      brightWarm[i * 4 + 3] = 255;
    }
    const warmStats = analyzeCanvasPixels(brightWarm, size, size);
    expect(warmStats.avgLuma).toBeGreaterThan(120);
    expect(warmStats.warmFireRatio).toBeGreaterThan(0.9);
    expect(warmStats.pixelHintCategory).toBe("open_burning");

    const darkFrame = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      darkFrame[i * 4] = 20;
      darkFrame[i * 4 + 1] = 22;
      darkFrame[i * 4 + 2] = 30;
      darkFrame[i * 4 + 3] = 255;
    }
    const darkStats = analyzeCanvasPixels(darkFrame, size, size);
    expect(darkStats.avgLuma).toBeLessThan(30);
    expect(darkStats.darkRatio).toBe(1);
    expect(darkStats.pixelHintCategory).toBe("streetlights");
  });

  it("wires Gemini key modal, separates Overview vs Dossiers, and renders Sahayak cleanly", async () => {
    // Mock Leaflet cleanly for JSDOM
    render(<App />);

    // 1. Open AI Vision Engine Settings modal from header & persist awarebharat_gemini_key
    fireEvent.click(screen.getByLabelText("AI Vision Engine Settings"));
    const keyInput = screen.getByPlaceholderText(/AIzaSy/i);
    fireEvent.change(keyInput, { target: { value: "AIzaTestKey12345" } });
    fireEvent.click(screen.getByText("Save Setting"));
    expect(localStorage.getItem(STORAGE_KEYS.GEMINI_KEY)).toBe("AIzaTestKey12345");
    expect(STORAGE_KEYS.GEMINI_KEY).toBe("awarebharat_gemini_key");

    // 2. Switch to Overview -> Distinct analytics dashboard
    fireEvent.click(screen.getByText("Overview"));
    expect(screen.getByText("Civic Analytics Overview")).toBeTruthy();
    expect(screen.getByText("Total Reports")).toBeTruthy();

    // Load sample demo records from Overview
    fireEvent.click(screen.getByText("Load Sample Demo Records into Device"));
    expect(screen.getByText("Category Breakdown")).toBeTruthy();
    expect(screen.getByText("Recent Activity Feed")).toBeTruthy();

    // 3. Switch to Dossiers -> Dedicated searchable/filterable archive
    fireEvent.click(screen.getByText("Dossiers"));
    expect(screen.getByText("Saved Citizen Dossiers")).toBeTruthy();
    expect(
      screen.getByPlaceholderText(/Search landmark, city, ward, complaint text/i),
    ).toBeTruthy();

    // 4. Open Floating AwareBharat Sahayak (#cmc) & test offline fallback
    fireEvent.click(screen.getByLabelText("Open AI assistant"));
    expect(screen.getByText("AwareBharat Sahayak")).toBeTruthy();
    expect(screen.getByText("Which SMKC ward am I in?")).toBeTruthy();

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Offline"));
    fireEvent.click(screen.getByText("Which SMKC ward am I in?"));

    await waitFor(() => {
      expect(screen.getByText(/Current Active Sector & Jurisdiction/i)).toBeTruthy();
    });
  });

  it("produces smart Marathi & ward-aware offline fallback replies", () => {
    const reply = buildOfflineCivicReply("मराठीत तक्रार", {
      profile: { name: "Ramesh Patil", phone: "9876543210", keepPrivate: true },
      draft: {
        prabhagWard: SECTORS[17].name,
        locality: "Kupwad MIDC, Kupwad",
        category: "water_leaks",
        landmark: "Kupwad MIDC Phase 1",
      },
      reports: [],
    });
    expect(reply).toContain("Kupwad MIDC Phase 1");
    expect(reply).toContain("Withheld for Privacy");
  });
});
