import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { haversineMeters, validateGeoCheck, clampRadiusMeters } from '../src/utils/geo.js';

const REST_LAT = 28.6139;
const REST_LNG = 77.2090;

// 1 degree lat ≈ 111,195 m
function offsetLat(meters) {
  return REST_LAT + meters / 111195;
}

test('Haversine unit tests: 0m, ~85m, ~25km, swapped/invalid coords', () => {
  assert.equal(haversineMeters(REST_LAT, REST_LNG, REST_LAT, REST_LNG), 0);

  const dist85 = haversineMeters(REST_LAT, REST_LNG, offsetLat(85), REST_LNG);
  assert.ok(dist85 >= 83 && dist85 <= 87, `Expected ~85m, got ${dist85}`);

  const dist25km = haversineMeters(REST_LAT, REST_LNG, offsetLat(25000), REST_LNG);
  assert.ok(dist25km >= 24900 && dist25km <= 25100, `Expected ~25000m, got ${dist25km}`);

  // Swapped lat/lng must NOT treat a far point as nearby
  const swapped = haversineMeters(REST_LAT, REST_LNG, REST_LNG, REST_LAT);
  assert.ok(swapped > 4000000, `Swapped coords should be >4000km, got ${swapped}`);

  assert.equal(haversineMeters(null, REST_LNG, REST_LAT, REST_LNG), null);
  assert.equal(haversineMeters(0, 0, REST_LAT, REST_LNG), null);
  assert.equal(clampRadiusMeters(2), 5);
  assert.equal(clampRadiusMeters(10), 10);
  assert.equal(clampRadiusMeters(9999), 200);

  // Pin-to-Pin Polygon Geofence unit checks
  const boxPoly = [
    { lat: 28.6310, lng: 77.2160 },
    { lat: 28.6310, lng: 77.2170 },
    { lat: 28.6320, lng: 77.2170 },
    { lat: 28.6320, lng: 77.2160 }
  ];
  const polyInside = validateGeoCheck({
    mode: 'polygon',
    polygonPoints: boxPoly,
    polygonBufferMeters: 15,
    customerLat: 28.6315,
    customerLng: 77.2165,
    accuracy: 10,
    locationTimestamp: Date.now()
  });
  assert.equal(polyInside.ok, true);
  assert.equal(polyInside.mode, 'polygon');
  assert.ok(polyInside.allowedRadius > 0, 'allowedRadius should never be 0 in polygon mode');

  // Indoor GPS drift (~8m outside edge, inside 15m buffer) should be allowed
  const polyBuffer = validateGeoCheck({
    mode: 'polygon',
    polygonPoints: boxPoly,
    polygonBufferMeters: 15,
    customerLat: 28.63207,
    customerLng: 77.2165,
    accuracy: 12,
    locationTimestamp: Date.now()
  });
  assert.equal(polyBuffer.ok, true);

  const polyOutside = validateGeoCheck({
    mode: 'polygon',
    polygonPoints: boxPoly,
    polygonBufferMeters: 15,
    customerLat: 28.6325,
    customerLng: 77.2165,
    accuracy: 10,
    locationTimestamp: Date.now()
  });
  assert.equal(polyOutside.ok, false);
  assert.equal(polyOutside.code, 'OUTSIDE_GEOFENCE');
  assert.equal(polyOutside.mode, 'polygon');
  assert.equal(polyOutside.allowedRadius, 15);
});

test('validateGeoCheck rejects unconfigured, missing, poor-accuracy, stale, and outside coords', () => {
  const now = Date.now();
  assert.equal(
    validateGeoCheck({ restaurantLat: null, restaurantLng: null, customerLat: REST_LAT, customerLng: REST_LNG, accuracy: 15, locationTimestamp: now }).code,
    'RESTAURANT_LOCATION_NOT_SET'
  );
  assert.equal(
    validateGeoCheck({ restaurantLat: REST_LAT, restaurantLng: REST_LNG, customerLat: null, customerLng: null, accuracy: 15, locationTimestamp: now }).code,
    'LOCATION_REQUIRED'
  );
  assert.equal(
    validateGeoCheck({ restaurantLat: REST_LAT, restaurantLng: REST_LNG, customerLat: REST_LAT, customerLng: REST_LNG, accuracy: 250, locationTimestamp: now }).code,
    'POOR_ACCURACY'
  );
  assert.equal(
    validateGeoCheck({ restaurantLat: REST_LAT, restaurantLng: REST_LNG, customerLat: REST_LAT, customerLng: REST_LNG, accuracy: 15, locationTimestamp: now - 90000, now }).code,
    'STALE_LOCATION'
  );
  assert.equal(
    validateGeoCheck({ restaurantLat: REST_LAT, restaurantLng: REST_LNG, radiusMeters: 100, customerLat: offsetLat(25000), customerLng: REST_LNG, accuracy: 15, locationTimestamp: now, now }).code,
    'OUTSIDE_GEOFENCE'
  );

  const edgeOk = validateGeoCheck({ restaurantLat: REST_LAT, restaurantLng: REST_LNG, radiusMeters: 100, customerLat: offsetLat(85), customerLng: REST_LNG, accuracy: 15, locationTimestamp: now, now });
  assert.equal(edgeOk.ok, true);
  assert.equal(edgeOk.suspicious, true);
});

test('Server-side geofence, QR session token, rate limit & Admin approval flow', async () => {
  const tmpDir = path.join(process.cwd(), '.tmp_geo_test_data');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const srv = spawn('node', ['server.js'], {
    env: { ...process.env, PORT: '3299', SCANQ_DATA_DIR: tmpDir },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const api = async (p, method = 'GET', body = null, headers = {}) => {
    const res = await fetch('http://127.0.0.1:3299' + p, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  try {
    for (let i = 0; i < 25; i++) {
      try {
        const ping = await api('/api/ping');
        if (ping.status === 200) break;
      } catch {}
      await sleep(250);
    }

    // Step 1 Security Checks: Public /api/state strips secrets & sensitive admin/superadmin routes require auth
    const anonState = await api('/api/state?slug=royal-spice');
    assert.equal(anonState.status, 200);
    assert.equal(anonState.data.hotel?.adminPin, undefined);
    assert.equal(anonState.data.hotel?.kitchenPin, undefined);
    assert.equal(anonState.data.subscription?.ownerPassword, undefined);

    const unauthHotel = await api('/api/hotel?slug=royal-spice', 'PUT', { name: 'Hacked Name' });
    assert.equal(unauthHotel.status, 401);

    const unauthSuper = await api('/api/superadmin/restaurants');
    assert.equal(unauthSuper.status, 401);

    // Authenticate Admin to receive HMAC staff token
    const adminLogin = await api('/api/auth/verify?slug=royal-spice', 'POST', { role: 'admin', pin: '1234' });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.data.token, 'Expected HMAC auth token on admin login');
    const adminHeaders = { 'x-scanq-auth': adminLogin.data.token };

    // Configure restaurant GPS boundary via Admin API (Step 2 + India Address/PIN)
    const hotelUp = await api(
      '/api/hotel?slug=royal-spice',
      'PUT',
      {
        geoFence: {
          enabled: true,
          lat: String(REST_LAT),
          lng: String(REST_LNG),
          radiusMeters: 100,
          maxAccuracyMeters: 100,
          area: 'Connaught Place',
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110001'
        }
      },
      adminHeaders
    );
    assert.equal(hotelUp.status, 200);
    assert.equal(typeof hotelUp.data.geoFence.lat, 'number');
    assert.equal(hotelUp.data.geoFence.radiusMeters, 100);
    assert.equal(hotelUp.data.geoFence.city, 'New Delhi');
    assert.equal(hotelUp.data.geoFence.pincode, '110001');
    assert.ok(hotelUp.data.geoFence.updatedAt);

    // Establish valid dining QR session inside restaurant
    const req1 = await api('/api/table/request-access?slug=royal-spice', 'POST', {
      tableNumber: 3,
      guestName: 'DineInGuest',
      latitude: REST_LAT,
      longitude: REST_LNG,
      accuracy: 15,
      locationTimestamp: Date.now()
    });
    assert.equal(req1.status, 200);
    const app1 = await api('/api/table/3/approve?slug=royal-spice', 'POST', null, adminHeaders);
    assert.equal(app1.status, 200);
    const gps1 = await api('/api/table/confirm-gps-and-code?slug=royal-spice', 'POST', {
      tableNumber: 3,
      sessionToken: app1.data.sessionToken,
      latitude: REST_LAT,
      longitude: REST_LNG,
      accuracy: 15,
      locationTimestamp: Date.now()
    });
    const ver1 = await api('/api/table/verify-code?slug=royal-spice', 'POST', {
      tableNumber: 3,
      sessionToken: app1.data.sessionToken,
      code: gps1.data.passcode
    });
    const validToken = ver1.data.sessionToken;
    const baseItems = [{ id: 'm1', name: 'Tandoori Butter Roti', price: 30, qty: 1 }];

    // Case A: Tampered client request with fake insideZone flag from 25km away -> BLOCKED (403)
    const tampered = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: offsetLat(25000),
      customerLng: REST_LNG,
      customerAccuracy: 15,
      locationTimestamp: Date.now(),
      insideZone: true,
      geoVerified: true,
      bypassGeo: true,
      distanceMeters: 0,
      adminApprovalStatus: 'approved',
      sessionToken: validToken,
      deviceId: 'dev-tamper'
    });
    assert.equal(tampered.status, 403);
    assert.equal(tampered.data.code, 'OUTSIDE_GEOFENCE');

    // Case B: Just outside radius (~115m vs 100m) -> BLOCKED (403)
    const justOut = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: offsetLat(115),
      customerLng: REST_LNG,
      customerAccuracy: 15,
      locationTimestamp: Date.now(),
      sessionToken: validToken,
      deviceId: 'dev-just-out'
    });
    assert.equal(justOut.status, 403);
    assert.equal(justOut.data.code, 'OUTSIDE_GEOFENCE');

    // Case C: Permission denied / missing coords -> BLOCKED (403)
    const denied = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: null,
      customerLng: null,
      sessionToken: validToken,
      deviceId: 'dev-denied'
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.data.code, 'LOCATION_REQUIRED');

    // Case D: Poor accuracy (250m > 100m) -> BLOCKED (403)
    const poorAcc = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: REST_LAT,
      customerLng: REST_LNG,
      customerAccuracy: 250,
      locationTimestamp: Date.now(),
      sessionToken: validToken,
      deviceId: 'dev-poor-acc'
    });
    assert.equal(poorAcc.status, 403);
    assert.equal(poorAcc.data.code, 'POOR_ACCURACY');

    // Case E: Stale location timestamp (90s old > 60s) -> BLOCKED (403)
    const stale = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: REST_LAT,
      customerLng: REST_LNG,
      customerAccuracy: 15,
      locationTimestamp: Date.now() - 90000,
      sessionToken: validToken,
      deviceId: 'dev-stale'
    });
    assert.equal(stale.status, 403);
    assert.equal(stale.data.code, 'STALE_LOCATION');

    // Case F: Missing / tampered session token (QR photo reuse) -> BLOCKED (403)
    const badSess = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: REST_LAT,
      customerLng: REST_LNG,
      customerAccuracy: 15,
      locationTimestamp: Date.now(),
      sessionToken: 'FAKE-OLD-SESSION',
      deviceId: 'dev-badsess'
    });
    assert.equal(badSess.status, 403);

    // Case G: Customer at 0m -> ACCEPTED (201), adminApprovalStatus === 'pending', then approved!
    const okZero = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: REST_LAT,
      customerLng: REST_LNG,
      customerAccuracy: 12,
      locationTimestamp: Date.now(),
      sessionToken: validToken,
      deviceId: 'dev-ok-zero'
    });
    assert.equal(okZero.status, 201);
    assert.equal(okZero.data.distanceMeters, 0);
    assert.equal(okZero.data.suspicious, false);
    assert.equal(okZero.data.adminApprovalStatus, 'pending');

    // Unauthenticated approve MUST fail (401), then Admin token succeeds
    const unauthApprove = await api(`/api/orders/${okZero.data.id}/approve?slug=royal-spice`, 'POST');
    assert.equal(unauthApprove.status, 401);

    const approvedOrd = await api(`/api/orders/${okZero.data.id}/approve?slug=royal-spice`, 'POST', null, adminHeaders);
    assert.equal(approvedOrd.status, 200);
    assert.equal(approvedOrd.data.adminApprovalStatus, 'approved');

    // Case H: Customer just inside radius (~85m) -> ACCEPTED (200 merge), flagged suspicious
    const okEdge = await api('/api/orders?slug=royal-spice', 'POST', {
      tableNumber: 3,
      items: baseItems,
      paymentMethod: 'cash_counter',
      customerLat: offsetLat(85),
      customerLng: REST_LNG,
      customerAccuracy: 18,
      locationTimestamp: Date.now(),
      sessionToken: validToken,
      deviceId: 'dev-ok-edge'
    });
    assert.equal(okEdge.status, 200);
    assert.equal(okEdge.data.suspicious, true);
    assert.ok(okEdge.data.distanceMeters >= 80 && okEdge.data.distanceMeters <= 90);

    // Verify all rejected attempts were logged in outsideAttempts
    const st = await api('/api/state?slug=royal-spice');
    assert.ok(st.data.outsideAttempts.length >= 5, `Expected >=5 logged attempts, got ${st.data.outsideAttempts.length}`);

    // SuperAdmin Authentication + Market Trial Onboarding Test
    const superLogin = await api('/api/superadmin/login', 'POST', {
      password: process.env.SUPERADMIN_PASS || 'Vishal@2026'
    });
    assert.equal(superLogin.status, 200);
    assert.ok(superLogin.data.token, 'Expected SuperAdmin auth token');
    const superHeaders = { 'x-superadmin-auth': superLogin.data.token };

    const trialCreate = await api(
      '/api/superadmin/restaurants',
      'POST',
      {
        name: 'Chai Point Trial',
        ownerName: 'Rahul Verma',
        ownerPhone: '9876543210',
        city: 'Indore',
        state: 'Madhya Pradesh',
        pincode: '452001',
        totalTables: 8,
        planName: '14-Day Free Trial (₹0)',
        planPrice: 0,
        setupFee: 0,
        adminPin: '4321',
        kitchenPin: '5678'
      },
      superHeaders
    );
    assert.equal(trialCreate.status, 201);
    assert.ok(trialCreate.data.table1Sig, 'Expected signed Table #1 QR token');
    assert.equal(trialCreate.data.credentials?.adminPin, '4321');
    assert.equal(trialCreate.data.hotel?.geoFence?.city, 'Indore');
    assert.equal(trialCreate.data.hotel?.geoFence?.pincode, '452001');

    // Case I: Rate limiting per device/IP (>6 order attempts within 60s -> 429)
    let hit429 = false;
    for (let k = 0; k < 8; k++) {
      const r = await api('/api/orders?slug=royal-spice', 'POST', {
        tableNumber: 3,
        items: baseItems,
        paymentMethod: 'cash_counter',
        customerLat: REST_LAT,
        customerLng: REST_LNG,
        customerAccuracy: 15,
        locationTimestamp: Date.now(),
        sessionToken: validToken,
        deviceId: 'dev-rate-limit-check'
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Expected rate limiter to trigger 429');
  } finally {
    srv.kill();
    await sleep(300);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
