import React, { useState, useMemo } from 'react';
import {
  ChefHat,
  Clock,
  Volume2,
  VolumeX,
  ArrowLeft,
  CheckCircle2,
  BellRing,
  Flame,
  Search,
  LogOut,
  Layers,
  Utensils
} from 'lucide-react';
import { playChime, speakHindiAlert, attachAudioUnlock, isAudioSuspended, unlockAudioExplicit } from '../hooks/useScanQ';
import PinLock from './PinLock';

export default function KitchenPanel({
  state,
  slug = 'royal-spice',
  connected,
  navigate,
  verifyPin,
  updateOrderStatus,
  resolveServiceRequest,
  deleteOrder,
  blockTableSession,
  restoreHisab,
  lastEvent
}) {
  const [unlocked, setUnlocked] = useState(
    () =>
      typeof window !== 'undefined' &&
      sessionStorage.getItem('scanq_kitchen') === '1' &&
      Boolean(sessionStorage.getItem(`scanq_auth_kitchen_${slug}`) || sessionStorage.getItem(`scanq_auth_admin_${slug}`))
  );

  React.useEffect(() => {
    const onExpired = () => setUnlocked(false);
    window.addEventListener('scanq_auth_expired', onExpired);
    return () => window.removeEventListener('scanq_auth_expired', onExpired);
  }, []);
  const [soundOn, setSoundOn] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('scanq_sound');
      return saved === null ? true : saved === '1';
    }
    return true;
  });
  const [audioNeedsTap, setAudioNeedsTap] = useState(() => isAudioSuspended());

  const lastHandledEventRef = React.useRef(null);

  const handleActivateSoundBox = async () => {
    await unlockAudioExplicit();
    setAudioNeedsTap(false);
    playChime('alert');
    speakHindiAlert('order_created', { tableNumber: 1 });
  };

  const toggleSound = async () => {
    await unlockAudioExplicit();
    setAudioNeedsTap(false);
    setSoundOn((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('scanq_sound', next ? '1' : '0');
      }
      if (next) {
        speakHindiAlert('order_created', { tableNumber: 1 });
      }
      return next;
    });
  };
  const [filter, setFilter] = useState('active');
  const [kitchenNotice, setKitchenNotice] = useState(null);
  const autoRestoredRef = React.useRef(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [exitPin, setExitPin] = useState('');
  const [exitError, setExitError] = useState('');

  const handleExitWithAdminPin = async (e) => {
    e.preventDefault();
    setExitError('');
    try {
      await verifyPin('admin', exitPin);
      sessionStorage.removeItem('scanq_kitchen');
      setExitModalOpen(false);
      navigate('/connect');
    } catch {
      setExitError('Invalid Admin PIN. Only Owner can exit Kitchen mode.');
    }
  };

  React.useEffect(() => {
    const cleanup = attachAudioUnlock();
    const check = () => setAudioNeedsTap(isAudioSuspended());
    window.addEventListener('pointerdown', check, { passive: true });
    // Keep WebAudio context awake during long idle kitchen shifts
    const ka = setInterval(() => {
      if (soundOn) unlockAudioExplicit().then((ok) => ok && setAudioNeedsTap(false));
    }, 15000);
    return () => {
      cleanup();
      window.removeEventListener('pointerdown', check);
      clearInterval(ka);
    };
  }, [soundOn]);

  // Repeat alert chime every 20s only for Admin-approved unacknowledged 'placed' orders
  const pendingOrdersCount = (state?.orders || []).filter(
    (o) => o.orderStatus === 'placed' && o.adminApprovalStatus === 'approved'
  ).length;
  React.useEffect(() => {
    if (!unlocked || !soundOn || pendingOrdersCount === 0) return;
    const reminder = setInterval(() => {
      playChime('alert');
    }, 20000);
    return () => clearInterval(reminder);
  }, [unlocked, soundOn, pendingOrdersCount]);

  React.useEffect(() => {
    if (!lastEvent || lastEvent._uid === lastHandledEventRef.current) return;
    lastHandledEventRef.current = lastEvent._uid;
    if (!soundOn) return;
    if (
      lastEvent.type === 'order_approved' ||
      lastEvent.type === 'service_request' ||
      (lastEvent.type === 'order_updated' && lastEvent.payload?.isAddOn && lastEvent.payload?.adminApprovalStatus === 'approved')
    ) {
      speakHindiAlert(lastEvent.type === 'order_approved' ? 'order_created' : lastEvent.type, lastEvent.payload);
    }
  }, [lastEvent, soundOn]);

  // Cache orders in browser & auto-restore if free server container restarted blank
  React.useEffect(() => {
    if (typeof window === 'undefined' || !state) return;
    const key = `scanq_hisab_${slug}`;
    const ordersList = state.orders || [];
    const expList = state.expenses || [];
    const binLen = state.recycleBin?.length || 0;
    try {
      if (ordersList.length > 0 || expList.length > 0) {
        localStorage.setItem(key, JSON.stringify({ orders: ordersList.slice(0, 150), expenses: expList.slice(0, 150), savedAt: Date.now() }));
      } else if (binLen === 0 && !autoRestoredRef.current && restoreHisab) {
        autoRestoredRef.current = true;
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.orders?.length > 0 || parsed.expenses?.length > 0)) {
            restoreHisab({ orders: parsed.orders || [], expenses: parsed.expenses || [] }).catch(() => {});
          }
        }
      }
    } catch {}
  }, [state, slug, restoreHisab]);

  React.useEffect(() => {
    if (!kitchenNotice) return;
    const t = setTimeout(() => setKitchenNotice(null), 5000);
    return () => clearTimeout(t);
  }, [kitchenNotice]);

  if (state?.subscription && (state.subscription.status !== 'active' || state.isServiceActive === false)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">🔒</div>
        <h1 className="mt-4 text-xl font-extrabold">{state?.hotel?.name || 'ScanQ'} — Paused</h1>
        <p className="mt-2 rounded-full bg-red-500/20 px-4 py-1 text-xs font-bold text-red-300">
          Subscription Expired or Under Maintenance
        </p>
        <p className="mt-3 max-w-sm text-xs text-slate-400">
          Kitchen Display is paused. Contact ScanQ Owner to reactivate.
        </p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <PinLock
        roleLabel="Kitchen"
        verifyPin={verifyPin}
        onUnlocked={() => {
          sessionStorage.setItem('scanq_kitchen', '1');
          setUnlocked(true);
        }}
        navigate={navigate}
      />
    );
  }

  // Kitchen Panel shows ONLY Admin-approved orders
  const [searchQuery, setSearchQuery] = useState('');
  const allOrders = (state?.orders || []).filter((o) => o.adminApprovalStatus === 'approved');
  const pendingCount = allOrders.filter((o) => o.orderStatus === 'placed').length;
  const preparingCount = allOrders.filter((o) => o.orderStatus === 'preparing').length;
  const readyCount = allOrders.filter((o) => o.orderStatus === 'ready').length;
  const activeCount = allOrders.filter((o) => o.orderStatus !== 'delivered').length;
  const completedCount = allOrders.filter((o) => o.orderStatus === 'delivered').length;

  const batchItems = useMemo(() => {
    const map = {};
    allOrders
      .filter((o) => o.orderStatus === 'placed' || o.orderStatus === 'preparing')
      .forEach((o) => {
        (o.items || []).forEach((it) => {
          map[it.name] = (map[it.name] || 0) + (Number(it.qty) || 1);
        });
      });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [allOrders]);

  const orders = allOrders.filter((o) => {
    if (filter === 'pending' && o.orderStatus !== 'placed') return false;
    else if (filter === 'preparing' && o.orderStatus !== 'preparing') return false;
    else if (filter === 'ready' && o.orderStatus !== 'ready') return false;
    else if (filter === 'active' && o.orderStatus === 'delivered') return false;
    else if (filter === 'delivered' && o.orderStatus !== 'delivered') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchTable = String(o.tableNumber).includes(q) || `table ${o.tableNumber}`.includes(q);
      const matchId = String(o.id || '').toLowerCase().includes(q);
      const matchDish = (o.items || []).some((it) => it.name.toLowerCase().includes(q));
      if (!matchTable && !matchId && !matchDish) return false;
    }
    return true;
  });
  const pendingRequests = (state?.serviceRequests || []).filter((s) => s.status === 'pending');
  const etaOptions = [5, 10, 15, 20, 30];

  const handleKitchenDeleteOrder = async (orderId) => {
    if (!deleteOrder) return;
    try {
      const remaining = allOrders.filter((o) => o.id !== orderId);
      localStorage.setItem(
        `scanq_hisab_${slug}`,
        JSON.stringify({ orders: remaining.slice(0, 150), expenses: (state?.expenses || []).slice(0, 150), savedAt: Date.now() })
      );
    } catch {}
    await deleteOrder(orderId);
  };

  return (
    <div className="min-h-screen bg-[#09080E] text-white bg-[radial-gradient(ellipse_at_top_left,rgba(168,85,247,0.14),transparent_48%),radial-gradient(ellipse_at_bottom_right,rgba(249,115,22,0.10),transparent_45%)]">
      <div className="mx-auto flex max-w-[1440px] gap-5 p-3 sm:p-5">
        {/* 2026 Dark Glass Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex flex-col justify-between sticky top-5 h-[calc(100vh-2.5rem)] w-60 shrink-0 rounded-[28px] border border-white/10 bg-[#110F1A]/90 p-4 backdrop-blur-xl shadow-2xl">
          <div>
            <div className="flex items-center gap-2.5 px-2 py-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-orange-500 text-white shadow-md">
                <ChefHat className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-extrabold tracking-tight">
                  Scan<span className="text-purple-300">Q</span> KDS
                </h2>
                <p className="truncate text-[10px] text-slate-400">
                  <span className={connected ? 'text-emerald-400' : 'text-red-400'}>
                    {connected ? '● Live Sync' : '○ Reconnecting'}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-1.5">
              {[
                { id: 'active', label: 'All Active KOTs', icon: Layers, count: activeCount },
                { id: 'pending', label: 'New / Waiting', icon: BellRing, count: pendingCount },
                { id: 'preparing', label: 'Cooking Now', icon: Flame, count: preparingCount },
                { id: 'ready', label: 'Ready to Serve', icon: Utensils, count: readyCount },
                { id: 'delivered', label: 'Completed', icon: CheckCircle2, count: completedCount }
              ].map((nav) => {
                const Icon = nav.icon;
                const active = filter === nav.id;
                return (
                  <button
                    key={nav.id}
                    onClick={() => setFilter(nav.id)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold transition ${
                      active
                        ? 'border border-purple-400/35 bg-gradient-to-r from-purple-500/30 via-fuchsia-500/15 to-transparent text-white shadow-sm'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-purple-300' : 'text-slate-500'}`} />
                      {nav.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        active ? 'bg-purple-500/40 text-purple-100' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {nav.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-white/10 pt-3">
            <button
              onClick={() => {
                setExitPin('');
                setExitError('');
                setExitModalOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-slate-400 hover:bg-white/5 hover:text-white transition"
            >
              <ArrowLeft className="h-4 w-4" /> Exit (Admin PIN)
            </button>
            <button
              onClick={() => {
                sessionStorage.removeItem('scanq_kitchen');
                sessionStorage.removeItem(`scanq_auth_kitchen_${slug}`);
                setUnlocked(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-red-300/80 hover:bg-red-500/15 hover:text-red-200 transition"
            >
              <LogOut className="h-4 w-4" /> Lock KDS
            </button>
          </div>
        </aside>

        {/* Right Main 2026 Glass KDS Workspace */}
        <div className="min-w-0 flex-1">
          {/* Top Glass Header */}
          <header className="sticky top-3 z-20 mb-4 rounded-3xl border border-white/10 bg-[#12101B]/90 px-4 py-3 backdrop-blur-xl shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setExitPin('');
                    setExitError('');
                    setExitModalOpen(true);
                  }}
                  className="lg:hidden rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20"
                  title="Exit Kitchen (Admin PIN required)"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                    Kitchen Command, <span className="text-purple-300">{state?.hotel?.name || 'Chef'}</span>
                  </h1>
                  <p className="text-[11px] text-slate-400">
                    Live Order Queue •{' '}
                    <span className={connected ? 'text-emerald-400 font-semibold' : 'text-red-400'}>
                      {connected ? '● Real-time Synced' : '○ Reconnecting...'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search KOTs */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Table # or dish..."
                    className="w-44 sm:w-56 rounded-full border border-white/10 bg-white/5 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-400 focus:border-purple-400/50 focus:outline-none"
                  />
                </div>

                {/* High-Visibility Sound ON / OFF Switch */}
                <button
                  onClick={toggleSound}
                  className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-black transition-all shadow-sm active:scale-95 ${
                    soundOn
                      ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/40 hover:bg-emerald-400'
                      : 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
                  }`}
                  title={soundOn ? 'Click to Mute Sound' : 'Click to Turn On Sound'}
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

            {/* Mobile Filter Strip */}
            <div className="mt-2.5 flex lg:hidden gap-1.5 overflow-x-auto pb-0.5 text-xs">
              {[
                { id: 'pending', label: `New (${pendingCount})` },
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'preparing', label: `Cooking (${preparingCount})` },
                { id: 'ready', label: `Ready (${readyCount})` },
                { id: 'delivered', label: `Done (${completedCount})` }
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setFilter(pill.id)}
                  className={`shrink-0 rounded-full px-3 py-1 font-bold transition ${
                    filter === pill.id
                      ? 'bg-purple-500/35 text-purple-100 border border-purple-400/40'
                      : 'bg-white/5 text-slate-400 border border-white/10'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </header>

          {/* 2026 Bento KDS Overview Row */}
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div
              onClick={() => setFilter('pending')}
              className="cursor-pointer rounded-2xl border border-white/10 bg-[#13111C]/90 p-4 backdrop-blur-md hover:border-orange-400/40 transition"
            >
              <p className="text-[11px] font-bold text-slate-400">New / Waiting KOTs</p>
              <div className="mt-1 flex items-baseline justify-between">
                <p className="text-2xl font-black text-orange-400">{pendingCount}</p>
                <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-300">
                  Needs Action
                </span>
              </div>
            </div>
            <div
              onClick={() => setFilter('preparing')}
              className="cursor-pointer rounded-2xl border border-white/10 bg-[#13111C]/90 p-4 backdrop-blur-md hover:border-purple-400/40 transition"
            >
              <p className="text-[11px] font-bold text-slate-400">Cooking on Stove</p>
              <div className="mt-1 flex items-baseline justify-between">
                <p className="text-2xl font-black text-purple-300">{preparingCount}</p>
                <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200">
                  In Progress
                </span>
              </div>
            </div>
            <div
              onClick={() => setFilter('ready')}
              className="cursor-pointer rounded-2xl border border-white/10 bg-[#13111C]/90 p-4 backdrop-blur-md hover:border-emerald-400/40 transition"
            >
              <p className="text-[11px] font-bold text-slate-400">Ready at Pickup</p>
              <div className="mt-1 flex items-baseline justify-between">
                <p className="text-2xl font-black text-emerald-400">{readyCount}</p>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  Serve Now
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-gradient-to-br from-purple-500/15 via-[#13111C] to-[#13111C] p-4 backdrop-blur-md">
              <p className="text-[11px] font-bold text-purple-200">🔥 Batch Prep Queue</p>
              {batchItems.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-400">All dishes caught up!</p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {batchItems.slice(0, 4).map(([dishName, totalQty]) => (
                    <span
                      key={dishName}
                      className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-100"
                    >
                      {totalQty}x {dishName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <main>
        {kitchenNotice && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
            <span>{kitchenNotice}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setFilter('delivered');
                  setKitchenNotice(null);
                }}
                className="rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-extrabold text-slate-950"
              >
                View Completed ({completedCount}) →
              </button>
              <button onClick={() => setKitchenNotice(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
          </div>
        )}
        {soundOn && audioNeedsTap && (
          <button
            onClick={handleActivateSoundBox}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/20 px-4 py-3 text-xs font-black text-amber-200 animate-pulse hover:bg-amber-500/30"
          >
            <Volume2 className="h-4 w-4 text-amber-300" />
            🔔 Tap Here Once to Activate Loud Kitchen Sound Box &amp; Hindi Voice Alerts!
          </button>
        )}

        {pendingRequests.length > 0 && (
          <div className="mb-6 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-orange-300">
              <BellRing className="h-4 w-4 animate-bounce" />
              Table Service Alerts ({pendingRequests.length})
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {pendingRequests.map((sr) => (
                <div
                  key={sr.id}
                  className="flex items-center justify-between rounded-xl border border-orange-500/30 bg-slate-900 px-3 py-2.5"
                >
                  <div>
                    <span className="text-xs font-extrabold text-orange-400">Table #{sr.tableNumber}</span>
                    <p className="text-xs text-slate-200">{sr.label}</p>
                  </div>
                  <button
                    onClick={() => resolveServiceRequest(sr.id)}
                    className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                  >
                    Done
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/5 p-16 text-center">
            <ChefHat className="mx-auto h-12 w-12 text-slate-600" />
            <p className="mt-3 text-base font-bold text-slate-300">No {filter} orders right now</p>
            <p className="mt-1 text-xs text-slate-500">
              New orders from Customer QR tables appear here instantly.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  order.orderStatus === 'placed'
                    ? 'border-orange-500 bg-slate-900'
                    : order.orderStatus === 'preparing'
                    ? 'border-amber-400 bg-slate-900'
                    : order.orderStatus === 'ready'
                    ? 'border-emerald-500 bg-slate-900'
                    : 'border-white/10 bg-slate-900/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-extrabold text-white">
                      Table #{order.tableNumber}
                    </span>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-300">{order.id}</span>
                      <div className="text-[11px] text-slate-500">
                        {new Date(order.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-full bg-white/10 px-2.5 py-1 font-bold uppercase tracking-wider text-orange-300">
                        {order.orderStatus}
                      </span>
                      {order.hasAddOns && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 animate-pulse">
                          ⚡ Round {order.roundCount || 2} Add-on
                        </span>
                      )}
                    </div>
                    {order.etaMinutes && (
                      <span className="flex items-center gap-1 font-bold text-emerald-400">
                        <Clock className="h-3.5 w-3.5" /> ETA: {order.etaMinutes}m
                      </span>
                    )}
                  </div>

                  {/* Food Prep & Taste Preferences */}
                  {(order.spiceLevel || order.prepType) && (
                    <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      {order.spiceLevel && (
                        <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                          order.spiceLevel === 'high' ? 'bg-red-500/30 text-red-300 border border-red-500/50' :
                          order.spiceLevel === 'low' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                          'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}>
                          🌶️ {String(order.spiceLevel || 'medium').toUpperCase()} SPICE
                        </span>
                      )}
                      {order.prepType === 'jain' && (
                        <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          🌿 PURE JAIN (NO ONION/GARLIC)
                        </span>
                      )}
                      {order.prepType === 'diet' && (
                        <span className="rounded-md bg-sky-600/30 text-sky-300 border border-sky-500/40 px-2 py-0.5 text-[10px] font-extrabold">
                          🥗 LESS OIL / DIET
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-3 space-y-2 border-y border-white/10 py-3">
                    {(order.items || []).map((it, idx) => (
                      <div key={idx} className="flex flex-col text-sm border-b border-white/5 pb-1.5 last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">
                            <span className="mr-2 inline-block rounded bg-orange-500/20 px-1.5 py-0.5 text-xs font-extrabold text-orange-400">
                              {it.qty}×
                            </span>
                            {it.name}
                          </span>
                          {it.isAddOn && (
                            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                              ✨ New (R{it.round || 2})
                            </span>
                          )}
                        </div>
                        {(it.note || it.prepType === 'jain') && (
                          <span className="mt-0.5 text-[11px] text-amber-200/80 pl-6">
                            ↳ {it.prepType === 'jain' ? '🌿 Jain' : ''} {it.note ? `• ${it.note}` : ''}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {order.customerNote && (
                    <div className="mt-2.5 rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-200">
                      📝 <strong className="text-orange-400 font-bold">Chef Note:</strong> {order.customerNote}
                    </div>
                  )}
                </div>

                {order.orderStatus !== 'delivered' && (
                  <div className="mt-4 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => updateOrderStatus(order.id, 'received', order.etaMinutes)}
                        className={`rounded-full py-2 text-xs font-bold transition active:scale-95 ${
                          order.orderStatus === 'received'
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        1. Received
                      </button>
                      <button
                        onClick={() => updateOrderStatus(order.id, 'preparing', order.etaMinutes || 15)}
                        className={`rounded-full py-2 text-xs font-bold transition active:scale-95 ${
                          order.orderStatus === 'preparing'
                            ? 'bg-orange-500 text-white'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        2. Preparing
                      </button>
                    </div>

                    <div>
                      <p className="mb-1 text-[11px] font-semibold text-slate-400">Set ETA (shown to customer):</p>
                      <div className="flex gap-1.5">
                        {etaOptions.map((mins) => (
                          <button
                            key={mins}
                            onClick={() =>
                              updateOrderStatus(
                                order.id,
                                order.orderStatus === 'placed' ? 'preparing' : order.orderStatus,
                                mins
                              )
                            }
                            className={`flex-1 rounded-full py-1.5 text-xs font-bold ${
                              order.etaMinutes === mins
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-white/10 text-slate-300 hover:bg-white/20'
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => updateOrderStatus(order.id, 'ready', 0)}
                        className={`rounded-full py-2 text-xs font-bold ${
                          order.orderStatus === 'ready'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        3. Ready
                      </button>
                      <button
                        onClick={async () => {
                          await updateOrderStatus(order.id, 'delivered', 0);
                          setKitchenNotice(`✅ Order ${order.id} (Table #${order.tableNumber}) Delivered! Completed tab me save hai.`);
                        }}
                        className="flex items-center justify-center gap-1 rounded-full bg-white py-2 text-xs font-bold text-slate-950 hover:bg-slate-100 transition active:scale-95"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> 4. Delivered
                      </button>
                    </div>

                    {deleteOrder && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            if (window.confirm(`Reject / Cancel order ${order.id} for Table #${order.tableNumber}?`)) {
                              handleKitchenDeleteOrder(order.id);
                            }
                          }}
                          className="rounded-full border border-red-500/30 bg-red-500/10 py-1.5 text-[11px] font-bold text-red-400 hover:bg-red-500/20 transition-all"
                        >
                          ❌ Cancel Order
                        </button>
                        {blockTableSession && (
                          <button
                            onClick={async () => {
                              if (window.confirm(`Block device & cancel fake order ${order.id} on Table #${order.tableNumber}?`)) {
                                await blockTableSession(order.tableNumber);
                                await handleKitchenDeleteOrder(order.id);
                              }
                            }}
                            className="rounded-full border border-red-600/50 bg-red-600/20 py-1.5 text-[11px] font-extrabold text-red-300 hover:bg-red-600/30 transition-all"
                          >
                            🚫 Block Spammer
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {order.orderStatus === 'delivered' && deleteOrder && (
                  <button
                    onClick={() => handleKitchenDeleteOrder(order.id)}
                    className="mt-3 w-full rounded-full border border-red-500/40 bg-red-500/15 py-2 text-xs font-bold text-red-300 hover:bg-red-500/25"
                  >
                    🗑️ Move to Recycle Bin
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
          </main>
        </div>
      </div>

      {/* Anti-Tamper Exit Lock Modal */}
      {exitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleExitWithAdminPin}
            className="w-full max-w-xs rounded-3xl border border-white/15 bg-slate-900 p-5 text-center shadow-2xl"
          >
            <h3 className="text-sm font-extrabold text-white">Admin PIN Required to Exit</h3>
            <p className="mt-1 text-[11px] text-slate-400">
              Kitchen staff cannot exit or switch panels without Owner&apos;s Admin PIN.
            </p>
            <input
              type="password"
              inputMode="numeric"
              value={exitPin}
              onChange={(e) => setExitPin(e.target.value)}
              placeholder="Admin PIN"
              autoFocus
              className="mt-3 w-full rounded-xl border border-white/15 bg-slate-950 py-2.5 text-center text-base font-extrabold tracking-widest text-white"
            />
            {exitError && <p className="mt-1.5 text-[11px] font-semibold text-red-400">{exitError}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-full bg-orange-500 py-2 text-xs font-extrabold text-white"
              >
                Unlock &amp; Exit
              </button>
              <button
                type="button"
                onClick={() => setExitModalOpen(false)}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-slate-300"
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
