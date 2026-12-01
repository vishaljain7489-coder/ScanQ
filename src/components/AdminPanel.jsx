import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Utensils,
  BellRing,
  Printer,
  Plus,
  Trash2,
  ExternalLink,
  ChefHat,
  LayoutGrid,
  ClipboardList,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Map,
  Shield,
  Lock,
  Unlock,
  MapPin
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { speakHindiAlert, attachAudioUnlock, unlockAudioExplicit } from '../hooks/useScanQ';
import PinLock from './PinLock';
import GeoFenceMapModal from './GeoFenceMapModal';

export default function AdminPanel({
  state,
  slug = 'royal-spice',
  connected,
  navigate,
  verifyPin,
  confirmPayment,
  confirmTablePayments,
  resolveServiceRequest,
  deleteOrder,
  restoreOrder,
  purgeOrder,
  updateHotel,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem,
  seedDefaultMenu,
  approveTableAccess,
  denyTableAccess,
  releaseTable,
  blockTableSession,
  clearOutsideAttempts,
  lastEvent
}) {
  const [unlocked, setUnlocked] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem(`scanq_admin_${slug}`) === '1'
  );
  // Mobile-first bottom nav tabs: 'tables' | 'orders' | 'alerts' | 'menu' | 'qrcodes'
  const [tab, setTab] = useState('tables');
  const [soundOn, setSoundOn] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('scanq_admin_sound');
      return saved === null ? true : saved === '1';
    }
    return true;
  });

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('scanq_admin_sound', next ? '1' : '0');
      }
      if (next) {
        speakHindiAlert('order_created', { tableNumber: 1 });
      }
      return next;
    });
  };
  const [recentlyPaidTables, setRecentlyPaidTables] = useState({});
  const [hotelForm, setHotelForm] = useState(null);
  const [geoStatusMsg, setGeoStatusMsg] = useState('');
  const [showMapModal, setShowMapModal] = useState(false);
  const [newItem, setNewItem] = useState({
    categoryId: 'cat-roti',
    name: '',
    price: '',
    veg: true,
    description: ''
  });

  const lastHandledEventRef = React.useRef(null);

  React.useEffect(() => {
    const cleanup = attachAudioUnlock();
    const ka = setInterval(() => {
      if (soundOn) unlockAudioExplicit();
    }, 15000);
    return () => {
      cleanup();
      clearInterval(ka);
    };
  }, [soundOn]);

  React.useEffect(() => {
    if (!lastEvent || lastEvent._uid === lastHandledEventRef.current) return;
    lastHandledEventRef.current = lastEvent._uid;
    if (!soundOn) return;
    if (
      lastEvent.type === 'order_created' ||
      lastEvent.type === 'service_request' ||
      lastEvent.type === 'feedback_added' ||
      lastEvent.type === 'table_access_requested' ||
      lastEvent.type === 'outside_attempt' ||
      (lastEvent.type === 'order_updated' && lastEvent.payload?.isAddOn)
    ) {
      speakHindiAlert(lastEvent.type, lastEvent.payload);
    }
  }, [lastEvent, soundOn]);

  const hotel = state?.hotel || {
    name: 'Royal Spice Kitchen & Lounge',
    tagline: '',
    totalTables: 10,
    currency: '₹',
    gstPercent: 5
  };
  const orders = state?.orders || [];
  const categories = state?.categories || [];
  const menu = state?.menu || [];
  const serviceRequests = state?.serviceRequests || [];
  const feedbacks = state?.feedbacks || [];
  const recycleBin = state?.recycleBin || [];
  const tableTokens = state?.tableTokens || {};
  const outsideAttempts = state?.outsideAttempts || [];
  const tableApprovals = state?.tableApprovals || {};
  const pendingApprovals = useMemo(
    () => Object.values(tableApprovals).filter((a) => a && a.status === 'pending'),
    [tableApprovals]
  );
  const tableLockEnabled = hotel.tableLockEnabled !== false;
  const [showRecycle, setShowRecycle] = useState(false);
  const [purgeTarget, setPurgeTarget] = useState(null);
  const [purgePin, setPurgePin] = useState('');
  const [purgeError, setPurgeError] = useState('');
  const pendingRequests = serviceRequests.filter((s) => s.status === 'pending');

  const stats = useMemo(() => {
    let paidAmount = 0;
    let pendingAmount = 0;
    let todayTotalSale = 0;
    let todayPaid = 0;
    let todayOnlinePaid = 0;
    let todayCashPaid = 0;
    let todayPending = 0;
    let todayOrdersCount = 0;
    const todayStr = new Date().toDateString();

    for (const o of orders) {
      if (o.paymentStatus === 'paid') paidAmount += o.total;
      else pendingAmount += o.total;

      const isToday = new Date(o.createdAt).toDateString() === todayStr;
      if (isToday) {
        todayOrdersCount += 1;
        todayTotalSale += o.total;
        if (o.paymentStatus === 'paid') {
          todayPaid += o.total;
          if (o.paymentMethod === 'online') todayOnlinePaid += o.total;
          else todayCashPaid += o.total;
        } else {
          todayPending += o.total;
        }
      }
    }
    return {
      totalOrders: orders.length,
      paidAmount,
      pendingAmount,
      pendingAlerts: pendingRequests.length,
      todayTotalSale,
      todayPaid,
      todayOnlinePaid,
      todayCashPaid,
      todayPending,
      todayOrdersCount
    };
  }, [orders, pendingRequests]);

  const tableSummaries = useMemo(() => {
    return Array.from({ length: hotel.totalTables || 10 }, (_, idx) => {
      const tableNum = idx + 1;
      const tOrders = orders.filter((o) => o.tableNumber === tableNum);
      const pendingOrders = tOrders.filter((o) => o.paymentStatus !== 'paid');
      const paidOrders = tOrders.filter((o) => o.paymentStatus === 'paid');
      const pendingTotal = pendingOrders.reduce((s, o) => s + o.total, 0);
      const recentlyPaid = Boolean(recentlyPaidTables[tableNum]);
      const lastPaidAmount = recentlyPaid
        ? paidOrders.reduce((s, o) => s + o.total, 0)
        : 0;
      return {
        tableNum,
        orders: tOrders,
        pendingOrders,
        pendingTotal,
        recentlyPaid,
        lastPaidAmount
      };
    });
  }, [hotel.totalTables, orders, recentlyPaidTables]);

  const handleSaveHotel = async (e) => {
    e.preventDefault();
    if (!hotelForm) return;
    await updateHotel(hotelForm);
    setHotelForm(null);
  };

  const handleAddMenu = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.price) return;
    await addMenuItem(newItem);
    setNewItem({ ...newItem, name: '', price: '', description: '' });
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';

  if (state?.subscription && (state.subscription.status !== 'active' || state.isServiceActive === false)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">🔒</div>
        <h1 className="mt-4 text-xl font-extrabold">{hotel.name} — Paused</h1>
        <p className="mt-2 rounded-full bg-red-500/20 px-4 py-1 text-xs font-bold text-red-300">
          Subscription Expired or Under Maintenance
        </p>
        <p className="mt-3 max-w-sm text-xs text-slate-400">
          Your ScanQ Admin &amp; QR ordering is paused. Contact ScanQ Owner (Vishal Jain) to reactivate.
        </p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <PinLock
        roleLabel="Admin"
        verifyPin={verifyPin}
        onUnlocked={() => {
          sessionStorage.setItem(`scanq_admin_${slug}`, '1');
          setUnlocked(true);
        }}
        navigate={navigate}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBF7] pb-24 text-slate-900">
      {/* Dark Charcoal Header (Matches ScanQ Theme) */}
      <header className="no-print sticky top-0 z-30 bg-[#141414] px-4 py-3 text-white shadow-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigate('/')}
              className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
              title="Back to Hub"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight">
                  Scan<span className="text-orange-400">Q</span>
                </span>
                <span className="rounded-full bg-orange-500/20 px-2 py-0.5 text-[10px] font-bold text-orange-300 border border-orange-500/40">
                  Admin
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                {hotel.name} •{' '}
                <span className={connected ? 'text-emerald-400' : 'text-red-400'}>
                  {connected ? '● Live' : '○ Offline'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all shadow-sm active:scale-95 ${
                soundOn
                  ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/50 hover:bg-emerald-400'
                  : 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
              }`}
              title={soundOn ? 'Click to Mute' : 'Click to Turn On Sound'}
            >
              {soundOn ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-950 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-950"></span>
                  </span>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Sound: ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-red-400" />
                  <span>Sound: OFF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-4">
        {/* Sticky Live QR Scan Approval Alerts (Approve / Deny Customer Table Access) */}
        {pendingApprovals.length > 0 && (
          <div className="no-print mb-4 space-y-2">
            {pendingApprovals.map((req) => (
              <div
                key={req.requestId || req.tableNumber}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-md"
              >
                <div className="flex items-start gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-lg text-white animate-pulse">
                    🔔
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-black text-slate-900">
                        Table #{req.tableNumber} QR Scan Approval
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        {req.distanceMeters != null ? `📍 ${req.distanceMeters}m inside` : '📍 GPS Allowed'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                      Guest: <strong>{req.guestName || 'Guest'}</strong> • {req.deviceLabel || 'Mobile'} • ⏰ {req.timeIST} ({req.dateIST})
                    </p>
                    {req.latitude != null && req.longitude != null && (
                      <p className="mt-0.5 text-[10px] font-mono text-slate-500">
                        GPS: {Number(req.latitude).toFixed(5)}, {Number(req.longitude).toFixed(5)}{' '}
                        <a
                          href={`https://www.google.com/maps?q=${req.latitude},${req.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-sans font-bold text-orange-600 hover:underline"
                        >
                          🗺️ View Map
                        </a>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approveTableAccess && approveTableAccess(req.tableNumber)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 active:scale-95 transition"
                  >
                    ✅ Approve &amp; Track GPS
                  </button>
                  <button
                    type="button"
                    onClick={() => denyTableAccess && denyTableAccess(req.tableNumber)}
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-red-500 active:scale-95 transition"
                  >
                    🚫 Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Compact Mobile-First KPI Strip */}
        <div className="no-print grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-[11px] font-bold text-emerald-700">🟢 Paid Revenue</p>
            <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
              {hotel.currency}
              {stats.paidAmount}
            </p>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
            <p className="text-[11px] font-bold text-red-700">🔴 Pending Due</p>
            <p className="mt-0.5 text-lg font-extrabold text-red-700">
              {hotel.currency}
              {stats.pendingAmount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-bold text-slate-500">Total Orders</p>
            <p className="mt-0.5 text-lg font-extrabold text-slate-900">{stats.totalOrders}</p>
          </div>
          <div
            onClick={() => setTab('alerts')}
            className="cursor-pointer rounded-2xl border border-orange-200 bg-orange-50 p-3"
          >
            <p className="text-[11px] font-bold text-orange-700">🔔 Staff Alerts</p>
            <p className="mt-0.5 text-lg font-extrabold text-orange-700">{stats.pendingAlerts}</p>
          </div>
        </div>

        {/* Today's Full-Day Sales & Payment Box */}
        <div className="no-print mt-3 rounded-2xl border border-slate-200 bg-[#141414] p-4 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                📊 Today&apos;s Full-Day Summary (आज का हिसाब)
              </p>
              <p className="text-[11px] text-slate-400">
                {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} •{' '}
                {stats.todayOrdersCount} Order(s) Today
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-400">आज की कुल सेल (Total Sale)</p>
              <p className="text-xl font-extrabold text-white">
                {hotel.currency}
                {stats.todayTotalSale}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-xs">
            <div className="rounded-xl bg-emerald-500/15 px-3 py-2">
              <p className="text-[10px] font-semibold text-emerald-300">आज आया पेमेंट (Received)</p>
              <p className="text-sm font-extrabold text-emerald-400">
                {hotel.currency}
                {stats.todayPaid}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2">
              <p className="text-[10px] font-semibold text-slate-300">UPI / Cash Breakup</p>
              <p className="text-[11px] font-bold text-white">
                UPI: {hotel.currency}
                {stats.todayOnlinePaid} • Cash: {hotel.currency}
                {stats.todayCashPaid}
              </p>
            </div>
            <div className="rounded-xl bg-red-500/15 px-3 py-2">
              <p className="text-[10px] font-semibold text-red-300">आज बाकी (Pending)</p>
              <p className="text-sm font-extrabold text-red-400">
                {hotel.currency}
                {stats.todayPending}
              </p>
            </div>
          </div>
        </div>

        {/* TAB 1: TABLES (Mobile-First Grid) */}
        {tab === 'tables' && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Live Tables (Red = Payment Due • Green = Paid)
                </h2>
                <p className="text-[10px] text-slate-500">
                  {hotel.geoFence?.lat
                    ? `🟢 Map Circle Active: ${hotel.geoFence.radiusMeters || 100}m around restaurant`
                    : '⚠️ Set your restaurant location on Map to block outside fake orders'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateHotel({ tableLockEnabled: !tableLockEnabled })}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition ${
                    tableLockEnabled
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'border border-slate-300 bg-slate-100 text-slate-600'
                  }`}
                >
                  {tableLockEnabled ? <Lock className="h-3.5 w-3.5 text-orange-400" /> : <Unlock className="h-3.5 w-3.5" />}
                  Table Lock: {tableLockEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-orange-600 transition"
                >
                  <Map className="h-3.5 w-3.5" />
                  {hotel.geoFence?.lat ? `Map Circle (${hotel.geoFence.radiusMeters || 100}m)` : 'Set Map Circle 📍'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {tableSummaries.map((t) => {
                const hasPending = t.pendingTotal > 0;
                const isBlinkingGreen = t.recentlyPaid;
                const sessionInfo = state?.tableSessions?.[t.tableNum];
                const approvalInfo = tableApprovals?.[t.tableNum];
                const isPendingApproval = approvalInfo?.status === 'pending';
                const isDenied = approvalInfo?.status === 'denied';
                const isOccupied = sessionInfo?.status === 'occupied';

                return (
                  <div
                    key={t.tableNum}
                    className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition-all duration-200 ${
                      isPendingApproval
                        ? 'border-amber-400 bg-amber-50/80 ring-2 ring-amber-400/40'
                        : hasPending
                        ? 'border-red-300 bg-red-50/70 ring-1 ring-red-400/30'
                        : isBlinkingGreen
                        ? 'animate-pulse border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <span className="text-base font-extrabold text-slate-900">Table #{t.tableNum}</span>
                        {isPendingApproval ? (
                          <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-black text-white shadow-xs">
                            ⏳ APPROVAL
                          </span>
                        ) : hasPending ? (
                          <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white shadow-xs">
                            RED • DUE
                          </span>
                        ) : isBlinkingGreen ? (
                          <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-black text-white shadow-xs">
                            GREEN • PAID
                          </span>
                        ) : isOccupied ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                            🔓 Unlocked
                          </span>
                        ) : isDenied ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-extrabold text-red-700">
                            ⛔ Denied
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                            {tableLockEnabled ? '🔒 Locked' : 'Free'}
                          </span>
                        )}
                      </div>

                      <div className="py-3">
                        {isPendingApproval ? (
                          <div className="space-y-1">
                            <p className="text-xs font-extrabold text-amber-900">
                              🔔 Guest scanned QR! Approve?
                            </p>
                            <p className="text-[11px] font-semibold text-slate-600">
                              {approvalInfo.guestName || 'Guest'} • {approvalInfo.distanceMeters != null ? `${approvalInfo.distanceMeters}m away` : 'GPS Allowed'}
                            </p>
                          </div>
                        ) : hasPending ? (
                          <div>
                            <p className="text-xs font-bold text-slate-600">
                              {t.pendingOrders.length} Active Order{t.pendingOrders.length > 1 ? 's' : ''}
                            </p>
                            <p className="mt-1 text-lg font-black text-red-600">
                              Due: {hotel.currency}{t.pendingTotal}
                            </p>
                          </div>
                        ) : isBlinkingGreen ? (
                          <div>
                            <p className="text-base font-extrabold text-emerald-700">
                              Paid: {hotel.currency}{t.lastPaidAmount}
                            </p>
                            <p className="text-[11px] font-semibold text-emerald-600">Auto-resetting soon...</p>
                          </div>
                        ) : isDenied ? (
                          <p className="text-xs font-semibold text-red-600">
                            Last scan denied. Clear table for next guest.
                          </p>
                        ) : (
                          <p className="text-xs font-medium text-slate-400">
                            {tableLockEnabled && !isOccupied ? 'Scan triggers Admin approval' : 'Ready for guest'}
                          </p>
                        )}

                        {isOccupied && (
                          <div className="mt-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-1.5 rounded-xl bg-orange-100/80 px-2.5 py-1 text-[11px] font-extrabold text-orange-950">
                              <span>👤 Seated: <strong>{sessionInfo?.guestName || 'Guest'}</strong></span>
                              {(sessionInfo?.familyCount || 1) > 1 && (
                                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-black text-orange-800">
                                  👥 {sessionInfo.familyCount} Devices
                                </span>
                              )}
                            </div>
                            {sessionInfo?.passcode && (
                              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px]">
                                <span className="font-bold text-slate-700">
                                  🔑 Code: <strong className="font-mono text-xs text-slate-900">{sessionInfo.passcode}</strong>
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                                    sessionInfo.codeVerified
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {sessionInfo.codeVerified
                                    ? sessionInfo.expiresAt
                                      ? `⏳ ${Math.max(1, Math.ceil((sessionInfo.expiresAt - Date.now()) / 60000))}m left`
                                      : '✅ Verified'
                                    : '⏳ Entering'}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                      {isPendingApproval && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => approveTableAccess && approveTableAccess(t.tableNum)}
                            className="rounded-xl bg-emerald-600 py-2 text-[11px] font-extrabold text-white shadow-xs hover:bg-emerald-500"
                          >
                            ✅ Approve
                          </button>
                          <button
                            onClick={() => denyTableAccess && denyTableAccess(t.tableNum)}
                            className="rounded-xl bg-red-600 py-2 text-[11px] font-extrabold text-white shadow-xs hover:bg-red-500"
                          >
                            🚫 Deny
                          </button>
                        </div>
                      )}
                      {hasPending && (
                        <button
                          onClick={async () => {
                            setRecentlyPaidTables((prev) => ({ ...prev, [t.tableNum]: true }));
                            setTimeout(() => {
                              setRecentlyPaidTables((prev) => ({ ...prev, [t.tableNum]: false }));
                            }, 5000);
                            await confirmTablePayments(t.tableNum);
                          }}
                          className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 transition active:scale-98"
                        >
                          1-Click Paid &amp; Bill
                        </button>
                      )}
                      {(isOccupied || isDenied) ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={async () => {
                              if (releaseTable) await releaseTable(t.tableNum);
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-100 transition"
                          >
                            🔒 Clear &amp; Lock
                          </button>
                          {blockTableSession && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Block device session & clear Table #${t.tableNum}?`)) {
                                  await blockTableSession(t.tableNum);
                                }
                              }}
                              className="rounded-xl border border-red-200 bg-red-50 py-2 text-[10px] font-bold text-red-700 hover:bg-red-100 transition"
                            >
                              🚫 Block Device
                            </button>
                          )}
                        </div>
                      ) : (
                        tableLockEnabled && !isPendingApproval && (
                          <button
                            onClick={() => approveTableAccess && approveTableAccess(t.tableNum)}
                            className="w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100 transition"
                          >
                            🔓 Unlock Table Manually
                          </button>
                        )
                      )}
                      <button
                        onClick={() => navigate(`/r/${slug}/table/${t.tableNum}`)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                      >
                        View Table <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS, 1-CLICK BILLING & RECYCLE BIN */}
        {tab === 'orders' && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {showRecycle ? `🗑️ Recycle Bin (${recycleBin.length})` : `All Orders (${orders.length})`}
              </h2>
              <button
                onClick={() => setShowRecycle((r) => !r)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  showRecycle ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                {showRecycle ? '← Back to Orders' : `🗑️ Recycle Bin (${recycleBin.length})`}
              </button>
            </div>

            {showRecycle ? (
              recycleBin.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Recycle Bin is empty.
                </div>
              ) : (
                recycleBin.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        Table #{item.tableNumber} • {item.id} ({hotel.currency}
                        {item.total})
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Deleted: {new Date(item.deletedAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {item.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => restoreOrder(item.id)}
                        className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        ♻️ Restore
                      </button>
                      <button
                        onClick={() => {
                          setPurgeTarget(item.id);
                          setPurgePin('');
                          setPurgeError('');
                        }}
                        className="rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Permanent Delete (PIN)
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No orders yet. Place a test order from Table #5.
              </div>
            ) : (
              orders.map((order) => {
                const isPaid = order.paymentStatus === 'paid';
                return (
                  <div
                    key={order.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 space-y-3.5 ${
                      isPaid ? 'border-emerald-200' : 'border-red-300 ring-1 ring-red-400/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-xl bg-[#141414] px-3 py-1.5 text-xs font-black text-white">
                          Table #{order.tableNumber}
                        </span>
                        <span className="text-xs font-extrabold text-slate-800">{order.id}</span>
                        {order.hasAddOns && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                            ⚡ Round {order.roundCount || 2}
                          </span>
                        )}
                      </div>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" /> PAID
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-800">
                          <AlertCircle className="h-3.5 w-3.5" /> DUE
                        </span>
                      )}
                    </div>

                    {/* Food Items with Badges */}
                    <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-slate-900">
                              <span className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-black text-slate-800">
                                {it.qty}×
                              </span>
                              {it.name}
                            </span>
                            {it.isAddOn && (
                              <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-900">
                                Add-on
                              </span>
                            )}
                            {it.prepType === 'jain' && (
                              <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[9px] font-extrabold">
                                🌿 Jain
                              </span>
                            )}
                            {it.spiceLevel && it.spiceLevel !== 'medium' && (
                              <span className="rounded bg-orange-100 text-orange-800 px-1.5 py-0.5 text-[9px] font-extrabold">
                                🌶️ {it.spiceLevel}
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-slate-600">
                            {hotel.currency}{it.price * it.qty}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.customerNote && (
                      <div className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-950 font-medium">
                        📝 <strong>Kitchen Note:</strong> {order.customerNote}
                      </div>
                    )}

                    {order.utrNumber && (
                      <p className="inline-block rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-950">
                        UPI UTR: {order.utrNumber}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span>Status: <strong className="uppercase text-slate-800">{order.orderStatus}</strong></span>
                      <span>Payment: <strong className="capitalize text-slate-800">{order.paymentMethod.replaceAll('_', ' ')}</strong></span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <div>
                        <span className="text-xs text-slate-400">Total Bill</span>
                        <p className="text-lg font-black text-slate-950">
                          {hotel.currency}{order.total}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!isPaid && (
                          <button
                            onClick={() => confirmPayment(order.id)}
                            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 transition active:scale-98"
                          >
                            Confirm Payment &amp; Send Bill
                          </button>
                        )}
                        <button
                          onClick={() => deleteOrder(order.id)}
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 transition"
                          title="Move to Recycle Bin"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: STAFF ALERTS, OUTSIDE GPS TRACKING & FEEDBACK */}
        {tab === 'alerts' && (
          <div className="mt-4 space-y-5">
            {/* Outside Radius Blocked Scans / Order Attempts Tracker */}
            <div>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-red-600">
                  <MapPin className="h-4 w-4 text-red-600" />
                  Outside GPS Order &amp; Scan Tracker ({outsideAttempts.length})
                </h2>
                {outsideAttempts.length > 0 && clearOutsideAttempts && (
                  <button
                    type="button"
                    onClick={() => clearOutsideAttempts()}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    🧹 Clear Logs
                  </button>
                )}
              </div>
              {outsideAttempts.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
                  No outside geofence scan/order attempts recorded.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {outsideAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/70 p-3.5"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                            Table #{att.tableNumber} • {att.action}
                          </span>
                          <span className="text-xs font-extrabold text-red-800">
                            {att.distanceMeters != null ? `${att.distanceMeters}m away (Circle: ${att.allowedRadius}m)` : 'Outside Boundary'}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-700">
                          📅 {att.dateIST} • ⏰ {att.timeIST} • 📱 {att.deviceLabel || 'Mobile'}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500">
                          Lat/Lng: {att.latitude}, {att.longitude} {att.ip ? `• IP: ${att.ip}` : ''}
                        </p>
                      </div>
                      <a
                        href={att.mapsUrl || `https://www.google.com/maps?q=${att.latitude},${att.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-black"
                      >
                        🗺️ Track on Map
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <BellRing className="h-4 w-4 text-orange-500" />
                Pending Staff Requests ({pendingRequests.length})
              </h2>
              {pendingRequests.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  No pending requests from tables.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {pendingRequests.map((sr) => (
                    <div
                      key={sr.id}
                      className="flex items-center justify-between rounded-2xl border border-orange-300 bg-orange-50 p-3.5"
                    >
                      <div>
                        <span className="text-xs font-extrabold text-orange-700">Table #{sr.tableNumber}</span>
                        <p className="text-xs font-semibold text-slate-800">{sr.label}</p>
                      </div>
                      <button
                        onClick={() => resolveServiceRequest(sr.id)}
                        className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Star className="h-4 w-4 text-amber-500" />
                Customer Feedback ({feedbacks.length})
              </h2>
              {feedbacks.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  No customer feedback submitted yet.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {feedbacks.map((fb) => (
                    <div key={fb.id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          Table #{fb.tableNumber}
                        </span>
                        <span className="text-xs font-bold text-amber-500">
                          {'★'.repeat(fb.rating)}{'☆'.repeat(5 - fb.rating)}
                        </span>
                      </div>
                      {fb.comment && <p className="mt-1 text-xs text-slate-600">{fb.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MENU & HOTEL SETTINGS */}
        {tab === 'menu' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-extrabold text-slate-900">Hotel & Table Settings</h2>
              <form onSubmit={handleSaveHotel} className="mt-3 space-y-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Hotel Name</label>
                  <input
                    type="text"
                    value={hotelForm ? hotelForm.name : hotel.name}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Tagline</label>
                  <input
                    type="text"
                    value={hotelForm ? hotelForm.tagline : hotel.tagline}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), tagline: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Tables</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={hotelForm ? hotelForm.totalTables : hotel.totalTables}
                      onChange={(e) =>
                        setHotelForm({ ...(hotelForm || hotel), totalTables: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">GST %</label>
                    <input
                      type="number"
                      min="0"
                      max="28"
                      value={hotelForm ? hotelForm.gstPercent : hotel.gstPercent}
                      onChange={(e) =>
                        setHotelForm({ ...(hotelForm || hotel), gstPercent: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">UPI ID (for Instant Pay QR)</label>
                  <input
                    type="text"
                    placeholder="e.g. yourshop@upi"
                    value={hotelForm ? hotelForm.upiId || '' : hotel.upiId || ''}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), upiId: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Admin PIN</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={hotelForm ? hotelForm.adminPin || '1234' : hotel.adminPin || '1234'}
                      onChange={(e) => setHotelForm({ ...(hotelForm || hotel), adminPin: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Kitchen PIN</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={hotelForm ? hotelForm.kitchenPin || '1234' : hotel.kitchenPin || '1234'}
                      onChange={(e) => setHotelForm({ ...(hotelForm || hotel), kitchenPin: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Change Portal Login Password</label>
                  <input
                    type="password"
                    placeholder="Enter new password (optional)"
                    value={hotelForm ? hotelForm.ownerPassword || '' : ''}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), ownerPassword: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                  {/* Map Circle Protection Toggle */}
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <Shield className="h-3.5 w-3.5 text-orange-500" />
                        Map Circle Geo-Fence (GPS Required)
                      </span>
                      <p className="text-[10px] text-slate-500">
                        Customer must allow GPS; orders outside the map circle are blocked &amp; tracked.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={(hotelForm || hotel).geoFence?.enabled !== false}
                      onChange={async (e) => {
                        const nextGeo = { ...((hotelForm || hotel).geoFence || {}), enabled: e.target.checked };
                        setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
                        await updateHotel({ geoFence: nextGeo });
                        setGeoStatusMsg(e.target.checked ? '✅ Map GPS Protection Enabled' : 'Map GPS Protection Disabled');
                      }}
                    />
                  </div>

                  {/* Active Circle Banner */}
                  {(hotelForm || hotel).geoFence?.lat ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-extrabold text-emerald-800">
                      🟢 MAP CIRCLE ACTIVE: Orders beyond {(hotelForm || hotel).geoFence?.radiusMeters || 100}m are BLOCKED &amp; Tracked.
                      <div className="mt-0.5 text-[10px] font-mono font-medium text-emerald-700">
                        Center: {Number((hotelForm || hotel).geoFence.lat).toFixed(5)}, {Number((hotelForm || hotel).geoFence.lng).toFixed(5)}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-bold text-amber-900">
                      ⚠️ Pin your restaurant live location on the Map below to activate the circle fence!
                    </div>
                  )}

                  {/* Single Clean Visual Map Button */}
                  <button
                    type="button"
                    onClick={() => setShowMapModal(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-black text-white shadow-md hover:bg-black active:scale-98 transition"
                  >
                    <Map className="h-4 w-4 text-orange-400" />
                    🗺️ Open Live Map &amp; Set Circle Boundary
                  </button>

                  {/* Table Lock (Admin Scan Approval) Toggle */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <Lock className="h-3.5 w-3.5 text-orange-500" />
                        Table Lock (Admin Scan Approval)
                      </span>
                      <p className="text-[10px] text-slate-500">
                        Every Table QR scan waits for Admin Approve / Deny before opening the menu.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={(hotelForm || hotel).tableLockEnabled !== false}
                      onChange={async (e) => {
                        const nextVal = e.target.checked;
                        setHotelForm({ ...(hotelForm || hotel), tableLockEnabled: nextVal });
                        await updateHotel({ tableLockEnabled: nextVal });
                        setGeoStatusMsg(nextVal ? '🔐 Table Lock ON (Scan Approval Active)' : '🔓 Table Lock OFF');
                      }}
                    />
                  </div>

                  {/* Family Auto-Open Dining Timer Duration */}
                  <div className="border-t border-slate-200 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-slate-800">
                        ⏳ Dining Timer (Family Auto-Open Window):
                      </span>
                      <span className="text-[10px] font-black text-orange-600">
                        {(hotelForm || hotel).diningSessionMinutes || 60} mins
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Same table family members auto-open without OTP until bill turns Green or timer ends.
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[30, 60, 90, 120].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={async () => {
                            setHotelForm({ ...(hotelForm || hotel), diningSessionMinutes: mins });
                            await updateHotel({ diningSessionMinutes: mins });
                            setGeoStatusMsg(`⏳ Dining Timer set to ${mins} minutes!`);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            Number((hotelForm || hotel).diningSessionMinutes || 60) === mins
                              ? 'bg-orange-500 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {mins} mins
                        </button>
                      ))}
                    </div>
                  </div>

                  {geoStatusMsg && (
                    <p className="text-[11px] font-bold text-slate-700">{geoStatusMsg}</p>
                  )}
                </div>
                {hotelForm && (
                  <button
                    type="submit"
                    className="w-full rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white"
                  >
                    Save Settings
                  </button>
                )}
              </form>

              <h3 className="mt-5 border-t border-slate-100 pt-4 text-sm font-extrabold text-slate-900">
                Add Menu Product
              </h3>
              <form onSubmit={handleAddMenu} className="mt-2.5 space-y-2">
                <select
                  value={newItem.categoryId}
                  onChange={(e) => setNewItem({ ...newItem, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Item name"
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  placeholder="Price (₹)"
                  value={newItem.price}
                  onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1 rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white"
                >
                  <Plus className="h-4 w-4" /> Add Product
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Utensils className="h-4 w-4 text-orange-500" /> Menu Items ({menu.length})
                </h2>
                {menu.length === 0 && seedDefaultMenu && (
                  <button
                    type="button"
                    onClick={() => seedDefaultMenu()}
                    className="rounded-full bg-orange-500 px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-orange-600"
                  >
                    ✨ Load Sample Menu (17 Dishes)
                  </button>
                )}
              </div>
              {menu.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  No dishes in menu yet. Add a product on the left or click &ldquo;Load Sample Menu&rdquo;.
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {menu.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {item.name}{' '}
                        <span className="ml-1 text-emerald-700">
                          {hotel.currency}
                          {item.price}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">{item.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateMenuItem(item.id, { available: !item.available })}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          item.available ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {item.available ? 'In Stock' : 'Out'}
                      </button>
                      <button
                        onClick={() => deleteMenuItem(item.id)}
                        className="rounded-lg p-1 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: PRINTABLE TABLE QR CODES */}
        {tab === 'qrcodes' && (
          <div className="mt-4">
            <div className="no-print mb-4 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Table QR Codes</h2>
                <p className="text-[11px] text-slate-500">Print & place on tables</p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2 text-xs font-extrabold text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print All
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: hotel.totalTables || 10 }, (_, idx) => {
                const tableNum = idx + 1;
                const sig = tableTokens[tableNum];
                const tableUrl = sig
                  ? `${origin}/q/${slug}/${tableNum}/${sig}`
                  : `${origin}/r/${slug}/table/${tableNum}`;
                return (
                  <div
                    key={tableNum}
                    className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs"
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-500">
                      ScanQ
                    </p>
                    <h3 className="mt-0.5 line-clamp-1 text-[11px] font-bold text-slate-800">{hotel.name}</h3>
                    <div className="my-2.5 rounded-xl border border-slate-100 bg-white p-1.5">
                      <QRCodeSVG value={tableUrl} size={110} />
                    </div>
                    <span className="rounded-full bg-[#141414] px-3 py-1 text-[11px] font-extrabold text-white">
                      Table No. {tableNum}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white px-2 py-2 shadow-lg">
        <div className="mx-auto flex max-w-md items-center justify-around">
          {[
            { id: 'tables', label: 'Tables', icon: LayoutGrid, badge: pendingApprovals.length },
            { id: 'orders', label: 'Orders', icon: ClipboardList },
            { id: 'alerts', label: 'Alerts', icon: BellRing, badge: stats.pendingAlerts + outsideAttempts.length },
            { id: 'menu', label: 'Menu', icon: Settings },
            { id: 'qrcodes', label: 'QR', icon: QrCode }
          ].map((nav) => {
            const Icon = nav.icon;
            const active = tab === nav.id;
            return (
              <button
                key={nav.id}
                onClick={() => setTab(nav.id)}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 transition ${
                  active ? 'text-orange-500' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className="h-5 w-5" />
                {nav.badge > 0 && (
                  <span className="absolute right-1.5 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-extrabold text-white">
                    {nav.badge}
                  </span>
                )}
                <span className="text-[10px] font-bold">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Permanent Delete Admin PIN Modal */}
      {purgeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPurgeError('');
              try {
                await purgeOrder(purgeTarget, purgePin);
                setPurgeTarget(null);
              } catch (err) {
                setPurgeError(err.message || 'Wrong Admin PIN');
              }
            }}
            className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl"
          >
            <h3 className="text-sm font-extrabold text-slate-900">Admin PIN Required</h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Enter Owner&apos;s Admin PIN to permanently delete {purgeTarget}.
            </p>
            <input
              type="password"
              inputMode="numeric"
              value={purgePin}
              onChange={(e) => setPurgePin(e.target.value)}
              placeholder="Admin PIN"
              autoFocus
              className="mt-3 w-full rounded-xl border border-slate-300 py-2.5 text-center text-base font-extrabold tracking-widest"
            />
            {purgeError && <p className="mt-1.5 text-[11px] font-bold text-red-600">{purgeError}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-full bg-red-600 py-2 text-xs font-extrabold text-white"
              >
                Delete Forever
              </button>
              <button
                type="button"
                onClick={() => setPurgeTarget(null)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Visual Geo-Fence Map Modal */}
      <GeoFenceMapModal
        isOpen={showMapModal}
        onClose={() => setShowMapModal(false)}
        initialLat={(hotelForm || hotel).geoFence?.lat}
        initialLng={(hotelForm || hotel).geoFence?.lng}
        initialRadius={(hotelForm || hotel).geoFence?.radiusMeters || 100}
        hotelName={hotel.name}
        onSave={async (geoData) => {
          const nextGeo = {
            ...((hotelForm || hotel).geoFence || {}),
            enabled: true,
            lat: geoData.lat,
            lng: geoData.lng,
            radiusMeters: geoData.radiusMeters
          };
          setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
          await updateHotel({ geoFence: nextGeo });
          setGeoStatusMsg(`✅ Map Boundary Saved: ${geoData.radiusMeters}m circle around (${geoData.lat.toFixed(4)}, ${geoData.lng.toFixed(4)})!`);
        }}
      />
    </div>
  );
}
