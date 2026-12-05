import React, { useState, useMemo } from 'react';
import {
  ShoppingCart,
  Bell,
  Sparkles,
  Droplets,
  UserRoundCheck,
  Clock,
  CheckCircle2,
  Receipt,
  Search,
  Plus,
  Minus,
  X,
  ArrowLeft,
  CreditCard,
  Banknote,
  Utensils,
  Printer,
  Home,
  UtensilsCrossed,
  ClipboardList,
  Star,
  Trash2,
  MessageSquarePlus,
  ChefHat,
  Sun,
  Moon,
  LayoutGrid,
  SlidersHorizontal,
  ShoppingBag,
  ChevronRight,
  Flame,
  Languages,
  Zap
} from 'lucide-react';
import { playChime, notifyBrowser, calcDistanceMeters, speakHindiAlert, attachAudioUnlock, captureStrictGPS, useTheme } from '../hooks/useScanQ';
import { validateGeoCheck } from '../utils/geo';
import { QRCodeSVG } from 'qrcode.react';

function safeStorageGet(key, fallback = '') {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet(key, val) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {}
}

function safeStorageRemove(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {}
}

const ORDER_STEPS = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'received', label: 'In Kitchen' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for Delivery' },
  { key: 'delivered', label: 'Delivered' }
];

const DISH_EMOJI = {
  'cat-roti': '🫓',
  'cat-sabzi': '🍛',
  'cat-fastfood': '🍔',
  'cat-drinks': '🥤',
  'cat-dessert': '🍨'
};

function ScanQLogo({ size = 'md' }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`flex items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm ${
          size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
        }`}
      >
        <ChefHat className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
      </div>
      <div className="leading-none">
        <span className="text-lg font-extrabold tracking-tight text-white">
          Scan<span className="text-orange-400">Q</span>
        </span>
        <p className="text-[9px] font-medium text-slate-400">Scan. Order. Enjoy.</p>
      </div>
    </div>
  );
}

const TR = {
  en: {
    hi: 'Hi',
    table: 'Table',
    searchPh: 'Search dishes...',
    veg: 'Veg',
    filter: 'Filter',
    heroTag: 'Fresh',
    heroTitle: 'Crave Fresh Flavors Today!',
    orderNow: 'Order Now',
    allItems: 'All Items',
    all: 'All',
    trendingDeals: 'Trending & Hot Deals',
    popularDishes: 'Popular Dishes',
    viewAll: 'View All',
    directBuy: 'Direct Buy',
    liveOrders: 'Live Orders on Table',
    trackDesc: 'Tap to track kitchen preparation & bill',
    track: 'Track',
    callStaff: 'Call Staff',
    staffDesc: 'Water, cleaning, waiter',
    rateDining: 'Rate Dining',
    rateDesc: 'Share quick feedback',
    home: 'Home',
    menu: 'Menu',
    orders: 'Orders',
    staff: 'Staff',
    review: 'Review',
    viewCart: 'View Cart',
    added: 'item(s) added',
    grabOffer: 'Grab Offer & Order',
    tapDetails: 'Tap for details',
    soldOut: 'Sold out'
  },
  hi: {
    hi: 'नमस्ते',
    table: 'टेबल',
    searchPh: 'अपनी पसंदीदा डिश खोजें...',
    veg: 'शाकाहारी',
    filter: 'फ़िल्टर',
    heroTag: 'ताज़ा',
    heroTitle: 'आज ताज़े स्वाद का आनंद लें!',
    orderNow: 'अभी ऑर्डर करें',
    allItems: 'सभी आइटम',
    all: 'सभी',
    trendingDeals: 'ट्रेंडिंग और हॉट डील्स',
    popularDishes: 'लोकप्रिय डिशेज',
    viewAll: 'सभी देखें',
    directBuy: 'तुरंत खरीदें',
    liveOrders: 'टेबल के लाइव ऑर्डर',
    trackDesc: 'किचन स्टेटस और बिल देखने के लिए टैप करें',
    track: 'ट्रैक करें',
    callStaff: 'स्टाफ बुलाएं',
    staffDesc: 'पानी, सफाई, वेटर',
    rateDining: 'रेटिंग दें',
    rateDesc: 'अपना अनुभव साझा करें',
    home: 'होम',
    menu: 'मेनू',
    orders: 'ऑर्डर',
    staff: 'स्टाफ',
    review: 'रिव्यू',
    viewCart: 'कार्ट देखें',
    added: 'आइटम जोड़े गए',
    grabOffer: 'ऑफर लें और ऑर्डर करें',
    tapDetails: 'डिटेल देखें',
    soldOut: 'उपलब्ध नहीं'
  }
};

export default function CustomerPanel({
  tableNumber,
  tableSig = null,
  slug = 'royal-spice',
  state,
  navigate,
  placeOrder,
  requestTableAccess,
  confirmGpsAndCode,
  verifyTableCode,
  logOutsideAttempt,
  sendServiceRequest,
  submitFeedback,
  lastEvent
}) {
  const [sigValid, setSigValid] = useState(true);
  const { dark, toggleTheme } = useTheme();

  React.useEffect(() => attachAudioUnlock(), []);

  React.useEffect(() => {
    if (!tableSig) {
      setSigValid(true);
    } else {
      fetch(`/api/verify-table?slug=${encodeURIComponent(slug)}&table=${tableNumber}&sig=${encodeURIComponent(tableSig)}`)
        .then((r) => setSigValid(r.ok))
        .catch(() => setSigValid(false));
    }
  }, [slug, tableNumber, tableSig]);
  // Bottom nav tabs: 'home' | 'menu' | 'orders' | 'staff' | 'feedback'
  const [activeTab, setActiveTab] = useState('home');
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [lang, setLang] = useState(() => safeStorageGet('scanq_lang', 'en'));
  const t = TR[lang === 'hi' ? 'hi' : 'en'];
  const toggleLang = () => {
    const next = lang === 'hi' ? 'en' : 'hi';
    setLang(next);
    safeStorageSet('scanq_lang', next);
  };
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [cart, setCart] = useState({});
  const [itemNotes, setItemNotes] = useState({});
  const [selectedDish, setSelectedDish] = useState(null);
  const [dishQty, setDishQty] = useState(1);
  const [dishNote, setDishNote] = useState('');

  const [customerNote, setCustomerNote] = useState('');
  const [spiceLevel, setSpiceLevel] = useState('medium'); // 'low' | 'medium' | 'high'
  const [prepType, setPrepType] = useState('regular'); // 'regular' | 'jain' | 'diet'
  const [selectedQuickNotes, setSelectedQuickNotes] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('online');
  const [utrNumber, setUtrNumber] = useState('');
  const [cartOpen, setCartOpen] = useState(false);

  const [orderFilter, setOrderFilter] = useState('all'); // 'all' | 'active' | 'completed'
  const [justPlacedOrder, setJustPlacedOrder] = useState(null);
  const [billOrder, setBillOrder] = useState(null);

  // Staff Call state + anti-spam cooldown lock
  const [selectedService, setSelectedService] = useState('call_waiter');
  const [otherServiceText, setOtherServiceText] = useState('');
  const [sendingService, setSendingService] = useState(false);
  const [serviceCooldowns, setServiceCooldowns] = useState({});
  const [cooldownNow, setCooldownNow] = useState(() => Date.now());

  // Feedback state
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [geoCheck, setGeoCheck] = useState({
    status: 'checking',
    message: 'Checking your GPS location...',
    subMessage: 'Please tap "Allow" to verify you are inside the restaurant 📍',
    distance: null,
    zone: 'green',
    allowed: 100
  });
  const [sessionToken, setSessionToken] = useState(() => safeStorageGet(`resto_session_${slug}_${tableNumber}`, ''));
  const [guestName, setGuestName] = useState(() => safeStorageGet(`resto_guest_${slug}_${tableNumber}`, ''));
  const [accessStatus, setAccessStatus] = useState('checking'); // 'checking' | 'approved' | 'pending' | 'denied'
  const [accessError, setAccessError] = useState('');
  const [gpsTrackedAfterApprove, setGpsTrackedAfterApprove] = useState(false);
  const [trackingPostApproveGps, setTrackingPostApproveGps] = useState(false);
  const [generatedPasscode, setGeneratedPasscode] = useState('');
  const [codeVerified, setCodeVerified] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [sessionExpiresAt, setSessionExpiresAt] = useState(null);
  const [minutesLeft, setMinutesLeft] = useState(null);
  const [sessionSettledLocked, setSessionSettledLocked] = useState(false);
  const [cartError, setCartError] = useState('');
  const [requestingAccess, setRequestingAccess] = useState(false);
  const coordsRef = React.useRef(null);
  const guestNameRef = React.useRef(guestName);
  guestNameRef.current = guestName;
  const outsideLoggedRef = React.useRef(false);
  const accessRequestedRef = React.useRef(false);
  const postGpsTriggeredRef = React.useRef(false);

  const gfEnabled = state?.hotel?.geoFence?.enabled !== false;
  const gfMode = state?.hotel?.geoFence?.mode || 'circle';
  const gfPolygon = state?.hotel?.geoFence?.polygonPoints || [];
  const gfPolyBuffer = Number(state?.hotel?.geoFence?.polygonBufferMeters) || 15;
  const gfLat = state?.hotel?.geoFence?.lat ?? null;
  const gfLng = state?.hotel?.geoFence?.lng ?? null;
  const gfRadius = Number(state?.hotel?.geoFence?.radiusMeters) || 100;
  const gfMaxAcc = Number(state?.hotel?.geoFence?.maxAccuracyMeters) || 100;

  const deviceId = React.useMemo(() => {
    const existing = safeStorageGet('scanq_device_id', '');
    if (existing) return existing;
    const generated = 'DEV-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    safeStorageSet('scanq_device_id', generated);
    return generated;
  }, []);

  const evaluatePosition = React.useCallback(
    (pos) => {
      if (pos?.coords) {
        coordsRef.current = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 999),
          timestamp: Number(pos.timestamp) || Date.now(),
          capturedAt: Date.now()
        };
      }
      if (!state?.hotel) return;
      if (!gfEnabled) {
        setGeoCheck({ status: 'ok', message: '', subMessage: '', distance: null, allowed: gfRadius, zone: 'green' });
        return;
      }
      if (!coordsRef.current) return;

      const geoRes = validateGeoCheck({
        restaurantLat: gfLat,
        restaurantLng: gfLng,
        radiusMeters: gfRadius,
        maxAccuracyMeters: gfMaxAcc,
        mode: gfMode,
        polygonPoints: gfPolygon,
        polygonBufferMeters: gfPolyBuffer,
        customerLat: coordsRef.current.lat,
        customerLng: coordsRef.current.lng,
        accuracy: coordsRef.current.accuracy,
        locationTimestamp: coordsRef.current.timestamp
      });

      if (!geoRes.ok) {
        if (geoRes.code === 'RESTAURANT_LOCATION_NOT_SET') {
          setGeoCheck({
            status: 'unconfigured',
            distance: null,
            allowed: gfRadius,
            zone: 'out',
            message: geoRes.error
          });
          return;
        }
        if (geoRes.code === 'OUTSIDE_GEOFENCE') {
          setGeoCheck((prev) => {
            if (prev.status === 'blocked' && prev.distance === geoRes.distanceMeters && prev.allowed === geoRes.allowedRadius) {
              return prev;
            }
            return {
              status: 'blocked',
              distance: geoRes.distanceMeters,
              allowed: geoRes.allowedRadius,
              zone: 'out',
              message: `You are not at the restaurant. Ordering is only available inside the restaurant. (${geoRes.distanceMeters}m away; allowed: ${geoRes.allowedRadius}m)`
            };
          });
          if (!outsideLoggedRef.current && logOutsideAttempt) {
            outsideLoggedRef.current = true;
            logOutsideAttempt({
              tableNumber,
              guestName: guestNameRef.current || 'Guest',
              latitude: coordsRef.current.lat,
              longitude: coordsRef.current.lng,
              accuracy: coordsRef.current.accuracy,
              distanceMeters: geoRes.distanceMeters,
              action: 'QR Scan'
            }).catch(() => {});
          }
          return;
        }
        setGeoCheck({
          status: 'timeout',
          distance: null,
          allowed: gfRadius,
          zone: 'out',
          message: geoRes.error
        });
        return;
      }

      outsideLoggedRef.current = false;
      const dist = geoRes.distanceMeters;
      const effectiveAllowed = gfMode === 'polygon' ? (geoRes.allowedRadius || gfPolyBuffer) : gfRadius;
      const zone =
        gfMode === 'polygon'
          ? geoRes.insideExact
            ? 'green'
            : 'yellow'
          : dist <= gfRadius * 0.5
            ? 'green'
            : dist <= gfRadius * 0.8
              ? 'yellow'
              : 'red';
      setGeoCheck((prev) => {
        if (
          prev.status === 'ok' &&
          prev.zone === zone &&
          prev.allowed === effectiveAllowed &&
          prev.distance !== null &&
          Math.abs(prev.distance - dist) < 3
        ) {
          return prev;
        }
        return { status: 'ok', message: '', subMessage: '', distance: dist, allowed: effectiveAllowed, zone };
      });
    },
    [state?.hotel, tableNumber, gfEnabled, gfLat, gfLng, gfRadius, gfMaxAcc, logOutsideAttempt]
  );

  const checkGeoFence = React.useCallback(() => {
    if (!state?.hotel) return;
    if (!gfEnabled) {
      setGeoCheck({ status: 'ok', message: '', subMessage: '', distance: null, zone: 'green', allowed: gfRadius });
      return;
    }
    if (gfLat == null || gfLng == null) {
      setGeoCheck({
        status: 'unconfigured',
        distance: null,
        allowed: gfRadius,
        zone: 'out',
        message: 'Restaurant GPS location is not pinned yet. Ask restaurant staff to set location in Admin Settings.'
      });
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoCheck({
        status: 'permission_denied',
        message: 'GPS is not supported or blocked on this browser. Please allow Location to order.',
        distance: null,
        zone: 'out',
        allowed: gfRadius
      });
      return;
    }

    setGeoCheck((prev) =>
      prev.status === 'ok'
        ? prev
        : {
            status: 'checking',
            message: 'Verifying live high-accuracy GPS location...',
            subMessage: 'Please tap "Allow" if your browser asks for Location Permission 📍',
            distance: null,
            zone: 'green',
            allowed: gfRadius
          }
    );

    captureStrictGPS({ timeoutMs: 6000, maxAccuracyMeters: gfMaxAcc })
      .then((fix) => {
        evaluatePosition({
          coords: { latitude: fix.lat, longitude: fix.lng, accuracy: fix.accuracy },
          timestamp: fix.timestamp
        });
      })
      .catch((err) => {
        if (err?.code === 'PERMISSION_DENIED' || String(err?.message || '').toLowerCase().includes('denied')) {
          setGeoCheck({
            status: 'permission_denied',
            distance: null,
            allowed: gfRadius,
            zone: 'out',
            message: 'Location permission was denied. Please allow Precise GPS Location in your browser to order.'
          });
        } else {
          setGeoCheck({
            status: 'timeout',
            distance: null,
            allowed: gfRadius,
            zone: 'out',
            message: err?.message || 'Could not get accurate GPS fix. Please enable Precise Location and tap Retry.'
          });
        }
      });
  }, [state?.hotel, gfEnabled, gfLat, gfLng, gfRadius, gfMaxAcc, evaluatePosition]);

  React.useEffect(() => {
    checkGeoFence();
    if (!gfEnabled || typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => evaluatePosition(pos),
      (err) => {
        if (err?.code === 1) {
          setGeoCheck({
            status: 'permission_denied',
            distance: null,
            allowed: gfRadius,
            zone: 'out',
            message: 'Location permission was denied. Please allow Precise GPS Location to continue.'
          });
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [gfEnabled, gfRadius, checkGeoFence, evaluatePosition]);

  const requestAccessNow = React.useCallback(
    async (forceNew = false, customName = null) => {
      if (!state?.hotel || geoCheck.status !== 'ok') return;
      if (!requestTableAccess) {
        setAccessStatus('approved');
        return;
      }
      setRequestingAccess(true);
      setAccessError('');
      try {
        const finalName = (customName ?? guestName) || 'Guest';
        const res = await requestTableAccess({
          tableNumber,
          guestName: finalName,
          latitude: coordsRef.current?.lat ?? null,
          longitude: coordsRef.current?.lng ?? null,
          accuracy: coordsRef.current?.accuracy ?? null,
          locationTimestamp: coordsRef.current?.timestamp ?? Date.now(),
          deviceId,
          existingToken: forceNew ? undefined : sessionToken || undefined
        });
        if (res?.sessionToken) {
          safeStorageSet(`resto_session_${slug}_${tableNumber}`, res.sessionToken);
          setSessionToken(res.sessionToken);
        }
        if (res?.guestName) {
          safeStorageSet(`resto_guest_${slug}_${tableNumber}`, res.guestName);
          setGuestName(res.guestName);
        }
        if (res?.gpsVerifiedOnApprove) setGpsTrackedAfterApprove(true);
        if (res?.passcode) setGeneratedPasscode(res.passcode);
        if (res?.codeVerified) setCodeVerified(true);
        if (res?.expiresAt) setSessionExpiresAt(res.expiresAt);
        setSessionSettledLocked(false);
        if (res?.familyAutoJoined) {
          setActiveTab('home');
          setToast({
            title: 'Table Already Active 👨‍👩‍👧‍👦',
            message: 'Same table session unlocked automatically — start ordering!',
            tone: 'emerald'
          });
        }
        setAccessStatus(res?.status || 'approved');
      } catch (err) {
        if (err.data?.outsideFence) {
          setGeoCheck({
            status: 'blocked',
            distance: err.data.distanceMeters,
            allowed: err.data.allowedRadius || 100,
            zone: 'out',
            message: err.message
          });
        } else if (err.data?.gpsRequired) {
          setGeoCheck((g) => ({ ...g, status: 'permission_denied', message: err.message }));
        } else if (err.data?.denied) {
          setAccessStatus('denied');
          setAccessError(err.message);
        } else {
          setAccessError(err.message);
        }
      } finally {
        setRequestingAccess(false);
      }
    },
    [state?.hotel, geoCheck.status, requestTableAccess, tableNumber, guestName, sessionToken, slug]
  );

  // Request Table Lock approval once GPS check passes
  React.useEffect(() => {
    if (!state?.hotel || geoCheck.status !== 'ok') return;
    if (state.hotel.tableLockEnabled === false) {
      if (!accessRequestedRef.current) {
        accessRequestedRef.current = true;
        requestAccessNow(false);
      }
      return;
    }
    if (!accessRequestedRef.current) {
      accessRequestedRef.current = true;
      requestAccessNow(false);
    }
  }, [state?.hotel, geoCheck.status, requestAccessNow]);

  // Poll & watch SSE while waiting for Admin Approval (or Denied -> Released reset)
  React.useEffect(() => {
    if (accessStatus !== 'pending' && accessStatus !== 'denied' && !(accessStatus === 'approved' && !gpsTrackedAfterApprove)) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/table/access-status?slug=${encodeURIComponent(slug)}&table=${tableNumber}&token=${encodeURIComponent(sessionToken || '')}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'approved') {
            if (data.sessionToken) {
              safeStorageSet(`resto_session_${slug}_${tableNumber}`, data.sessionToken);
              setSessionToken(data.sessionToken);
            }
            setAccessStatus('approved');
            if (data.gpsVerifiedOnApprove) setGpsTrackedAfterApprove(true);
            if (data.passcode) setGeneratedPasscode(data.passcode);
            if (data.codeVerified) setCodeVerified(true);
            if (data.expiresAt) setSessionExpiresAt(data.expiresAt);
            if (accessStatus === 'pending') playChime('success');
          } else if (data.status === 'denied') {
            setAccessStatus('denied');
          } else if (data.status === 'none' && accessStatus === 'denied') {
            // Admin cleared table; let guest re-request
            accessRequestedRef.current = false;
            safeStorageRemove(`resto_session_${slug}_${tableNumber}`);
            setSessionToken('');
            setAccessStatus('checking');
          }
        }
      } catch {}
    }, 1500);
    return () => clearInterval(poll);
  }, [accessStatus, gpsTrackedAfterApprove, slug, tableNumber, sessionToken]);

  // Real-time SSE notifications
  React.useEffect(() => {
    if (!lastEvent) return;
    const { type, payload } = lastEvent;
    if (type === 'order_updated' && payload?.tableNumber === tableNumber) {
      playChime('alert');
      const etaText = payload.etaMinutes ? ` (ETA: ~${payload.etaMinutes} min)` : '';
      const statusText = String(payload.orderStatus || 'updated').toUpperCase();
      const msg = `Order ${payload.id || ''}: ${statusText}${etaText}`;
      setToast({ title: 'Kitchen Live Update', message: msg, tone: 'orange' });
      notifyBrowser('ScanQ Order Update', msg);
    } else if (type === 'payment_confirmed') {
      const match =
        payload?.tableNumber === tableNumber ||
        (Array.isArray(payload?.updated) && payload.updated.some((o) => o.tableNumber === tableNumber));
      if (match) {
        playChime('success');
        const msg = 'Payment confirmed by Counter! Your Digital Bill is ready.';
        setToast({ title: 'Payment Confirmed 🟢', message: msg, tone: 'emerald' });
        notifyBrowser('ScanQ Bill Ready', msg);
      }
    } else if (type === 'service_resolved' && payload?.tableNumber === tableNumber) {
      playChime('success');
      if (payload?.type) {
        setServiceCooldowns((prev) => {
          const next = { ...prev };
          delete next[payload.type];
          return next;
        });
      }
      setToast({
        title: 'Staff Update',
        message: `Your request (${payload.label || 'Service'}) has been attended!`,
        tone: 'emerald'
      });
    } else if (type === 'table_access_decided' && payload?.tableNumber === tableNumber) {
      if (payload.status === 'approved') {
        if (payload.sessionToken) {
          safeStorageSet(`resto_session_${slug}_${tableNumber}`, payload.sessionToken);
          setSessionToken(payload.sessionToken);
        }
        if (payload.passcode) setGeneratedPasscode(payload.passcode);
        setAccessStatus('approved');
        playChime('success');
      } else if (payload.status === 'denied') {
        setAccessStatus('denied');
      }
    } else if (type === 'table_released' && payload?.tableNumber === tableNumber) {
      safeStorageRemove(`resto_session_${slug}_${tableNumber}`);
      setSessionToken('');
      setSessionExpiresAt(null);
      setMinutesLeft(null);
      setGpsTrackedAfterApprove(false);
      setGeneratedPasscode('');
      setCodeInput('');
      accessRequestedRef.current = false;
      postGpsTriggeredRef.current = false;
      if (payload?.settled) {
        // Bill paid & Green! Keep Paid Bill viewable on Orders tab, while locking table for any new ordering
        setSessionSettledLocked(true);
        setCartOpen(false);
      } else {
        setCodeVerified(false);
        if (payload?.blocked) {
          setAccessStatus('denied');
        } else {
          setAccessStatus('checking');
        }
      }
    }
  }, [lastEvent, tableNumber, slug]);

  // Keep local access status reactive to synced server state
  React.useEffect(() => {
    if (!state) return;
    const ses = state.tableSessions?.[tableNumber];
    const app = state.tableApprovals?.[tableNumber];
    if (ses?.status === 'occupied' && (ses.codeVerified || !sessionToken || ses?.token === sessionToken)) {
      if (ses.token && ses.token !== sessionToken) {
        safeStorageSet(`resto_session_${slug}_${tableNumber}`, ses.token);
        setSessionToken(ses.token);
      }
      setAccessStatus('approved');
      setSessionSettledLocked(false);
      if (ses.gpsVerifiedOnApprove) setGpsTrackedAfterApprove(true);
      if (ses.passcode) setGeneratedPasscode(ses.passcode);
      if (ses.codeVerified) setCodeVerified(true);
      if (ses.expiresAt) setSessionExpiresAt(ses.expiresAt);
    } else if (app && (!sessionToken || app.token === sessionToken)) {
      if (app.status === 'approved') setAccessStatus('approved');
      else if (app.status === 'denied') setAccessStatus('denied');
      else if (app.status === 'pending') setAccessStatus('pending');
    }
  }, [state, tableNumber, sessionToken, slug]);

  // Auto-countdown timer: re-lock table as soon as dining window ends
  React.useEffect(() => {
    if (!sessionExpiresAt) {
      setMinutesLeft(null);
      return;
    }
    const tick = () => {
      const diff = sessionExpiresAt - Date.now();
      if (diff <= 0) {
        setMinutesLeft(0);
        safeStorageRemove(`resto_session_${slug}_${tableNumber}`);
        setSessionToken('');
        setSessionExpiresAt(null);
        setGpsTrackedAfterApprove(false);
        setGeneratedPasscode('');
        setCodeVerified(false);
        accessRequestedRef.current = false;
        postGpsTriggeredRef.current = false;
        setAccessStatus('checking');
      } else {
        setMinutesLeft(Math.ceil(diff / 60000));
      }
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [sessionExpiresAt, slug, tableNumber]);

  // Step 2 -> Step 3: When Admin approves, immediately track live GPS & generate Random Code Box
  const runPostApproveGpsTrack = React.useCallback(async () => {
    const activeToken =
      sessionToken ||
      state?.tableSessions?.[tableNumber]?.token ||
      safeStorageGet(`resto_session_${slug}_${tableNumber}`, '');
    if (!confirmGpsAndCode) return;
    if (!activeToken) {
      setCodeError('Syncing session approval... please tap again in a second.');
      return;
    }
    if (activeToken !== sessionToken) {
      safeStorageSet(`resto_session_${slug}_${tableNumber}`, activeToken);
      setSessionToken(activeToken);
    }
    setTrackingPostApproveGps(true);
    setCodeError('');
    try {
      let lat = coordsRef.current?.lat ?? null;
      let lng = coordsRef.current?.lng ?? null;
      let accuracy = coordsRef.current?.accuracy ?? null;
      let locationTimestamp = coordsRef.current?.timestamp ?? null;

      const isFreshCachedFix =
        coordsRef.current?.lat != null &&
        coordsRef.current?.timestamp &&
        Date.now() - coordsRef.current.timestamp < 45000;

      if (!isFreshCachedFix && gfEnabled) {
        const fix = await captureStrictGPS({ timeoutMs: 5500, maxAccuracyMeters: gfMaxAcc });
        lat = fix.lat;
        lng = fix.lng;
        accuracy = fix.accuracy;
        locationTimestamp = fix.timestamp;
        coordsRef.current = { lat, lng, accuracy, timestamp: fix.timestamp, capturedAt: Date.now() };
      }

      const res = await confirmGpsAndCode({
        tableNumber,
        sessionToken: activeToken,
        latitude: lat,
        longitude: lng,
        accuracy,
        locationTimestamp: locationTimestamp ?? Date.now()
      });
      if (res?.distanceMeters != null) {
        setGeoCheck((g) => ({ ...g, distance: res.distanceMeters }));
      }
      if (res?.passcode) {
        setGeneratedPasscode(res.passcode);
      }
      if (res?.codeVerified) {
        setCodeVerified(true);
      }
      setGpsTrackedAfterApprove(true);
    } catch (err) {
      if (err.data?.outsideFence) {
        setGeoCheck({
          status: 'blocked',
          distance: err.data.distanceMeters,
          allowed: err.data.allowedRadius || 100,
          zone: 'out',
          message: err.message
        });
      } else if (err.data?.gpsRequired && gfLat != null && gfLng != null) {
        setGeoCheck((g) => ({ ...g, status: 'permission_denied', message: err.message }));
      } else {
        setCodeError(err.message);
      }
    } finally {
      setTrackingPostApproveGps(false);
    }
  }, [confirmGpsAndCode, sessionToken, state?.tableSessions, tableNumber, slug, gfEnabled, gfLat, gfLng]);

  React.useEffect(() => {
    const activeToken =
      sessionToken ||
      state?.tableSessions?.[tableNumber]?.token ||
      safeStorageGet(`resto_session_${slug}_${tableNumber}`, '');
    if (accessStatus === 'approved' && !gpsTrackedAfterApprove && !postGpsTriggeredRef.current && activeToken) {
      postGpsTriggeredRef.current = true;
      runPostApproveGpsTrack();
    }
  }, [accessStatus, gpsTrackedAfterApprove, sessionToken, state?.tableSessions, tableNumber, slug, runPostApproveGpsTrack]);

  // Cooldown ticker for Call Staff buttons (updates 1s only while a cooldown is active)
  React.useEffect(() => {
    const hasActiveCooldown = Object.values(serviceCooldowns).some((until) => until > Date.now());
    if (!hasActiveCooldown) return;
    const t = setInterval(() => setCooldownNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [serviceCooldowns]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const hotel = state?.hotel || {
    name: 'Royal Spice Kitchen & Lounge',
    tagline: 'Great Food. Great Mood.',
    currency: '₹',
    gstPercent: 5
  };
  const categories = state?.categories || [];
  const menu = state?.menu || [];

  const tableOrders = useMemo(
    () => (state?.orders || []).filter((o) => o.tableNumber === tableNumber),
    [state?.orders, tableNumber]
  );

  const pendingTableRequests = useMemo(
    () => (state?.serviceRequests || []).filter((s) => s.tableNumber === tableNumber && s.status === 'pending'),
    [state?.serviceRequests, tableNumber]
  );

  const getServiceLockInfo = (type) => {
    if (type === 'extra_food') return { locked: false, secondsLeft: 0, isPending: false };
    const isPending = pendingTableRequests.some((s) => s.type === type);
    const until = serviceCooldowns[type] || 0;
    const secondsLeft = until > cooldownNow ? Math.ceil((until - cooldownNow) / 1000) : 0;
    return {
      locked: isPending || secondsLeft > 0,
      secondsLeft,
      isPending
    };
  };

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'active') return tableOrders.filter((o) => o.orderStatus !== 'delivered');
    if (orderFilter === 'completed') return tableOrders.filter((o) => o.orderStatus === 'delivered');
    return tableOrders;
  }, [tableOrders, orderFilter]);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (vegOnly && !item.veg) return false;
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [menu, activeCategory, search, vegOnly]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = menu.find((m) => m.id === id);
        return item ? { ...item, qty, note: itemNotes[id] || '' } : null;
      })
      .filter(Boolean);
  }, [cart, menu, itemNotes]);

  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const subtotal = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const gstAmount = Math.round((subtotal * (hotel.gstPercent || 0)) / 100);
  const grandTotal = subtotal + gstAmount;

  const updateQty = (id, delta) => {
    setCart((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta)
    }));
  };

  const openDishDetail = (item) => {
    setSelectedDish(item);
    setDishQty(cart[item.id] || 1);
    setDishNote(itemNotes[item.id] || '');
  };

  const addDishFromDetail = () => {
    if (!selectedDish) return;
    setCart((prev) => ({ ...prev, [selectedDish.id]: dishQty }));
    if (dishNote.trim()) {
      setItemNotes((prev) => ({ ...prev, [selectedDish.id]: dishNote.trim() }));
    }
    setSelectedDish(null);
    playChime('success');
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    setCartError('');
    try {
      let customerLat = null;
      let customerLng = null;
      let customerAccuracy = null;
      let locationTimestamp = Date.now();

      if (gfEnabled) {
        // STEP 3: Reuse continuous live watchPosition fix if <20s fresh & accurate, else capture fresh GPS immediately
        const liveRef = coordsRef.current;
        const hasFreshLiveFix =
          liveRef?.lat != null &&
          liveRef?.lng != null &&
          liveRef?.timestamp &&
          Date.now() - liveRef.timestamp < 20000 &&
          Number(liveRef.accuracy) > 0 &&
          Number(liveRef.accuracy) <= gfMaxAcc;

        if (hasFreshLiveFix) {
          customerLat = liveRef.lat;
          customerLng = liveRef.lng;
          customerAccuracy = liveRef.accuracy;
          locationTimestamp = liveRef.timestamp;
        } else {
          const fix = await captureStrictGPS({ timeoutMs: 5500, maxAccuracyMeters: gfMaxAcc });
          customerLat = fix.lat;
          customerLng = fix.lng;
          customerAccuracy = fix.accuracy;
          locationTimestamp = fix.timestamp || Date.now();
          coordsRef.current = {
            lat: fix.lat,
            lng: fix.lng,
            accuracy: fix.accuracy,
            timestamp: locationTimestamp,
            capturedAt: Date.now()
          };
        }

        const localGeo = validateGeoCheck({
          restaurantLat: gfLat,
          restaurantLng: gfLng,
          radiusMeters: gfRadius,
          maxAccuracyMeters: gfMaxAcc,
          mode: gfMode,
          polygonPoints: gfPolygon,
          polygonBufferMeters: gfPolyBuffer,
          customerLat,
          customerLng,
          accuracy: customerAccuracy,
          locationTimestamp
        });
        if (!localGeo.ok) {
          if (localGeo.outsideFence) {
            setCartOpen(false);
            setGeoCheck({
              status: 'blocked',
              distance: localGeo.distanceMeters,
              allowed: localGeo.allowedRadius,
              zone: 'out',
              message: localGeo.error
            });
          }
          throw new Error(localGeo.error);
        }
      }

      const quickNoteText = selectedQuickNotes.join(', ');
      const combinedNotes = [
        customerNote.trim(),
        quickNoteText,
        ...cartItems.filter((i) => i.note).map((i) => `${i.name}: ${i.note}`)
      ]
        .filter(Boolean)
        .join(' | ');

      setCartError('');
      const order = await placeOrder({
        tableNumber,
        tableSig,
        items: cartItems.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          qty: i.qty,
          spiceLevel: spiceLevel,
          prepType: prepType,
          note: i.note || ''
        })),
        paymentMethod,
        utrNumber: paymentMethod === 'online' ? utrNumber.trim() : '',
        customerNote: combinedNotes,
        spiceLevel,
        prepType,
        cookingNotes: quickNoteText,
        customerLat,
        customerLng,
        customerAccuracy,
        locationTimestamp,
        deviceId,
        sessionToken: sessionToken || safeStorageGet(`resto_session_${slug}_${tableNumber}`, undefined)
      });

      if (order?.sessionToken) {
        safeStorageSet(`resto_session_${slug}_${tableNumber}`, order.sessionToken);
        setSessionToken(order.sessionToken);
      }
      setCartError('');

      setCart({});
      setItemNotes({});
      setSelectedQuickNotes([]);
      setCustomerNote('');
      setUtrNumber('');
      setCartOpen(false);
      setJustPlacedOrder(order);
      setActiveTab('orders');
      playChime('success');
      speakHindiAlert('customer_order_placed', { tableNumber });

      if (order.billGenerated) {
        setToast({
          title: 'Payment Successful 🟢',
          message: `Order ${order.id} placed & Digital Bill ready!`,
          tone: 'emerald'
        });
      } else {
        setToast({
          title: 'Order Placed!',
          message: `Order ${order.id} sent to kitchen.`,
          tone: 'orange'
        });
      }
    } catch (e) {
      if (e.data?.outsideFence) {
        setCartOpen(false);
        setGeoCheck({
          status: 'blocked',
          distance: e.data.distanceMeters,
          allowed: e.data.allowedRadius || 100,
          zone: 'out',
          message: e.message
        });
      } else if (e.data?.tableLocked) {
        setCartOpen(false);
        setAccessStatus('pending');
      } else if (e.data?.requiresCodeVerification) {
        setCartOpen(false);
        setCodeVerified(false);
      }
      setCartError(e.message || 'Could not place order. Please try again.');
      setToast({ title: 'Error', message: e.message, tone: 'red' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendStaffRequest = async () => {
    if (selectedService === 'extra_food') {
      setActiveTab('menu');
      return;
    }
    const lockInfo = getServiceLockInfo(selectedService);
    if (sendingService || lockInfo.locked) return;
    setSendingService(true);
    try {
      await sendServiceRequest({
        tableNumber,
        type: selectedService,
        message: selectedService === 'other' && otherServiceText.trim() ? otherServiceText.trim() : undefined
      });
      setServiceCooldowns((prev) => ({ ...prev, [selectedService]: Date.now() + 60000 }));
      setCooldownNow(Date.now());
      setOtherServiceText('');
      playChime('success');
      setToast({
        title: 'Request Sent to Staff! ✓',
        message: `Table #${tableNumber} request received. Staff will attend shortly.`,
        tone: 'emerald'
      });
    } catch (e) {
      if (e.data?.alreadyPending) {
        setServiceCooldowns((prev) => ({ ...prev, [selectedService]: Date.now() + 45000 }));
        setCooldownNow(Date.now());
      }
      setToast({ title: e.data?.alreadyPending ? 'Already Requested' : 'Error', message: e.message, tone: e.data?.alreadyPending ? 'orange' : 'red' });
    } finally {
      setSendingService(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    try {
      await submitFeedback({
        tableNumber,
        rating,
        comment: feedbackComment
      });
      setFeedbackSent(true);
      setFeedbackComment('');
      playChime('success');
      setToast({ title: 'Thank You!', message: 'Your feedback helps us improve.', tone: 'emerald' });
    } catch (err) {
      setToast({ title: 'Error', message: err.message, tone: 'red' });
    }
  };

  const enableNotifications = async () => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && typeof Notification.requestPermission === 'function') {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          setToast({ title: 'Notifications Enabled', message: 'You will get live kitchen alerts!', tone: 'emerald' });
          return;
        }
      }
      setToast({ title: 'Sound Alerts Active 🔔', message: 'You will hear live updates on this screen.', tone: 'orange' });
    } catch {
      setToast({ title: 'Live Alerts Active', message: 'Watch this page for instant kitchen updates.', tone: 'orange' });
    }
  };

  if (!sigValid) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">🔒</div>
        <h1 className="mt-4 text-xl font-extrabold text-red-400">Invalid or Tampered QR URL!</h1>
        <p className="mt-2 text-xs text-slate-300">
          URL editing is blocked for security. Please scan the official QR code placed on your table.
        </p>
      </div>
    );
  }

  if (state?.subscription && (state.subscription.status !== 'active' || state.isServiceActive === false)) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">⏸️</div>
        <h1 className="mt-4 text-xl font-extrabold text-white">{hotel.name}</h1>
        <p className="mt-2 rounded-full bg-red-500/20 px-4 py-1 text-xs font-bold text-red-300">
          QR Ordering Paused / Under Maintenance
        </p>
        <p className="mt-3 text-xs text-slate-400">
          This restaurant&apos;s ScanQ service is currently paused. Please order directly at the counter.
        </p>
      </div>
    );
  }

  if (geoCheck.status === 'checking') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/20 text-3xl animate-pulse">📍</div>
        <h1 className="mt-4 text-lg font-extrabold">{hotel.name}</h1>
        <p className="mt-1 text-xs font-bold text-orange-400">Table #{tableNumber}</p>
        <p className="mt-2 text-xs text-slate-300">{geoCheck.message}</p>
        {geoCheck.subMessage && (
          <p className="mt-1 text-[11px] font-semibold text-orange-300">{geoCheck.subMessage}</p>
        )}
        <button
          onClick={checkGeoFence}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          Allow GPS Location 📍
        </button>
      </div>
    );
  }

  if (geoCheck.status === 'permission_denied') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-3xl">🔒</div>
        <h1 className="mt-4 text-xl font-extrabold text-amber-400">GPS Location Required</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        <p className="mt-2 text-xs text-slate-300">
          ऑर्डर करने के लिए कृपया अपने फ़ोन का Location (GPS) Allow करें — बिना Location के ऑर्डर नहीं होगा।
        </p>
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 text-left text-xs text-slate-300">
          <p className="font-bold text-white">How to allow location in browser:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px]">
            <li>Tap the <strong>🔒 Lock</strong> or <strong>Settings</strong> icon in the address bar.</li>
            <li>Tap <strong>Permissions → Location → Allow</strong>.</li>
            <li>Then tap the orange Retry button below.</li>
          </ol>
        </div>
        <button
          onClick={checkGeoFence}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          I Allowed Location • Try Again 🔄
        </button>
      </div>
    );
  }

  if (geoCheck.status === 'timeout') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/20 text-3xl">📡</div>
        <h1 className="mt-4 text-xl font-extrabold text-white">GPS Signal Required</h1>
        <p className="mt-1 text-sm font-bold text-slate-300">{hotel.name} • Table #{tableNumber}</p>
        <p className="mt-3 text-xs text-slate-300 leading-relaxed max-w-xs">
          {geoCheck.message || "Please turn ON your phone's Precise Location / GPS and tap Retry below to open the menu."}
        </p>
        <button
          onClick={checkGeoFence}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          Retry GPS Location 🔄
        </button>
      </div>
    );
  }

  if (geoCheck.status === 'unconfigured') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-3xl">📍</div>
        <h1 className="mt-4 text-xl font-extrabold text-amber-400">Restaurant Location Not Set</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        <p className="mt-3 text-xs text-slate-300 leading-relaxed">{geoCheck.message}</p>
        <button
          onClick={checkGeoFence}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          Recheck GPS Boundary 🔄
        </button>
      </div>
    );
  }

  if (geoCheck.status === 'blocked') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">🚫</div>
        <h1 className="mt-4 text-2xl font-extrabold text-red-400">Outside Restaurant Boundary</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        <p className="mt-2 rounded-full bg-red-500/20 px-4 py-1 text-xs font-bold text-red-300">
          Blocked • You are {geoCheck.distance}m away (Allowed: {geoCheck.allowed}m)
        </p>
        <p className="mt-3 text-xs font-bold text-slate-200 leading-relaxed">
          You are not at the restaurant. Ordering is only available inside the restaurant.
        </p>
        <p className="mt-2 text-[11px] text-amber-300/90">
          ℹ️ Your attempt coordinates, accuracy, date &amp; time have been logged for restaurant security.
        </p>
        <button
          onClick={checkGeoFence}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          Check My Location Again 🔄
        </button>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/20 text-3xl animate-pulse">🍽️</div>
        <h1 className="mt-4 text-lg font-extrabold">ScanQ Loading...</h1>
        <p className="mt-1 text-xs text-slate-400">Connecting to Table #{tableNumber}...</p>
      </div>
    );
  }

  if (accessStatus === 'denied') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">⛔</div>
        <h1 className="mt-4 text-xl font-extrabold text-red-400">Table Access Denied</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200 leading-relaxed">
          {accessError || 'Restaurant Counter ne aapka Table QR scan request deny kar diya hai. Agar aap table par baithe hain to counter staff ko batayein.'}
        </div>
        <button
          onClick={() => {
            safeStorageRemove(`resto_session_${slug}_${tableNumber}`);
            setSessionToken('');
            setAccessError('');
            accessRequestedRef.current = true;
            setAccessStatus('checking');
            requestAccessNow(true);
          }}
          className="mt-5 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
        >
          Request Counter Again 🔄
        </button>
      </div>
    );
  }

  if (accessStatus === 'pending' || (state?.hotel?.tableLockEnabled !== false && accessStatus === 'checking')) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/20 text-3xl animate-pulse">🔐</div>
        <h1 className="mt-4 text-xl font-extrabold text-orange-400">
          {requestingAccess ? 'Sending Request...' : 'Waiting for Restaurant Approval'}
        </h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        {geoCheck.distance != null && (
          <span className="mt-2 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-[11px] font-bold text-emerald-300">
            📍 GPS Verified ({geoCheck.distance}m inside restaurant)
          </span>
        )}
        <p className="mt-3 text-xs text-slate-300 leading-relaxed max-w-xs">
          Aapka scan notification Admin Counter par bhej diya gaya hai. Staff approve karte hi menu automatically khul jayega!
        </p>

        <div className="mt-5 w-full max-w-xs space-y-2.5">
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Your Name (Optional, e.g. Rahul)"
            className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center text-xs font-bold text-white placeholder-slate-400 focus:border-orange-500 focus:outline-none"
          />
          <button
            onClick={() => requestAccessNow(false, guestName)}
            disabled={requestingAccess}
            className="w-full rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {requestingAccess ? 'Sending...' : 'Notify Counter Again 🔔'}
          </button>
        </div>
      </div>
    );
  }

  if (accessStatus === 'approved' && !gpsTrackedAfterApprove) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-3xl animate-pulse">📡</div>
        <h1 className="mt-4 text-xl font-extrabold text-emerald-400">Approved! Tracking Live GPS...</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        <p className="mt-2 text-xs text-slate-300 leading-relaxed max-w-xs">
          {trackingPostApproveGps
            ? 'GPS track ho raha hai — verify hote hi screen par random code generate ho jayega...'
            : codeError || 'Tap below to verify GPS and generate your ordering code.'}
        </p>
        <button
          onClick={runPostApproveGpsTrack}
          disabled={trackingPostApproveGps}
          className="mt-6 rounded-full bg-orange-500 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
        >
          {trackingPostApproveGps ? 'Tracking GPS...' : 'Track GPS & Generate Code 📍'}
        </button>
      </div>
    );
  }

  if (accessStatus === 'approved' && gpsTrackedAfterApprove && !codeVerified) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-3xl">🎯</div>
        <h1 className="mt-4 text-xl font-extrabold text-emerald-400">GPS Tracked &amp; Approved!</h1>
        <p className="mt-1 text-sm font-bold text-white">{hotel.name} • Table #{tableNumber}</p>
        {geoCheck.distance != null && (
          <span className="mt-2 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-[11px] font-bold text-emerald-300">
            📍 Live GPS Tracked ({geoCheck.distance}m inside restaurant)
          </span>
        )}

        {/* Random Code Box Generated Right on Screen After GPS Tracking */}
        <div className="mt-5 w-full max-w-xs rounded-3xl border-2 border-orange-500/60 bg-white/10 p-4 shadow-xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
            🎲 Random Verification Code
          </p>
          <div className="mt-2 rounded-2xl bg-black/50 py-3 px-4 font-mono text-3xl font-black tracking-[0.45em] text-orange-400 border border-white/10">
            {generatedPasscode || '----'}
          </div>
          <p className="mt-2 text-[11px] text-slate-300">
            👆 Upar box me dikh raha 4-digit code apne haath se neeche box me fill karein:
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (codeInput.trim().length < 4 || verifyingCode) return;
            setVerifyingCode(true);
            setCodeError('');
            try {
              const activeToken =
                sessionToken ||
                state?.tableSessions?.[tableNumber]?.token ||
                safeStorageGet(`resto_session_${slug}_${tableNumber}`, '');
              const vRes = await verifyTableCode({
                tableNumber,
                sessionToken: activeToken,
                code: codeInput.trim()
              });
              if (vRes?.sessionToken) {
                safeStorageSet(`resto_session_${slug}_${tableNumber}`, vRes.sessionToken);
                setSessionToken(vRes.sessionToken);
              }
              if (vRes?.expiresAt) setSessionExpiresAt(vRes.expiresAt);
              setSessionSettledLocked(false);
              setCodeVerified(true);
              setActiveTab('home');
              playChime('success');
            } catch (err) {
              setCodeError(err.message || 'Wrong code!');
            } finally {
              setVerifyingCode(false);
            }
          }}
          className="mt-4 w-full max-w-xs space-y-3"
        >
          <input
            type="tel"
            maxLength={4}
            inputMode="numeric"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.replace(/\D/g, ''));
              if (codeError) setCodeError('');
            }}
            placeholder="Enter 4-Digit Code"
            className="w-full rounded-2xl border border-orange-500/40 bg-white px-4 py-3 text-center font-mono text-xl font-black tracking-[0.4em] text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:outline-none"
          />
          {codeError && (
            <p className="rounded-xl bg-red-500/20 border border-red-500/40 px-3 py-2 text-xs font-bold text-red-300">
              ❌ {codeError}
            </p>
          )}
          <button
            type="submit"
            disabled={verifyingCode || codeInput.trim().length < 4}
            className="w-full rounded-full bg-orange-500 py-3 text-xs font-extrabold text-white shadow-lg hover:bg-orange-600 disabled:opacity-50"
          >
            {verifyingCode ? 'Verifying Code...' : '✅ Verify Code & Open Menu →'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#FAF6F1] pb-28 text-slate-900 shadow-2xl dark:bg-[#0D0D11] dark:text-slate-100 transition-colors">
      <div className="sticky top-0 z-30">
        {/* Settled / Green Bill Banner: Keeps Paid Bill viewable while QR is Re-Locked */}
        {sessionSettledLocked && (
          <div className="flex items-center justify-between gap-2 bg-emerald-700 px-3.5 py-2 text-white shadow-md">
            <div className="text-[11px] font-bold">
              🟢 Bill Paid &amp; Table Re-Locked! Scan QR again for a fresh order.
            </div>
            <button
              type="button"
              onClick={() => {
                setSessionSettledLocked(false);
                setCodeVerified(false);
                accessRequestedRef.current = true;
                postGpsTriggeredRef.current = false;
                setAccessStatus('checking');
                requestAccessNow(true);
              }}
              className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-black text-emerald-800"
            >
              🔒 New Order
            </button>
          </div>
        )}
        {/* Clean Editorial Header */}
        <header className="bg-[#FAF6F1]/95 backdrop-blur-md px-4 pb-3 pt-3.5 text-slate-900 border-b border-slate-200/70 dark:bg-[#0D0D11]/95 dark:text-white dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeTab !== 'home' ? (
                <button
                  onClick={() => setActiveTab('home')}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200"
                  title="Back to Table Home"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-orange-600 shadow-2xs dark:border-white/10 dark:bg-[#17171D] dark:text-orange-400">
                  <ChefHat className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {t.hi}, {guestName || 'Guest'} 👋 • {t.table} #{tableNumber}
                  {minutesLeft != null && !sessionSettledLocked ? ` (${minutesLeft}m)` : ''}
                </p>
                <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {hotel.name}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={toggleLang}
                className="flex h-10 items-center gap-1 rounded-2xl border border-slate-200/80 bg-white px-2.5 text-[11px] font-extrabold text-slate-700 shadow-2xs hover:bg-slate-50 transition dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200"
                title="Switch English / Hindi"
              >
                <Languages className="h-3.5 w-3.5 text-orange-500" />
                {lang === 'hi' ? 'EN' : 'हिं'}
              </button>
              <button
                onClick={toggleTheme}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 transition dark:border-white/10 dark:bg-[#17171D] dark:text-amber-300"
                title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                onClick={enableNotifications}
                className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {tableOrders.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#17171D]" />
                )}
              </button>
              <button
                onClick={() => setCartOpen(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-800 shadow-2xs hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-white"
                title="View Cart"
              >
                <ShoppingBag className="h-4 w-4" />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-extrabold text-white shadow-xs">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* Live Geo-Fence Distance Meter (Green -> Yellow -> Red) */}
      {hotel.geoFence?.enabled && geoCheck.distance !== null && (
        <div
          className={`px-4 py-1.5 text-center text-[11px] font-extrabold ${
            geoCheck.zone === 'green'
              ? 'bg-emerald-600 text-white'
              : geoCheck.zone === 'yellow'
              ? 'bg-amber-400 text-slate-950'
              : 'animate-pulse bg-red-600 text-white'
          }`}
        >
          {gfMode === 'polygon' ? (
            <>
              📐 Pin Area Active •{' '}
              {geoCheck.distance === 0
                ? '🟢 Inside Restaurant Zone'
                : `🟡 ${geoCheck.distance}m from edge (Indoor Margin: ${gfPolyBuffer}m)`}
            </>
          ) : (
            <>
              📍 Distance: {geoCheck.distance}m / {geoCheck.allowed}m •{' '}
              {geoCheck.zone === 'green'
                ? '🟢 Inside Hotel (Safe)'
                : geoCheck.zone === 'yellow'
                ? '🟡 Moving Away (Caution)'
                : '🔴 Boundary Edge — Panel will turn OFF if > ' + geoCheck.allowed + 'm!'}
            </>
          )}
        </div>
      )}

      {/* Floating Toast (Highest Z-Index so errors are always visible over modals) */}
      {toast && (
        <div className="fixed left-1/2 top-16 z-[100] w-[92%] max-w-sm -translate-x-1/2">
          <div
            className={`flex items-start justify-between gap-2 rounded-2xl border p-3 shadow-xl backdrop-blur ${
              toast.tone === 'emerald'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/95 dark:text-emerald-200'
                : toast.tone === 'red'
                ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/95 dark:text-red-200'
                : 'border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-500/40 dark:bg-[#1E1A16]/95 dark:text-orange-200'
            }`}
          >
            <div>
              <p className="text-xs font-extrabold">{toast.title}</p>
              <p className="mt-0.5 text-xs">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: EDITORIAL HOME / DISCOVERY PAGE */}
      {activeTab === 'home' && (() => {
        const activeHotDeals = (Array.isArray(hotel.hotDeals) ? hotel.hotDeals : []).filter((d) => d.active !== false);
        const highlightedDishes = menu.filter(
          (m) => m.available !== false && (m.highlight === 'trending' || m.highlight === 'hot_deal')
        );
        const directBuy = (dishId) => {
          if (!dishId) {
            setActiveTab('menu');
            return;
          }
          updateQty(dishId, 1);
          setCartOpen(true);
        };
        const badgeLabel = (h, idx) => {
          if (h === 'trending') return '🔥 Trending';
          if (h === 'hot_deal') return '⚡ Hot Deal';
          if (h === 'bestseller') return '⭐ Bestseller';
          if (h === 'chef_special') return '👨‍🍳 Special';
          return idx === 0 ? 'Bestseller' : idx === 1 ? 'Popular' : null;
        };
        return (
        <div className="px-4 pt-3.5 space-y-5">
          {/* Search + Veg Filter Pill Row */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (e.target.value.trim()) setActiveTab('menu');
                }}
                placeholder={t.searchPh}
                className="w-full rounded-2xl border border-slate-200/80 bg-white py-2.5 pl-10 pr-4 text-xs font-medium text-slate-900 shadow-2xs focus:border-orange-400 focus:outline-none dark:border-white/10 dark:bg-[#17171D] dark:text-white dark:placeholder-slate-500"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setVegOnly((v) => !v);
                setActiveTab('menu');
              }}
              title="Toggle Pure Veg Filter"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-2xs transition ${
                vegOnly
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>

          {/* Rich Crimson-Orange Hero Showcase Card */}
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#7F1D1D] via-[#B91C1C] to-[#EA580C] p-5 text-white shadow-lg">
            <div className="relative z-10 max-w-[66%]">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 backdrop-blur-xs">
                🔥 {t.table} #{tableNumber} • {t.heroTag}
              </span>
              <h2 className="mt-2.5 text-xl font-black leading-tight tracking-tight">
                {t.heroTitle}
              </h2>
              <p className="mt-1.5 text-[11px] leading-relaxed text-orange-100/90 line-clamp-2">
                {hotel.tagline || 'Handcrafted kitchen specials served hot straight to your table.'}
              </p>
              <button
                onClick={() => setActiveTab('menu')}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#B91C1C] shadow-md transition hover:bg-orange-50 active:scale-95"
              >
                {t.orderNow} <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="pointer-events-none absolute -bottom-4 -right-3 flex h-36 w-36 items-center justify-center rounded-full bg-white/10 text-7xl shadow-inner backdrop-blur-xs">
              🍛
            </div>
          </div>

          {/* Circular Category Icons Strip */}
          <div>
            <div className="flex gap-3.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => {
                  setActiveCategory('all');
                  setActiveTab('menu');
                }}
                className="flex shrink-0 flex-col items-center gap-1.5"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full border text-2xl shadow-2xs transition ${
                    activeCategory === 'all'
                      ? 'border-orange-500 bg-orange-100 ring-2 ring-orange-400/40 dark:bg-orange-500/20'
                      : 'border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17171D]'
                  }`}
                >
                  🍽️
                </div>
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{t.allItems}</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setActiveTab('menu');
                  }}
                  className="flex shrink-0 flex-col items-center gap-1.5"
                >
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-full border text-2xl shadow-2xs transition ${
                      activeCategory === cat.id
                        ? 'border-orange-500 bg-orange-100 ring-2 ring-orange-400/40 dark:bg-orange-500/20'
                        : 'border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17171D]'
                    }`}
                  >
                    {cat.icon || '🥘'}
                  </div>
                  <span className="max-w-[64px] truncate text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {cat.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Trending & Hot Deals (Direct Purchase Cards) */}
          {(activeHotDeals.length > 0 || highlightedDishes.length > 0) && (
            <div>
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  <Flame className="h-4 w-4 text-orange-500" /> {t.trendingDeals}
                </h3>
                <button
                  onClick={() => setActiveTab('menu')}
                  className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
                >
                  {t.viewAll} <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2.5 flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {activeHotDeals.map((deal) => {
                  const linked = menu.find((m) => m.id === deal.dishId);
                  return (
                    <div
                      key={deal.id}
                      className="flex w-56 shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-3 shadow-xs dark:border-orange-500/30 dark:from-[#211510] dark:to-[#17171D]"
                    >
                      <div className="relative h-24 overflow-hidden rounded-xl bg-white/60 dark:bg-black/30">
                        {deal.image || linked?.image ? (
                          <img
                            src={deal.image || linked?.image}
                            alt={deal.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-4xl">🔥</div>
                        )}
                        <span className="absolute left-2 top-2 rounded-md bg-red-600 px-2 py-0.5 text-[9px] font-black uppercase text-white shadow-xs">
                          {deal.badge || 'HOT DEAL'}
                        </span>
                      </div>
                      <div className="mt-2">
                        <h4 className="line-clamp-1 text-xs font-extrabold text-slate-900 dark:text-white">
                          {deal.title}
                        </h4>
                        {linked && (
                          <p className="text-[11px] font-bold text-orange-700 dark:text-orange-300">
                            {hotel.currency}
                            {linked.price}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => directBuy(deal.dishId)}
                        className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-orange-600 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-orange-700 active:scale-95 transition"
                      >
                        <Zap className="h-3 w-3" /> {t.directBuy}
                      </button>
                    </div>
                  );
                })}

                {highlightedDishes.map((item) => {
                  const emoji = DISH_EMOJI[item.categoryId] || '🍽️';
                  return (
                    <div
                      key={`hl-${item.id}`}
                      className="flex w-44 shrink-0 flex-col justify-between rounded-2xl border border-orange-200 bg-white p-2.5 shadow-xs dark:border-orange-500/30 dark:bg-[#17171D]"
                    >
                      <div onClick={() => openDishDetail(item)} className="cursor-pointer">
                        <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#FFF4E8] to-[#FDE6CE] text-4xl dark:from-orange-500/15 dark:to-amber-500/10">
                          {item.image ? (
                            <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                          ) : (
                            emoji
                          )}
                          <span className="absolute left-2 top-2 rounded-md bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                            {item.highlight === 'hot_deal' ? '⚡ Hot Deal' : '🔥 Trending'}
                          </span>
                        </div>
                        <h4 className="mt-2 line-clamp-1 text-xs font-extrabold text-slate-900 dark:text-white">
                          {item.name}
                        </h4>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            {hotel.currency}
                            {item.price}
                          </span>
                          {item.originalPrice && Number(item.originalPrice) > Number(item.price) && (
                            <span className="text-[10px] text-slate-400 line-through">
                              {hotel.currency}
                              {item.originalPrice}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => directBuy(item.id)}
                        className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-orange-600 py-1.5 text-[11px] font-extrabold text-white hover:bg-orange-700 active:scale-95 transition"
                      >
                        <Zap className="h-3 w-3" /> {t.directBuy}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Popular Dishes Horizontal Showcase */}
          {menu.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {t.popularDishes}
                </h3>
                <button
                  onClick={() => setActiveTab('menu')}
                  className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
                >
                  {t.viewAll} <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2.5 flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {menu
                  .filter((m) => m.available !== false)
                  .slice(0, 6)
                  .map((item, idx) => {
                    const qty = cart[item.id] || 0;
                    const emoji = DISH_EMOJI[item.categoryId] || '🍽️';
                    const bLabel = badgeLabel(item.highlight, idx);
                    return (
                      <div
                        key={item.id}
                        className="flex w-40 shrink-0 flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-xs dark:border-white/10 dark:bg-[#17171D]"
                      >
                        <div onClick={() => openDishDetail(item)} className="cursor-pointer">
                          <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#FFF4E8] to-[#FDE6CE] text-4xl dark:from-orange-500/15 dark:to-amber-500/10">
                            {item.image ? (
                              <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                            ) : (
                              emoji
                            )}
                            {bLabel && (
                              <span
                                className={`absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white ${
                                  idx === 0
                                    ? 'bg-[#B91C1C]'
                                    : idx === 1
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-orange-600'
                                }`}
                              >
                                {bLabel}
                              </span>
                            )}
                            <span
                              className={`absolute right-2 top-2 h-2.5 w-2.5 rounded-xs border ${
                                item.veg ? 'border-emerald-600 bg-emerald-500' : 'border-red-600 bg-red-500'
                              }`}
                            />
                          </div>
                          <h4 className="mt-2 line-clamp-1 text-xs font-extrabold text-slate-900 dark:text-white">
                            {item.name}
                          </h4>
                          <p className="mt-0.5 text-[10px] text-amber-500 font-bold">
                            ★★★★★ <span className="text-slate-400 font-medium">4.8</span>
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-baseline gap-1">
                            <span className="text-sm font-black text-slate-900 dark:text-white">
                              {hotel.currency}
                              {item.price}
                            </span>
                            {item.originalPrice && Number(item.originalPrice) > Number(item.price) && (
                              <span className="text-[10px] text-slate-400 line-through">
                                {hotel.currency}
                                {item.originalPrice}
                              </span>
                            )}
                          </div>
                          {qty === 0 ? (
                            <button
                              onClick={() => updateQty(item.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-white shadow-xs hover:bg-orange-700 active:scale-95 transition"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          ) : (
                            <div className="flex items-center gap-1 rounded-full bg-orange-600 px-2 py-0.5 text-white">
                              <button onClick={() => updateQty(item.id, -1)}>
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="text-xs font-bold">{qty}</span>
                              <button onClick={() => updateQty(item.id, 1)}>
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Active Order Live Strip */}
          {tableOrders.length > 0 && (
            <div
              onClick={() => setActiveTab('orders')}
              className="flex cursor-pointer items-center justify-between rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 p-3.5 shadow-2xs dark:border-orange-500/30 dark:from-orange-500/15 dark:to-amber-500/10"
            >
              <div>
                <p className="text-xs font-extrabold text-orange-900 dark:text-orange-200">
                  {t.liveOrders} #{tableNumber}
                </p>
                <p className="mt-0.5 text-[11px] text-orange-700 dark:text-orange-300/80">
                  {t.trackDesc}
                </p>
              </div>
              <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                {t.track} ({tableOrders.length})
              </span>
            </div>
          )}

          {/* Secondary Table Services Strip */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setActiveTab('staff')}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 text-left shadow-2xs transition active:scale-98 dark:border-white/10 dark:bg-[#17171D]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
                <UserRoundCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">{t.callStaff}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{t.staffDesc}</p>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('feedback')}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 text-left shadow-2xs transition active:scale-98 dark:border-white/10 dark:bg-[#17171D]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                <Star className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">{t.rateDining}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{t.rateDesc}</p>
              </div>
            </button>
          </div>
        </div>
        );
      })()}

      {/* TAB 2: MENU & ADD TO CART */}
      {activeTab === 'menu' && (
        <div className="px-4 pt-3.5">
          {/* Search + Veg Filter Bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPh}
                className="w-full rounded-2xl border border-slate-200/80 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-2xs focus:border-orange-400 focus:outline-none dark:border-white/10 dark:bg-[#17171D] dark:text-white dark:placeholder-slate-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`flex h-10 items-center gap-1.5 rounded-2xl border px-3 text-xs font-extrabold shadow-2xs transition ${
                vegOnly
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {vegOnly ? t.veg : t.filter}
            </button>
          </div>

          {/* Circular Category Selector */}
          <div className="mt-3.5 flex gap-3.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setActiveCategory('all')}
              className="flex shrink-0 flex-col items-center gap-1"
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full border text-xl transition ${
                  activeCategory === 'all'
                    ? 'border-orange-500 bg-orange-100 ring-2 ring-orange-400/40 dark:bg-orange-500/20'
                    : 'border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17171D]'
                }`}
              >
                🍽️
              </div>
              <span
                className={`text-[10px] font-bold ${
                  activeCategory === 'all' ? 'text-orange-600 dark:text-orange-400' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.all}
              </span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full border text-xl transition ${
                    activeCategory === cat.id
                      ? 'border-orange-500 bg-orange-100 ring-2 ring-orange-400/40 dark:bg-orange-500/20'
                      : 'border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17171D]'
                  }`}
                >
                  {cat.icon || '🥘'}
                </div>
                <span
                  className={`max-w-[60px] truncate text-[10px] font-bold ${
                    activeCategory === cat.id
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            ))}
          </div>

          {/* Menu Grid (Clean 2-Column Cards) */}
          {filteredMenu.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-white/15 dark:bg-[#17171D]">
              <UtensilsCrossed className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                {menu.length === 0 ? 'Menu is loading or empty' : 'No matching dishes found'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {search || activeCategory !== 'all' || vegOnly
                  ? 'Try clearing search, veg filter, or selecting All categories.'
                  : 'Please ask staff to refresh menu items.'}
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {filteredMenu.map((item, idx) => {
                const qty = cart[item.id] || 0;
                const emoji = DISH_EMOJI[item.categoryId] || '🍽️';
                const tag =
                  item.highlight === 'trending'
                    ? '🔥 Trending'
                    : item.highlight === 'hot_deal'
                      ? '⚡ Hot Deal'
                      : item.highlight === 'bestseller'
                        ? '⭐ Bestseller'
                        : item.highlight === 'chef_special'
                          ? '👨‍🍳 Special'
                          : idx === 0
                            ? 'Bestseller'
                            : idx === 1
                              ? 'Popular'
                              : '';
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-xs dark:border-white/10 dark:bg-[#17171D] ${
                      !item.available ? 'opacity-50' : ''
                    }`}
                  >
                    <div onClick={() => item.available && openDishDetail(item)} className="cursor-pointer">
                      <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#FFF4E8] to-[#FDE6CE] text-4xl dark:from-orange-500/15 dark:to-amber-500/10">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          emoji
                        )}
                        {tag && (
                          <span
                            className={`absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase text-white ${
                              idx === 0 || item.highlight === 'hot_deal' || item.highlight === 'trending'
                                ? 'bg-[#B91C1C]'
                                : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {tag}
                          </span>
                        )}
                        <span
                          className={`absolute right-2 top-2 h-3 w-3 rounded-xs border ${
                            item.veg ? 'border-emerald-600 bg-emerald-500' : 'border-red-600 bg-red-500'
                          }`}
                        />
                      </div>
                      <h3 className="mt-2.5 line-clamp-1 text-xs font-extrabold text-slate-900 dark:text-white">
                        {item.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] text-amber-500 font-bold">
                        ★ 4.8 <span className="text-slate-400 font-normal">• {t.tapDetails}</span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {hotel.currency}
                          {item.price}
                        </span>
                        {item.originalPrice && Number(item.originalPrice) > Number(item.price) && (
                          <span className="text-[10px] text-slate-400 line-through">
                            {hotel.currency}
                            {item.originalPrice}
                          </span>
                        )}
                      </div>

                      {!item.available ? (
                        <span className="text-[10px] font-bold text-slate-400">{t.soldOut}</span>
                      ) : qty === 0 ? (
                        <button
                          onClick={() => updateQty(item.id, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-white shadow-xs hover:bg-orange-700 active:scale-95 transition"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 rounded-full bg-orange-600 px-2 py-1 text-white">
                          <button onClick={() => updateQty(item.id, -1)}>
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="text-xs font-bold">{qty}</span>
                          <button onClick={() => updateQty(item.id, 1)}>
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE ORDER TRACKING & HISTORY */}
      {activeTab === 'orders' && (
        <div className="px-4 pt-4 space-y-4">
          {/* Order Placed Celebration Banner (if just ordered) */}
          {justPlacedOrder && (
            <div className="rounded-3xl border border-emerald-200 bg-white p-5 text-center shadow-sm dark:border-emerald-500/30 dark:bg-[#17171D]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">Order Placed Successfully!</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Order No. <span className="font-bold text-slate-800 dark:text-slate-200">{justPlacedOrder.id}</span> • Table No.{' '}
                {tableNumber}
              </p>
              <button
                onClick={() => setJustPlacedOrder(null)}
                className="mt-3 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white"
              >
                Track Live Below
              </button>
            </div>
          )}

          {/* Filter Pills: All / Active / Completed */}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">My Orders</h2>
            <div className="flex gap-1.5 rounded-full bg-slate-200/70 p-1 text-[11px] font-bold dark:bg-white/10">
              {['all', 'active', 'completed'].map((f) => (
                <button
                  key={f}
                  onClick={() => setOrderFilter(f)}
                  className={`rounded-full px-3 py-1 capitalize transition ${
                    orderFilter === f ? 'bg-orange-500 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-white/15 dark:bg-[#17171D]">
              <ClipboardList className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">No orders found</p>
              <button
                onClick={() => setActiveTab('menu')}
                className="mt-3 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const stepIdx = ORDER_STEPS.findIndex((s) => s.key === order.orderStatus);
              const isPaid = order.paymentStatus === 'paid';
              return (
                <div key={order.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-[#17171D]">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">{order.id}</span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(order.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •{' '}
                        {String(order.paymentMethod || 'counter').replace(/_/g, ' ')}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        isPaid
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                      }`}
                    >
                      {isPaid ? '🟢 Paid' : '🔴 Due'}
                    </span>
                  </div>

                  {/* Admin Approval Badge */}
                  {order.adminApprovalStatus === 'pending' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                      ⏳ Waiting for Admin Counter Approval before reaching Kitchen...
                    </div>
                  )}
                  {order.adminApprovalStatus === 'denied' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                      🚫 Order Denied by Counter Admin. Please contact staff.
                    </div>
                  )}

                  {/* ETA Highlight */}
                  {order.etaMinutes && order.orderStatus !== 'delivered' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 dark:bg-orange-500/15 dark:text-orange-300">
                      <Clock className="h-4 w-4 text-orange-500" />
                      Arriving in ~{order.etaMinutes} minutes
                    </div>
                  )}

                  {/* Vertical Timeline (Matches Image 1 & 2) */}
                  <div className="mt-4 space-y-2.5 border-l-2 border-slate-200 pl-4 dark:border-white/15">
                    {ORDER_STEPS.map((step, idx) => {
                      const done = idx <= stepIdx;
                      const current = idx === stepIdx;
                      return (
                        <div key={step.key} className="relative flex items-center justify-between">
                          <span
                            className={`absolute -left-[23px] flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                              done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400 dark:bg-slate-700 dark:text-slate-500'
                            }`}
                          >
                            {done ? '✓' : ''}
                          </span>
                          <span
                            className={`text-xs ${
                              current
                                ? 'font-extrabold text-orange-600 dark:text-orange-400'
                                : done
                                ? 'font-semibold text-slate-800 dark:text-slate-200'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Items Summary */}
                  <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-700 dark:border-white/10 dark:text-slate-300">
                    {(order.items || []).map((it, i) => (
                      <div key={i} className="flex justify-between py-0.5">
                        <span>
                          {it.qty} × {it.name}
                        </span>
                        <span className="font-semibold">
                          {hotel.currency}
                          {it.price * it.qty}
                        </span>
                      </div>
                    ))}
                    <div className="mt-2 flex justify-between border-t border-dashed border-slate-200 pt-2 text-sm font-extrabold text-slate-900 dark:border-white/15 dark:text-white">
                      <span>Total (incl. GST)</span>
                      <span>
                        {hotel.currency}
                        {order.total}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3">
                    {order.billGenerated ? (
                      <button
                        onClick={() => setBillOrder(order)}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-xs"
                      >
                        <Receipt className="h-4 w-4" /> View Digital Bill
                      </button>
                    ) : (
                      <div className="rounded-xl bg-red-50 px-3 py-2 text-center text-[11px] font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        Bill unlocks after Counter confirms payment.
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: CALL STAFF (2x3 Grid with Anti-Spam Button Lock) */}
      {activeTab === 'staff' && (() => {
        const selectedLock = getServiceLockInfo(selectedService);
        return (
        <div className="px-4 pt-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-[#17171D]">
            <h2 className="text-center text-base font-extrabold text-slate-900 dark:text-white">What do you need?</h2>
            <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
              Select an option for Table #{tableNumber}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { id: 'water', label: 'Water Bottle', icon: Droplets, color: 'text-sky-500 bg-sky-50 dark:bg-sky-500/15' },
                { id: 'extra_plates', label: 'Extra Plates', icon: Utensils, color: 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-white/10' },
                { id: 'call_waiter', label: 'Call Waiter', icon: UserRoundCheck, color: 'text-orange-500 bg-orange-50 dark:bg-orange-500/15' },
                { id: 'clean_table', label: 'Table Cleaning', icon: Sparkles, color: 'text-amber-500 bg-amber-50 dark:bg-amber-500/15' },
                { id: 'extra_food', label: 'Extra Food Item', icon: UtensilsCrossed, color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/15' },
                { id: 'other', label: 'Other Request', icon: MessageSquarePlus, color: 'text-purple-600 bg-purple-50 dark:text-purple-400 dark:bg-purple-500/15' }
              ].map((opt) => {
                const Icon = opt.icon;
                const active = selectedService === opt.id;
                const optLock = getServiceLockInfo(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedService(opt.id)}
                    className={`relative flex flex-col items-center rounded-2xl border p-4 transition ${
                      active
                        ? 'border-orange-500 bg-orange-50/70 ring-2 ring-orange-500/20 dark:bg-orange-500/15'
                        : optLock.locked
                        ? 'border-emerald-300 bg-emerald-50/40 opacity-85 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-[#1E1E26] dark:hover:bg-[#252530]'
                    }`}
                  >
                    {optLock.locked && (
                      <span className="absolute right-2 top-2 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                        ✓ Sent
                      </span>
                    )}
                    <div className={`flex h-11 w-11 items-center justify-center rounded-full ${opt.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {selectedService === 'other' && !selectedLock.locked && (
              <input
                type="text"
                value={otherServiceText}
                onChange={(e) => setOtherServiceText(e.target.value)}
                placeholder="Type what you need (e.g. Tissue, Spoon, Salt)..."
                className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-orange-400 focus:outline-none dark:border-white/15 dark:bg-[#101014] dark:text-white dark:placeholder-slate-500"
              />
            )}

            <button
              type="button"
              onClick={handleSendStaffRequest}
              disabled={sendingService || selectedLock.locked}
              className={`mt-5 w-full rounded-full py-3.5 text-sm font-extrabold text-white shadow-md transition ${
                selectedLock.locked
                  ? 'bg-emerald-600/80 cursor-not-allowed opacity-75'
                  : 'bg-orange-500 hover:bg-orange-600 disabled:opacity-50'
              }`}
            >
              {selectedService === 'extra_food'
                ? 'Go to Menu →'
                : sendingService
                ? 'Sending...'
                : selectedLock.locked
                ? `✓ Request Sent${selectedLock.secondsLeft > 0 ? ` (${selectedLock.secondsLeft}s)` : ' — Staff Notified'}`
                : 'Send Request'}
            </button>

            {pendingTableRequests.length > 0 && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <p className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                  ⏳ Active Staff Requests ({pendingTableRequests.length})
                </p>
                <div className="mt-1.5 space-y-1">
                  {pendingTableRequests.map((sr) => (
                    <div key={sr.id} className="flex items-center justify-between text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                      <span>• {sr.label}</span>
                      <span className="rounded-full bg-emerald-600/20 px-2 py-0.5 text-[9px] font-black text-emerald-700 dark:text-emerald-300">
                        Notified
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* TAB 5: FEEDBACK (Matches Image 1 & 2) */}
      {activeTab === 'feedback' && (
        <div className="px-4 pt-5">
          <form onSubmit={handleFeedbackSubmit} className="rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-xs dark:border-white/10 dark:bg-[#17171D]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-4xl dark:bg-orange-500/20">
              👨‍🍳
            </div>
            <h2 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">Rate Your Experience</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">How was your dining experience at Table #{tableNumber}?</p>

            {/* 5-Star Interactive Rating */}
            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => {
                    setRating(star);
                    setFeedbackSent(false);
                  }}
                  className="transition active:scale-90"
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
              placeholder="Tell us more about your experience or any suggestions..."
              className="mt-4 w-full rounded-2xl border border-slate-200 p-3 text-xs focus:border-orange-400 focus:outline-none dark:border-white/15 dark:bg-[#101014] dark:text-white dark:placeholder-slate-500"
            />

            <button
              type="submit"
              className="mt-4 w-full rounded-full bg-orange-500 py-3 text-sm font-extrabold text-white shadow-md hover:bg-orange-600"
            >
              Submit Feedback
            </button>

            {feedbackSent && (
              <p className="mt-3 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                😊 Thank you! Your feedback has been submitted.
              </p>
            )}
          </form>
        </div>
      )}

      {/* Floating Cart Bar on Menu / Home Tab */}
      {cartCount > 0 && !cartOpen && (activeTab === 'menu' || activeTab === 'home') && (
        <div className="fixed bottom-24 left-1/2 z-30 w-[92%] max-w-md -translate-x-1/2 px-2">
          <button
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#141414] px-4 py-3 text-white shadow-xl border border-white/10"
          >
            <div className="text-left">
              <p className="text-[11px] text-slate-300">{cartCount} {t.added}</p>
              <p className="text-sm font-extrabold">
                {hotel.currency}
                {grandTotal}
              </p>
            </div>
            <span className="rounded-full bg-orange-500 px-4 py-1.5 text-xs font-extrabold text-white">
              {t.viewCart} →
            </span>
          </button>
        </div>
      )}

      {/* Floating Curved-Notch Bottom Navigation Bar (Matches Reference Pill + Raised Center Button) */}
      <nav className="no-print fixed bottom-3 left-1/2 z-40 w-[94%] max-w-md -translate-x-1/2">
        <div className="relative flex items-end justify-around rounded-[28px] border border-slate-200/80 bg-white/95 px-2 pb-2 pt-2 shadow-[0_12px_36px_rgba(15,23,42,0.16)] backdrop-blur-md dark:border-white/10 dark:bg-[#17171D]/95">
          {/* Smooth Center Curve Bump */}
          <svg
            viewBox="0 0 120 18"
            className="pointer-events-none absolute -top-[14px] left-1/2 h-[15px] w-[112px] -translate-x-1/2 fill-white/95 dark:fill-[#17171D]/95 drop-shadow-[0_-2px_4px_rgba(15,23,42,0.06)]"
            aria-hidden="true"
          >
            <path d="M0,18 C22,18 32,0 60,0 C88,0 98,18 120,18 Z" />
          </svg>

          {[
            { id: 'home', label: t.home, icon: Home },
            { id: 'menu', label: t.menu, icon: LayoutGrid },
            { id: 'orders', label: t.orders, icon: ClipboardList, center: true },
            { id: 'staff', label: t.staff, icon: Bell },
            { id: 'feedback', label: t.review, icon: Star }
          ].map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            if (nav.center) {
              return (
                <button
                  key={nav.id}
                  onClick={() => setActiveTab(nav.id)}
                  className="relative -mt-6 flex flex-col items-center gap-0.5 px-2 transition active:scale-95"
                >
                  <div
                    className={`relative flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[0_8px_20px_rgba(234,88,12,0.42)] ring-4 ring-[#FAF6F1] dark:ring-[#0D0D11] transition ${
                      active
                        ? 'bg-gradient-to-br from-orange-500 to-red-600 scale-105'
                        : 'bg-gradient-to-br from-orange-500 to-orange-600 hover:brightness-105'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {tableOrders.length > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#141414] px-1 text-[9px] font-black text-white ring-2 ring-white">
                        {tableOrders.length}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-extrabold ${
                      active ? 'text-orange-600 dark:text-orange-400' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {nav.label}
                  </span>
                </button>
              );
            }
            return (
              <button
                key={nav.id}
                onClick={() => setActiveTab(nav.id)}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-2.5 py-1 transition active:scale-95 ${
                  active
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className={`text-[10px] ${active ? 'font-extrabold' : 'font-semibold'}`}>{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Dish Detail Sheet (Screen 3 from Image 1) */}
      {selectedDish && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl dark:border dark:border-white/10 dark:bg-[#17171D]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-orange-600 dark:text-orange-400">Dish Details</span>
              <button onClick={() => setSelectedDish(null)} className="rounded-full bg-slate-100 p-1.5 dark:bg-white/10 dark:text-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-orange-100 to-amber-50 text-7xl dark:from-orange-500/20 dark:to-amber-500/10">
              {selectedDish.image ? (
                <img src={selectedDish.image} alt={selectedDish.name} className="h-full w-full object-cover" />
              ) : (
                DISH_EMOJI[selectedDish.categoryId] || '🍽️'
              )}
            </div>

            <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">{selectedDish.name}</h3>
            <p className="text-xs font-bold text-amber-500">★ 4.8 (1.2k reviews)</p>
            {selectedDish.description && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{selectedDish.description}</p>
            )}

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                {hotel.currency}
                {selectedDish.price}
              </span>
              <div className="flex items-center gap-3 rounded-full border border-slate-200 px-3 py-1.5 dark:border-white/15">
                <button onClick={() => setDishQty((q) => Math.max(1, q - 1))}>
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-extrabold">{dishQty}</span>
                <button onClick={() => setDishQty((q) => q + 1)}>
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Add Special Instructions</label>
              <input
                type="text"
                value={dishNote}
                onChange={(e) => setDishNote(e.target.value)}
                placeholder="e.g. Less spicy, no onion..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-400 focus:outline-none dark:border-white/15 dark:bg-[#101014] dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <button
              onClick={addDishFromDetail}
              className="mt-4 w-full rounded-full bg-orange-500 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-orange-600"
            >
              Add to Cart • {hotel.currency}
              {selectedDish.price * dishQty}
            </button>
          </div>
        </div>
      )}

      {/* Cart & 3 Payment Options Modal */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl dark:border dark:border-white/10 dark:bg-[#17171D]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Your Cart ({cartCount})</h3>
              <button onClick={() => setCartOpen(false)} className="rounded-full bg-slate-100 p-1.5 dark:bg-white/10 dark:text-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>

            {cartItems.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Your cart is empty.</div>
            ) : (
              <>
                <div className="mt-4 space-y-3">
                  {cartItems.map((it) => (
                    <div key={it.id} className="flex items-center justify-between rounded-2xl border border-slate-100 p-2.5 dark:border-white/10 dark:bg-[#1E1E26]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-xl dark:bg-orange-500/15">
                          {DISH_EMOJI[it.categoryId] || '🍽️'}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">{it.name}</p>
                          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {hotel.currency}
                            {it.price}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 rounded-full border border-slate-200 px-2 py-1 dark:border-white/15">
                          <button onClick={() => updateQty(it.id, -1)}>
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="text-xs font-bold">{it.qty}</span>
                          <button onClick={() => updateQty(it.id, 1)}>
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => updateQty(it.id, -it.qty)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 🍳 Cooking & Taste Preferences (तीखापन, जैन, कुकिंग निर्देश) */}
                <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50/50 p-3.5 dark:border-orange-500/30 dark:bg-orange-500/10">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                    <span>🍳</span> Chef Preferences (खाना कैसे बनाएँ?)
                  </p>

                  {/* 1. Spice Level (तीखापन) */}
                  <div className="mt-2.5">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Spice Level (तीखापन):</span>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'low', label: '🟢 Mild (कम)', tip: 'कम तीखा' },
                        { id: 'medium', label: '🟡 Medium', tip: 'मीडियम' },
                        { id: 'high', label: '🔴 High (ज़्यादा)', tip: 'तीखा' }
                      ].map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSpiceLevel(sp.id)}
                          className={`rounded-xl border py-1.5 text-[11px] font-extrabold transition-all ${
                            spiceLevel === sp.id
                              ? 'border-orange-500 bg-orange-500 text-white shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Preparation Type (तैयारी: Regular vs Jain vs Diet) */}
                  <div className="mt-2.5">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Food Type (शैली):</span>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'regular', label: '🍽️ Regular', tip: 'सामान्य' },
                        { id: 'jain', label: '🌿 Pure Jain', tip: 'No Onion Garlic' },
                        { id: 'diet', label: '🥗 Less Oil', tip: 'हल्का तेल' }
                      ].map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => setPrepType(pr.id)}
                          className={`rounded-xl border py-1.5 text-[11px] font-extrabold transition-all ${
                            prepType === pr.id
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300'
                          }`}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Quick Chips (No Onion Garlic, Extra Butter, Less Salt, etc.) */}
                  <div className="mt-2.5">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Quick Instructions (क्लिक करें):</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {[
                        '🧅 No Onion Garlic',
                        '🧈 Extra Butter',
                        '🧂 Less Salt',
                        '🥣 Extra Chutney',
                        '🔥 Extra Crispy',
                        '🧒 For Kids (Very Mild)'
                      ].map((chip) => {
                        const isSelected = selectedQuickNotes.includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              setSelectedQuickNotes((prev) =>
                                isSelected ? prev.filter((x) => x !== chip) : [...prev, chip]
                              );
                            }}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-all ${
                              isSelected
                                ? 'bg-orange-600 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Custom Special Note */}
                  <div className="mt-2.5">
                    <input
                      type="text"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="Special note for Chef (e.g. extra crispy, kids food)..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-orange-500 focus:outline-none dark:border-white/15 dark:bg-[#101014] dark:text-white dark:placeholder-slate-500"
                    />
                  </div>
                </div>

                {/* 3 Payment Options */}
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Payment Method:</p>
                  {[
                    {
                      id: 'online',
                      title: 'Pay Online Now (Instant)',
                      sub: 'Bill generates immediately on mobile',
                      icon: CreditCard,
                      color: 'text-emerald-600'
                    },
                    {
                      id: 'cash_counter',
                      title: 'Cash on Counter',
                      sub: 'Pay at counter; bill unlocks after confirmation',
                      icon: Banknote,
                      color: 'text-orange-600'
                    },
                    {
                      id: 'pay_after_food',
                      title: 'Pay After Food',
                      sub: 'Eat first, pay later at counter',
                      icon: Utensils,
                      color: 'text-amber-600'
                    }
                  ].map((pm) => {
                    const Icon = pm.icon;
                    return (
                      <label
                        key={pm.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 ${
                          paymentMethod === pm.id
                            ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/15'
                            : 'border-slate-200 dark:border-white/10 dark:bg-[#1E1E26]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="pm"
                          checked={paymentMethod === pm.id}
                          onChange={() => setPaymentMethod(pm.id)}
                        />
                        <Icon className={`h-4 w-4 ${pm.color}`} />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{pm.title}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{pm.sub}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {paymentMethod === 'online' && (
                  <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-white p-1.5 shadow-2xs">
                        <QRCodeSVG
                          value={`upi://pay?pa=${hotel.upiId || 'scanq@upi'}&pn=${encodeURIComponent(hotel.name)}&am=${grandTotal}&cu=INR`}
                          size={82}
                        />
                      </div>
                      <div className="text-xs">
                        <p className="font-extrabold text-emerald-900 dark:text-emerald-300">
                          Pay {hotel.currency}
                          {grandTotal} via UPI
                        </p>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">UPI ID: {hotel.upiId || 'scanq@upi'}</p>
                        <a
                          href={`upi://pay?pa=${hotel.upiId || 'scanq@upi'}&pn=${encodeURIComponent(hotel.name)}&am=${grandTotal}&cu=INR`}
                          className="mt-2 inline-block rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500"
                        >
                          📲 Open GPay / PhonePe / Paytm
                        </a>
                      </div>
                    </div>
                    <p className="mt-2 text-[10px] font-medium text-emerald-800 dark:text-emerald-300/80">
                      1. Pay using the button or QR above → 2. Tap &ldquo;I Have Paid — Place Order&rdquo; below (No UTR needed!).
                    </p>
                  </div>
                )}

                <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-[#121217]">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Subtotal</span>
                    <span>
                      {hotel.currency}
                      {subtotal}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-slate-600 dark:text-slate-400">
                    <span>GST ({hotel.gstPercent}%)</span>
                    <span>
                      {hotel.currency}
                      {gstAmount}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900 dark:border-white/10 dark:text-white">
                    <span>Total Amount</span>
                    <span>
                      {hotel.currency}
                      {grandTotal}
                    </span>
                  </div>
                </div>

                {cartError && (
                  <div className="mt-3 rounded-2xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-800 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300">
                    ❌ {cartError}
                  </div>
                )}

                <button
                  onClick={handlePlaceOrder}
                  disabled={submitting}
                  className="mt-4 w-full rounded-full bg-orange-500 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-orange-600 disabled:opacity-50"
                >
                  {submitting
                    ? 'Placing Order...'
                    : paymentMethod === 'online'
                    ? '✅ I Have Paid — Place Order →'
                    : 'Proceed to Order →'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Digital Bill Modal */}
      {billOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:border dark:border-white/10 dark:bg-[#17171D]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/10">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-extrabold">ScanQ Digital Bill</span>
              </div>
              <button onClick={() => setBillOrder(null)} className="no-print text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 text-center">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">{hotel.name}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bill No: {billOrder.id} • Table #{billOrder.tableNumber}
              </p>
            </div>

            <div className="mt-4 border-y border-dashed border-slate-300 py-3 text-xs dark:border-white/15">
              {(billOrder.items || []).map((it, i) => (
                <div key={i} className="flex justify-between py-1">
                  <span>
                    {it.qty} × {it.name}
                  </span>
                  <span className="font-semibold">
                    {hotel.currency}
                    {it.price * it.qty}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span>
                  {hotel.currency}
                  {billOrder.subtotal}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>GST ({billOrder.gstPercent}%)</span>
                <span>
                  {hotel.currency}
                  {billOrder.gstAmount}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-base font-extrabold text-slate-900 dark:text-white">
                <span>Paid Total</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {hotel.currency}
                  {billOrder.total}
                </span>
              </div>
            </div>

            <div className="no-print mt-5 flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-slate-900 py-2.5 text-xs font-bold text-white dark:bg-orange-500"
              >
                <Printer className="h-4 w-4" /> Print / PDF
              </button>
              <button
                onClick={() => setBillOrder(null)}
                className="rounded-full border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 dark:border-white/15 dark:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Startup Offer Popup (Configured by Admin in Settings -> Website Startup Offer Popup) */}
      {hotel.promoPopup?.enabled &&
        !promoDismissed &&
        (hotel.promoPopup?.image || hotel.promoPopup?.title) && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl dark:bg-[#17171D]">
              <button
                type="button"
                onClick={() => setPromoDismissed(true)}
                className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                title="Close Offer"
              >
                <X className="h-4 w-4" />
              </button>

              {hotel.promoPopup.image && (
                <div className="max-h-64 w-full overflow-hidden bg-orange-50 dark:bg-black/40">
                  <img
                    src={hotel.promoPopup.image}
                    alt={hotel.promoPopup.title || 'Special Offer'}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 text-center">
                {hotel.promoPopup.title && (
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {hotel.promoPopup.title}
                  </h3>
                )}
                {hotel.promoPopup.subtitle && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {hotel.promoPopup.subtitle}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPromoDismissed(true);
                    if (hotel.promoPopup?.dishId) {
                      updateQty(hotel.promoPopup.dishId, 1);
                      setCartOpen(true);
                    } else {
                      setActiveTab('menu');
                    }
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 py-3 text-xs font-extrabold text-white shadow-lg hover:brightness-105 active:scale-95 transition"
                >
                  {hotel.promoPopup.ctaText || t.grabOffer} →
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
