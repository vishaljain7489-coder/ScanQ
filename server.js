import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import { fileURLToPath } from 'url';
import {
  haversineMeters,
  validateGeoCheck,
  clampRadiusMeters,
  isValidCoordinatePair,
  sanitizePolygonPoints,
  getPolygonCentroid
} from './src/utils/geo.js';

const SIGNING_SECRET = process.env.SCANQ_SECRET || 'scanq-secure-hmac-key-2026';
const SUPERADMIN_PASS = process.env.SUPERADMIN_PASS || '7489640013';

function signTable(slug, tableNumber) {
  return crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${slug}:${Number(tableNumber)}`)
    .digest('hex')
    .slice(0, 12);
}

function verifyTableSig(slug, tableNumber, sig) {
  if (!sig) return false;
  return signTable(slug, tableNumber) === String(sig);
}

function signAuthToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || (parsed.exp && Date.now() > parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 3001;

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// Keep-alive ping endpoint (Prevents Render 15-minute sleep)
app.get('/api/ping', (req, res) => {
  res.json({ ok: true, status: 'alive', uptimeSeconds: Math.floor(process.uptime()), timestamp: Date.now() });
});

const DATA_DIR = process.env.SCANQ_DATA_DIR || path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'saas-store.json');
const BACKUP_FILE = path.join(DATA_DIR, 'saas-store.backup.json');

function formatISTDateTime(date = new Date()) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const dateIST = ist.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const timeIST = ist.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'UTC'
  });
  return { dateIST, timeIST };
}

function parseDeviceLabel(ua = '') {
  const s = String(ua);
  const os = /Android/i.test(s)
    ? 'Android'
    : /iPhone|iPad|iOS/i.test(s)
    ? 'iPhone'
    : /Windows/i.test(s)
    ? 'Windows'
    : /Mac/i.test(s)
    ? 'Mac'
    : 'Device';
  const browser = /Edg/i.test(s)
    ? 'Edge'
    : /Chrome/i.test(s)
    ? 'Chrome'
    : /Safari/i.test(s)
    ? 'Safari'
    : /Firefox/i.test(s)
    ? 'Firefox'
    : 'Browser';
  return `${os} • ${browser}`;
}

function createDefaultRestaurant(slug = 'royal-spice', name = 'Royal Spice Kitchen & Lounge', ownerName = 'Vishal Jain') {
  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  return {
    slug,
    hotel: {
      name,
      tagline: 'Great Food. Great Mood. • Powered by ScanQ',
      totalTables: 10,
      gstPercent: 5,
      currency: '₹',
      upiId: 'scanq@upi',
      hotelCode: slug === 'royal-spice' ? 'ROYAL101' : `${slug.slice(0, 4).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`,
      adminPin: '1234',
      kitchenPin: '1234',
      tableLockEnabled: true,
      diningSessionMinutes: 60,
      geoFence: { enabled: true, lat: null, lng: null, radiusMeters: 100, maxAccuracyMeters: 100, updatedAt: null }
    },
    subscription: {
      ownerName,
      ownerEmail: slug === 'royal-spice' ? 'owner@royalspice.com' : `${slug}@scanq.in`,
      ownerPassword: 'password123',
      ownerPhone: '9876543210',
      planName: 'Monthly (₹999)',
      planPrice: 999,
      setupFee: 2500,
      status: 'active', // 'active' | 'suspended' | 'expired'
      expiresAt: nextMonth.toISOString().slice(0, 10)
    },
    categories: [
      { id: 'cat-roti', name: 'Roti & Breads', icon: '🫓' },
      { id: 'cat-sabzi', name: 'Sabzi & Main Course', icon: '🍛' },
      { id: 'cat-fastfood', name: 'Fast Food & Starters', icon: '🍔' },
      { id: 'cat-drinks', name: 'Beverages & Water', icon: '🥤' },
      { id: 'cat-dessert', name: 'Desserts', icon: '🍨' }
    ],
    menu: [
      { id: 'm1', categoryId: 'cat-roti', name: 'Tandoori Butter Roti', price: 30, veg: true, available: true, highlight: 'bestseller', image: 'https://images.unsplash.com/photo-1626074353765-517a681e40be?auto=format&fit=crop&w=600&q=80', description: 'Crisp whole-wheat tandoori roti brushed with Amul butter.' },
      { id: 'm2', categoryId: 'cat-roti', name: 'Garlic Naan', price: 65, veg: true, available: true, image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80', description: 'Soft leavened naan topped with roasted garlic & coriander.' },
      { id: 'm3', categoryId: 'cat-roti', name: 'Lachha Paratha', price: 55, veg: true, available: true, image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=600&q=80', description: 'Flaky multi-layered whole wheat paratha.' },
      { id: 'm4', categoryId: 'cat-sabzi', name: 'Paneer Butter Masala', price: 240, veg: true, available: true, highlight: 'trending', image: 'https://images.unsplash.com/photo-1631452180539-96aca7d48617?auto=format&fit=crop&w=600&q=80', description: 'Rich creamy tomato-cashew gravy with soft cottage cheese cubes.' },
      { id: 'm5', categoryId: 'cat-sabzi', name: 'Dal Makhani', price: 210, veg: true, available: true, image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80', description: 'Slow-cooked black lentils simmered overnight with cream & butter.' },
      { id: 'm6', categoryId: 'cat-sabzi', name: 'Kadai Paneer', price: 250, veg: true, available: true, highlight: 'chef_special', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=600&q=80', description: 'Spiced paneer tossed with bell peppers and freshly ground kadai masala.' },
      { id: 'm7', categoryId: 'cat-sabzi', name: 'Jeera Rice', price: 140, veg: true, available: true, image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80', description: 'Fragrant basmati rice tempered with cumin and ghee.' },
      { id: 'm8', categoryId: 'cat-fastfood', name: 'Crispy Veg Burger', price: 110, veg: true, available: true, highlight: 'hot_deal', originalPrice: 149, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', description: 'Herb-crusted patty with melted cheese, lettuce & house sauce.' },
      { id: 'm9', categoryId: 'cat-fastfood', name: 'Paneer Tikka Roll', price: 150, veg: true, available: true, image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80', description: 'Char-grilled paneer tikka wrapped in rumali roti with mint chutney.' },
      { id: 'm10', categoryId: 'cat-fastfood', name: 'Peri-Peri French Fries', price: 120, veg: true, available: true, image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80', description: 'Golden crispy fries dusted with spicy peri-peri seasoning.' },
      { id: 'm11', categoryId: 'cat-fastfood', name: 'Veg Hakka Noodles', price: 170, veg: true, available: true, image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80', description: 'Wok-tossed noodles with crunchy veggies and soy-garlic sauce.' },
      { id: 'm12', categoryId: 'cat-drinks', name: 'Mineral Water (1L)', price: 20, veg: true, available: true, image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=600&q=80', description: 'Chilled sealed drinking water bottle.' },
      { id: 'm13', categoryId: 'cat-drinks', name: 'Masala Cold Drink', price: 60, veg: true, available: true, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80', description: 'Refreshing fizzy cola with chatpata masala & lemon.' },
      { id: 'm14', categoryId: 'cat-drinks', name: 'Fresh Lime Soda', price: 70, veg: true, available: true, image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80', description: 'Sweet & salted sparkling lime cooler.' },
      { id: 'm15', categoryId: 'cat-drinks', name: 'Cold Coffee with Ice Cream', price: 130, veg: true, available: true, highlight: 'trending', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80', description: 'Thick blended iced coffee topped with vanilla scoop.' },
      { id: 'm16', categoryId: 'cat-dessert', name: 'Hot Gulab Jamun (2 pcs)', price: 80, veg: true, available: true, image: 'https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?auto=format&fit=crop&w=600&q=80', description: 'Soft khoya dumplings soaked in warm cardamom syrup.' },
      { id: 'm17', categoryId: 'cat-dessert', name: 'Sizzling Brownie', price: 160, veg: true, available: true, highlight: 'bestseller', image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80', description: 'Warm chocolate brownie with vanilla ice cream & fudge.' }
    ],
    orders: [],
    expenses: [],
    serviceRequests: [],
    feedbacks: [],
    recycleBin: [],
    outsideAttempts: [],
    tableApprovals: {},
    tableSessions: {}
  };
}

const DEFAULT_SAAS_STORE = {
  defaultSlug: 'royal-spice',
  restaurants: {
    'royal-spice': createDefaultRestaurant('royal-spice', 'Royal Spice Kitchen & Lounge', 'Vishal Jain')
  }
};

function normalizeStore(store) {
  if (!store?.restaurants) return store;
  const sample = createDefaultRestaurant();
  for (const r of Object.values(store.restaurants)) {
    if (!r.hotel) r.hotel = {};
    if (r.hotel.tableLockEnabled === undefined) r.hotel.tableLockEnabled = true;
    if (!r.hotel.diningSessionMinutes) r.hotel.diningSessionMinutes = 60;
    if (!r.hotel.geoFence) {
      r.hotel.geoFence = { enabled: true, lat: null, lng: null, radiusMeters: 100, maxAccuracyMeters: 100, updatedAt: null };
    } else {
      r.hotel.geoFence.radiusMeters = clampRadiusMeters(r.hotel.geoFence.radiusMeters, 100);
      if (!r.hotel.geoFence.maxAccuracyMeters) r.hotel.geoFence.maxAccuracyMeters = 100;
    }
    if (!Array.isArray(r.categories) || r.categories.length === 0) r.categories = structuredClone(sample.categories);
    if (!Array.isArray(r.menu) || r.menu.length === 0) {
      r.menu = structuredClone(sample.menu);
    } else {
      // Backfill food images on existing default dishes if missing
      r.menu = r.menu.map((item) => {
        if (item.image) return item;
        const match = sample.menu.find(
          (s) => s.id === item.id || s.name.toLowerCase() === String(item.name || '').toLowerCase()
        );
        return match ? { ...item, image: match.image, highlight: item.highlight || match.highlight || '' } : item;
      });
    }
    if (!Array.isArray(r.outsideAttempts)) r.outsideAttempts = [];
    if (!Array.isArray(r.expenses)) r.expenses = [];
    if (!r.tableApprovals) r.tableApprovals = {};
    if (!r.tableSessions) r.tableSessions = {};
  }
  return store;
}

function loadStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_SAAS_STORE, null, 2), 'utf-8');
    return structuredClone(DEFAULT_SAAS_STORE);
  }
  try {
    return normalizeStore(JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')));
  } catch {
    if (fs.existsSync(BACKUP_FILE)) {
      try {
        return normalizeStore(JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8')));
      } catch {
        // fallback to default
      }
    }
    return structuredClone(DEFAULT_SAAS_STORE);
  }
}

let saasStore = loadStore();

function saveStore() {
  try {
    const payload = JSON.stringify(saasStore);
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, payload, 'utf-8');
    try {
      fs.renameSync(tmpFile, STORE_FILE);
    } catch {
      fs.writeFileSync(STORE_FILE, payload, 'utf-8');
    }
    try {
      fs.writeFileSync(BACKUP_FILE, payload, 'utf-8');
    } catch {}
  } catch (err) {
    console.error('saveStore error:', err?.message || err);
  }
}

function getDemoInfo(sub) {
  if (!sub || !sub.isDemo) return null;
  const now = Date.now();
  const expMs = sub.expiresAtMs || (sub.expiresAt ? new Date(sub.expiresAt + 'T23:59:59').getTime() : 0);
  const diffMs = expMs - now;
  const daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  const expired = sub.status !== 'active' || diffMs <= 0;
  return {
    isDemo: true,
    daysLeft,
    totalDays: Number(sub.demoDays) || 7,
    expiresAt: sub.expiresAt || '',
    expired
  };
}

function isSubscriptionActive(sub) {
  if (!sub || sub.status !== 'active') return false;
  if (sub.expiresAtMs && Date.now() > Number(sub.expiresAtMs)) return false;
  if (sub.expiresAt) {
    const today = new Date().toISOString().slice(0, 10);
    if (sub.expiresAt < today) return false;
  }
  return true;
}

function getSafeTenantState(tenant) {
  if (!tenant) return tenant;
  const { dailyDiningPin, dailyPinDate, securityMode, adminPin, kitchenPin, ...cleanHotel } = tenant.hotel || {};
  const { ownerPassword, ...cleanSubscription } = tenant.subscription || {};
  const demoInfo = getDemoInfo(tenant.subscription);
  const safeApprovals = {};
  for (const [k, a] of Object.entries(tenant.tableApprovals || {})) {
    if (!a) continue;
    const { token: _t, ...rest } = a;
    safeApprovals[k] = rest;
  }
  const safeSessions = {};
  for (const [k, s] of Object.entries(tenant.tableSessions || {})) {
    if (!s) continue;
    const { token: _t, recentSubmits: _r, ...rest } = s;
    safeSessions[k] = rest;
  }
  return {
    slug: tenant.slug,
    hotel: {
      ...cleanHotel,
      tableLockEnabled: tenant.hotel?.tableLockEnabled !== false
    },
    subscription: cleanSubscription,
    demoInfo,
    categories: tenant.categories || [],
    menu: tenant.menu || [],
    orders: tenant.orders || [],
    serviceRequests: tenant.serviceRequests || [],
    feedbacks: tenant.feedbacks || [],
    expenses: tenant.expenses || [],
    outsideAttempts: tenant.outsideAttempts || [],
    tableApprovals: safeApprovals,
    tableSessions: safeSessions
  };
}

function getTenantSlugFromReq(req) {
  return req.query.slug || req.body?.slug || saasStore.defaultSlug;
}

function requireStaff(allowedRoles = ['admin', 'kitchen']) {
  return (req, res, next) => {
    const rawToken = String(req.headers['x-scanq-auth'] || '').trim();
    const parsed = verifyAuthToken(rawToken);
    const tenant = getTenant(req);
    if (!parsed || !allowedRoles.includes(parsed.role) || parsed.slug !== tenant.slug) {
      return res.status(401).json({ authRequired: true, error: 'Unauthorized: valid staff PIN login required.' });
    }
    req.staffAuth = parsed;
    next();
  };
}

function requireSuperAdmin(req, res, next) {
  const rawToken = String(req.headers['x-superadmin-auth'] || '').trim();
  const parsed = verifyAuthToken(rawToken);
  if (!parsed || parsed.role !== 'superadmin') {
    return res.status(401).json({ superAuthRequired: true, error: 'SuperAdmin login required.' });
  }
  req.superAuth = parsed;
  next();
}

function recordOutsideAttempt(tenant, { tableNumber, guestName = 'Guest', latitude = null, longitude = null, accuracy = null, distanceMeters = null, allowedRadius = 100, action = 'QR Scan', reason = '', req }) {
  if (!tenant) return null;
  tenant.outsideAttempts = tenant.outsideAttempts || [];
  const now = new Date();
  const { dateIST, timeIST } = formatISTDateTime(now);
  const ip = String(req?.headers?.['x-forwarded-for'] || req?.ip || '').split(',')[0].trim();
  const deviceLabel = parseDeviceLabel(req?.headers?.['user-agent'] || '');

  // Deduplicate rapid repeated watchPosition ticks from same location/table/action within 15s
  const recent = tenant.outsideAttempts[0];
  if (
    recent &&
    recent.tableNumber === Number(tableNumber) &&
    recent.action === action &&
    now.getTime() - new Date(recent.createdAt).getTime() < 15000 &&
    ((latitude == null && recent.latitude == null) ||
      (latitude != null &&
        recent.latitude != null &&
        Math.abs(Number(recent.latitude) - Number(latitude)) < 0.0002 &&
        Math.abs(Number(recent.longitude) - Number(longitude)) < 0.0002))
  ) {
    return recent;
  }

  const hasCoords = isValidCoordinatePair(latitude, longitude);
  const entry = {
    id: `OUT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    tableNumber: Number(tableNumber) || 0,
    guestName: String(guestName || 'Guest').trim(),
    action,
    reason: String(reason || '').slice(0, 200),
    latitude: hasCoords ? Number(Number(latitude).toFixed(6)) : null,
    longitude: hasCoords ? Number(Number(longitude).toFixed(6)) : null,
    accuracy: accuracy != null && Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : null,
    distanceMeters: distanceMeters != null && Number.isFinite(Number(distanceMeters)) ? Math.round(Number(distanceMeters)) : null,
    allowedRadius: Number(allowedRadius) || 100,
    dateIST,
    timeIST,
    deviceLabel,
    ip,
    mapsUrl: hasCoords ? `https://www.google.com/maps?q=${Number(latitude).toFixed(6)},${Number(longitude).toFixed(6)}` : null,
    createdAt: now.toISOString()
  };

  tenant.outsideAttempts.unshift(entry);
  if (tenant.outsideAttempts.length > 100) {
    tenant.outsideAttempts = tenant.outsideAttempts.slice(0, 100);
  }
  saveStore();
  broadcast(tenant.slug, 'outside_attempt', entry);
  return entry;
}

function pruneExpiredTableSession(tenant, tableNumber) {
  if (!tenant?.tableSessions) return null;
  const s = tenant.tableSessions[Number(tableNumber)];
  if (s?.status === 'occupied' && s?.expiresAt && Date.now() > Number(s.expiresAt)) {
    rotateTableSession(tenant, Number(tableNumber), true);
    broadcast(tenant.slug, 'table_released', { tableNumber: Number(tableNumber), expired: true });
    return null;
  }
  return s || null;
}

function getTenant(req) {
  const slug = req.query.slug || req.body?.slug || saasStore.defaultSlug;
  const tenant = saasStore.restaurants[slug] || saasStore.restaurants[saasStore.defaultSlug];
  if (tenant?.subscription?.status === 'active' && !isSubscriptionActive(tenant.subscription)) {
    tenant.subscription.status = 'expired';
    saveStore();
  }
  if (tenant?.tableSessions) {
    for (const t of Object.keys(tenant.tableSessions)) {
      pruneExpiredTableSession(tenant, Number(t));
    }
  }
  return tenant;
}

// SSE clients mapped with slug
const sseClients = new Set();

function broadcast(slug, eventType, payload = {}) {
  const tenant = saasStore.restaurants[slug];
  const safeState = getSafeTenantState(tenant);
  const data = JSON.stringify({ type: eventType, slug, payload, state: safeState, timestamp: Date.now() });
  for (const client of sseClients) {
    if (client.slug === slug || client.slug === '__all__') {
      try {
        client.res.write(`event: message\ndata: ${data}\n\n`);
      } catch {
        sseClients.delete(client);
      }
    }
  }
}

app.get('/api/events', (req, res) => {
  const slug = req.query.slug || saasStore.defaultSlug;
  const tenant = saasStore.restaurants[slug] || saasStore.restaurants[saasStore.defaultSlug];

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const initData = JSON.stringify({
    type: 'init',
    slug: tenant.slug,
    state: getSafeTenantState(tenant),
    timestamp: Date.now()
  });
  res.write(`event: message\ndata: ${initData}\n\n`);

  const client = { res, slug: tenant.slug };
  sseClients.add(client);
  const keepAlive = setInterval(() => {
    try {
      // JSON ping event resets client watchdog so idle SSE never silently dies
      res.write(`event: message\ndata: ${JSON.stringify({ type: 'ping', timestamp: Date.now() })}\n\n`);
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(client);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

app.get('/api/state', (req, res) => {
  const tenant = getTenant(req);
  const tableTokens = {};
  for (let i = 1; i <= (tenant.hotel.totalTables || 10); i++) {
    tableTokens[i] = signTable(tenant.slug, i);
  }
  res.json({
    ...getSafeTenantState(tenant),
    recycleBin: tenant.recycleBin || [],
    tableTokens,
    isServiceActive: isSubscriptionActive(tenant.subscription)
  });
});

app.get('/api/verify-table', (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.query.table);
  const sig = req.query.sig;
  if (!verifyTableSig(tenant.slug, table, sig)) {
    return res.status(403).json({ ok: false, error: 'Tampered or invalid Table QR URL!' });
  }
  res.json({ ok: true, table, slug: tenant.slug });
});

function rotateTableSession(tenant, tableNumber, clearLock = false) {
  tenant.tableSessions = tenant.tableSessions || {};
  tenant.tableApprovals = tenant.tableApprovals || {};
  const current = tenant.tableSessions[tableNumber];
  const nextCode = 'SQ-' + Math.floor(1000 + Math.random() * 9000);
  if (clearLock || !current?.token) {
    tenant.tableSessions[tableNumber] = {
      token: null,
      code: nextCode,
      guestName: null,
      status: 'available',
      issuedAt: Date.now(),
      releasedAt: clearLock ? new Date().toISOString() : undefined
    };
    if (clearLock) {
      delete tenant.tableApprovals[tableNumber];
    }
  } else {
    tenant.tableSessions[tableNumber] = {
      ...current,
      code: nextCode,
      issuedAt: Date.now(),
      lastOrderAt: Date.now()
    };
  }
  saveStore();
  return nextCode;
}

// Log an outside-radius QR scan attempt with exact IST Date, Time & GPS coordinates
app.post('/api/security/log-outside', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, guestName = 'Guest', latitude, longitude, accuracy, distanceMeters: clientDist, action = 'QR Scan' } = req.body || {};
  if (latitude == null || longitude == null) {
    return res.status(400).json({ error: 'Coordinates required' });
  }
  const gf = tenant.hotel.geoFence || {};
  const allowedRadius = Number(gf.radiusMeters) || 100;
  const computedDist =
    gf.lat != null && gf.lng != null && isValidCoordinatePair(latitude, longitude)
      ? Math.round(haversineMeters(Number(gf.lat), Number(gf.lng), Number(latitude), Number(longitude)))
      : clientDist != null
      ? Math.round(Number(clientDist))
      : null;

  const entry = recordOutsideAttempt(tenant, {
    tableNumber,
    guestName,
    latitude,
    longitude,
    accuracy,
    distanceMeters: computedDist,
    allowedRadius,
    action,
    req
  });
  res.json({ ok: true, entry });
});

app.delete('/api/security/outside-attempts', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  tenant.outsideAttempts = [];
  saveStore();
  broadcast(tenant.slug, 'outside_cleared', {});
  res.json({ ok: true });
});

// Per-device / IP sliding window rate limiter for order & QR access endpoints
const rateLimitBuckets = new Map();
function checkRateLimit(key, limit = 6, windowMs = 60000) {
  const now = Date.now();
  const arr = (rateLimitBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= limit) {
    rateLimitBuckets.set(key, arr);
    return false;
  }
  arr.push(now);
  rateLimitBuckets.set(key, arr);
  if (rateLimitBuckets.size > 2000) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (v.every((ts) => now - ts >= windowMs)) rateLimitBuckets.delete(k);
    }
  }
  return true;
}

// Table Lock & Mandatory GPS Access Gate
app.post('/api/table/request-access', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, guestName = 'Guest', latitude, longitude, accuracy, locationTimestamp, existingToken, deviceId = '' } = req.body || {};
  const table = Number(tableNumber);
  if (!table) return res.status(400).json({ error: 'Valid Table number is required' });

  tenant.blacklistedTokens = tenant.blacklistedTokens || [];
  if (existingToken && tenant.blacklistedTokens.includes(String(existingToken).trim())) {
    return res.status(403).json({
      denied: true,
      error: 'This device was blocked by restaurant staff.'
    });
  }

  tenant.tableSessions = tenant.tableSessions || {};
  tenant.tableApprovals = tenant.tableApprovals || {};
  const current = pruneExpiredTableSession(tenant, table);
  const gf = tenant.hotel.geoFence || {};
  let distMeters = null;

  // 1. Strict Mandatory GPS Check (Haversine + Accuracy + Timestamp; never trusts client flags)
  if (gf.enabled !== false) {
    const geoRes = validateGeoCheck({
      restaurantLat: gf.lat,
      restaurantLng: gf.lng,
      radiusMeters: gf.radiusMeters || 100,
      maxAccuracyMeters: gf.maxAccuracyMeters || 100,
      mode: gf.mode || 'circle',
      polygonPoints: gf.polygonPoints || [],
      polygonBufferMeters: gf.polygonBufferMeters ?? 15,
      customerLat: latitude,
      customerLng: longitude,
      accuracy,
      locationTimestamp: locationTimestamp ?? Date.now()
    });
    if (!geoRes.ok) {
      recordOutsideAttempt(tenant, {
        tableNumber: table,
        guestName,
        latitude,
        longitude,
        accuracy,
        distanceMeters: geoRes.distanceMeters ?? null,
        allowedRadius: gf.radiusMeters || 100,
        action: `QR Scan (${geoRes.code})`,
        reason: geoRes.error,
        req
      });
      return res.status(403).json({
        outsideFence: Boolean(geoRes.outsideFence),
        gpsRequired: Boolean(geoRes.gpsRequired) || geoRes.code === 'RESTAURANT_LOCATION_NOT_SET',
        code: geoRes.code,
        distanceMeters: geoRes.distanceMeters ?? null,
        allowedRadius: geoRes.allowedRadius ?? (gf.radiusMeters || 100),
        accuracyMeters: geoRes.accuracyMeters ?? null,
        error: geoRes.error
      });
    }
    distMeters = geoRes.distanceMeters;
  }

  // 2. Family / Group Same-Table Auto-Open Window:
  // While table session is actively verified & timer hasn't expired (nor paid/Green),
  // any family member at the same table (inside GPS circle) auto-opens WITHOUT needing new Approval or Code!
  if (current?.status === 'occupied' && current?.codeVerified === true) {
    const isNewFamilyDevice = !existingToken || String(existingToken).trim() !== String(current.token).trim();
    if (isNewFamilyDevice) {
      current.familyCount = (current.familyCount || 1) + 1;
      saveStore();
      broadcast(tenant.slug, 'table_family_joined', { tableNumber: table, familyCount: current.familyCount });
    }
    return res.json({
      status: 'approved',
      familyAutoJoined: isNewFamilyDevice,
      tableNumber: table,
      guestName: current.guestName || guestName,
      sessionToken: current.token,
      sessionCode: current.code,
      distanceMeters: distMeters ?? current.distanceMeters,
      gpsVerifiedOnApprove: true,
      codeVerified: true,
      expiresAt: current.expiresAt || null
    });
  }

  // 2b. Resume if original device already holds the approved session token (entering code stage)
  if (existingToken && current?.token === String(existingToken).trim() && current?.status === 'occupied') {
    return res.json({
      status: 'approved',
      tableNumber: table,
      guestName: current.guestName || guestName,
      sessionToken: current.token,
      sessionCode: current.code,
      distanceMeters: current.distanceMeters ?? distMeters,
      gpsVerifiedOnApprove: Boolean(current.gpsVerifiedOnApprove),
      codeVerified: Boolean(current.codeVerified),
      expiresAt: current.expiresAt || null,
      passcode: current.gpsVerifiedOnApprove ? current.passcode : undefined
    });
  }

  // 3. If Table Lock (Admin Approval) is turned OFF -> grant approval & require manual random code check
  if (tenant.hotel.tableLockEnabled === false) {
    const hasActiveOrders = tenant.orders?.some(
      (o) => o.tableNumber === table && o.paymentStatus !== 'paid' && o.orderStatus !== 'delivered'
    );
    if (current?.status === 'occupied' && hasActiveOrders && current?.token && current.token !== existingToken) {
      return res.status(409).json({
        error: `Table #${table} is currently occupied by "${current.guestName || 'Guest'}". Ask counter staff to clear table.`
      });
    }
    const sessionToken = existingToken || 'SQ-SES-' + crypto.randomBytes(8).toString('hex').toUpperCase();
    const sessionCode = 'SQ-' + Math.floor(1000 + Math.random() * 9000);
    const passcode = String(Math.floor(1000 + Math.random() * 9000));
    tenant.tableSessions[table] = {
      token: sessionToken,
      code: sessionCode,
      passcode,
      guestName: String(guestName).trim() || 'Guest',
      status: 'occupied',
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      distanceMeters: distMeters,
      gpsVerified: true,
      gpsVerifiedOnApprove: true,
      codeVerified: false,
      claimedAt: new Date().toISOString()
    };
    saveStore();
    broadcast(tenant.slug, 'table_claimed', { tableNumber: table, guestName: tenant.tableSessions[table].guestName });
    return res.json({
      status: 'approved',
      tableNumber: table,
      guestName: tenant.tableSessions[table].guestName,
      sessionToken,
      sessionCode,
      distanceMeters: distMeters,
      gpsVerifiedOnApprove: true,
      codeVerified: false,
      passcode
    });
  }

  // 4. Table Lock is ON -> Check existing approval record or raise Admin Approval Request
  const existingApproval = tenant.tableApprovals[table];
  if (existingToken && existingApproval && existingApproval.token === String(existingToken).trim()) {
    if (existingApproval.status === 'denied') {
      return res.json({
        status: 'denied',
        tableNumber: table,
        sessionToken: existingApproval.token,
        requestId: existingApproval.requestId
      });
    }
    if (existingApproval.status === 'approved' && current?.token === existingApproval.token) {
      return res.json({
        status: 'approved',
        tableNumber: table,
        guestName: current.guestName || existingApproval.guestName,
        sessionToken: current.token,
        sessionCode: current.code,
        distanceMeters: current.distanceMeters ?? distMeters,
        gpsVerifiedOnApprove: Boolean(current.gpsVerifiedOnApprove),
        codeVerified: Boolean(current.codeVerified),
        passcode: current.gpsVerifiedOnApprove ? current.passcode : undefined
      });
    }
    if (existingApproval.status === 'pending') {
      const cleanName = String(guestName || '').trim();
      if (cleanName && cleanName !== 'Guest' && cleanName !== existingApproval.guestName) {
        existingApproval.guestName = cleanName;
      }
      if (latitude != null && longitude != null) {
        existingApproval.latitude = latitude;
        existingApproval.longitude = longitude;
        existingApproval.distanceMeters = distMeters;
      }
      const nowIso = new Date().toISOString();
      const lastPingMs = existingApproval.lastPingAt ? new Date(existingApproval.lastPingAt).getTime() : 0;
      if (Date.now() - lastPingMs > 8000) {
        existingApproval.lastPingAt = nowIso;
        saveStore();
        broadcast(tenant.slug, 'table_access_requested', existingApproval);
      }
      return res.json({
        status: 'pending',
        tableNumber: table,
        sessionToken: existingApproval.token,
        requestId: existingApproval.requestId,
        distanceMeters: distMeters ?? existingApproval.distanceMeters
      });
    }
  }

  const reqToken = existingToken || 'SQ-SES-' + crypto.randomBytes(8).toString('hex').toUpperCase();
  const { dateIST, timeIST } = formatISTDateTime();
  const approval = {
    requestId: `REQ-${Date.now()}`,
    tableNumber: table,
    token: reqToken,
    guestName: String(guestName || 'Guest').trim() || 'Guest',
    status: 'pending',
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    distanceMeters: distMeters,
    accuracy: accuracy != null ? Math.round(Number(accuracy)) : null,
    deviceLabel: parseDeviceLabel(req.headers['user-agent'] || ''),
    dateIST,
    timeIST,
    requestedAt: new Date().toISOString()
  };
  tenant.tableApprovals[table] = approval;
  saveStore();
  broadcast(tenant.slug, 'table_access_requested', approval);

  res.json({
    status: 'pending',
    tableNumber: table,
    sessionToken: reqToken,
    requestId: approval.requestId,
    distanceMeters: distMeters
  });
});

app.get('/api/table/access-status', (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.query.table);
  const token = String(req.query.token || '').trim();
  if (!table) return res.status(400).json({ error: 'Table required' });

  const session = pruneExpiredTableSession(tenant, table);
  const approval = tenant.tableApprovals?.[table];

  if (token && tenant.blacklistedTokens?.includes(token)) {
    return res.json({ status: 'denied', tableNumber: table });
  }
  if (session?.status === 'occupied' && (session.codeVerified || !token || session.token === token)) {
    return res.json({
      status: 'approved',
      tableNumber: table,
      sessionToken: session.token,
      sessionCode: session.code,
      guestName: session.guestName,
      gpsVerifiedOnApprove: Boolean(session.gpsVerifiedOnApprove),
      codeVerified: Boolean(session.codeVerified),
      expiresAt: session.expiresAt || null,
      passcode: session.gpsVerifiedOnApprove ? session.passcode : undefined,
      distanceMeters: session.distanceMeters ?? null
    });
  }
  if (approval && (!token || approval.token === token)) {
    return res.json({
      status: approval.status,
      tableNumber: table,
      requestId: approval.requestId,
      guestName: approval.guestName
    });
  }
  return res.json({ status: 'none', tableNumber: table });
});

// Admin: Approve Table QR Scan -> triggers customer post-approve GPS tracking & random code generation
app.post('/api/table/:tableNumber/approve', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.params.tableNumber);
  tenant.tableSessions = tenant.tableSessions || {};
  tenant.tableApprovals = tenant.tableApprovals || {};

  const approval = tenant.tableApprovals[table];
  const sessionToken = approval?.token || 'SQ-SES-' + crypto.randomBytes(8).toString('hex').toUpperCase();
  const sessionCode = 'SQ-' + Math.floor(1000 + Math.random() * 9000);
  const passcode = String(Math.floor(1000 + Math.random() * 9000));
  const guestName = approval?.guestName || req.body?.guestName || 'Guest';
  const gfEnabled = tenant.hotel.geoFence?.enabled !== false;

  if (approval) {
    approval.status = 'approved';
    approval.passcode = passcode;
    approval.decidedAt = new Date().toISOString();
  }
  tenant.tableSessions[table] = {
    token: sessionToken,
    code: sessionCode,
    passcode,
    guestName,
    status: 'occupied',
    latitude: approval?.latitude ?? null,
    longitude: approval?.longitude ?? null,
    distanceMeters: approval?.distanceMeters ?? null,
    gpsVerified: true,
    gpsVerifiedOnApprove: !gfEnabled, // Require live post-approve GPS track when geofence enabled
    codeVerified: false,
    claimedAt: new Date().toISOString()
  };

  saveStore();
  res.json({ ok: true, status: 'approved', tableNumber: table, sessionToken, passcode });
  setImmediate(() => {
    broadcast(tenant.slug, 'table_access_decided', {
      tableNumber: table,
      status: 'approved',
      sessionToken,
      guestName,
      passcode
    });
  });
});

// Post-Approve Live GPS Track -> Verifies inside Map Circle and issues Random Code Box on Screen
app.post('/api/table/confirm-gps-and-code', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, sessionToken, latitude, longitude, accuracy, locationTimestamp } = req.body || {};
  const table = Number(tableNumber);
  if (!table) return res.status(400).json({ error: 'Table number required' });

  tenant.tableSessions = tenant.tableSessions || {};
  tenant.tableApprovals = tenant.tableApprovals || {};
  const session = pruneExpiredTableSession(tenant, table);
  if (!session || session.status !== 'occupied' || (sessionToken && session.token !== String(sessionToken).trim())) {
    return res.status(403).json({ error: 'Table approval expired or not found.' });
  }

  const gf = tenant.hotel.geoFence || {};
  let distMeters = null;
  if (gf.enabled !== false) {
    const geoRes = validateGeoCheck({
      restaurantLat: gf.lat,
      restaurantLng: gf.lng,
      radiusMeters: gf.radiusMeters || 100,
      maxAccuracyMeters: gf.maxAccuracyMeters || 100,
      mode: gf.mode || 'circle',
      polygonPoints: gf.polygonPoints || [],
      polygonBufferMeters: gf.polygonBufferMeters ?? 15,
      customerLat: latitude,
      customerLng: longitude,
      accuracy,
      locationTimestamp: locationTimestamp ?? Date.now()
    });
    if (!geoRes.ok) {
      recordOutsideAttempt(tenant, {
        tableNumber: table,
        guestName: session.guestName || 'Guest',
        latitude,
        longitude,
        accuracy,
        distanceMeters: geoRes.distanceMeters ?? null,
        allowedRadius: gf.radiusMeters || 100,
        action: `Post-Approve GPS Fail (${geoRes.code})`,
        reason: geoRes.error,
        req
      });
      return res.status(403).json({
        outsideFence: Boolean(geoRes.outsideFence),
        gpsRequired: Boolean(geoRes.gpsRequired) || geoRes.code === 'RESTAURANT_LOCATION_NOT_SET',
        code: geoRes.code,
        distanceMeters: geoRes.distanceMeters ?? null,
        allowedRadius: geoRes.allowedRadius ?? (gf.radiusMeters || 100),
        accuracyMeters: geoRes.accuracyMeters ?? null,
        error: geoRes.error
      });
    }
    distMeters = geoRes.distanceMeters;
  }

  session.latitude = latitude ?? session.latitude;
  session.longitude = longitude ?? session.longitude;
  session.distanceMeters = distMeters;
  session.gpsVerified = true;
  session.gpsVerifiedOnApprove = true;
  if (!session.passcode) {
    session.passcode = String(Math.floor(1000 + Math.random() * 9000));
  }
  if (tenant.tableApprovals[table]) {
    tenant.tableApprovals[table].latitude = session.latitude;
    tenant.tableApprovals[table].longitude = session.longitude;
    tenant.tableApprovals[table].distanceMeters = distMeters;
    tenant.tableApprovals[table].passcode = session.passcode;
  }

  saveStore();
  broadcast(tenant.slug, 'table_gps_verified', {
    tableNumber: table,
    distanceMeters: distMeters,
    latitude: session.latitude,
    longitude: session.longitude
  });
  res.json({
    ok: true,
    tableNumber: table,
    passcode: session.passcode,
    distanceMeters: distMeters,
    latitude: session.latitude,
    longitude: session.longitude,
    codeVerified: Boolean(session.codeVerified)
  });
});

// Verify Manual 4-Digit Code Entered by Customer Hand -> Unlocks Ordering!
app.post('/api/table/verify-code', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, sessionToken, code } = req.body || {};
  const table = Number(tableNumber);
  if (!table) return res.status(400).json({ error: 'Table number required' });

  const session = pruneExpiredTableSession(tenant, table);
  if (!session || session.status !== 'occupied' || (sessionToken && session.token !== String(sessionToken).trim())) {
    return res.status(403).json({ error: 'Table session not approved. Please rescan QR.' });
  }
  if (tenant.hotel.geoFence?.enabled && !session.gpsVerifiedOnApprove) {
    return res.status(403).json({ error: 'GPS verification pending. Please verify GPS first.' });
  }
  if (!code || String(code).trim() !== String(session.passcode || '').trim()) {
    return res.status(403).json({ error: 'Wrong 4-Digit Code! Please type the exact code shown in the box.' });
  }

  const diningMinutes = Math.max(10, Math.min(240, Number(tenant.hotel.diningSessionMinutes) || 60));
  session.codeVerified = true;
  session.verifiedAt = new Date().toISOString();
  session.expiresAt = Date.now() + diningMinutes * 60 * 1000;
  session.familyCount = session.familyCount || 1;
  saveStore();
  broadcast(tenant.slug, 'table_code_verified', {
    tableNumber: table,
    expiresAt: session.expiresAt,
    diningSessionMinutes: diningMinutes
  });
  res.json({
    ok: true,
    codeVerified: true,
    tableNumber: table,
    sessionToken: session.token,
    expiresAt: session.expiresAt,
    diningSessionMinutes: diningMinutes
  });
});

// Admin: Deny Table QR Scan (Blocks Website Opening for Guest)
app.post('/api/table/:tableNumber/deny', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.params.tableNumber);
  tenant.tableApprovals = tenant.tableApprovals || {};
  const approval = tenant.tableApprovals[table];
  if (approval) {
    approval.status = 'denied';
    approval.decidedAt = new Date().toISOString();
  }
  saveStore();
  broadcast(tenant.slug, 'table_access_decided', {
    tableNumber: table,
    status: 'denied',
    token: approval?.token || null
  });
  res.json({ ok: true, status: 'denied', tableNumber: table });
});

// Admin / Counter: Release or Clear & Re-Lock Table Session
app.post('/api/table/:tableNumber/release', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.params.tableNumber);
  rotateTableSession(tenant, table, true);
  broadcast(tenant.slug, 'table_released', { tableNumber: table });
  res.json({ success: true, tableNumber: table, status: 'available' });
});

// Admin / Kitchen: Block Spammer Session & Clear Table
app.post('/api/table/:tableNumber/block-session', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const table = Number(req.params.tableNumber);
  tenant.tableSessions = tenant.tableSessions || {};
  tenant.blacklistedTokens = tenant.blacklistedTokens || [];
  const current = tenant.tableSessions[table];
  if (current?.token && !tenant.blacklistedTokens.includes(current.token)) {
    tenant.blacklistedTokens.push(current.token);
    if (tenant.blacklistedTokens.length > 500) {
      tenant.blacklistedTokens = tenant.blacklistedTokens.slice(-500);
    }
  }
  rotateTableSession(tenant, table, true);
  broadcast(tenant.slug, 'table_released', { tableNumber: table, blocked: true });
  res.json({ success: true, tableNumber: table, blocked: true });
});

// Super Admin APIs (For Vishal's SaaS Business)
app.post('/api/leads', (req, res) => {
  const {
    hotelName,
    ownerName,
    ownerEmail = '',
    ownerPassword = '',
    ownerPhone,
    cityArea = '',
    totalTables = 10,
    planName = 'Monthly (₹999)'
  } = req.body;
  if (!hotelName?.trim() || !ownerPhone?.trim()) {
    return res.status(400).json({ error: 'Hotel name and phone are required' });
  }
  if (!Array.isArray(saasStore.leads)) saasStore.leads = [];
  const lead = {
    id: `LEAD-${Date.now()}`,
    hotelName: hotelName.trim(),
    ownerName: (ownerName || 'Owner').trim(),
    ownerEmail: ownerEmail.trim().toLowerCase(),
    ownerPassword: ownerPassword.trim() || `SQ${Math.floor(1000 + Math.random() * 9000)}`,
    ownerPhone: ownerPhone.trim(),
    cityArea: cityArea.trim(),
    totalTables: Math.max(1, Number(totalTables) || 10),
    planName,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  saasStore.leads.unshift(lead);
  saveStore();
  res.status(201).json(lead);
});

// SuperAdmin Authentication
app.post('/api/superadmin/login', (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  if (!checkRateLimit(`superlogin:${clientIp}`, 10, 60000)) {
    return res.status(429).json({ error: 'Too many login attempts. Wait 60 seconds.' });
  }
  const pass = String(req.body?.password || '').trim();
  if (!pass || (pass !== SUPERADMIN_PASS && pass !== (process.env.SUPERADMIN_PIN || ''))) {
    return res.status(401).json({ error: 'Invalid SuperAdmin Password!' });
  }
  const token = signAuthToken({ role: 'superadmin', exp: Date.now() + 24 * 60 * 60 * 1000 });
  res.json({ ok: true, token });
});

app.get('/api/superadmin/leads', requireSuperAdmin, (req, res) => {
  res.json(saasStore.leads || []);
});

app.post('/api/superadmin/leads/:id/reject', requireSuperAdmin, (req, res) => {
  const leads = saasStore.leads || [];
  const lead = leads.find((l) => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  lead.status = 'rejected';
  saveStore();
  res.json({ ok: true, lead });
});

app.post('/api/superadmin/leads/:id/approve', requireSuperAdmin, (req, res) => {
  const leads = saasStore.leads || [];
  const lead = leads.find((l) => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const baseSlug = lead.hotelName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  let slug = baseSlug || `shop-${Date.now()}`;
  if (saasStore.restaurants[slug]) slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;

  const restaurant = createDefaultRestaurant(slug, lead.hotelName, lead.ownerName);
  restaurant.hotel.totalTables = lead.totalTables;
  const planPrice = lead.planName.includes('4,999') ? 4999 : lead.planName.includes('8,999') ? 8999 : lead.planName.includes('Trial') ? 0 : 999;
  const exp = new Date();
  if (lead.planName.includes('7-Day')) exp.setDate(exp.getDate() + 7);
  else if (lead.planName.includes('14-Day')) exp.setDate(exp.getDate() + 14);
  else {
    const months = lead.planName.includes('6') ? 6 : lead.planName.includes('12') || lead.planName.includes('Annual') ? 12 : 1;
    exp.setMonth(exp.getMonth() + months);
  }

  restaurant.subscription = {
    ownerName: lead.ownerName,
    ownerEmail: lead.ownerEmail || `${slug}@scanq.in`,
    ownerPassword: lead.ownerPassword || 'password123',
    ownerPhone: lead.ownerPhone,
    planName: lead.planName,
    planPrice,
    setupFee: lead.planName.includes('Trial') ? 0 : 2500,
    status: 'active',
    expiresAt: exp.toISOString().slice(0, 10)
  };

  saasStore.restaurants[slug] = restaurant;
  lead.status = 'approved';
  lead.slug = slug;
  lead.hotelCode = restaurant.hotel.hotelCode;
  saveStore();
  res.json({ ok: true, restaurant, lead });
});

app.get('/api/superadmin/restaurants', requireSuperAdmin, (req, res) => {
  const list = Object.values(saasStore.restaurants)
    .filter((r) => !r.subscription?.isDemo)
    .map((r) => ({
    slug: r.slug,
    name: r.hotel.name,
    hotelCode: r.hotel.hotelCode || r.slug.toUpperCase(),
    totalTables: r.hotel.totalTables,
    city: r.hotel.geoFence?.city || '',
    state: r.hotel.geoFence?.state || '',
    pincode: r.hotel.geoFence?.pincode || '',
    hasGeoPin: Boolean(r.hotel.geoFence?.lat && r.hotel.geoFence?.lng),
    table1Sig: signTable(r.slug, 1),
    subscription: r.subscription,
    ordersCount: r.orders.length,
    revenue: r.orders.filter((o) => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0)
  }));
  res.json(list);
});

app.post('/api/superadmin/restaurants', requireSuperAdmin, (req, res) => {
  const {
    name,
    customSlug = '',
    ownerName = 'Owner',
    ownerPhone = '',
    ownerEmail = '',
    ownerPassword = '',
    adminPin = '',
    kitchenPin = '',
    totalTables = 10,
    planName = '14-Day Free Trial (₹0)',
    planPrice = 0,
    setupFee = 0,
    city = '',
    area = '',
    state = '',
    pincode = ''
  } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Restaurant name is required' });

  const baseSlug = (customSlug || name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  let slug = baseSlug || `shop-${Date.now()}`;
  if (saasStore.restaurants[slug]) {
    slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const restaurant = createDefaultRestaurant(slug, name.trim(), ownerName.trim() || 'Owner');
  restaurant.hotel.totalTables = Math.max(1, Number(totalTables) || 10);
  if (adminPin.trim()) restaurant.hotel.adminPin = adminPin.trim();
  if (kitchenPin.trim()) restaurant.hotel.kitchenPin = kitchenPin.trim();
  if (city.trim() || area.trim() || state.trim() || pincode.trim()) {
    restaurant.hotel.geoFence = {
      ...restaurant.hotel.geoFence,
      area: area.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: String(pincode || '').replace(/\D/g, '').slice(0, 6)
    };
  }

  const exp = new Date();
  if (planName.includes('7-Day')) exp.setDate(exp.getDate() + 7);
  else if (planName.includes('14-Day')) exp.setDate(exp.getDate() + 14);
  else {
    const months = planName.includes('6') ? 6 : planName.includes('12') || planName.includes('Annual') ? 12 : 1;
    exp.setMonth(exp.getMonth() + months);
  }

  const cleanEmail = ownerEmail.trim().toLowerCase() || `${slug}@scanq.in`;
  const cleanPass = ownerPassword.trim() || `SQ${Math.floor(1000 + Math.random() * 9000)}`;
  restaurant.subscription = {
    ownerName: ownerName.trim() || 'Owner',
    ownerEmail: cleanEmail,
    ownerPassword: cleanPass,
    ownerPhone: ownerPhone.trim(),
    planName,
    planPrice: Number(planPrice) || 0,
    setupFee: Number(setupFee) || 0,
    status: 'active',
    expiresAt: exp.toISOString().slice(0, 10)
  };

  saasStore.restaurants[slug] = restaurant;
  saveStore();
  res.status(201).json({
    ...restaurant,
    table1Sig: signTable(slug, 1),
    credentials: {
      slug,
      hotelCode: restaurant.hotel.hotelCode,
      ownerEmail: cleanEmail,
      ownerPassword: cleanPass,
      adminPin: restaurant.hotel.adminPin,
      kitchenPin: restaurant.hotel.kitchenPin
    }
  });
});

app.patch('/api/superadmin/restaurants/:slug', requireSuperAdmin, (req, res) => {
  const tenant = saasStore.restaurants[req.params.slug];
  if (!tenant) return res.status(404).json({ error: 'Restaurant not found' });
  const { renewDays, ...rest } = req.body || {};
  tenant.subscription = { ...tenant.subscription, ...rest };
  if (renewDays) {
    const d = new Date();
    d.setDate(d.getDate() + Number(renewDays));
    tenant.subscription.expiresAt = d.toISOString().slice(0, 10);
    tenant.subscription.status = 'active';
  }
  saveStore();
  broadcast(tenant.slug, 'subscription_updated', {
    ...tenant.subscription,
    isServiceActive: isSubscriptionActive(tenant.subscription)
  });
  res.json(tenant.subscription);
});

// 7-Day Random Demo Link Generator & Tracker (Only SuperAdmin can create/view/convert)
app.get('/api/superadmin/demos', requireSuperAdmin, (req, res) => {
  const demos = Object.values(saasStore.restaurants)
    .filter((r) => r.subscription?.isDemo)
    .map((r) => {
      const info = getDemoInfo(r.subscription);
      return {
        slug: r.slug,
        name: r.hotel?.name || 'Demo Restaurant',
        phone: r.subscription?.ownerPhone || '',
        email: r.subscription?.ownerEmail || '',
        totalTables: r.hotel?.totalTables || 8,
        table1Sig: signTable(r.slug, 1),
        createdAt: r.subscription?.demoStartedAt || '',
        expiresAt: info?.expiresAt || '',
        daysLeft: info?.daysLeft ?? 0,
        expired: Boolean(info?.expired),
        ordersCount: (r.orders || []).length
      };
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json(demos);
});

app.post('/api/superadmin/demos', requireSuperAdmin, (req, res) => {
  const { name = '', phone = '', email = '', days = 7, totalTables = 8 } = req.body || {};
  if (!String(name).trim() || !String(phone).trim()) {
    return res.status(400).json({ error: 'Restaurant/Prospect Name and Mobile Number are required.' });
  }
  const cleanDays = Math.max(1, Math.min(30, Number(days) || 7));
  let slug = '';
  for (let i = 0; i < 6; i++) {
    const candidate = `demo-${crypto.randomBytes(3).toString('hex')}`;
    if (!saasStore.restaurants[candidate]) {
      slug = candidate;
      break;
    }
  }
  if (!slug) slug = `demo-${Date.now().toString(36)}`;

  const restaurant = createDefaultRestaurant(slug, String(name).trim(), String(name).trim());
  restaurant.hotel.totalTables = Math.max(1, Number(totalTables) || 8);
  restaurant.hotel.adminPin = '1234';
  restaurant.hotel.kitchenPin = '1234';

  const nowMs = Date.now();
  const expDate = new Date(nowMs + cleanDays * 24 * 60 * 60 * 1000);
  const expiresAt = expDate.toISOString().slice(0, 10);

  restaurant.subscription = {
    isDemo: true,
    demoDays: cleanDays,
    demoStartedAt: new Date(nowMs).toISOString(),
    ownerName: String(name).trim(),
    ownerPhone: String(phone).trim(),
    ownerEmail: String(email || '').trim().toLowerCase(),
    ownerPassword: '',
    planName: `${cleanDays}-Day Free Demo (₹0)`,
    planPrice: 0,
    setupFee: 0,
    status: 'active',
    expiresAt,
    expiresAtMs: expDate.getTime()
  };

  saasStore.restaurants[slug] = restaurant;
  saveStore();
  res.status(201).json({
    ok: true,
    slug,
    name: restaurant.hotel.name,
    phone: restaurant.subscription.ownerPhone,
    email: restaurant.subscription.ownerEmail,
    daysLeft: cleanDays,
    expiresAt,
    expired: false,
    table1Sig: signTable(slug, 1)
  });
});

app.post('/api/superadmin/demos/:slug/convert', requireSuperAdmin, (req, res) => {
  const tenant = saasStore.restaurants[req.params.slug];
  if (!tenant) return res.status(404).json({ error: 'Demo restaurant not found' });
  const {
    ownerEmail = '',
    ownerPassword = '',
    adminPin = '',
    kitchenPin = '',
    planName = 'Monthly (₹999)',
    planPrice = 999,
    setupFee = 2500
  } = req.body || {};

  const cleanEmail = String(ownerEmail || tenant.subscription?.ownerEmail || `${tenant.slug}@scanq.in`)
    .trim()
    .toLowerCase();
  const cleanPass = String(ownerPassword || '').trim() || `SQ${Math.floor(1000 + Math.random() * 9000)}`;
  if (String(adminPin).trim()) tenant.hotel.adminPin = String(adminPin).trim();
  if (String(kitchenPin).trim()) tenant.hotel.kitchenPin = String(kitchenPin).trim();

  const exp = new Date();
  const months = planName.includes('6') ? 6 : planName.includes('12') || planName.includes('Annual') ? 12 : 1;
  exp.setMonth(exp.getMonth() + months);

  tenant.subscription = {
    ...tenant.subscription,
    isDemo: false,
    ownerEmail: cleanEmail,
    ownerPassword: cleanPass,
    planName,
    planPrice: Number(planPrice) || 0,
    setupFee: Number(setupFee) || 0,
    status: 'active',
    expiresAt: exp.toISOString().slice(0, 10),
    expiresAtMs: null
  };

  saveStore();
  broadcast(tenant.slug, 'subscription_updated', {
    ...tenant.subscription,
    isServiceActive: isSubscriptionActive(tenant.subscription)
  });
  res.json({
    ok: true,
    slug: tenant.slug,
    name: tenant.hotel?.name,
    credentials: {
      slug: tenant.slug,
      hotelCode: tenant.hotel?.hotelCode || tenant.slug.toUpperCase(),
      ownerEmail: cleanEmail,
      ownerPassword: cleanPass,
      adminPin: tenant.hotel?.adminPin || '1234',
      kitchenPin: tenant.hotel?.kitchenPin || '1234'
    }
  });
});

// Restaurant Portal Login (Email + Password)
app.post('/api/portal/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '').trim();
  if (!email || !password) return res.status(400).json({ error: 'Email and Password are required' });

  const match = Object.values(saasStore.restaurants).find(
    (r) => (r.subscription?.ownerEmail || '').toLowerCase() === email && r.subscription?.ownerPassword === password
  );

  if (!match) {
    // Check if still pending or rejected in leads
    const pendingLead = (saasStore.leads || []).find((l) => (l.ownerEmail || '').toLowerCase() === email);
    if (pendingLead) {
      if (pendingLead.status === 'pending') {
        return res.status(403).json({ error: 'Your KYC is Pending approval by ScanQ Team. We will call you soon!' });
      }
      if (pendingLead.status === 'rejected') {
        return res.status(403).json({ error: 'Your registration was rejected. Please contact ScanQ.' });
      }
    }
    return res.status(401).json({ error: 'Invalid Email or Password' });
  }

  if (!isSubscriptionActive(match.subscription)) {
    return res.status(403).json({ error: 'Your subscription is paused or expired. Contact ScanQ.' });
  }

  res.json({
    slug: match.slug,
    name: match.hotel.name,
    tagline: match.hotel.tagline,
    hotelCode: match.hotel.hotelCode,
    ownerEmail: match.subscription.ownerEmail
  });
});

// Connect Device via Main Hotel Code
app.post('/api/connect', (req, res) => {
  const code = String(req.body?.hotelCode || '')
    .trim()
    .toUpperCase();
  if (!code) return res.status(400).json({ error: 'Hotel Code is required' });

  const match = Object.values(saasStore.restaurants).find(
    (r) => (r.hotel.hotelCode || '').toUpperCase() === code || r.slug.toUpperCase() === code
  );
  if (!match) return res.status(404).json({ error: 'Invalid Hotel Code. Check with ScanQ.' });
  if (match.subscription?.status === 'suspended') {
    return res.status(403).json({ error: 'This restaurant subscription is suspended.' });
  }

  res.json({
    slug: match.slug,
    name: match.hotel.name,
    tagline: match.hotel.tagline,
    hotelCode: match.hotel.hotelCode
  });
});

// Auth PIN Verification -> returns HMAC-signed Staff Auth Token
app.post('/api/auth/verify', (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  if (!checkRateLimit(`pin:${clientIp}`, 12, 60000)) {
    return res.status(429).json({ error: 'Too many PIN attempts. Please wait 60 seconds.' });
  }
  const tenant = getTenant(req);
  const { role = 'admin', pin } = req.body || {};
  const cleanRole = role === 'kitchen' ? 'kitchen' : 'admin';
  const expected = cleanRole === 'kitchen' ? tenant.hotel.kitchenPin || '1234' : tenant.hotel.adminPin || '1234';
  if (String(pin) === String(expected)) {
    const token = signAuthToken({ slug: tenant.slug, role: cleanRole, exp: Date.now() + 24 * 60 * 60 * 1000 });
    return res.json({ ok: true, role: cleanRole, token });
  }
  return res.status(401).json({ error: 'Invalid PIN' });
});

app.put('/api/hotel', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const { name, tagline, totalTables, gstPercent, upiId, adminPin, kitchenPin, ownerPassword, geoFence, tableLockEnabled, diningSessionMinutes, promoPopup, hotDeals } = req.body;
  let sanitizedGeo = undefined;
  if (geoFence !== undefined) {
    const prevGeo = tenant.hotel?.geoFence || {};
    const cleanPoly = sanitizePolygonPoints(geoFence.polygonPoints ?? prevGeo.polygonPoints ?? []);
    const mode = geoFence.mode === 'polygon' && cleanPoly.length >= 3 ? 'polygon' : 'circle';
    const centroid = mode === 'polygon' ? getPolygonCentroid(cleanPoly) : null;
    const rawLat = geoFence.lat != null && geoFence.lat !== '' ? Number(geoFence.lat) : centroid?.lat ?? null;
    const rawLng = geoFence.lng != null && geoFence.lng !== '' ? Number(geoFence.lng) : centroid?.lng ?? null;
    const coordsValid = isValidCoordinatePair(rawLat, rawLng);
    const nowIso = new Date().toISOString();
    sanitizedGeo = {
      enabled: geoFence.enabled !== false,
      mode,
      polygonPoints: cleanPoly,
      polygonBufferMeters: Math.max(5, Math.min(50, Math.round(Number(geoFence.polygonBufferMeters ?? prevGeo.polygonBufferMeters ?? 15) || 15))),
      lat: coordsValid ? rawLat : centroid?.lat ?? null,
      lng: coordsValid ? rawLng : centroid?.lng ?? null,
      radiusMeters: clampRadiusMeters(geoFence.radiusMeters ?? prevGeo.radiusMeters, 100),
      maxAccuracyMeters: Math.max(30, Math.min(300, Number(geoFence.maxAccuracyMeters ?? prevGeo.maxAccuracyMeters ?? 100) || 100)),
      area: String(geoFence.area ?? prevGeo.area ?? '').trim().slice(0, 120),
      city: String(geoFence.city ?? prevGeo.city ?? '').trim().slice(0, 80),
      state: String(geoFence.state ?? prevGeo.state ?? '').trim().slice(0, 80),
      pincode: String(geoFence.pincode ?? prevGeo.pincode ?? '').replace(/\D/g, '').slice(0, 6),
      updatedAt: nowIso,
      updated_at: nowIso
    };
  }
  tenant.hotel = {
    ...tenant.hotel,
    ...(name !== undefined ? { name } : {}),
    ...(tagline !== undefined ? { tagline } : {}),
    ...(totalTables !== undefined ? { totalTables: Math.max(1, Number(totalTables) || 10) } : {}),
    ...(gstPercent !== undefined ? { gstPercent: Math.max(0, Number(gstPercent) || 0) } : {}),
    ...(upiId !== undefined ? { upiId: upiId.trim() } : {}),
    ...(adminPin !== undefined && adminPin.trim() ? { adminPin: adminPin.trim() } : {}),
    ...(kitchenPin !== undefined && kitchenPin.trim() ? { kitchenPin: kitchenPin.trim() } : {}),
    ...(sanitizedGeo !== undefined ? { geoFence: sanitizedGeo } : {}),
    ...(tableLockEnabled !== undefined ? { tableLockEnabled: Boolean(tableLockEnabled) } : {}),
    ...(diningSessionMinutes !== undefined ? { diningSessionMinutes: Math.max(10, Math.min(240, Number(diningSessionMinutes) || 60)) } : {}),
    ...(promoPopup !== undefined
      ? {
          promoPopup: {
            enabled: Boolean(promoPopup?.enabled),
            title: String(promoPopup?.title || '').trim().slice(0, 120),
            subtitle: String(promoPopup?.subtitle || '').trim().slice(0, 240),
            image: String(promoPopup?.image || '').trim(),
            ctaText: String(promoPopup?.ctaText || 'Order Now').trim().slice(0, 40),
            dishId: String(promoPopup?.dishId || '').trim()
          }
        }
      : {}),
    ...(Array.isArray(hotDeals)
      ? {
          hotDeals: hotDeals.slice(0, 12).map((d, idx) => ({
            id: String(d.id || `deal-${Date.now()}-${idx}`),
            title: String(d.title || '').trim().slice(0, 80),
            subtitle: String(d.subtitle || '').trim().slice(0, 140),
            badge: String(d.badge || 'HOT DEAL').trim().slice(0, 24),
            image: String(d.image || '').trim(),
            dishId: String(d.dishId || '').trim(),
            dealPrice: d.dealPrice !== '' && d.dealPrice != null ? Number(d.dealPrice) : null,
            active: d.active !== false
          }))
        }
      : {})
  };
  if (ownerPassword !== undefined && ownerPassword.trim()) {
    tenant.subscription.ownerPassword = ownerPassword.trim();
  }
  saveStore();
  broadcast(tenant.slug, 'hotel_updated', getSafeTenantState(tenant).hotel);
  res.json(getSafeTenantState(tenant).hotel);
});

app.post('/api/categories', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const { name, icon } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Category name is required' });
  const newCat = { id: `cat-${Date.now()}`, name: name.trim(), icon: icon?.trim() || '🍽️' };
  tenant.categories.push(newCat);
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.status(201).json(newCat);
});

app.delete('/api/categories/:id', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  tenant.categories = tenant.categories.filter((c) => c.id !== req.params.id);
  tenant.menu = tenant.menu.filter((m) => m.categoryId !== req.params.id);
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.json({ ok: true });
});

app.post('/api/menu', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const { categoryId, name, price, originalPrice = null, veg = true, description = '', image = '', highlight = '' } = req.body;
  if (!name?.trim() || !categoryId) return res.status(400).json({ error: 'Name and categoryId are required' });
  const item = {
    id: `m-${Date.now()}`,
    categoryId,
    name: name.trim(),
    price: Number(price) || 0,
    originalPrice: originalPrice ? Number(originalPrice) : null,
    veg: Boolean(veg),
    available: true,
    description: description.trim(),
    image: String(image || '').trim(),
    highlight: String(highlight || '').trim()
  };
  tenant.menu.push(item);
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.status(201).json(item);
});

app.put('/api/menu/:id', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const idx = tenant.menu.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item not found' });
  tenant.menu[idx] = { ...tenant.menu[idx], ...req.body };
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.json(tenant.menu[idx]);
});

app.delete('/api/menu/:id', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  tenant.menu = tenant.menu.filter((m) => m.id !== req.params.id);
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.json({ ok: true });
});

app.post('/api/menu/seed-default', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const sample = createDefaultRestaurant();
  if (!Array.isArray(tenant.categories) || tenant.categories.length === 0) {
    tenant.categories = structuredClone(sample.categories);
  }
  tenant.menu = structuredClone(sample.menu);
  saveStore();
  broadcast(tenant.slug, 'menu_updated');
  res.json({ ok: true, count: tenant.menu.length });
});

function distanceMeters(lat1, lon1, lat2, lon2) {
  return haversineMeters(lat1, lon1, lat2, lon2) ?? Infinity;
}

app.post('/api/orders', (req, res) => {
  const tenant = getTenant(req);
  if (!isSubscriptionActive(tenant.subscription)) {
    return res.status(403).json({ error: 'Restaurant subscription is paused or expired. Please contact ScanQ.' });
  }
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  const {
    tableNumber,
    tableSig,
    items,
    paymentMethod,
    customerNote = '',
    utrNumber = '',
    customerLat,
    customerLng,
    customerAccuracy,
    locationTimestamp,
    sessionToken,
    deviceId = '',
    spiceLevel = 'medium',
    prepType = 'regular',
    cookingNotes = ''
  } = req.body || {};

  // Per-IP & per-device sliding-window rate limit (max 6 order attempts per 60s)
  const rlKey = `${tenant.slug}:${clientIp}:${String(deviceId || sessionToken || tableNumber || 'anon')}`;
  if (!checkRateLimit(rlKey, 6, 60000)) {
    return res.status(429).json({
      error: 'Too many order requests from this device/IP. Please wait 60 seconds and try again.'
    });
  }

  if (!tableNumber || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Table number and items are required' });
  }
  if (tableSig && !verifyTableSig(tenant.slug, tableNumber, tableSig)) {
    return res.status(403).json({ error: 'Invalid or tampered Table QR! Please scan the official QR on your table.' });
  }

  tenant.blacklistedTokens = tenant.blacklistedTokens || [];
  if (sessionToken && tenant.blacklistedTokens.includes(String(sessionToken).trim())) {
    return res.status(403).json({ error: 'This device was blocked by restaurant staff.' });
  }

  // 1. Strict Server-Side GPS Geofence Check (NEVER trust client insideZone/geoVerified flags!)
  const gf = tenant.hotel.geoFence || {};
  let geoCheckResult = {
    ok: true,
    distanceMeters: null,
    accuracyMeters: customerAccuracy != null ? Math.round(Number(customerAccuracy)) : null,
    suspicious: false,
    suspiciousReason: ''
  };
  if (gf.enabled !== false) {
    const check = validateGeoCheck({
      restaurantLat: gf.lat,
      restaurantLng: gf.lng,
      radiusMeters: gf.radiusMeters || 100,
      maxAccuracyMeters: gf.maxAccuracyMeters || 100,
      mode: gf.mode || 'circle',
      polygonPoints: gf.polygonPoints || [],
      polygonBufferMeters: gf.polygonBufferMeters ?? 15,
      customerLat,
      customerLng,
      accuracy: customerAccuracy,
      locationTimestamp
    });
    if (!check.ok) {
      recordOutsideAttempt(tenant, {
        tableNumber,
        guestName: tenant.tableSessions?.[Number(tableNumber)]?.guestName || 'Guest',
        latitude: customerLat,
        longitude: customerLng,
        accuracy: customerAccuracy,
        distanceMeters: check.distanceMeters ?? null,
        allowedRadius: check.allowedRadius ?? (gf.radiusMeters || 100),
        action: `Order Rejected (${check.code})`,
        reason: check.error,
        req
      });
      return res.status(403).json({
        outsideFence: Boolean(check.outsideFence),
        gpsRequired: Boolean(check.gpsRequired) || check.code === 'RESTAURANT_LOCATION_NOT_SET',
        code: check.code,
        distanceMeters: check.distanceMeters ?? null,
        allowedRadius: check.allowedRadius ?? (gf.radiusMeters || 100),
        accuracyMeters: check.accuracyMeters ?? null,
        error: check.error
      });
    }
    geoCheckResult = check;
  }

  tenant.tableSessions = tenant.tableSessions || {};
  let activeSession = pruneExpiredTableSession(tenant, Number(tableNumber));

  // 2. Unexpired Table Session Token & Code Verification Check (stops photographed QR reuse)
  if (!activeSession || activeSession.status !== 'occupied') {
    return res.status(403).json({
      tableLocked: true,
      error: `Table #${tableNumber} session expired or locked. Please scan the Table QR code again at the restaurant.`
    });
  }
  if (!sessionToken || !activeSession.token || String(activeSession.token).trim() !== String(sessionToken).trim()) {
    return res.status(403).json({
      tableLocked: true,
      error: `Invalid or expired table session for Table #${tableNumber}. Please scan the table QR code again.`
    });
  }
  if (!activeSession.codeVerified) {
    return res.status(403).json({
      requiresCodeVerification: true,
      error: 'Please enter the 4-digit generated verification code first to place your order.'
    });
  }
  if (tenant.hotel.tableLockEnabled === false) {
    const tableHasActiveOrders = tenant.orders?.some(
      (o) => o.tableNumber === Number(tableNumber) && o.paymentStatus !== 'paid' && o.orderStatus !== 'delivered' && o.adminApprovalStatus !== 'denied'
    );
    if (
      tableHasActiveOrders &&
      activeSession.token &&
      sessionToken &&
      String(activeSession.token).trim() !== String(sessionToken).trim()
    ) {
      return res.status(409).json({
        error: `Table #${tableNumber} is currently occupied by "${activeSession.guestName || 'Guest'}". Please verify at the counter.`
      });
    }
  }

  // 3. Silent Anti-Spam / Multi-Tap Protection: Block >3 rapid submissions within 30s on same table
  const nowMs = Date.now();
  const recentSubmits = (activeSession.recentSubmits || []).filter((ts) => nowMs - ts < 30000);
  if (recentSubmits.length >= 3) {
    return res.status(429).json({
      error: 'Too many quick taps! Please wait 30 seconds before placing another order.'
    });
  }
  recentSubmits.push(nowMs);
  activeSession.recentSubmits = recentSubmits;

  const isOnline = paymentMethod === 'online';

  const normalizedItems = items.map((it) => ({
    id: it.id,
    name: it.name,
    price: Number(it.price),
    qty: Number(it.qty),
    spiceLevel: it.spiceLevel || spiceLevel,
    prepType: it.prepType || prepType,
    note: it.note || '',
    addedAt: new Date().toISOString()
  }));

  // Smart Same-Table Merge: If active order exists for this table and is not yet delivered or paid
  const activeOrder = tenant.orders.find(
    (o) =>
      o.tableNumber === Number(tableNumber) &&
      o.paymentStatus !== 'paid' &&
      o.orderStatus !== 'delivered' &&
      o.adminApprovalStatus !== 'denied'
  );

  if (activeOrder) {
    if ((activeOrder.roundCount || 1) >= 8) {
      return res.status(429).json({
        error: 'Add-on limit reached for unpaid bill. Please settle at the counter to start a fresh order.'
      });
    }
    const nextRound = (activeOrder.roundCount || 1) + 1;
    activeOrder.roundCount = nextRound;
    activeOrder.hasAddOns = true;

    for (const newIt of normalizedItems) {
      const match = activeOrder.items.find(
        (x) => x.id === newIt.id && x.spiceLevel === newIt.spiceLevel && x.prepType === newIt.prepType
      );
      if (match) {
        match.qty += newIt.qty;
        match.addonQty = (match.addonQty || 0) + newIt.qty;
      } else {
        activeOrder.items.push({
          ...newIt,
          isAddOn: true,
          round: nextRound
        });
      }
    }

    activeOrder.subtotal = activeOrder.items.reduce((sum, it) => sum + it.price * it.qty, 0);
    activeOrder.gstPercent = tenant.hotel.gstPercent || 0;
    activeOrder.gstAmount = Math.round((activeOrder.subtotal * activeOrder.gstPercent) / 100);
    activeOrder.total = activeOrder.subtotal + activeOrder.gstAmount;

    const noteAdd = customerNote.trim() || cookingNotes.trim();
    if (noteAdd) {
      activeOrder.customerNote = activeOrder.customerNote
        ? `${activeOrder.customerNote} | [Round ${nextRound} Add-on: ${noteAdd}]`
        : `[Round ${nextRound} Add-on: ${noteAdd}]`;
    }

    activeOrder.updatedAt = new Date().toISOString();
    activeOrder.distanceMeters = geoCheckResult.distanceMeters;
    activeOrder.locationAccuracy = geoCheckResult.accuracyMeters;
    activeOrder.locationTimestamp = locationTimestamp ? Number(locationTimestamp) : Date.now();
    activeOrder.suspicious = Boolean(geoCheckResult.suspicious);
    activeOrder.suspiciousReason = geoCheckResult.suspiciousReason || '';
    if (geoCheckResult.suspicious) activeOrder.adminApprovalStatus = 'pending';
    // Rotate single-use session code while keeping active table occupancy
    const nextSessionCode = rotateTableSession(tenant, Number(tableNumber), false);
    saveStore();
    broadcast(tenant.slug, 'order_updated', { ...activeOrder, isAddOn: true, tableNumber: Number(tableNumber) });
    return res.status(200).json({
      ...activeOrder,
      merged: true,
      nextSessionCode,
      sessionToken: tenant.tableSessions[Number(tableNumber)]?.token
    });
  }

  const subtotal = normalizedItems.reduce((sum, it) => sum + it.price * it.qty, 0);
  const gstAmount = Math.round((subtotal * (tenant.hotel.gstPercent || 0)) / 100);
  const total = subtotal + gstAmount;

  const fullNote = [customerNote.trim(), cookingNotes.trim()].filter(Boolean).join(' | ');
  const allNums = [...(tenant.orders || []), ...(tenant.recycleBin || [])]
    .map((o) => Number(String(o.id || '').replace(/^SQ-/i, '')))
    .filter((n) => Number.isFinite(n));
  const nextOrderNum = Math.max(100, ...allNums) + 1;

  const order = {
    id: `SQ-${nextOrderNum}`,
    tableNumber: Number(tableNumber),
    items: normalizedItems,
    subtotal,
    gstPercent: tenant.hotel.gstPercent || 0,
    gstAmount,
    total,
    paymentMethod,
    utrNumber: isOnline ? String(utrNumber).trim() : '',
    paymentStatus: 'pending', // Always RED until Counter confirms UPI UTR or Cash!
    billGenerated: false,
    orderStatus: 'placed',
    etaMinutes: null,
    spiceLevel,
    prepType,
    customerNote: fullNote,
    roundCount: 1,
    distanceMeters: geoCheckResult.distanceMeters,
    locationAccuracy: geoCheckResult.accuracyMeters,
    locationTimestamp: locationTimestamp ? Number(locationTimestamp) : Date.now(),
    suspicious: Boolean(geoCheckResult.suspicious),
    suspiciousReason: geoCheckResult.suspiciousReason || '',
    adminApprovalStatus: 'pending', // Must be approved by Admin before Kitchen Panel displays it
    createdAt: new Date().toISOString(),
    paidAt: null
  };

  tenant.orders.unshift(order);
  // Single-use code rotation while keeping active guest lock
  const nextSessionCode = rotateTableSession(tenant, Number(tableNumber), false);
  saveStore();
  res.status(201).json({
    ...order,
    nextSessionCode,
    sessionToken: tenant.tableSessions[Number(tableNumber)]?.token
  });
  setImmediate(() => broadcast(tenant.slug, 'order_created', order));
});

// Admin Incoming Order Approve / Deny (Kitchen shows only approved orders)
app.post('/api/orders/:id/approve', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const order = tenant.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  order.adminApprovalStatus = 'approved';
  order.approvedAt = new Date().toISOString();
  order.updatedAt = new Date().toISOString();
  saveStore();
  res.json(order);
  setImmediate(() => {
    broadcast(tenant.slug, 'order_approved', order);
    broadcast(tenant.slug, 'order_updated', order);
  });
});

app.post('/api/orders/:id/deny', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const order = tenant.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  order.adminApprovalStatus = 'denied';
  order.orderStatus = 'denied';
  order.deniedAt = new Date().toISOString();
  order.updatedAt = new Date().toISOString();
  saveStore();
  res.json(order);
  setImmediate(() => {
    broadcast(tenant.slug, 'order_denied', order);
    broadcast(tenant.slug, 'order_updated', order);
  });
});

app.patch('/api/orders/:id/status', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const order = tenant.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { orderStatus, etaMinutes } = req.body;
  if (orderStatus) order.orderStatus = orderStatus;
  if (etaMinutes !== undefined) order.etaMinutes = etaMinutes === null ? null : Number(etaMinutes);
  order.updatedAt = new Date().toISOString();

  saveStore();
  res.json(order);
  setImmediate(() => broadcast(tenant.slug, 'order_updated', order));
});

app.post('/api/orders/:id/confirm-payment', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const order = tenant.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  order.paymentStatus = 'paid';
  order.billGenerated = true;
  order.paidAt = new Date().toISOString();
  // Release table session, clear timer & re-lock QR for next customer
  rotateTableSession(tenant, order.tableNumber, true);
  saveStore();
  res.json(order);
  setImmediate(() => {
    broadcast(tenant.slug, 'payment_confirmed', order);
    broadcast(tenant.slug, 'table_released', { tableNumber: order.tableNumber, settled: true });
  });
});

app.post('/api/orders/table/:tableNumber/confirm-all', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const tableNum = Number(req.params.tableNumber);
  const updated = [];
  for (const order of tenant.orders) {
    if (order.tableNumber === tableNum && order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid';
      order.billGenerated = true;
      order.paidAt = new Date().toISOString();
      updated.push(order);
    }
  }
  // Release table session, clear timer & re-lock QR on settlement
  rotateTableSession(tenant, tableNum, true);
  saveStore();
  res.json({ ok: true, updatedCount: updated.length });
  setImmediate(() => {
    broadcast(tenant.slug, 'payment_confirmed', { tableNumber: tableNum, updated });
    broadcast(tenant.slug, 'table_released', { tableNumber: tableNum, settled: true });
  });
});

app.post('/api/service-requests', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, type, message } = req.body;
  if (!tableNumber || !type) {
    return res.status(400).json({ error: 'tableNumber and type are required' });
  }
  const table = Number(tableNumber);
  const cleanType = String(type).trim();

  // Prevent repeat spam clicks for the same table & request type
  const existingPending = (tenant.serviceRequests || []).find(
    (s) => s.tableNumber === table && s.type === cleanType && s.status === 'pending'
  );
  if (existingPending) {
    return res.status(429).json({
      alreadyPending: true,
      request: existingPending,
      error: 'Request already sent! Staff has been notified for your table.'
    });
  }

  const recentDuplicate = (tenant.serviceRequests || []).find(
    (s) =>
      s.tableNumber === table &&
      s.type === cleanType &&
      Date.now() - new Date(s.createdAt).getTime() < 45000
  );
  if (recentDuplicate) {
    return res.status(429).json({
      alreadyPending: true,
      error: 'Please wait a moment before sending the same request again.'
    });
  }

  const labels = {
    call_waiter: 'Call Waiter (वेटर बुलाया है)',
    clean_table: 'Clean Table (टेबल साफ़ करें)',
    water: 'Water Bottle (पानी की बोतल)',
    extra_plates: 'Extra Plates (एक्स्ट्रा प्लेट)',
    other: 'Other Request'
  };
  const reqObj = {
    id: `SR-${Date.now()}`,
    tableNumber: table,
    type: cleanType,
    label: message || labels[cleanType] || cleanType,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  tenant.serviceRequests.unshift(reqObj);
  saveStore();
  broadcast(tenant.slug, 'service_request', reqObj);
  res.status(201).json(reqObj);
});

app.patch('/api/service-requests/:id/resolve', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const sr = tenant.serviceRequests.find((s) => s.id === req.params.id);
  if (!sr) return res.status(404).json({ error: 'Request not found' });
  sr.status = 'resolved';
  sr.resolvedAt = new Date().toISOString();
  saveStore();
  broadcast(tenant.slug, 'service_resolved', sr);
  res.json(sr);
});

app.post('/api/feedback', (req, res) => {
  const tenant = getTenant(req);
  const { tableNumber, rating, comment = '' } = req.body;
  if (!rating) return res.status(400).json({ error: 'Rating is required' });
  if (!Array.isArray(tenant.feedbacks)) tenant.feedbacks = [];
  const fb = {
    id: `FB-${Date.now()}`,
    tableNumber: Number(tableNumber) || 0,
    rating: Math.min(5, Math.max(1, Number(rating))),
    comment: comment.trim(),
    createdAt: new Date().toISOString()
  };
  tenant.feedbacks.unshift(fb);
  saveStore();
  broadcast(tenant.slug, 'feedback_added', fb);
  res.status(201).json(fb);
});

// Expenses (Daily Kharch / Galla Tracker)
app.post('/api/expenses', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const { title, amount, mode = 'cash', category = 'General' } = req.body || {};
  const cleanTitle = String(title || '').trim();
  const numAmount = Number(amount);
  if (!cleanTitle || !Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid expense title and amount (> 0) are required' });
  }
  if (!Array.isArray(tenant.expenses)) tenant.expenses = [];
  const exp = {
    id: `EXP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    title: cleanTitle,
    amount: Math.round(numAmount),
    mode: mode === 'online' ? 'online' : 'cash',
    category: String(category || 'General').trim() || 'General',
    createdAt: new Date().toISOString()
  };
  tenant.expenses.unshift(exp);
  if (tenant.expenses.length > 500) tenant.expenses = tenant.expenses.slice(0, 500);
  saveStore();
  broadcast(tenant.slug, 'expense_added', exp);
  res.status(201).json(exp);
});

app.delete('/api/expenses/:id', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  if (!Array.isArray(tenant.expenses)) tenant.expenses = [];
  const before = tenant.expenses.length;
  tenant.expenses = tenant.expenses.filter((e) => e.id !== req.params.id);
  if (tenant.expenses.length === before) return res.status(404).json({ error: 'Expense not found' });
  saveStore();
  broadcast(tenant.slug, 'expense_deleted', { id: req.params.id });
  res.json({ ok: true });
});

// Restore Today's Orders/Expenses Snapshot safely only if store restarted empty
app.post('/api/admin/restore-hisab', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const { orders = [], expenses = [] } = req.body || {};
  const existingOrderIds = new Set((tenant.orders || []).map((o) => o.id));
  const existingExpIds = new Set((tenant.expenses || []).map((e) => e.id));
  let restoredOrders = 0;
  let restoredExpenses = 0;

  if (Array.isArray(orders)) {
    for (const o of orders) {
      if (o?.id && !existingOrderIds.has(o.id)) {
        tenant.orders.push(o);
        existingOrderIds.add(o.id);
        restoredOrders += 1;
      }
    }
    tenant.orders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  if (Array.isArray(expenses)) {
    if (!Array.isArray(tenant.expenses)) tenant.expenses = [];
    for (const e of expenses) {
      if (e?.id && !existingExpIds.has(e.id)) {
        tenant.expenses.push(e);
        existingExpIds.add(e.id);
        restoredExpenses += 1;
      }
    }
    tenant.expenses.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  saveStore();
  broadcast(tenant.slug, 'hisab_restored', { restoredOrders, restoredExpenses });
  res.json({ ok: true, restoredOrders, restoredExpenses });
});

// Soft-delete order to Recycle Bin
app.delete('/api/orders/:id', requireStaff(['admin', 'kitchen']), (req, res) => {
  const tenant = getTenant(req);
  const idx = tenant.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Order not found' });
  const [removed] = tenant.orders.splice(idx, 1);
  if (!Array.isArray(tenant.recycleBin)) tenant.recycleBin = [];
  removed.deletedAt = new Date().toISOString();
  tenant.recycleBin.unshift(removed);
  saveStore();
  broadcast(tenant.slug, 'order_deleted', removed);
  res.json({ ok: true, removed });
});

// Restore order from Recycle Bin
app.post('/api/recycle-bin/:id/restore', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  if (!Array.isArray(tenant.recycleBin)) tenant.recycleBin = [];
  const idx = tenant.recycleBin.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item not found in Recycle Bin' });
  const [restored] = tenant.recycleBin.splice(idx, 1);
  delete restored.deletedAt;
  tenant.orders.unshift(restored);
  saveStore();
  broadcast(tenant.slug, 'order_restored', restored);
  res.json({ ok: true, restored });
});

// Permanently delete from Recycle Bin (Admin PIN required!)
app.delete('/api/recycle-bin/:id', requireStaff(['admin']), (req, res) => {
  const tenant = getTenant(req);
  const pin = req.body?.pin || req.query.pin;
  const expected = tenant.hotel.adminPin || '1234';
  if (String(pin) !== String(expected)) {
    return res.status(401).json({ error: 'Invalid Admin PIN! Only Owner can permanently delete.' });
  }
  if (!Array.isArray(tenant.recycleBin)) tenant.recycleBin = [];
  tenant.recycleBin = tenant.recycleBin.filter((o) => o.id !== req.params.id);
  saveStore();
  broadcast(tenant.slug, 'recycle_purged', { id: req.params.id });
  res.json({ ok: true });
});

app.use('/logos', express.static(path.join(__dirname, 'logos')));
app.get('/report', (req, res) => {
  res.sendFile(path.join(__dirname, 'ScanQ_DDLC_Assignment_Vishal_Jain.html'));
});

// Serve production build if present
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error safety middleware (prevents malformed payloads or unexpected exceptions from crashing server)
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  console.error('Express error:', err?.message || err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception kept server alive:', err?.message || err);
});
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection kept server alive:', err?.message || err);
});

app.listen(PORT, () => {
  console.log(`ScanQ SaaS Server running on http://localhost:${PORT}`);

  // Render 15-minute inactivity preventer: Self-ping every 4 minutes
  const targetHost = process.env.RENDER_EXTERNAL_URL || 'https://scanq-g4n8.onrender.com';
  if (targetHost && targetHost.startsWith('https://')) {
    setInterval(() => {
      https.get(`${targetHost}/api/ping`, () => {}).on('error', () => {});
    }, 4 * 60 * 1000);
  }
});
