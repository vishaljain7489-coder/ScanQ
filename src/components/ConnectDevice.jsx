import React, { useState } from 'react';
import { KeyRound, MonitorCheck, ChefHat, ArrowLeft, CheckCircle2, Mail, Lock, LogOut } from 'lucide-react';

export default function ConnectDevice({ navigate }) {
  const [mode, setMode] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hotelCode, setHotelCode] = useState('');
  const [hotel, setHotel] = useState(() => {
    try {
      const saved = localStorage.getItem('scanq_portal_hotel');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const url = mode === 'email' ? '/api/portal/login' : '/api/connect';
      const body = mode === 'email' ? { email, password } : { hotelCode };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('scanq_portal_hotel', JSON.stringify(data));
      setHotel(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('scanq_portal_hotel');
    sessionStorage.clear();
    setHotel(null);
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
          <div>
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white">
                <KeyRound className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-extrabold">Restaurant Portal Login</h1>
              <p className="mt-1 text-xs text-slate-400">Sign in with your approved Email &amp; Password or Hotel Code</p>
            </div>

            <div className="mt-4 flex rounded-full bg-white/10 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setMode('email');
                  setError('');
                }}
                className={`flex-1 rounded-full py-2 ${mode === 'email' ? 'bg-orange-500 text-white' : 'text-slate-300'}`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('code');
                  setError('');
                }}
                className={`flex-1 rounded-full py-2 ${mode === 'code' ? 'bg-orange-500 text-white' : 'text-slate-300'}`}
              >
                Main Hotel Code
              </button>
            </div>

            <form onSubmit={handleLogin} className="mt-4 space-y-3">
              {mode === 'email' ? (
                <>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@royalspice.com"
                      className="w-full rounded-2xl border border-white/15 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (Demo: password123)"
                      className="w-full rounded-2xl border border-white/15 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <input
                  type="text"
                  value={hotelCode}
                  onChange={(e) => setHotelCode(e.target.value.toUpperCase())}
                  placeholder="Enter Hotel Code (e.g. ROYAL101)"
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-white/15 bg-slate-950 py-3 text-center text-lg font-extrabold tracking-widest text-white uppercase focus:border-orange-500 focus:outline-none"
                />
              )}

              {error && <p className="text-center text-xs font-semibold text-red-400">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-orange-500 py-3 text-sm font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? 'Signing in...' : 'Sign In →'}
              </button>
            </form>
          </div>
        ) : (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-emerald-400">
              Signed In • {hotel.hotelCode}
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
                    Protected by Admin PIN • Billing, Menu &amp; QR Generator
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
                    Locked to Kitchen • Requires Admin PIN to exit
                  </p>
                </div>
              </button>
            </div>

            <button
              onClick={handleSignOut}
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out of Restaurant
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
