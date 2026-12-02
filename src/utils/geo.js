export const EARTH_RADIUS_METERS = 6371000;
export const DEFAULT_RADIUS_METERS = 100;
export const MIN_RADIUS_METERS = 30;
export const MAX_RADIUS_METERS = 500;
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
 * Strict location & geofence validator used identically on client & server.
 * Ignores any client-supplied distance or inside-zone booleans.
 */
export function validateGeoCheck({
  restaurantLat,
  restaurantLng,
  radiusMeters = DEFAULT_RADIUS_METERS,
  maxAccuracyMeters = DEFAULT_MAX_ACCURACY_METERS,
  customerLat,
  customerLng,
  accuracy,
  locationTimestamp,
  now = Date.now(),
  maxAgeMs = MAX_LOCATION_AGE_MS
}) {
  if (!isValidCoordinatePair(restaurantLat, restaurantLng)) {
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
  const rawDist = haversineMeters(restaurantLat, restaurantLng, customerLat, customerLng);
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
