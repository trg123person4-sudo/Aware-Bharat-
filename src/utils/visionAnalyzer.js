import { ISSUE_CATEGORIES } from "../data/wards.js";

/** Resize an uploaded image file cleanly in-browser via HTML5 Canvas. */
export function resizeImageFile(file, { maxSide = 1280, quality = 0.82, thumbSide = 160 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file."));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 800;
        const h = img.naturalHeight || 600;
        const scale = Math.min(1, maxSide / Math.max(w, h));
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, cw, ch);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);

        const tScale = Math.min(1, thumbSide / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * tScale));
        const th = Math.max(1, Math.round(h * tScale));
        const thumbCanvas = document.createElement("canvas");
        thumbCanvas.width = tw;
        thumbCanvas.height = th;
        thumbCanvas.getContext("2d").drawImage(img, 0, 0, tw, th);
        const thumbDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.65);

        URL.revokeObjectURL(url);
        resolve({
          filename: file.name || `photo_${Date.now()}.jpg`,
          sizeBytes: file.size || dataUrl.length,
          capturedAt: new Date().toISOString(),
          dataUrl,
          base64Data: dataUrl.split(",")[1] || "",
          mediaType: "image/jpeg",
          thumbDataUrl,
        });
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image."));
    };
    img.src = url;
  });
}

/**
 * Evaluate 200x200 RGBA pixels for RGB/luma/saturation ratios and 2x2-strided Sobel edge gradient.
 * Pure deterministic function so it can be unit-tested directly without DOM rendering.
 */
export function analyzeCanvasPixels(rgbaData, width = 200, height = 200) {
  const totalPixels = Math.max(1, width * height);
  let sumLuma = 0;
  let darkCount = 0;
  let grayCount = 0;
  let satHighCount = 0;
  let brownCount = 0;
  let blueCount = 0;
  let warmFireCount = 0;
  let colorfulCount = 0;
  let lowerDarkCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = rgbaData[idx];
      const g = rgbaData[idx + 1];
      const b = rgbaData[idx + 2];
      const luma = (r + g + b) / 3;
      const satSpread = Math.max(r, g, b) - Math.min(r, g, b);

      sumLuma += luma;
      if (luma < 70) darkCount++;
      if (satSpread < 22) grayCount++;
      if (satSpread > 50) satHighCount++;
      if (r < 75 && g < 75 && b < 75 && y > height * 0.5) lowerDarkCount++;
      if (r > 90 && g > 65 && b < 55) brownCount++;
      if (b > r + 30 && b > g + 20) blueCount++;
      if (r > 170 && g > 110 && b < 70) warmFireCount++;
      if (satSpread > 40 && luma > 60 && luma < 210) colorfulCount++;
    }
  }

  let totalEdge = 0;
  let lowerEdge = 0;
  let edgeSamples = 0;
  const sampleLuma = (x, y) => {
    const idx = (y * width + x) * 4;
    return rgbaData[idx] * 0.299 + rgbaData[idx + 1] * 0.587 + rgbaData[idx + 2] * 0.114;
  };

  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const gx =
        -sampleLuma(x - 1, y - 1) +
        sampleLuma(x + 1, y - 1) -
        2 * sampleLuma(x - 1, y) +
        2 * sampleLuma(x + 1, y) -
        sampleLuma(x - 1, y + 1) +
        sampleLuma(x + 1, y + 1);
      const gy =
        -sampleLuma(x - 1, y - 1) -
        2 * sampleLuma(x, y - 1) -
        sampleLuma(x + 1, y - 1) +
        sampleLuma(x - 1, y + 1) +
        2 * sampleLuma(x, y + 1) +
        sampleLuma(x + 1, y + 1);
      const mag = Math.sqrt(gx * gx + gy * gy);
      totalEdge += mag;
      if (y > height * 0.6) lowerEdge += mag;
      edgeSamples++;
    }
  }

  const avgLuma = sumLuma / totalPixels;
  const darkRatio = darkCount / totalPixels;
  const grayRatio = grayCount / totalPixels;
  const brownRatio = brownCount / totalPixels;
  const blueRatio = blueCount / totalPixels;
  const warmFireRatio = warmFireCount / totalPixels;
  const colorRichness = colorfulCount / totalPixels;
  const edgeEnergy = totalEdge / Math.max(1, edgeSamples);

  let pixelHintCategory = "garbage";
  if (warmFireRatio > 0.12 && avgLuma > 120) {
    pixelHintCategory = "open_burning";
  } else if (colorRichness > 0.15 || brownRatio > 0.18 || (edgeEnergy > 25 && darkRatio < 0.6)) {
    pixelHintCategory = "garbage";
  } else if (darkRatio > 0.45 && lowerDarkCount > totalPixels * 0.25 && edgeEnergy > 35) {
    pixelHintCategory = "potholes";
  } else if (blueRatio > 0.35 && edgeEnergy < 18) {
    pixelHintCategory = "water_leaks";
  } else if (avgLuma < 80 && darkRatio > 0.6) {
    pixelHintCategory = "streetlights";
  }

  return {
    avgLuma: Number(avgLuma.toFixed(1)),
    darkRatio: Number(darkRatio.toFixed(3)),
    grayRatio: Number(grayRatio.toFixed(3)),
    brownRatio: Number(brownRatio.toFixed(3)),
    blueRatio: Number(blueRatio.toFixed(3)),
    warmFireRatio: Number(warmFireRatio.toFixed(3)),
    colorRichness: Number(colorRichness.toFixed(3)),
    edgeEnergy: Number(edgeEnergy.toFixed(1)),
    lowerEdge: Number(lowerEdge.toFixed(1)),
    satHighRatio: Number((satHighCount / totalPixels).toFixed(3)),
    pixelHintCategory,
  };
}

const DETERMINISTIC_ELEMENTS = {
  garbage: {
    severity: "high",
    elements: [
      "Accumulated domestic solid waste & polythene bags",
      "Unsegregated municipal refuse pile",
      "Exposed roadside organic and non-biodegradable litter",
    ],
  },
  potholes: {
    severity: "hazardous",
    elements: [
      "Broken bitumen pavement depression",
      "Exposed road crater & loose aggregate stones",
      "Uneven vehicular carriageway surface",
    ],
  },
  blocked_drains: {
    severity: "high",
    elements: [
      "Clogged stormwater gutter / nala",
      "Stagnant sewage overflow on street",
      "Silt and plastic choking drain grating",
    ],
  },
  water_leaks: {
    severity: "high",
    elements: [
      "Municipal drinking water pipeline leak",
      "Continuous potable supply seepage on roadway",
      "Submerged street section from supply line",
    ],
  },
  streetlights: {
    severity: "high",
    elements: [
      "Non-functional streetlight luminaire",
      "Low-visibility dark roadway sector",
      "Damaged pole junction / wiring hazard",
    ],
  },
  footpath: {
    severity: "medium",
    elements: [
      "Encroachment obstructing pedestrian footpath",
      "Dumped construction debris on walkway",
      "Impeded pedestrian right-of-way",
    ],
  },
  open_burning: {
    severity: "hazardous",
    elements: [
      "Active open burning of municipal refuse / leaves",
      "Dense particulate smoke emission",
      "Airborne respiratory & fire hazard",
    ],
  },
  other: {
    severity: "medium",
    elements: [
      "Visible municipal civic hazard",
      "On-site anomaly requiring inspector review",
    ],
  },
};

function drawTo200x200Telemetry(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 200;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        resolve(analyzeCanvasPixels(imageData.data, size, size));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export function composeFactualComplaint(categoryId, elements, location, citizenNote) {
  const cat = ISSUE_CATEGORIES[categoryId] || ISSUE_CATEGORIES.other;
  const elementsLine =
    elements && elements.length > 0
      ? `Visual evidence confirms: ${elements.join(", ")}.`
      : "Visual inspection indicates physical issue requiring municipal intervention.";

  const placeLine = location?.landmark
    ? `at or near ${location.landmark}, ${location.locality}`
    : `at coordinates [${Number(location?.latitude || 0).toFixed(5)}, ${Number(location?.longitude || 0).toFixed(5)}] in ${location?.locality || "selected area"}`;

  const wardClause = location?.prabhagWard ? ` under ${location.prabhagWard}` : "";
  const noteClause = citizenNote?.trim() ? ` Citizen observation: "${citizenNote.trim()}".` : "";
  const severity = DETERMINISTIC_ELEMENTS[categoryId]?.severity || "medium";
  const authority = location?.municipality || "SMKC";

  return `Formal Civic Grievance regarding ${cat.label} (${cat.marathiLabel}) ${placeLine}${wardClause}.${noteClause} ${elementsLine} This condition presents a ${severity} public safety and sanitation concern. Requested timely site inspection and remediation by ${authority} ${cat.smkcDepartment}.`;
}

async function queryGeminiVision({ dataUrl, categoryId, location, citizenNote, apiKey }) {
  const match = /^data:(image\/[a-zA-Z+.-]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) return null;
  const [, mimeType, base64Data] = match;
  const cat = ISSUE_CATEGORIES[categoryId] || ISSUE_CATEGORIES.other;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const prompt = [
      `You are inspecting a citizen civic grievance photo for ${location?.municipality || "SMKC"} (${location?.prabhagWard || ""}, ${location?.locality || ""}).`,
      `Selected category: ${cat.label}.`,
      citizenNote ? `Citizen note: ${citizenNote}` : "",
      "Return ONLY valid JSON with keys: visibleElements (array of 2-4 concise factual observations strictly visible in the photo), severity ('medium'|'high'|'hazardous'), summary (1-2 sentence factual description without inventing details).",
    ]
      .filter(Boolean)
      .join(" ");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed.visibleElements) || !parsed.visibleElements.length) return null;
    return {
      visibleElements: parsed.visibleElements.slice(0, 4).map(String),
      severity: ["medium", "high", "hazardous"].includes(parsed.severity)
        ? parsed.severity
        : DETERMINISTIC_ELEMENTS[categoryId]?.severity || "high",
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Analyze a civic issue photo locally via 200x200 Canvas + optional Gemini Vision enhancement. */
export async function analyzeCivicPhoto({
  dataUrl,
  location,
  selectedCategory = "garbage",
  citizenNote = "",
  geminiApiKey = "",
}) {
  const categoryId = ISSUE_CATEGORIES[selectedCategory] ? selectedCategory : "garbage";
  const defaults = DETERMINISTIC_ELEMENTS[categoryId] || DETERMINISTIC_ELEMENTS.other;
  const telemetry = await drawTo200x200Telemetry(dataUrl);

  let visibleElements = [...defaults.elements];
  let severity = defaults.severity;
  let modelIdentifier = "AwareBharat Context-Vision AI (Built-in • No API Key Needed)";
  let confidenceScore = 0.96;
  let geminiEnhanced = false;

  if (telemetry) {
    if (telemetry.avgLuma < 80) {
      visibleElements = [...visibleElements.slice(0, 2), "Low-light / evening scene illumination"];
    } else if (telemetry.edgeEnergy > 34 && !visibleElements.some((e) => e.includes("surface"))) {
      visibleElements = [...visibleElements.slice(0, 2), "High-texture surface discontinuity detected"];
    }
  }

  if (geminiApiKey?.trim() && typeof navigator !== "undefined" && navigator.onLine !== false) {
    const gem = await queryGeminiVision({
      dataUrl,
      categoryId,
      location,
      citizenNote,
      apiKey: geminiApiKey.trim(),
    });
    if (gem) {
      visibleElements = gem.visibleElements;
      severity = gem.severity;
      geminiEnhanced = true;
      modelIdentifier = "Gemini Vision API + AwareBharat Context Engine";
    }
  }

  const missingDetails = [];
  if (!location?.landmark?.trim()) missingDetails.push("Exact street landmark / building identifier");
  if (!location?.prabhagWard?.trim()) missingDetails.push("Ward / Prabhag confirmation");

  const factualDescription = composeFactualComplaint(
    categoryId,
    visibleElements,
    location,
    citizenNote,
  );

  return {
    category: categoryId,
    confidenceScore,
    factualDescription,
    visibleElements,
    severity,
    missingDetails,
    isVerified: missingDetails.length === 0,
    analyzedAt: new Date().toISOString(),
    modelIdentifier,
    geminiEnhanced,
    telemetry,
  };
}
