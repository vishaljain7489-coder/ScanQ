import React, { useState } from 'react';
import { KeyRound, MonitorCheck, ChefHat, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function ConnectDevice({ navigate }) {
  const [hotelCode, setHotelCode] = useState('');
  const [hotel, setHotel] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConnect = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelCode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid Hotel Code');
      setHotel(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#141414] px-4 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <button
          onClick={() => navigate('/')}
          className="mb-4 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to ScanQ Home
        </button>

        {!hotel ? (
          <form onSubmit={handleConnect} className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-extrabold">Connect Staff Device</h1>
            <p className="mt-1 text-xs text-slate-400">
              Enter your Restaurant&apos;s <strong>Main Hotel Code</strong> (Demo: <code className="text-orange-400">ROYAL101</code>)
            </p>

            <input
              type="text"
              value={hotelCode}
              onChange={(e) => setHotelCode(e.target.value.toUpperCase())}
              placeholder="e.g. ROYAL101"
              required
              autoFocus
              className="mt-5 w-full rounded-2xl border border-white/15 bg-slate-950 py-3 text-center text-lg font-extrabold tracking-widest text-white uppercase focus:border-orange-500 focus:outline-none"
            />
            {error && <p className="mt-2 text-xs font-semibold text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={loading || !hotelCode.trim()}
              className="mt-4 w-full rounded-full bg-orange-500 py-3 text-sm font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? 'Connecting...' : 'Connect to Restaurant →'}
            </button>
          </form>
        ) : (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-emerald-400">
              Connected • {hotel.hotelCode}
            </p>
            <h2 className="mt-1 text-xl font-extrabold">{hotel.name}</h2>
            <p className="mt-1 text-xs text-slate-400">
              इस डिवाइस को क्या बनाना है? (Choose role for this device):
            </p>

            <div className="mt-5 space-y-3 text-left">
              <button
                onClick={() => navigate(`/r/${hotel.slug}/admin`)}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 transition hover:bg-emerald-500/20"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
                  <MonitorCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Make This Device: ADMIN / COUNTER</p>
                  <p className="text-[11px] text-slate-300">
                    1-Click Red/Green Billing, Menu &amp; Generate Table QR Codes
                  </p>
                </div>
              </button>

              <button
                onClick={() => navigate(`/r/${hotel.slug}/kitchen`)}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 transition hover:bg-orange-500/20"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
                  <ChefHat className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Make This Device: KITCHEN (KDS)</p>
                  <p className="text-[11px] text-slate-300">
                    Receive live food orders, set ETA &amp; mark Ready/Delivered
                  </p>
                </div>
              </button>
            </div>

            <button
              onClick={() => setHotel(null)}
              className="mt-4 text-xs text-slate-400 underline hover:text-white"
            >
              Use a different Hotel Code
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
