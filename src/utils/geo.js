/** Compute great-circle distance in meters using the Haversine formula. */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const r1 = toRad(lat1);
  const r2 = toRad(lat2);
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(r1) * Math.cos(r2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(6371000 * c);
}

/** Find the closest official sector/ward to the given coordinates. */
export function findNearestSector(lat, lng, sectors) {
  if (!sectors?.length) return null;
  let best = sectors[0];
  let bestDist = Infinity;
  for (const sector of sectors) {
    const dist = haversineMeters(lat, lng, sector.lat, sector.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = sector;
    }
  }
  return { sector: best, distanceMeters: bestDist };
}

/**
 * Detect repeat civic reports within a 100-meter Haversine radius and 30-day window.
 * When `matchAnyCategory` is true (used for map hotspot clusters), matches across all categories.
 */
export function findRepeatHotspot(
  category,
  lat,
  lng,
  reports,
  { excludeId = null, radiusMeters = 100, windowDays = 30, matchAnyCategory = false, nowMs = Date.now() } = {},
) {
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  const matches = [];

  for (const report of reports || []) {
    if (excludeId && report.id === excludeId) continue;
    if (!matchAnyCategory && category && report.category !== category) continue;
    const rLat = report.location?.latitude;
    const rLng = report.location?.longitude;
    if (!Number.isFinite(rLat) || !Number.isFinite(rLng)) continue;

    const createdMs = new Date(report.createdAt).getTime();
    if (!Number.isFinite(createdMs) || Math.abs(nowMs - createdMs) > windowMs) continue;

    const dist = haversineMeters(lat, lng, rLat, rLng);
    if (dist <= radiusMeters) {
      matches.push({ report, distanceMeters: dist });
    }
  }

  matches.sort((a, b) => a.distanceMeters - b.distanceMeters);

  if (matches.length === 0) {
    return { isPossibleRepeat: false, matchedReports: [] };
  }

  const closest = matches[0];
  const daysApart = Math.max(
    1,
    Math.round(Math.abs(nowMs - new Date(closest.report.createdAt).getTime()) / 86400000),
  );

  return {
    isPossibleRepeat: true,
    matchedReportId: closest.report.id,
    matchedReportTitle: closest.report.title,
    distanceMeters: closest.distanceMeters,
    daysApart,
    originalReportDate: closest.report.createdAt,
    matchedReports: matches,
  };
}

export function formatRelativeTime(isoDate) {
  try {
    const dt = new Date(isoDate);
    const diffMs = Date.now() - dt.getTime();
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(diffMs / 3600000);
    const days = Math.floor(diffMs / 86400000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    if (days === 1) return "Yesterday";
    if (days < 30) return `${days}d ago`;
    return dt.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return isoDate;
  }
}
