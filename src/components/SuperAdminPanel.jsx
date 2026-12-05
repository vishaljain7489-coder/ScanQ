import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Building2,
  Plus,
  CheckCircle2,
  PauseCircle,
  ExternalLink,
  IndianRupee,
  ChefHat,
  Sun,
  Moon,
  Lock,
  LogOut,
  Copy,
  Check,
  MapPin,
  ShieldCheck
} from 'lucide-react';
import { useTheme } from '../hooks/useScanQ';

const EMPTY_FORM = {
  name: '',
  customSlug: '',
  ownerName: '',
  ownerPhone: '',
  ownerEmail: '',
  ownerPassword: '',
  adminPin: '',
  kitchenPin: '',
  city: '',
  area: '',
  state: '',
  pincode: '',
  totalTables: 10,
  setupFee: 0,
  planName: '14-Day Free Trial (₹0)',
  planPrice: 0
};

export default function SuperAdminPanel({ navigate }) {
  const { dark, toggleTheme } = useTheme();
  const [superToken, setSuperToken] = useState(() => sessionStorage.getItem('scanq_superadmin_token') || '');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [restaurants, setRestaurants] = useState([]);
  const [leads, setLeads] = useState([]);
  const [demos, setDemos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [demoForm, setDemoForm] = useState({ name: '', phone: '', email: '' });
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [generatedDemo, setGeneratedDemo] = useState(null);
  const [copiedDemoSlug, setCopiedDemoSlug] = useState('');
  const [convertTarget, setConvertTarget] = useState(null);
  const [createErr, setCreateErr] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdInfo, setCreatedInfo] = useState(null);
  const [copiedKit, setCopiedKit] = useState(false);

  const superFetch = useCallback(
    async (url, options = {}) => {
      const token = sessionStorage.getItem('scanq_superadmin_token') || superToken;
      const res = await fetch(url, {
        ...options,
        headers: {
          ...(options.headers || {}),
          ...(token ? { 'x-superadmin-auth': token } : {})
        }
      });
      if (res.status === 401) {
        sessionStorage.removeItem('scanq_superadmin_token');
        setSuperToken('');
        throw new Error('SuperAdmin session expired');
      }
      return res;
    },
    [superToken]
  );

  const loadList = useCallback(async () => {
    if (!superToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [resR, resL, resD] = await Promise.all([
        superFetch('/api/superadmin/restaurants'),
        superFetch('/api/superadmin/leads'),
        superFetch('/api/superadmin/demos')
      ]);
      const rData = await resR.json();
      const lData = await resL.json();
      const dData = await resD.json();
      setRestaurants(Array.isArray(rData) ? rData : []);
      setLeads(Array.isArray(lData) ? lData : []);
      setDemos(Array.isArray(dData) ? dData : []);
    } catch {
      // handled by 401 relock
    } finally {
      setLoading(false);
    }
  }, [superToken, superFetch]);

  const handleSuperLogin = async (e) => {
    e.preventDefault();
    if (!loginPass.trim()) return;
    setLoginBusy(true);
    setLoginErr('');
    try {
      const res = await fetch('/api/superadmin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPass.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setLoginErr(data.error || 'Invalid SuperAdmin password');
        return;
      }
      sessionStorage.setItem('scanq_superadmin_token', data.token);
      setSuperToken(data.token);
      setLoginPass('');
    } catch {
      setLoginErr('Network error — please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('scanq_superadmin_token');
    setSuperToken('');
    setRestaurants([]);
    setLeads([]);
  };

  const approveLead = async (id) => {
    await superFetch(`/api/superadmin/leads/${id}/approve`, { method: 'POST' });
    loadList();
  };

  const rejectLead = async (id) => {
    await superFetch(`/api/superadmin/leads/${id}/reject`, { method: 'POST' });
    loadList();
  };

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handlePlanChange = (planName) => {
    const price = planName.includes('₹0')
      ? 0
      : planName.includes('4,999')
        ? 4999
        : planName.includes('8,999')
          ? 8999
          : 999;
    setForm((f) => ({
      ...f,
      planName,
      planPrice: price,
      setupFee: price === 0 ? 0 : f.setupFee || 2500
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    setCreateErr('');
    try {
      const res = await superFetch('/api/superadmin/restaurants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateErr(data.error || 'Could not create restaurant');
        return;
      }
      setCreatedInfo({
        name: data.hotel?.name || form.name,
        table1Sig: data.table1Sig,
        planName: data.subscription?.planName || form.planName,
        expiresAt: data.subscription?.expiresAt || '',
        ...data.credentials
      });
      setCopiedKit(false);
      setForm(EMPTY_FORM);
      loadList();
    } finally {
      setCreating(false);
    }
  };

  const copyWelcomeKit = async () => {
    if (!createdInfo) return;
    const origin = window.location.origin;
    const msg = [
      `*ScanQ Welcome Kit — ${createdInfo.name}*`,
      `Plan: ${createdInfo.planName} (Valid till ${createdInfo.expiresAt})`,
      `Hotel Code: ${createdInfo.hotelCode}`,
      `Login URL: ${origin}/connect`,
      `Email: ${createdInfo.ownerEmail}`,
      `Password: ${createdInfo.ownerPassword}`,
      `Admin PIN: ${createdInfo.adminPin} | Kitchen PIN: ${createdInfo.kitchenPin}`,
      `Admin Panel: ${origin}/r/${createdInfo.slug}/admin`,
      `Kitchen KDS: ${origin}/r/${createdInfo.slug}/kitchen`,
      `Table #1 Signed QR: ${origin}/q/${createdInfo.slug}/1/${createdInfo.table1Sig}`
    ].join('\n');
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedKit(true);
      setTimeout(() => setCopiedKit(false), 2500);
    } catch {}
  };

  const toggleStatus = async (r) => {
    const nextStatus = r.subscription?.status === 'active' ? 'suspended' : 'active';
    await superFetch(`/api/superadmin/restaurants/${r.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    });
    loadList();
  };

  const renewPlan = async (r, days = 30) => {
    await superFetch(`/api/superadmin/restaurants/${r.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ renewDays: days })
    });
    loadList();
  };

  const totalSaaSRevenue = restaurants.reduce(
    (sum, r) => sum + (Number(r.subscription?.setupFee) || 0) + (Number(r.subscription?.planPrice) || 0),
    0
  );

  if (!superToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFBF7] dark:bg-[#0D0D11] p-4 text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17171D] p-7 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-lg font-extrabold">ScanQ Owner Console</h1>
          <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
            SuperAdmin authentication required to manage client restaurants & billing.
          </p>
          <form onSubmit={handleSuperLogin} className="mt-5 space-y-3">
            <input
              type="password"
              required
              autoFocus
              placeholder="Enter SuperAdmin Password"
              value={loginPass}
              onChange={(e) => {
                setLoginPass(e.target.value);
                setLoginErr('');
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#101015] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-orange-500"
            />
            {loginErr && (
              <p className="text-center text-xs font-bold text-red-600 dark:text-red-400">{loginErr}</p>
            )}
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              {loginBusy ? 'Verifying...' : 'Unlock SuperAdmin'}
            </button>
          </form>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBF7] dark:bg-[#0D0D11] pb-16 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-20 bg-[#141414] px-4 py-3 text-white shadow-md border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold">
                Scan<span className="text-orange-400">Q</span> Super Admin
              </h1>
              <p className="text-[11px] text-slate-400">Multi-Restaurant SaaS Business Control</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/20"
            >
              {dark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-slate-200" />}
              <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
            </button>
            <span className="rounded-full bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-300 border border-orange-500/40">
              Owner: Vishal Jain
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Lock SuperAdmin Console"
              className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-200 hover:bg-red-500/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
        {createdInfo && (
          <div className="mb-6 rounded-2xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h2 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    Restaurant Ready for Market Trial: {createdInfo.name}
                  </h2>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {createdInfo.planName} • Valid till {createdInfo.expiresAt}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyWelcomeKit}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
                >
                  {copiedKit ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKit ? 'Copied Welcome Kit' : 'Copy WhatsApp Welcome Kit'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreatedInfo(null)}
                  className="rounded-full border border-emerald-300 dark:border-white/15 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-slate-200"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bg-white dark:bg-[#17171D] p-3 border border-emerald-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-slate-400">Partner Connect Login</p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">Code: {createdInfo.hotelCode}</p>
                <p className="text-slate-600 dark:text-slate-300">{createdInfo.ownerEmail}</p>
                <p className="text-slate-600 dark:text-slate-300">Pass: {createdInfo.ownerPassword}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#17171D] p-3 border border-emerald-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-slate-400">Staff Panel PINs</p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">Admin PIN: {createdInfo.adminPin}</p>
                <p className="font-bold text-slate-900 dark:text-white">Kitchen PIN: {createdInfo.kitchenPin}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#17171D] p-3 border border-emerald-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-slate-400">Quick Trial Links</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/r/${createdInfo.slug}/admin`)}
                    className="rounded-lg bg-slate-900 dark:bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    Open Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/q/${createdInfo.slug}/1/${createdInfo.table1Sig}`)}
                    className="rounded-lg bg-orange-500 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    Signed Table #1 QR
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SaaS KPIs */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17171D] p-4">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Onboarded Shops</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{restaurants.length}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4">
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Active Subscriptions</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
              {restaurants.filter((r) => r.subscription?.status === 'active').length}
            </p>
          </div>
          <div className="rounded-2xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 p-4">
            <p className="text-xs font-bold text-orange-700 dark:text-orange-300">Setup + Plan Billing</p>
            <p className="mt-1 flex items-center text-2xl font-extrabold text-orange-700 dark:text-orange-300">
              <IndianRupee className="h-5 w-5" />
              {totalSaaSRevenue}
            </p>
          </div>
        </div>

        {/* 7-Day Random Demo Link Generator & Active/Expired Tracker (Only SuperAdmin) */}
        <div className="mt-6 rounded-2xl border border-purple-200 dark:border-purple-500/30 bg-white dark:bg-[#17171D] p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                🎁 7-Day Free Demo Link Generator (50+ Prospects)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Har bar naya random demo link banega (alag data, zero email/password barrier, daily remaining validity banner ke saath). Baad mein 1-click me Real Paid Client me convert karein!
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                Active: {demos.filter((d) => !d.expired).length}
              </span>
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-red-700 dark:bg-red-500/20 dark:text-red-300">
                Expired: {demos.filter((d) => d.expired).length}
              </span>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!demoForm.name.trim() || !demoForm.phone.trim()) return;
              setCreatingDemo(true);
              try {
                const res = await superFetch('/api/superadmin/demos', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ...demoForm, days: 7 })
                });
                const data = await res.json();
                if (res.ok) {
                  setGeneratedDemo(data);
                  setDemoForm({ name: '', phone: '', email: '' });
                  loadList();
                }
              } finally {
                setCreatingDemo(false);
              }
            }}
            className="mt-4 grid gap-2 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              placeholder="Restaurant / Prospect Name *"
              value={demoForm.name}
              onChange={(e) => setDemoForm({ ...demoForm, name: e.target.value })}
              className="rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
            />
            <input
              type="tel"
              required
              placeholder="Mobile Number *"
              value={demoForm.phone}
              onChange={(e) => setDemoForm({ ...demoForm, phone: e.target.value })}
              className="rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
            />
            <input
              type="email"
              placeholder="Email (Optional)"
              value={demoForm.email}
              onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
              className="rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={creatingDemo}
              className="rounded-full bg-gradient-to-r from-purple-600 to-orange-500 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-105 disabled:opacity-60"
            >
              {creatingDemo ? 'Generating...' : '⚡ Generate 7-Day Demo Link'}
            </button>
          </form>

          {generatedDemo && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <div>
                <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
                  ✅ Random Demo Created: {generatedDemo.name} (Valid 7 Days till {generatedDemo.expiresAt})
                </p>
                <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  Admin Link: {window.location.origin}/r/{generatedDemo.slug}/admin (PIN: 1234)
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const origin = window.location.origin;
                  const text = [
                    `*ScanQ 7-Day Free Live Demo — ${generatedDemo.name}*`,
                    `Validity: 7 Days (Till ${generatedDemo.expiresAt})`,
                    `Admin Panel: ${origin}/r/${generatedDemo.slug}/admin (PIN: 1234)`,
                    `Kitchen KDS: ${origin}/r/${generatedDemo.slug}/kitchen (PIN: 1234)`,
                    `Customer Table #1 QR: ${origin}/q/${generatedDemo.slug}/1/${generatedDemo.table1Sig}`
                  ].join('\n');
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopiedDemoSlug(generatedDemo.slug);
                    setTimeout(() => setCopiedDemoSlug(''), 2500);
                  } catch {}
                }}
                className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
              >
                {copiedDemoSlug === generatedDemo.slug ? 'Copied ✅' : 'Copy WhatsApp Demo Link'}
              </button>
            </div>
          )}

          {demos.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-72 overflow-y-auto pr-1">
              {demos.map((d) => (
                <div
                  key={d.slug}
                  className={`rounded-xl border p-3 text-xs ${
                    d.expired
                      ? 'border-red-200 bg-red-50/70 dark:border-red-500/30 dark:bg-red-500/10'
                      : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#121217]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-extrabold text-slate-900 dark:text-white">{d.name}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                        d.expired
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {d.expired ? '🔴 Expired' : `🟢 ${d.daysLeft}d left`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    📞 {d.phone} {d.email ? `• ✉️ ${d.email}` : ''}
                  </p>
                  <p className="mt-0.5 text-[10px] font-mono text-slate-500">
                    /{d.slug} • Orders: {d.ordersCount} • Exp: {d.expiresAt}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/r/${d.slug}/admin`)}
                      className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white dark:bg-white/15"
                    >
                      Open Admin
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const origin = window.location.origin;
                        const text = `${origin}/r/${d.slug}/admin (PIN: 1234) | Demo valid till ${d.expiresAt}`;
                        try {
                          await navigator.clipboard.writeText(text);
                          setCopiedDemoSlug(d.slug);
                          setTimeout(() => setCopiedDemoSlug(''), 2000);
                        } catch {}
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                    >
                      {copiedDemoSlug === d.slug ? 'Copied!' : 'Copy Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConvertTarget({
                          slug: d.slug,
                          name: d.name,
                          ownerEmail: d.email || `${d.slug}@scanq.in`,
                          ownerPassword: '',
                          adminPin: '1234',
                          kitchenPin: '1234',
                          planName: 'Monthly (₹999)',
                          planPrice: 999,
                          setupFee: 2500
                        })
                      }
                      className="rounded-lg bg-orange-500 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-orange-600"
                    >
                      🚀 Convert to Paid
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Convert Demo to Real Paid Client Modal */}
        {convertTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await superFetch(`/api/superadmin/demos/${convertTarget.slug}/convert`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(convertTarget)
                });
                const data = await res.json();
                if (res.ok) {
                  setCreatedInfo({
                    name: data.name,
                    table1Sig: '',
                    planName: convertTarget.planName,
                    expiresAt: 'Active (Paid)',
                    ...data.credentials
                  });
                  setConvertTarget(null);
                  loadList();
                }
              }}
              className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xl dark:border-white/10 dark:bg-[#17171D]"
            >
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                🚀 Convert Demo to Real Paid Client ({convertTarget.name})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Saara menu, photos aur hisab data safe rahega. Email, Password aur Plan set karein:
              </p>
              <input
                type="email"
                required
                placeholder="Owner Email"
                value={convertTarget.ownerEmail}
                onChange={(e) => setConvertTarget({ ...convertTarget, ownerEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101015] dark:text-white"
              />
              <input
                type="text"
                placeholder="Owner Password (auto if blank)"
                value={convertTarget.ownerPassword}
                onChange={(e) => setConvertTarget({ ...convertTarget, ownerPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101015] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Admin PIN"
                  value={convertTarget.adminPin}
                  onChange={(e) => setConvertTarget({ ...convertTarget, adminPin: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101015] dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Kitchen PIN"
                  value={convertTarget.kitchenPin}
                  onChange={(e) => setConvertTarget({ ...convertTarget, kitchenPin: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101015] dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-full bg-emerald-600 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
                >
                  Activate Paid Account
                </button>
                <button
                  type="button"
                  onClick={() => setConvertTarget(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold dark:border-white/15"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Onboard New Restaurant */}
          <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17171D] p-5 shadow-2xs">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Building2 className="h-4 w-4 text-orange-500" /> Onboard New Restaurant
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Create trial or paid restaurant accounts with custom URLs, PINs & Indian location.
            </p>
            <div className="mt-4 space-y-2.5">
              <input
                type="text"
                required
                placeholder="Hotel / Restaurant Name (e.g. Chai Sutta Bar)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Custom URL Slug (optional, e.g. chai-sutta-indore)"
                value={form.customSlug}
                onChange={(e) => setForm({ ...form, customSlug: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Owner Name"
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  placeholder="Owner Phone"
                  value={form.ownerPhone}
                  onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Login Email (auto if blank)"
                  value={form.ownerEmail}
                  onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Login Pass (auto if blank)"
                  value={form.ownerPassword}
                  onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Admin PIN (default 1234)"
                  value={form.adminPin}
                  onChange={(e) => setForm({ ...form, adminPin: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Kitchen PIN (default 1234)"
                  value={form.kitchenPin}
                  onChange={(e) => setForm({ ...form, kitchenPin: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Area / Market"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="City (India)"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="State (e.g. MP / MH)"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-Digit PIN Code"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white dark:placeholder-slate-500 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Tables</label>
                  <input
                    type="number"
                    min="1"
                    value={form.totalTables}
                    onChange={(e) => setForm({ ...form, totalTables: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">1st-Time Setup (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.setupFee}
                    onChange={(e) => setForm({ ...form, setupFee: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Trial / Maintenance Plan</label>
                <select
                  value={form.planName}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
                >
                  <option value="7-Day Free Trial (₹0)">7-Day Free Trial — ₹0 (Market Pilot)</option>
                  <option value="14-Day Free Trial (₹0)">14-Day Free Trial — ₹0 (Market Pilot)</option>
                  <option value="Monthly (₹999)">Monthly — ₹999 (All Maintenance)</option>
                  <option value="6-Month (₹4,999)">6-Month — ₹4,999 (All Maintenance)</option>
                  <option value="Annual (₹8,999)">Annual — ₹8,999 (All Maintenance)</option>
                </select>
              </div>
              {createErr && <p className="text-xs font-bold text-red-600 dark:text-red-400">{createErr}</p>}
              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" /> {creating ? 'Creating...' : 'Create Restaurant Account'}
              </button>
            </div>
          </form>

          {/* Client Restaurants List */}
          <div className="space-y-3 lg:col-span-2">
            {leads.filter((l) => l.status === 'pending').length > 0 && (
              <div className="rounded-2xl border border-orange-300 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 p-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-orange-800 dark:text-orange-300">
                  New Setup Requests ({leads.filter((l) => l.status === 'pending').length})
                </h2>
                <div className="mt-2 space-y-2">
                  {leads
                    .filter((l) => l.status === 'pending')
                    .map((l) => (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#17171D] p-3 border border-orange-200 dark:border-white/10"
                      >
                        <div>
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {l.hotelName} ({l.totalTables} Tables)
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            {l.ownerName} • 📞 {l.ownerPhone} • ✉️ {l.ownerEmail || 'N/A'} • {l.cityArea} • {l.planName}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`tel:${l.ownerPhone}`}
                            className="rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            Call
                          </a>
                          <button
                            onClick={() => approveLead(l.id)}
                            className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => rejectLead(l.id)}
                            className="rounded-full bg-red-100 dark:bg-red-500/20 px-3 py-1.5 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-500/30"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Your ScanQ Clients ({restaurants.length})</h2>
            {loading ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Loading...</p>
            ) : (
              restaurants.map((r) => {
                const isActive = r.subscription?.status === 'active';
                return (
                  <div
                    key={r.slug}
                    className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17171D] p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                          <span>{r.name}</span>
                          <span className="rounded-full bg-orange-100 dark:bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-700 dark:text-orange-300">
                            🔑 Code: {r.hotelCode || r.slug.toUpperCase()}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.hasGeoPin
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {r.hasGeoPin ? '🟢 Geo Pin Set' : '⚠️ Geo Pending'}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Owner: {r.subscription?.ownerName} • {r.totalTables} Tables • Plan:{' '}
                          <strong>{r.subscription?.planName}</strong> • Expires: {r.subscription?.expiresAt}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-orange-500" />
                            {r.city ? `${r.city}${r.state ? ', ' + r.state : ''}${r.pincode ? ' - ' + r.pincode : ''}` : 'India Location Not Set'}
                          </span>
                          <span>• Orders: {r.ordersCount ?? 0}</span>
                          <span>• Paid Revenue: ₹{r.revenue ?? 0}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleStatus(r)}
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                            isActive
                              ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-500/30'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {isActive ? <PauseCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          {isActive ? '1-Click OFF (Pause)' : '1-Click ON (Activate)'}
                        </button>
                        <button
                          onClick={() => renewPlan(r, 30)}
                          className="rounded-full border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                        >
                          +30 Days
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 dark:border-white/10 pt-3">
                      <button
                        onClick={() => navigate(r.table1Sig ? `/q/${r.slug}/1/${r.table1Sig}` : `/r/${r.slug}/table/1`)}
                        className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        Customer Table #1 <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => navigate(`/r/${r.slug}/admin`)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#141414] dark:bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        Admin Panel <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => navigate(`/r/${r.slug}/kitchen`)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/15 px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                      >
                        Kitchen KDS <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
