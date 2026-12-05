export const EARTH_RADIUS_METERS = 6371000;
export const DEFAULT_RADIUS_METERS = 100;
export const MIN_RADIUS_METERS = 5;
export const MAX_RADIUS_METERS = 200;
export const DEFAULT_MAX_ACCURACY_METERS = 100;
export const MAX_LOCATION_AGE_MS = 60000;

export function isValidCoordinatePair(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (lat === '' || lng === '') return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return false;
  if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return false;
  if (nLat === 0 && nLng === 0) return false;
  return true;
}

export function clampRadiusMeters(val, fallback = DEFAULT_RADIUS_METERS) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(MIN_RADIUS_METERS, Math.min(MAX_RADIUS_METERS, Math.round(num)));
}

export function sanitizePolygonPoints(points) {
  if (!Array.isArray(points)) return [];
  return points
    .filter((p) => p && isValidCoordinatePair(p.lat, p.lng))
    .slice(0, 30)
    .map((p) => ({
      lat: Number(Number(p.lat).toFixed(6)),
      lng: Number(Number(p.lng).toFixed(6))
    }));
}

export function getPolygonCentroid(points) {
  const clean = sanitizePolygonPoints(points);
  if (clean.length === 0) return null;
  const sum = clean.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: Number((sum.lat / clean.length).toFixed(6)),
    lng: Number((sum.lng / clean.length).toFixed(6))
  };
}

/**
 * Ray-casting point-in-polygon check for GPS coordinates.
 */
export function isPointInPolygon(lat, lng, polygonPoints) {
  if (!isValidCoordinatePair(lat, lng)) return false;
  const poly = sanitizePolygonPoints(polygonPoints);
  if (poly.length < 3) return false;
  const x = Number(lng);
  const y = Number(lat);
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].lng;
    const yi = poly[i].lat;
    const xj = poly[j].lng;
    const yj = poly[j].lat;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Shortest distance in meters from (lat, lng) to any boundary edge of polygonPoints.
 */
export function distanceToPolygonMeters(lat, lng, polygonPoints) {
  if (!isValidCoordinatePair(lat, lng)) return null;
  const poly = sanitizePolygonPoints(polygonPoints);
  if (poly.length < 3) return null;
  const pLat = Number(lat);
  const pLng = Number(lng);
  const cosLat = Math.cos((pLat * Math.PI) / 180) || 1;
  let minMeters = Infinity;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ax = (a.lng - pLng) * cosLat;
    const ay = a.lat - pLat;
    const bx = (b.lng - pLng) * cosLat;
    const by = b.lat - pLat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
    const projLat = a.lat + t * (b.lat - a.lat);
    const projLng = a.lng + t * (b.lng - a.lng);
    const d = haversineMeters(pLat, pLng, projLat, projLng);
    if (d !== null && d < minMeters) minMeters = d;
  }
  return Number.isFinite(minMeters) ? minMeters : null;
}

/**
 * Great-circle Haversine distance in meters between (lat1, lon1) and (lat2, lon2).
 * Always uses decimal degrees converted to radians and Earth radius = 6,371,000 m.
 */
export function haversineMeters(lat1, lon1, lat2, lon2) {
  if (!isValidCoordinatePair(lat1, lon1) || !isValidCoordinatePair(lat2, lon2)) {
    return null;
  }
  const pLat1 = Number(lat1);
  const pLon1 = Number(lon1);
  const pLat2 = Number(lat2);
  const pLon2 = Number(lon2);
  if (pLat1 === pLat2 && pLon1 === pLon2) return 0;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(pLat2 - pLat1);
  const dLon = toRad(pLon2 - pLon1);
  const radLat1 = toRad(pLat1);
  const radLat2 = toRad(pLat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Computes perimeter (m), max span from centroid (m), and approx area (m²) for a polygon.
 */
export function getPolygonMetrics(polygonPoints) {
  const poly = sanitizePolygonPoints(polygonPoints);
  if (poly.length < 2) return { perimeterMeters: 0, spanMeters: 0, areaSqMeters: 0 };
  let perimeterMeters = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (i < poly.length - 1 || poly.length >= 3) {
      const d = haversineMeters(a.lat, a.lng, b.lat, b.lng);
      if (d) perimeterMeters += d;
    }
  }
  const centroid = getPolygonCentroid(poly);
  let spanMeters = 0;
  if (centroid) {
    for (const p of poly) {
      const d = haversineMeters(centroid.lat, centroid.lng, p.lat, p.lng);
      if (d && d > spanMeters) spanMeters = d;
    }
  }
  let areaSqMeters = 0;
  if (poly.length >= 3 && centroid) {
    const cosLat = Math.cos((centroid.lat * Math.PI) / 180) || 1;
    const pts = poly.map((p) => ({
      x: (p.lng - centroid.lng) * cosLat * 111320,
      y: (p.lat - centroid.lat) * 111320
    }));
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
    }
    areaSqMeters = Math.round(Math.abs(sum) / 2);
  }
  return {
    perimeterMeters: Math.round(perimeterMeters),
    spanMeters: Math.round(spanMeters),
    areaSqMeters
  };
}

/**
 * Strict location & geofence validator used identically on client & server.
 * Ignores any client-supplied distance or inside-zone booleans.
 */
export function validateGeoCheck({
  restaurantLat,
  restaurantLng,
  radiusMeters = DEFAULT_RADIUS_METERS,
  maxAccuracyMeters = DEFAULT_MAX_ACCURACY_METERS,
  mode = 'circle',
  polygonPoints = [],
  polygonBufferMeters = 15,
  customerLat,
  customerLng,
  accuracy,
  locationTimestamp,
  now = Date.now(),
  maxAgeMs = MAX_LOCATION_AGE_MS
}) {
  const cleanPoly = sanitizePolygonPoints(polygonPoints);
  const isPolygon = mode === 'polygon' && cleanPoly.length >= 3;
  const centroid = isPolygon ? getPolygonCentroid(cleanPoly) : null;
  const refLat = isValidCoordinatePair(restaurantLat, restaurantLng) ? Number(restaurantLat) : centroid?.lat;
  const refLng = isValidCoordinatePair(restaurantLat, restaurantLng) ? Number(restaurantLng) : centroid?.lng;

  if (!isPolygon && !isValidCoordinatePair(refLat, refLng)) {
    return {
      ok: false,
      code: 'RESTAURANT_LOCATION_NOT_SET',
      error: 'Restaurant GPS boundary is not configured yet. Ask staff to pin the restaurant location in Admin Settings.'
    };
  }

  if (!isValidCoordinatePair(customerLat, customerLng)) {
    return {
      ok: false,
      code: 'LOCATION_REQUIRED',
      gpsRequired: true,
      error: 'Location permission is required. Ordering is only available inside the restaurant.'
    };
  }

  const acc = Number(accuracy);
  const allowedAcc = Number(maxAccuracyMeters) > 0 ? Number(maxAccuracyMeters) : DEFAULT_MAX_ACCURACY_METERS;
  if (!Number.isFinite(acc) || acc <= 0) {
    return {
      ok: false,
      code: 'ACCURACY_REQUIRED',
      gpsRequired: true,
      error: 'Valid GPS accuracy reading is required. Please enable High-Accuracy Location and retry.'
    };
  }
  if (acc > allowedAcc) {
    return {
      ok: false,
      code: 'POOR_ACCURACY',
      gpsRequired: true,
      accuracyMeters: Math.round(acc),
      allowedAccuracy: allowedAcc,
      error: `GPS signal accuracy is too weak (±${Math.round(acc)}m; required ≤ ${allowedAcc}m). Please enable High-Accuracy GPS and retry.`
    };
  }

  const ts = Number(locationTimestamp);
  if (!Number.isFinite(ts) || ts <= 0) {
    return {
      ok: false,
      code: 'TIMESTAMP_REQUIRED',
      gpsRequired: true,
      error: 'Fresh GPS location timestamp is required. Please tap Retry to capture live GPS.'
    };
  }
  const ageMs = Number(now) - ts;
  if (ageMs > maxAgeMs || ageMs < -30000) {
    return {
      ok: false,
      code: 'STALE_LOCATION',
      gpsRequired: true,
      ageSeconds: Math.round(ageMs / 1000),
      error: 'Your GPS location is older than 60 seconds. Capturing fresh live GPS is required before ordering.'
    };
  }

  const allowedRadius = clampRadiusMeters(radiusMeters, DEFAULT_RADIUS_METERS);
  if (isPolygon) {
    const bufferM = Math.max(5, Math.min(50, Math.round(Number(polygonBufferMeters) || 15)));
    const insideExact = isPointInPolygon(customerLat, customerLng, cleanPoly);
    const edgeDistRaw = distanceToPolygonMeters(customerLat, customerLng, cleanPoly);
    const edgeDist = insideExact ? 0 : Math.round(edgeDistRaw ?? 0);
    const metrics = getPolygonMetrics(cleanPoly);
    const effectiveAllowed = Math.max(bufferM, metrics.spanMeters + bufferM);

    if (!insideExact && edgeDist > bufferM) {
      return {
        ok: false,
        code: 'OUTSIDE_GEOFENCE',
        outsideFence: true,
        mode: 'polygon',
        distanceMeters: edgeDist,
        allowedRadius: bufferM,
        accuracyMeters: Math.round(acc),
        error: `You are outside the restaurant boundary (${edgeDist}m outside zone; allowed margin: ${bufferM}m). Ordering is only available inside the restaurant.`
      };
    }

    const isAccuracySuspicious = Math.round(acc) >= Math.round(allowedAcc * 0.75);
    return {
      ok: true,
      mode: 'polygon',
      insideExact,
      edgeDist,
      distanceMeters: edgeDist,
      allowedRadius: effectiveAllowed,
      bufferMeters: bufferM,
      accuracyMeters: Math.round(acc),
      isEdgeSuspicious: !insideExact && edgeDist > 0,
      isAccuracySuspicious,
      suspicious: isAccuracySuspicious,
      suspiciousReason: isAccuracySuspicious ? `Low GPS accuracy (±${Math.round(acc)}m)` : ''
    };
  }

  const rawDist = haversineMeters(refLat, refLng, customerLat, customerLng);
  if (rawDist === null || !Number.isFinite(rawDist)) {
    return {
      ok: false,
      code: 'LOCATION_REQUIRED',
      gpsRequired: true,
      error: 'Invalid GPS coordinates.'
    };
  }

  const distanceMeters = Math.round(rawDist);
  if (distanceMeters > allowedRadius) {
    return {
      ok: false,
      code: 'OUTSIDE_GEOFENCE',
      outsideFence: true,
      distanceMeters,
      allowedRadius,
      accuracyMeters: Math.round(acc),
      error: `You are not at the restaurant (${distanceMeters}m away; allowed radius: ${allowedRadius}m). Ordering is only available inside the restaurant.`
    };
  }

  const isEdgeSuspicious = distanceMeters >= Math.round(allowedRadius * 0.8);
  const isAccuracySuspicious = Math.round(acc) >= Math.round(allowedAcc * 0.75);
  const suspicious = isEdgeSuspicious || isAccuracySuspicious;
  const suspiciousReasons = [];
  if (isEdgeSuspicious) suspiciousReasons.push(`Near boundary edge (${distanceMeters}m / ${allowedRadius}m)`);
  if (isAccuracySuspicious) suspiciousReasons.push(`Low GPS accuracy (±${Math.round(acc)}m)`);

  return {
    ok: true,
    distanceMeters,
    allowedRadius,
    accuracyMeters: Math.round(acc),
    isEdgeSuspicious,
    isAccuracySuspicious,
    suspicious,
    suspiciousReason: suspiciousReasons.join(' • ')
  };
}
