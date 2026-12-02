import React, { useState } from 'react';
import { Lock, ArrowLeft } from 'lucide-react';

export default function PinLock({ roleLabel, verifyPin, onUnlocked, navigate }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      await verifyPin(roleLabel.toLowerCase(), pin);
      onUnlocked();
    } catch {
      setError('Invalid PIN. Please check with restaurant owner.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#141414] px-4 text-white">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900 p-6 text-center shadow-2xl">
        <button
          onClick={() => navigate('/')}
          className="mb-3 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Hub
        </button>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold">ScanQ {roleLabel} Access</h2>
        <p className="mt-1 text-xs text-slate-400">Enter your staff security PIN to continue</p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            autoFocus
            className="w-full rounded-2xl border border-white/15 bg-slate-950 py-3 text-center text-xl font-extrabold tracking-[0.5em] text-white focus:border-orange-500 focus:outline-none"
          />
          {error && <p className="text-xs font-semibold text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={checking || !pin}
            className="w-full rounded-full bg-orange-500 py-3 text-sm font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {checking ? 'Verifying...' : `Unlock ${roleLabel}`}
          </button>
        </form>
      </div>
    </div>
  );
}
