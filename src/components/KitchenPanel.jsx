import React, { useState } from 'react';
import { ChefHat, Clock, Volume2, VolumeX, ArrowLeft, CheckCircle2, BellRing } from 'lucide-react';
import { playChime, speakHindiAlert, speakHindiText, unlockVoiceAndSound } from '../hooks/useScanQ';
import PinLock from './PinLock';

export default function KitchenPanel({
  state,
  connected,
  navigate,
  verifyPin,
  updateOrderStatus,
  resolveServiceRequest,
  lastEvent
}) {
  const [unlocked, setUnlocked] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem('scanq_kitchen') === '1'
  );
  const [soundOn, setSoundOn] = useState(true);
  const [voiceUnlocked, setVoiceUnlocked] = useState(false);
  const [voiceGender, setVoiceGender] = useState(
    () => (typeof window !== 'undefined' && localStorage.getItem('scanq_voice_gender')) || 'female'
  );
  const [filter, setFilter] = useState('active');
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
    if (!lastEvent || !soundOn) return;
    if (lastEvent.type === 'order_created' || lastEvent.type === 'service_request') {
      playChime('alert');
      speakHindiAlert(lastEvent.type, lastEvent.payload, voiceGender);
    }
  }, [lastEvent, soundOn, voiceGender]);

  const toggleVoiceGender = () => {
    const next = voiceGender === 'female' ? 'male' : 'female';
    setVoiceGender(next);
    localStorage.setItem('scanq_voice_gender', next);
    speakHindiText(next === 'female' ? 'फीमेल हिंदी आवाज़ चालू है' : 'मेल हिंदी आवाज़ चालू है', next);
  };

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

  const allOrders = state?.orders || [];
  const pendingCount = allOrders.filter((o) => o.orderStatus === 'placed').length;
  const activeCount = allOrders.filter((o) => o.orderStatus !== 'delivered').length;
  const orders = allOrders.filter((o) => {
    if (filter === 'pending') return o.orderStatus === 'placed';
    if (filter === 'active') return o.orderStatus !== 'delivered';
    return o.orderStatus === 'delivered';
  });
  const pendingRequests = (state?.serviceRequests || []).filter((s) => s.status === 'pending');
  const etaOptions = [5, 10, 15, 20, 30];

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
                Completed
              </button>
            </div>

            <button
              onClick={toggleVoiceGender}
              className="rounded-full bg-white/10 px-3 py-2 text-xs font-bold text-orange-300 hover:bg-white/20"
              title="Switch Hindi Voice (Female / Male)"
            >
              {voiceGender === 'female' ? '👩 Female Voice' : '👨 Male Voice'}
            </button>

            <button
              onClick={() => setSoundOn((s) => !s)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${
                soundOn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
              }`}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundOn ? 'Sound ON' : 'Muted'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4">
        {!voiceUnlocked && soundOn && (
          <button
            onClick={() => {
              unlockVoiceAndSound(voiceGender);
              setVoiceUnlocked(true);
            }}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-orange-500 bg-orange-500/20 py-3 text-xs font-extrabold text-orange-300 hover:bg-orange-500/30"
          >
            🔊 Tap Here Once to Activate Hindi Voice Alerts (हिंदी आवाज़ चालू करें)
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
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="rounded-full bg-white/10 px-2.5 py-1 font-bold uppercase tracking-wider text-orange-300">
                      {order.orderStatus}
                    </span>
                    {order.etaMinutes && (
                      <span className="flex items-center gap-1 font-bold text-emerald-400">
                        <Clock className="h-3.5 w-3.5" /> ETA: {order.etaMinutes}m
                      </span>
                    )}
                  </div>

                  <div className="mt-3 space-y-1.5 border-y border-white/10 py-3">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-white">
                          <span className="mr-2 inline-block rounded bg-orange-500/20 px-1.5 py-0.5 text-xs font-extrabold text-orange-400">
                            {it.qty}×
                          </span>
                          {it.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.customerNote && (
                    <div className="mt-2 rounded-lg bg-orange-500/15 px-2.5 py-1.5 text-xs text-orange-300">
                      Note: {order.customerNote}
                    </div>
                  )}
                </div>

                {order.orderStatus !== 'delivered' && (
                  <div className="mt-4 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => updateOrderStatus(order.id, 'received', order.etaMinutes)}
                        className={`rounded-full py-2 text-xs font-bold ${
                          order.orderStatus === 'received'
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        1. Received
                      </button>
                      <button
                        onClick={() => updateOrderStatus(order.id, 'preparing', order.etaMinutes || 15)}
                        className={`rounded-full py-2 text-xs font-bold ${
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
                        onClick={() => updateOrderStatus(order.id, 'delivered', 0)}
                        className="flex items-center justify-center gap-1 rounded-full bg-white py-2 text-xs font-bold text-slate-950"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> 4. Delivered
                      </button>
                    </div>
                  </div>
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
