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
  VolumeX
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { playChime, speakHindiAlert, attachAudioUnlock } from '../hooks/useScanQ';
import PinLock from './PinLock';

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
  lastEvent
}) {
  const [unlocked, setUnlocked] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem(`scanq_admin_${slug}`) === '1'
  );
  // Mobile-first bottom nav tabs: 'tables' | 'orders' | 'alerts' | 'menu' | 'qrcodes'
  const [tab, setTab] = useState('tables');
  const [soundOn, setSoundOn] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [hotelForm, setHotelForm] = useState(null);
  const [geoStatusMsg, setGeoStatusMsg] = useState('');
  const [liveAdminDist, setLiveAdminDist] = useState(null);

  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    const gf = (hotelForm || state?.hotel)?.geoFence;
    if (tab !== 'menu' || !gf?.lat || !gf?.lng || !navigator.geolocation) {
      setLiveAdminDist(null);
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const R = 6371000;
        const toRad = (v) => (v * Math.PI) / 180;
        const dLat = toRad(pos.coords.latitude - Number(gf.lat));
        const dLon = toRad(pos.coords.longitude - Number(gf.lng));
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(toRad(Number(gf.lat))) *
            Math.cos(toRad(pos.coords.latitude)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        setLiveAdminDist(Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [tab, hotelForm, state?.hotel]);
  const [newItem, setNewItem] = useState({
    categoryId: 'cat-roti',
    name: '',
    price: '',
    veg: true,
    description: ''
  });

  React.useEffect(() => attachAudioUnlock(), []);

  React.useEffect(() => {
    if (!lastEvent || !soundOn) return;
    if (
      lastEvent.type === 'order_created' ||
      lastEvent.type === 'service_request' ||
      lastEvent.type === 'feedback_added'
    ) {
      playChime('alert');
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
      const latestPaidAt = paidOrders.reduce((max, o) => {
        const ts = new Date(o.paidAt || o.createdAt).getTime();
        return ts > max ? ts : max;
      }, 0);
      const recentlyPaid = pendingTotal === 0 && latestPaidAt > 0 && now - latestPaidAt < 5000;
      const lastPaidAmount = recentlyPaid
        ? paidOrders
            .filter((o) => now - new Date(o.paidAt || o.createdAt).getTime() < 5000)
            .reduce((s, o) => s + o.total, 0)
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
  }, [hotel.totalTables, orders, now]);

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

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                playChime('alert');
                speakHindiAlert('order_created', { tableNumber: 1 });
              }}
              className="rounded-full bg-orange-500/20 px-2.5 py-1.5 text-[11px] font-bold text-orange-300 hover:bg-orange-500/30"
              title="Test Sound & Hindi Voice"
            >
              🔊 Test
            </button>
            <button
              onClick={() => setSoundOn((s) => !s)}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold ${
              soundOn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
            }`}
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundOn ? 'Sound' : 'Muted'}
          </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-4">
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
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Live Tables (Red = Payment Due • Green = Paid)
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {tableSummaries.map((t) => {
                const hasPending = t.pendingTotal > 0;
                const isBlinkingGreen = t.recentlyPaid;
                return (
                  <div
                    key={t.tableNum}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 shadow-2xs transition ${
                      hasPending
                        ? 'border-red-400 bg-red-50'
                        : isBlinkingGreen
                        ? 'animate-pulse border-emerald-500 bg-emerald-100 ring-2 ring-emerald-400/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-slate-900">Table #{t.tableNum}</span>
                        {hasPending ? (
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            RED
                          </span>
                        ) : isBlinkingGreen ? (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            GREEN
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Free
                          </span>
                        )}
                      </div>

                      {hasPending ? (
                        <div className="mt-2 text-xs">
                          <p className="text-[11px] text-slate-600">{t.pendingOrders.length} active order(s)</p>
                          <p className="mt-0.5 font-extrabold text-red-700">
                            Due: {hotel.currency}
                            {t.pendingTotal}
                          </p>
                        </div>
                      ) : isBlinkingGreen ? (
                        <div className="mt-2 text-xs">
                          <p className="font-extrabold text-emerald-700">
                            Paid: {hotel.currency}
                            {t.lastPaidAmount}
                          </p>
                          <p className="text-[10px] text-emerald-600">Resetting in 5s...</p>
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] text-slate-400">Free / Ready</p>
                      )}
                    </div>

                    <div className="mt-3 flex flex-col gap-1.5">
                      {hasPending && (
                        <button
                          onClick={() => confirmTablePayments(t.tableNum)}
                          className="w-full rounded-full bg-emerald-600 py-2 text-[11px] font-extrabold text-white shadow-xs hover:bg-emerald-500"
                        >
                          1-Click Paid & Bill
                        </button>
                      )}
                      <button
                        onClick={() => navigate(`/r/${slug}/table/${t.tableNum}`)}
                        className="flex w-full items-center justify-center gap-1 rounded-full border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-700"
                      >
                        View <ExternalLink className="h-3 w-3" />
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
                    className={`rounded-2xl border bg-white p-4 shadow-2xs ${
                      isPaid ? 'border-emerald-200' : 'border-red-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-[#141414] px-2.5 py-1 text-xs font-extrabold text-white">
                          Table #{order.tableNumber}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">{order.id}</span>
                      </div>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Green • Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-700">
                          <AlertCircle className="h-3.5 w-3.5" /> Red • Due
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-600">
                      {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    {order.utrNumber && (
                      <p className="mt-1 inline-block rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-900">
                        UPI UTR: {order.utrNumber}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      Status: <strong className="uppercase text-slate-700">{order.orderStatus}</strong> •{' '}
                      {order.paymentMethod.replaceAll('_', ' ')}
                    </p>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-base font-extrabold text-slate-900">
                        {hotel.currency}
                        {order.total}
                      </span>
                      <div className="flex items-center gap-2">
                        {!isPaid && (
                          <button
                            onClick={() => confirmPayment(order.id)}
                            className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-500"
                          >
                            Confirm Payment &amp; Send Bill
                          </button>
                        )}
                        <button
                          onClick={() => deleteOrder(order.id)}
                          className="rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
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

        {/* TAB 3: STAFF ALERTS & CUSTOMER FEEDBACK */}
        {tab === 'alerts' && (
          <div className="mt-4 space-y-5">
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
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-800">
                      📍 Geo-Fence (Anti-Fake Order Lock)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean((hotelForm || hotel).geoFence?.enabled)}
                      onChange={async (e) => {
                        const nextGeo = { ...((hotelForm || hotel).geoFence || {}), enabled: e.target.checked };
                        setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
                        await updateHotel({ geoFence: nextGeo });
                        setGeoStatusMsg(e.target.checked ? '✅ Geo-Fence Enabled' : 'Geo-Fence Disabled');
                      }}
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!navigator.geolocation) {
                          setGeoStatusMsg('❌ GPS not supported on this device');
                          return;
                        }
                        setGeoStatusMsg('📍 Capturing Center GPS...');
                        navigator.geolocation.getCurrentPosition(
                          async (pos) => {
                            const nextGeo = {
                              ...((hotelForm || hotel).geoFence || {}),
                              enabled: true,
                              lat: pos.coords.latitude,
                              lng: pos.coords.longitude,
                              radiusMeters: (hotelForm || hotel).geoFence?.radiusMeters || 30
                            };
                            setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
                            await updateHotel({ geoFence: nextGeo });
                            setGeoStatusMsg('✅ Center GPS Saved! Now walk to gate & tap Measure.');
                          },
                          (err) => {
                            setGeoStatusMsg(`❌ GPS Error: ${err.message || 'Please allow Location permission'}`);
                          },
                          { enableHighAccuracy: true, timeout: 12000 }
                        );
                      }}
                      className="rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-bold text-white"
                    >
                      1. Set Center GPS
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const gf = (hotelForm || hotel).geoFence;
                        if (!gf?.lat || !gf?.lng) {
                          setGeoStatusMsg('❌ First tap "1. Set Center GPS" inside the hotel!');
                          return;
                        }
                        if (!navigator.geolocation) {
                          setGeoStatusMsg('❌ GPS not supported on this device');
                          return;
                        }
                        setGeoStatusMsg('📏 Measuring distance from Center...');
                        navigator.geolocation.getCurrentPosition(
                          async (pos) => {
                            const R = 6371000;
                            const toRad = (v) => (v * Math.PI) / 180;
                            const dLat = toRad(pos.coords.latitude - Number(gf.lat));
                            const dLon = toRad(pos.coords.longitude - Number(gf.lng));
                            const a =
                              Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                              Math.cos(toRad(Number(gf.lat))) *
                                Math.cos(toRad(pos.coords.latitude)) *
                                Math.sin(dLon / 2) *
                                Math.sin(dLon / 2);
                            const measured = Math.max(5, Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
                            const nextGeo = { ...gf, enabled: true, radiusMeters: measured };
                            setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
                            await updateHotel({ geoFence: nextGeo });
                            setGeoStatusMsg(`✅ Measured & Saved Range: ${measured}m!`);
                          },
                          (err) => {
                            setGeoStatusMsg(`❌ GPS Error: ${err.message || 'Please allow Location permission'}`);
                          },
                          { enableHighAccuracy: true, timeout: 12000 }
                        );
                      }}
                      className="rounded-lg bg-orange-500 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-orange-600"
                    >
                      2. Measure on Mobile
                    </button>
                  </div>

                  {liveAdminDist !== null && (
                    <div className="mt-2 rounded-lg bg-orange-100 px-2.5 py-1.5 text-[11px] font-extrabold text-orange-900">
                      📍 Live Distance from Center: {liveAdminDist}m
                    </div>
                  )}
                  {geoStatusMsg && (
                    <p className="mt-1.5 text-[11px] font-bold text-slate-700">{geoStatusMsg}</p>
                  )}

                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-slate-500">Edit Range (Meters)</label>
                      <input
                        type="number"
                        min="5"
                        max="5000"
                        value={(hotelForm || hotel).geoFence?.radiusMeters ?? 30}
                        onChange={(e) =>
                          setHotelForm({
                            ...(hotelForm || hotel),
                            geoFence: {
                              ...((hotelForm || hotel).geoFence || {}),
                              radiusMeters: Math.max(5, Number(e.target.value) || 5)
                            }
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextGeo = (hotelForm || hotel).geoFence || { enabled: true, radiusMeters: 30 };
                        await updateHotel({ geoFence: nextGeo });
                        setHotelForm(null);
                        setGeoStatusMsg(`✅ Range Saved: ${nextGeo.radiusMeters || 30}m`);
                      }}
                      className="mt-4 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white"
                    >
                      Save Range
                    </button>
                  </div>

                  {(hotelForm || hotel).geoFence?.lat && (
                    <p className="mt-1.5 text-[10px] font-semibold text-emerald-700">
                      Active Center: {Number((hotelForm || hotel).geoFence.lat).toFixed(4)},{' '}
                      {Number((hotelForm || hotel).geoFence.lng).toFixed(4)} • Range:{' '}
                      {(hotelForm || hotel).geoFence.radiusMeters || 30}m
                    </p>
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
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Utensils className="h-4 w-4 text-orange-500" /> Menu Items ({menu.length})
              </h2>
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
            { id: 'tables', label: 'Tables', icon: LayoutGrid },
            { id: 'orders', label: 'Orders', icon: ClipboardList },
            { id: 'alerts', label: 'Alerts', icon: BellRing, badge: stats.pendingAlerts },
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
    </div>
  );
}
