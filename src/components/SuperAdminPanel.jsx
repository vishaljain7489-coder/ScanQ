import React, { useState, useEffect } from 'react';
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
  Moon
} from 'lucide-react';
import { useTheme } from '../hooks/useScanQ';

export default function SuperAdminPanel({ navigate }) {
  const { dark, toggleTheme } = useTheme();
  const [restaurants, setRestaurants] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: '',
    ownerName: '',
    ownerPhone: '',
    totalTables: 10,
    setupFee: 2500,
    planName: 'Monthly (₹999)',
    planPrice: 999
  });

  const loadList = async () => {
    try {
      const [resR, resL] = await Promise.all([
        fetch('/api/superadmin/restaurants'),
        fetch('/api/superadmin/leads')
      ]);
      setRestaurants(await resR.json());
      setLeads(await resL.json());
    } finally {
      setLoading(false);
    }
  };

  const approveLead = async (id) => {
    await fetch(`/api/superadmin/leads/${id}/approve`, { method: 'POST' });
    loadList();
  };

  const rejectLead = async (id) => {
    await fetch(`/api/superadmin/leads/${id}/reject`, { method: 'POST' });
    loadList();
  };

  useEffect(() => {
    loadList();
  }, []);

  const handlePlanChange = (planName) => {
    const price = planName.includes('4,999') ? 4999 : planName.includes('8,999') ? 8999 : 999;
    setForm((f) => ({ ...f, planName, planPrice: price }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const res = await fetch('/api/superadmin/restaurants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
    if (res.ok) {
      setForm({
        name: '',
        ownerName: '',
        ownerPhone: '',
        totalTables: 10,
        setupFee: 2500,
        planName: 'Monthly (₹999)',
        planPrice: 999
      });
      loadList();
    }
  };

  const toggleStatus = async (r) => {
    const nextStatus = r.subscription?.status === 'active' ? 'suspended' : 'active';
    await fetch(`/api/superadmin/restaurants/${r.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    });
    loadList();
  };

  const renewPlan = async (r, days = 30) => {
    await fetch(`/api/superadmin/restaurants/${r.slug}`, {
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
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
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

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Onboard New Restaurant */}
          <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17171D] p-5 shadow-2xs">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Building2 className="h-4 w-4 text-orange-500" /> Onboard New Restaurant
            </h2>
            <div className="mt-4 space-y-3">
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
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Maintenance Plan</label>
                <select
                  value={form.planName}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-white/10 dark:bg-[#101015] dark:text-white px-3 py-2 text-xs"
                >
                  <option value="Monthly (₹999)">Monthly — ₹999 (All Maintenance)</option>
                  <option value="6-Month (₹4,999)">6-Month — ₹4,999 (All Maintenance)</option>
                  <option value="Annual (₹8,999)">Annual — ₹8,999 (All Maintenance)</option>
                </select>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600"
              >
                <Plus className="h-4 w-4" /> Create Restaurant Account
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
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {r.name}{' '}
                          <span className="ml-2 rounded-full bg-orange-100 dark:bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-700 dark:text-orange-300">
                            🔑 Code: {r.hotelCode || r.slug.toUpperCase()}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Owner: {r.subscription?.ownerName} • {r.totalTables} Tables • Plan:{' '}
                          <strong>{r.subscription?.planName}</strong> • Expires: {r.subscription?.expiresAt}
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
                        onClick={() => navigate(`/r/${r.slug}/table/1`)}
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
