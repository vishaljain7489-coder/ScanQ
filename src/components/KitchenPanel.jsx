import React, { useState } from 'react';
import { ChefHat, Clock, Volume2, VolumeX, ArrowLeft, CheckCircle2, BellRing } from 'lucide-react';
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
  const allOrders = (state?.orders || []).filter((o) => o.adminApprovalStatus === 'approved');
  const pendingCount = allOrders.filter((o) => o.orderStatus === 'placed').length;
  const activeCount = allOrders.filter((o) => o.orderStatus !== 'delivered').length;
  const completedCount = allOrders.filter((o) => o.orderStatus === 'delivered').length;
  const orders = allOrders.filter((o) => {
    if (filter === 'pending') return o.orderStatus === 'placed';
    if (filter === 'active') return o.orderStatus !== 'delivered';
    return o.orderStatus === 'delivered';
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
    <div className="min-h-screen bg-[#141414] text-white">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#141414]/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setExitPin('');
                setExitError('');
                setExitModalOpen(true);
              }}
              className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20"
              title="Exit Kitchen (Admin PIN required)"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white">
              <ChefHat className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold sm:text-lg">
                Scan<span className="text-orange-400">Q</span> Kitchen Display (KDS)
              </h1>
              <p className="text-xs text-slate-400">
                {state?.hotel?.name} •{' '}
                <span className={connected ? 'text-emerald-400' : 'text-red-400'}>
                  {connected ? '● Live Synced' : '○ Reconnecting...'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-full bg-white/10 p-1 text-xs">
              <button
                onClick={() => setFilter('pending')}
                className={`rounded-full px-3.5 py-1.5 font-bold ${
                  filter === 'pending' ? 'bg-red-500 text-white' : 'text-slate-300'
                }`}
              >
                Pending ({pendingCount})
              </button>
              <button
                onClick={() => setFilter('active')}
                className={`rounded-full px-3.5 py-1.5 font-bold ${
                  filter === 'active' ? 'bg-orange-500 text-white' : 'text-slate-300'
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                onClick={() => setFilter('delivered')}
                className={`rounded-full px-3.5 py-1.5 font-bold ${
                  filter === 'delivered' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                Completed ({completedCount})
              </button>
            </div>

            {/* High-Visibility Sound ON / OFF Switch */}
            <button
              onClick={toggleSound}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all shadow-sm active:scale-95 ${
                soundOn
                  ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/50 hover:bg-emerald-400'
                  : 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
              }`}
              title={soundOn ? 'Click to Mute Sound' : 'Click to Turn On Sound'}
            >
              {soundOn ? (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-950 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-slate-950"></span>
                  </span>
                  <Volume2 className="h-4 w-4" />
                  <span>Sound: ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-red-400" />
                  <span>Sound: OFF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4">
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
